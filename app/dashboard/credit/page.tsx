// ร้านค้าของเซลล์เครดิต: เซลล์เครดิตแต่ละคนขายกี่ร้าน ยอดเท่าไหร่ และ "ขายร้านเดิม ๆ ทุกเดือนไหม"
//   - เซลล์เครดิต = ประเภท Credit ตาม lib/sellerType (Channel ในชีต: Credit / MAS / MS · หรือรหัส SDO MS / ASM / DSM / MAS · PDC / DC CR+ตัวเลข / ลงท้าย C+ตัวเลข)
//   - ยอด / ร้าน จากตารางสรุป sales_store_daily ผ่าน RPC credit_summary / credit_seller_stores (supabase/seller_kpi.sql)
//   - ซื้อต่อเนื่อง = ร้านที่ซื้อเดือนนั้น และเดือนก่อนหน้าก็ซื้อจากเซลล์คนเดียวกัน · ร้านประจำ = ซื้อทุกเดือนในช่วง
//   - ค่าเฉลี่ยต่อเดือนนับเฉพาะเดือนที่จบแล้ว · ยอดรวมยังรวมเดือนที่ยังไม่จบ
// ช่วงเดือน / บริษัท ตามตัวกรองด้านบน (?from=&to=&company=) + ?seller=PDC|RCR001 เซลล์ที่เลือกดูรายร้าน
import { getAvailableMonths, getCreditSellerStores, getLastRefresh, getLatestDate, type CreditStoreRow } from '@/app/lib/api';
import { requireEmployee } from '@/app/lib/session';
import { CREDIT_MAX_MONTHS, loadCreditSellers, type SellerSum } from '@/app/lib/credit';
import {
  COMPANY_ORDER, companyFromParams, completeMonths, formatDate, formatRange, formatThaiMonth, isPartialMonth, monthAbbr, rangeFromParams,
} from '@/app/lib/period';
import { COMPANY_COLORS, fmtInt } from '@/app/lib/format';
import { LoadingDone } from '@/app/components/Loading';
import CreditStoreGrid, { type CreditStore } from '@/app/components/CreditStoreGrid';
import CreditSellers, { REPEAT_LEGEND, repeatChip } from '@/app/components/CreditSellers';
import DetailModal from '@/app/components/DetailModal';
import InfoTip from '@/app/components/InfoTip';
import { Hero, RangeFilter, freshChips } from '../parts';

const MAX_MONTHS = CREDIT_MAX_MONTHS;
const LOAD_FAIL = 'ส่วนนี้ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';

