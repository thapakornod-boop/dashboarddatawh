// ยอดขายรายทีม: หัวหน้า (SM) → Sup → ลูกทีม จากชีต BEST - Estimate + ตาราง Princ (ยอดจากบิลในระบบ)
// ช่วงเดือน / บริษัท ตามหน้าภาพรวม (?from=&to=&company=) และเลือกเปลี่ยนเองในหน้านี้ได้
// ตัวกรองตารางทีมอยู่ใน URL ด้วย (?tco=&sm=&sup=&princ=&behind=1&giv=system) → ส่งลิงก์ให้คนอื่นเปิดตรงจุดได้
// เปิดหน้าโดยไม่ระบุเดือน + ชีตยังไม่มีเดือนปัจจุบัน (ต้นเดือน ชีตยังเป็นเดือนก่อน) → เปิดเดือนล่าสุดที่ชีตมีแทน พร้อมแถบบอก
import {
  addDays, getAvailableMonths, getBranchPrinc, getLastRefresh, getLatestDate, getStoreSales, monthToRange, type BranchPrincRow,
} from '@/app/lib/api';
import { buildPrincReport, type PrincReportRow } from '@/app/lib/princReport';
import { requireEmployee } from '@/app/lib/session';
import { getTargets, sheetMonths, type SheetWarning, type TargetRow } from '@/app/lib/targets';
import { timeGone } from '@/app/lib/workdays';
import {
  COMPANY_ORDER, STORE_ROWS, buildBranchRows, companyFromParams, formatDate, formatRange, formatThaiMonth, isStoreRowOf,
  normalizeCompany, periodLabel, rangeFromParams, showBeFor,
} from '@/app/lib/period';
import {
  attachSystemGiv, blankGivRows, missingSellers, reconcile, teamFiltersFromParams,
  type BlankGivRow, type MissingSeller, type ReconRow,
} from '@/app/lib/teamData';
import { LoadingDone } from '@/app/components/Loading';
import BranchView, { type BranchSellerRow } from '@/app/components/BranchView';
import PrincReport from '@/app/components/PrincReport';
import TeamRecon from '@/app/components/TeamRecon';
import { EarlyMonthNote, Hero, RangeFilter, freshChips } from '../parts';

const PATH = '/dashboard/team';
const errText = (err: unknown) => (err instanceof Error ? err.message : String(err));
// แต่ละส่วนโหลดพลาดได้แยกกัน (ชีตพัง ตาราง Princ ยังแสดง / ระบบพัง ตารางทีมยังแสดง)
const settle = <T,>(p: Promise<T>): Promise<{ v: T | null; e: string | null }> =>
  p.then((v) => ({ v, e: null }), (err: unknown) => ({ v: null, e: errText(err) }));