export default async function CreditPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const me = await requireEmployee();
  const isAdmin = me.role === 'admin';
  const params = await searchParams;
  const companyFilter = companyFromParams(params);
  const companies = companyFilter === 'all' ? COMPANY_ORDER : [companyFilter];
  const sellerKey = typeof params.seller === 'string' ? params.seller : '';

  let errorMessage: string | null = null;
  let latestDate = '';
  let lastRefresh: string | null = null;
  let months: string[] = [];
  let fromYM = '';
  let toYM = '';
  let givTo = '';
  let rangeMonths: string[] = [];
  let tooLong = false;
  let ready = true; // ฟังก์ชัน credit_summary ใน Supabase ตอบหรือไม่
  let sellers: SellerSum[] = [];
  let storeRows: CreditStoreRow[] = [];
  let storesFailed = false;

  try {
    [latestDate, months, lastRefresh] = await Promise.all([getLatestDate(), getAvailableMonths(), getLastRefresh()]);
    ({ fromYM, toYM } = rangeFromParams(params, months, latestDate));
    rangeMonths = months.filter((m) => m >= fromYM && m <= toYM);
    tooLong = rangeMonths.length > MAX_MONTHS;
    if (!tooLong) {
      const data = await loadCreditSellers({ fromYM, toYM, latestDate, months, companies });
      sellers = data.sellers;
      ready = data.ready;
      givTo = data.givTo;
      const picked = sellers.find((s) => s.key === sellerKey);
      if (picked) {
        // ร้านของเซลล์ที่เลือกโหลดไม่ได้ → กล่องรายละเอียดยังเปิดได้ (บอกว่าส่วนรายร้านโหลดไม่ได้) ไม่ทำให้ทั้งหน้าพัง
        const got = await getCreditSellerStores(picked.company, picked.seller, data.from, data.rangeEnd).catch(() => null);
        storesFailed = got === null;
        storeRows = got ?? [];
      }
    }
  } catch (err) {
    errorMessage = isAdmin && err instanceof Error ? err.message : 'ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';
  }

  const rangeLabel = fromYM ? formatRange(fromYM, toYM) : '';
  const n = rangeMonths.length;
  const avgMonths = completeMonths(rangeMonths, latestDate);
  // เดือนที่ยังไม่จบ (ถ้ามี) อยู่ท้ายช่วง — ไม่นับในค่าเฉลี่ย / แท็บรายร้าน เมื่อมีเดือนที่จบแล้ว
  const partialYM = avgMonths.length < rangeMonths.length ? rangeMonths.find((m) => isPartialMonth(m, latestDate)) ?? null : null;
  const lastOpen = !!toYM && !!latestDate && isPartialMonth(toYM, latestDate) && toYM === latestDate.slice(0, 7);
  const partialNote = latestDate ? `ถึงวันที่ ${Number(latestDate.slice(8, 10))} · ยังไม่จบเดือน` : '';
  const keep = { from: fromYM, to: toYM, company: companyFilter };
  const picked = sellers.find((s) => s.key === sellerKey) ?? null;

  // ร้านของเซลล์ที่เลือก → 1 แถวต่อร้าน, ยอดรายเดือนเรียงตาม rangeMonths
  const stores: CreditStore[] = (() => {
    const map = new Map<string, CreditStore>();
    for (const r of storeRows) {
      const i = rangeMonths.indexOf(r.ym);
      if (i < 0) continue;
      let s = map.get(r.cardcode);
      if (!s) map.set(r.cardcode, (s = { cardcode: r.cardcode, name: r.name, giv: rangeMonths.map(() => 0), billsM: rangeMonths.map(() => 0), total: 0, active: 0, bills: 0 }));
      s.giv[i] += r.giv;
      s.billsM![i] += r.bills;
      s.bills = (s.bills ?? 0) + r.bills;
      s.total += r.giv;
    }
    for (const s of map.values()) s.active = s.giv.filter((v) => v > 0).length;
    return [...map.values()].sort((a, b) => b.total - a.total);
  })();

  return (
    <>
      <LoadingDone error={errorMessage} />
      <Hero
        crumb="แดชบอร์ด / ร้านค้าของเซลล์เครดิต"
        title="ร้านค้าของเซลล์เครดิต"
        subtitle={`${rangeLabel}${companyFilter !== 'all' ? ` · ${companyFilter}` : ' · SDO / PDC / DC'}`}
        chips={latestDate ? freshChips(latestDate, lastRefresh) : []}
      />
      <main className="container">
        <RangeFilter months={months} fromYM={fromYM} toYM={toYM} company={companyFilter} />
        {picked && <input type="hidden" name="seller" value={picked.key} form="filter-form" />}

        {errorMessage && <p className="empty">โหลดข้อมูลไม่สำเร็จ — ลองกด แสดงผล อีกครั้ง หรือแจ้งผู้ดูแลระบบ</p>}
        {!errorMessage && tooLong && <p className="note">เลือกช่วงได้ไม่เกิน {MAX_MONTHS} เดือน (ตอนนี้ {n} เดือน) — ปรับช่วงเดือนด้านบนแล้วกด แสดงผล</p>}
        {!errorMessage && !tooLong && !ready && (
          <p className="empty">{LOAD_FAIL}{isAdmin ? ' (admin: ฟังก์ชัน credit_summary ใน Supabase ไม่ตอบ / ไม่มี — supabase/seller_kpi.sql)' : ''}</p>
        )}

        {!errorMessage && !tooLong && ready && (
          <>
            {/* ── ตัวกรองเซลล์ / การ์ดสรุป / วงจรร้าน / ตารางรายเซลล์ (ทุกส่วนตามตัวกรองเดียวกัน)
                 key ตามตัวกรองด้านบน → เปลี่ยนช่วงเดือน / บริษัทแล้วตัวกรองในหน้าล้างเอง ไม่ค้างค่าเก่า ── */}
            <CreditSellers
              key={`${fromYM}|${toYM}|${companyFilter}`}
              sellers={sellers.map((s) => ({
                key: s.key, company: s.company, seller: s.seller, name: s.name, branch: s.branch, princ: s.princ,
                stores: s.stores, regular: s.regular, giv: s.giv, bills: s.bills,
                months: Object.fromEntries(s.months.map((m) => [m.ym, { stores: m.stores, bills: m.bills, giv: m.giv, repeat: m.repeatStores }])),
              }))}
              months={rangeMonths}
              avgMonths={avgMonths}
              partialYM={partialYM}
              openYM={lastOpen ? toYM : null}
              partialNote={partialNote}
              companies={companies}
              pickedKey={picked?.key ?? ''}
              hrefFor={Object.fromEntries(sellers.map((s) => [s.key, `?${new URLSearchParams({ ...keep, seller: s.key }).toString()}`]))}
              exportInfo={{
                rangeLabel: `${rangeLabel} (${formatDate(`${fromYM}-01`)} – ${formatDate(givTo)})`,
                company: companyFilter === 'all' ? 'ทั้งหมด (SDO / PDC / DC)' : companyFilter,
                overviewHref: `/dashboard/credit/export?${new URLSearchParams(keep).toString()}`,
                fileTag: `${fromYM}${toYM !== fromYM ? `_${toYM}` : ''}`,
              }}
              pickedStores={picked ? stores : undefined}
              rangeLabel={rangeLabel}
              dateText={`${formatDate(`${fromYM}-01`)} – ${formatDate(givTo)}`}
            />

            {/* ── เซลล์ที่เลือก: รายเดือน + รายร้าน (กล่องลอยกลางจอ) ── */}
            {picked && (
              <DetailModal
                key={picked.key}
                closeHref={`?${new URLSearchParams(keep).toString()}`}
                title={<>{picked.name || picked.seller} · ร้านที่ขายในแต่ละเดือน</>}
                sub={<>
                  <span className="dot" style={{ background: COMPANY_COLORS[picked.company] }} />{picked.company} · {picked.seller}{picked.branch ? ` · ${picked.branch}` : ''}{picked.princ ? ` · ${picked.princ}` : ''} ·
                  {' '}{rangeLabel} · {fmtInt(picked.stores)} ร้าน (ไม่ซ้ำ) · {fmtInt(picked.bills)} บิล · GIV {fmtInt(picked.giv)}
                </>}
              >

                <table className="rtable credit-month-table">
                  <thead>
                    <tr>
                      <th>เดือน</th>
                      <th className="r">
                        Active Store
                        <InfoTip title="Active Store"><span>จำนวนร้านที่ GIV สุทธิกับเซลล์คนนี้ในเดือนนั้น &gt; 0 (ซื้อกี่บิลก็นับ 1)</span></InfoTip>
                      </th>
                      <th className="r">
                        บิล
                        <InfoTip title="บิล"><span>จำนวนใบกำกับขาย ไม่นับใบลดหนี้</span></InfoTip>
                      </th>
                      <th className="r">
                        ซื้อต่อเนื่องจากเดือนก่อน
                        <InfoTip title="ซื้อต่อเนื่อง"><span>ร้านที่ซื้อเดือนนี้ และเดือนก่อนก็ซื้อกับเซลล์คนนี้</span></InfoTip>
                      </th>
                      <th className="r">
                        ใหม่ / กลับมาซื้อ
                        <InfoTip title="ใหม่ / กลับมาซื้อ"><span>Active Store − ซื้อต่อเนื่อง (เดือนก่อนไม่ได้ซื้อกับเซลล์คนนี้)</span></InfoTip>
                      </th>
                      <th className="r">
                        หายไป
                        <InfoTip title="หายไป" align="end"><span>Active Store เดือนก่อน − ซื้อต่อเนื่อง (เดือนก่อนซื้อ เดือนนี้ไม่ซื้อ) · เดือนแรกของช่วงไม่มีตัวเลขนี้</span></InfoTip>
                      </th>
                      <th className="r">
                        % ซื้อต่อเนื่อง
                        <InfoTip title="% ร้านซื้อต่อเนื่องจากเดือนก่อน" align="end"><span>ซื้อต่อเนื่อง ÷ Active Store · สี: {REPEAT_LEGEND}</span></InfoTip>
                      </th>
                      <th className="r">GIV</th>
                      <th className="r">
                        GIV ต่อร้านต่อเดือน
                        <InfoTip title="GIV ต่อร้านต่อเดือน" align="end"><span>GIV ของเดือน ÷ Active Store ของเดือนนั้น</span></InfoTip>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {rangeMonths.map((ym, i) => {
                      const m = picked.months.find((x) => x.ym === ym);
                      const prev = i > 0 ? picked.months.find((x) => x.ym === rangeMonths[i - 1]) : undefined;
                      const rate = m && m.stores ? (m.repeatStores / m.stores) * 100 : null;
                      const open = isPartialMonth(ym, latestDate) && ym === latestDate.slice(0, 7);
                      const gone = i === 0 ? null : open ? 'ยังไม่จบเดือน' : fmtInt((prev?.stores ?? 0) - (m?.repeatStores ?? 0));
                      return (
                        <tr key={ym}>
                          <td className="strong">{formatThaiMonth(ym)}{open && <span className="muted"> · {partialNote}</span>}</td>
                          <td data-label="Active Store" className="r strong">{m ? fmtInt(m.stores) : '–'}</td>
                          <td data-label="บิล" className="r strong">{m ? fmtInt(m.bills) : '–'}</td>
                          <td data-label="ซื้อต่อเนื่องจากเดือนก่อน" className="r">{m ? fmtInt(m.repeatStores) : '–'}</td>
                          <td data-label="ใหม่ / กลับมาซื้อ" className="r">{m ? fmtInt(m.stores - m.repeatStores) : '–'}</td>
                          <td data-label="หายไป" className="r">{gone == null ? '–' : open ? <span className="muted">{gone}</span> : gone}</td>
                          <td data-label="% ซื้อต่อเนื่อง" className="r">
                            {rate == null ? '–' : <span className={`sc-chip ${repeatChip(rate)}`}>{rate.toFixed(0)}%</span>}
                          </td>
                          <td data-label="GIV" className="r strong">{m ? fmtInt(m.giv) : '–'}</td>
                          <td data-label="GIV ต่อร้านต่อเดือน" className="r">{m && m.stores ? fmtInt(m.giv / m.stores) : '–'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <p className="legend-line">สี % ซื้อต่อเนื่อง: {REPEAT_LEGEND}</p>

                <h4 className="cg-title">รายร้าน · แต่ละช่อง = GIV และจำนวนบิลของเดือนนั้น (ยิ่งเข้มยอดยิ่งมาก) · ช่องว่าง = ไม่ซื้อ</h4>
                {storesFailed
                  ? <p className="empty">{LOAD_FAIL}</p>
                  : <CreditStoreGrid stores={stores} months={rangeMonths} doneCount={avgMonths.length} refOpen={!partialYM && lastOpen} />}
                {partialYM && <p className="legend-line">{monthAbbr(partialYM)} {partialNote}</p>}
              </DetailModal>
            )}
          </>
        )}
      </main>
    </>
  );
}