export default async function TeamSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const me = await requireEmployee();
  const isAdmin = me.role === 'admin';
  const params = await searchParams;
  const companyFilter = companyFromParams(params);
  const companies = companyFilter === 'all' ? COMPANY_ORDER : [companyFilter];
  const link = (ym: string) => `${PATH}?${new URLSearchParams({ from: ym, to: ym, ...(companyFilter !== 'all' ? { company: companyFilter } : {}) })}`;

  let errorMessage: string | null = null;
  let latestDate = '';
  let months: string[] = [];
  let lastRefresh: string | null = null;
  let fromYM = '';
  let toYM = '';
  let autoFrom: string | null = null; // เดือนที่ตั้งใจจะเปิด แต่ชีตยังไม่มี → เปิดเดือนล่าสุดที่ชีตมีแทน
  let latestSheet: string | null = null;

  // ── ส่วนชีต (Target / BE / ทีม) ──
  let sheetError: string | null = null;
  let targetRows: TargetRow[] = [];
  let allSheetRows: TargetRow[] = [];
  let targetMonths: string[] = [];
  let sheetUpdated = '';
  let warnings: SheetWarning[] = [];
  let rows: BranchSellerRow[] = [];

  // ── ส่วนระบบ (ตาราง Princ / ยอดระบบ) ──
  let sales: BranchPrincRow[] | null = null;
  let princError: string | null = null; // 'missing' = ยังไม่ได้สร้างฟังก์ชันในฐานข้อมูล
  let princRows: PrincReportRow[] | null = null;
  let givTo = '';
  let storeError: string | null = null;

  let recon: ReconRow[] = [];
  let missing: MissingSeller[] = [];
  let blanks: BlankGivRow[] = [];

  try {
    [latestDate, months, lastRefresh] = await Promise.all([getLatestDate(), getAvailableMonths(), getLastRefresh()]);
    ({ fromYM, toYM } = rangeFromParams(params, months, latestDate));

    const sm = await settle(sheetMonths());
    sheetError = sm.e;
    const sheetMs = sm.v ?? [];
    latestSheet = [...sheetMs].reverse().find((m) => months.includes(m)) ?? null;
    // ไม่ได้เลือกเดือนเอง และชีตยังไม่มีเดือนนี้ → เปิดเดือนล่าสุดที่ชีตมี (ถ้าเลือกเองก็คงเดือนนั้นไว้ แล้วบอกในแถบด้านบน)
    const explicit = typeof params.from === 'string' || typeof params.to === 'string';
    if (!explicit && latestSheet && !sheetMs.includes(toYM) && latestSheet < toYM) {
      autoFrom = toYM;
      fromYM = toYM = latestSheet;
    }

    // GIV ตั้งแต่ต้นเดือนแรกถึงวันล่าสุดที่มีข้อมูล (ไม่เกินสิ้นเดือนสุดท้าย)
    const monthEnd = addDays(monthToRange(toYM).endDate, 1);
    const rangeEnd = latestDate < monthEnd ? addDays(latestDate, 1) : monthEnd;
    givTo = addDays(rangeEnd, -1);

    const [t, p] = await Promise.all([
      sheetError ? Promise.resolve({ v: null, e: sheetError }) : settle(getTargets(fromYM, toYM)),
      settle(getBranchPrinc(`${fromYM}-01`, rangeEnd)),
    ]);
    const targets = t.v;
    const salesRes = p.v;
    sheetError = t.e;
    princError = p.e ?? (salesRes ? null : 'missing');
    sales = salesRes ? salesRes.filter((s) => companies.includes(s.company)) : null;

    if (targets) {
      allSheetRows = targets.rows;
      targetRows = targets.rows.filter((t) => companies.includes(normalizeCompany(t.company)));
      targetMonths = targets.months;
      // ช่อง "เวลาอัพเดท" ในชีตไม่ได้อัปเดตตามยอดเสมอ (ยอดเปลี่ยนแต่เวลาค้าง) → เก่ากว่า 3 วันไม่แสดง กันเข้าใจผิดว่าข้อมูลเก่า
      const upd = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(targets.updatedAt ?? '');
      const updISO = upd ? `${upd[3]}-${upd[2].padStart(2, '0')}-${upd[1].padStart(2, '0')}` : '';
      const staleCut = new Date(Date.now() + 7 * 3600_000 - 3 * 86_400_000).toISOString().slice(0, 10);
      sheetUpdated = updISO && updISO >= staleCut ? targets.updatedAt : '';
      warnings = targets.warnings;
      rows = buildBranchRows(targetRows);
    }
    if (salesRes) princRows = buildPrincReport(salesRes, targets?.rows ?? [], companies);

    // แถวร้าน (เช่น ร้านตั้งงี่สุน) → ยอดจากรหัสร้านในระบบ ช่วงเดียวกับ GIV ด้านบน · GIV / NIV ไม่รวมใน total
    const storeRows = STORE_ROWS.filter((s) => rows.some((r) => isStoreRowOf(s, r)));
    for (const s of storeRows) for (const r of rows.filter((r) => isStoreRowOf(s, r))) { r.storeRef = s.key.split('|')[1]; r.storeLabel = s.label; }
    if (storeRows.length) {
      try {
        const hits = await getStoreSales(storeRows.map((s) => s.key), `${fromYM}-01`, rangeEnd);
        for (const s of storeRows) {
          const [co, card] = s.key.split('|');
          const hit = hits.filter((x) => x.company === co && x.cardcode.toLowerCase() === card.toLowerCase());
          for (const r of rows.filter((r) => isStoreRowOf(s, r))) {
            r.giv = hit.reduce((t, x) => t + x.giv, 0);
            r.niv = hit.reduce((t, x) => t + x.niv, 0);
          }
        }
      } catch (err) {
        storeError = errText(err); // แถวร้านยังแสดงยอดตามชีต และยังไม่รวมใน total
      }
    }

    // ยอดระบบรายแถว (สลับ "GIV จาก: ระบบ") + กระทบยอด + ตรวจชีต
    // (ชีตไม่มีเดือนในช่วงเลย → ไม่มีอะไรให้เทียบ แถบด้านบนบอกแล้ว)
    if (sales && targets) {
      missing = missingSellers(allSheetRows, sales);
      if (targets.months.length) recon = reconcile(rows, sales, companies, missing);
      blanks = blankGivRows(targetRows, sales);
      attachSystemGiv(rows, sales);
    }
  } catch (err) {
    errorMessage = errText(err);
  }

  const rangeMonths = months.filter((m) => m >= fromYM && m <= toYM);
  const tg = timeGone(rangeMonths);
  const rangeLabel = fromYM ? formatRange(fromYM, toYM) : '';
  const sysPeriod = fromYM && latestDate ? periodLabel(fromYM, toYM, latestDate) : '';
  const showBe = showBeFor(fromYM, toYM, latestDate);
  const noSheet = rangeMonths.filter((m) => !targetMonths.includes(m));
  const allMissing = !sheetError && rangeMonths.length > 0 && noSheet.length === rangeMonths.length;
  const missingText = noSheet.map(formatThaiMonth).join(', ');
  const cover = { have: rangeMonths.length - noSheet.length, total: rangeMonths.length, missing: missingText };
  const showLatestLink = latestSheet && latestSheet !== toYM;
  const friendly = 'ส่วนนี้ยังโหลดไม่ได้ ลองกด "ดึงข้อมูลล่าสุด" หรือรีเฟรชหน้า ถ้ายังไม่ได้ แจ้งผู้ดูแลระบบ';

  return (
    <>
      <LoadingDone error={errorMessage} />
      <Hero
        crumb="แดชบอร์ด / ยอดขายรายทีม"
        title="ยอดขายรายทีม"
        subtitle={`${rangeLabel}${companyFilter !== 'all' ? ` · ${companyFilter}` : ' · SDO / PDC / DC'}`}
        chips={[
          ...(!errorMessage && fromYM ? [`Time gone ${tg.pct.toFixed(1)}%`] : []),
          ...(latestDate ? freshChips(latestDate, lastRefresh) : []),
          ...(sheetUpdated ? [`ชีต BEST อัปเดต ${sheetUpdated}`] : []),
        ]}
      />
      <main className="container">
        <RangeFilter months={months} fromYM={fromYM} toYM={toYM} company={companyFilter} />
        {errorMessage && (
          <div className="empty">
            {friendly}
            {isAdmin && <p className="admin-detail">รายละเอียด (เห็นเฉพาะ admin): {errorMessage}</p>}
          </div>
        )}

        {/* ── ชีต BEST ไม่มีเดือนที่เลือก (ต้นเดือน ชีตยังไม่ขึ้นเดือนใหม่) ── */}
        {!errorMessage && autoFrom && (
          <div className="sheet-note" role="status">
            <span><b>ชีต BEST ยังไม่มีเป้าเดือน {formatThaiMonth(autoFrom)}</b> · จึงเปิด {formatThaiMonth(toYM)} (เดือนล่าสุดที่ชีตมี) ให้ก่อน</span>
            <a href={link(autoFrom)}>ดูยอดจริง {formatThaiMonth(autoFrom)} (ยังไม่มี Target) →</a>
          </div>
        )}
        {!errorMessage && !autoFrom && allMissing && (
          <div className="sheet-note" role="status">
            <span><b>ชีต BEST ยังไม่มีเป้าเดือน {missingText}</b> · ตารางทีมยังว่าง · ตาราง Princ แสดงยอดจริงแต่ยังไม่มี Target</span>
            {showLatestLink && <a href={link(latestSheet!)}>ดู {formatThaiMonth(latestSheet!)} (เดือนล่าสุดที่ชีตมี) →</a>}
          </div>
        )}
        {!errorMessage && !allMissing && noSheet.length > 0 && !sheetError && (
          <div className="sheet-note" role="status">
            <span>
              <b>ชีต BEST ไม่มีเป้าเดือน {missingText}</b> · ตารางทีมรวมเฉพาะ {cover.have} เดือนที่ชีตมี ·
              ตาราง Princ: GIV นับครบ {cover.total} เดือน แต่ Target มีแค่ {cover.have} เดือน % จึงสูงกว่าความจริง
            </span>
          </div>
        )}
        {!errorMessage && sheetError && (
          <div className="sheet-note bad" role="status">
            <span><b>อ่านชีต BEST ไม่สำเร็จ</b> · ตารางทีมและ Target ยังแสดงไม่ได้ ตาราง Princ แสดงเฉพาะยอดจริง · ลองกด &quot;ดึงข้อมูลล่าสุด&quot; อีกครั้ง</span>
            {isAdmin && <span className="admin-detail">รายละเอียด (เห็นเฉพาะ admin): {sheetError}</span>}
          </div>
        )}
        <EarlyMonthNote show={!errorMessage && !!fromYM && tg.pct === 0 && toYM === latestDate.slice(0, 7) && !allMissing}
          toYM={toYM} company={companyFilter} path={PATH} />

        {!errorMessage && (princRows ? (
          <PrincReport rows={princRows} timeGonePct={tg.pct} targetLabel={rangeLabel} givLabel={sysPeriod}
            dataLabel={`GIV จากบิลในระบบ ${formatDate(`${fromYM}-01`)} – ${formatDate(givTo)} · Target${showBe ? ' / BE' : ''} จากชีต BEST ${rangeLabel}${sheetUpdated ? ` (ชีตอัปเดต ${sheetUpdated})` : ''}${companyFilter !== 'all' ? ` · ${companyFilter}` : ''}`}
            fileTag={givTo} showBe={showBe} cover={cover} />
        ) : (
          <section className="card">
            <p className="empty">
              ตาราง GIV ราย Princ: {friendly}
              {isAdmin && (
                <span className="admin-detail">
                  รายละเอียด (เห็นเฉพาะ admin): {princError === 'missing' ? 'ไม่พบฟังก์ชัน dashboard_branch_princ — รัน supabase/princ_store.sql ใน Supabase' : princError}
                </span>
              )}
            </p>
          </section>
        ))}

        {!errorMessage && !sheetError && sales && (targetMonths.length > 0 || warnings.length > 0) && (
          <TeamRecon recon={recon} missing={missing} blanks={blanks} warnings={warnings}
            sheetUpdated={sheetUpdated} sysTo={formatDate(givTo)} sysFrom={formatDate(`${fromYM}-01`)} lastRefresh={lastRefresh}
            noSheetText={noSheet.length ? missingText : ''} multiMonth={fromYM !== toYM} />
        )}
        {!errorMessage && !sheetError && !sales && warnings.length > 0 && (
          <TeamRecon recon={[]} missing={[]} blanks={[]} warnings={warnings} sheetUpdated={sheetUpdated}
            sysTo="" sysFrom="" lastRefresh={lastRefresh} noSheetText="" multiMonth={fromYM !== toYM} />
        )}

        {!errorMessage && !sheetError && (
          <BranchView rows={rows} companies={companies} timeGonePct={tg.pct} rangeLabel={rangeLabel} sysPeriod={sysPeriod}
            sheetUpdatedAt={sheetUpdated} showBe={showBe} initial={teamFiltersFromParams(params)} hasSystem={!!sales}
            emptyNote={allMissing ? {
              text: `ชีต BEST ยังไม่มีข้อมูลเดือน ${missingText || formatThaiMonth(toYM)} — ตารางทีมจึงยังว่าง`,
              ...(showLatestLink ? { href: link(latestSheet!), linkText: `ดู ${formatThaiMonth(latestSheet!)} (เดือนล่าสุดที่ชีตมี) →` } : {}),
            } : null} />
        )}
        {!errorMessage && storeError && isAdmin && (
          <p className="admin-detail">ยอดร้าน (แถวยอดร้าน) โหลดไม่ได้ จึงแสดงยอดตามชีต (เห็นเฉพาะ admin): {storeError}</p>
        )}
      </main>
    </>
  );
}
