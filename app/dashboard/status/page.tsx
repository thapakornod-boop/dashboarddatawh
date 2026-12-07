// สถานะระบบ (เฉพาะ admin): ความครบของข้อมูล / รอบอัปเดตอัตโนมัติ (pg_cron) / คำนวณย้อนหลัง
// ไม่ต้องเข้าไปเช็คใน Supabase เอง · ข้อมูล cron มาจาก RPC cron_status (supabase/security.sql)
// วันที่ทั้งหน้าเป็นปี ค.ศ. (D/M/YYYY) · สถานะเป็นคำไทย
import { redirect } from 'next/navigation';
import { addDays, getBackfillStatus, getCronStatus, getLastRefresh, getLatestDate, getManualRefresh, getSellerAuto, type CronJob, type ManualRefresh, type SellerAuto, type SellerUnmapped } from '@/app/lib/api';
import DataRefreshButton from '@/app/components/DataRefreshButton';
import { getTargets, sheetMonths, targetsInfo, type SheetWarning } from '@/app/lib/targets';
import { getBranchPrinc } from '@/app/lib/api';
import { blankGivRows, missingSellers, type BlankGivRow, type MissingSeller } from '@/app/lib/teamData';
import TeamRecon from '@/app/components/TeamRecon';
import { lastStangsSync, stangsInfo, type StangsSync } from '@/app/lib/stangs';
import StangsSyncButton from '@/app/components/StangsSyncButton';
import { requireEmployee } from '@/app/lib/session';
import { checkHealth, REQUIRED_JOBS, type Health } from '@/app/lib/health';
import { formatDate, formatRange, formatThaiMonth, todayBangkok } from '@/app/lib/period';
import { fmtInt } from '@/app/lib/format';
import { fmtDateTime, plainDates } from '@/app/lib/clock';
import { LoadingDone } from '@/app/components/Loading';
import RefreshButton from '@/app/components/RefreshButton';
import InfoTip from '@/app/components/InfoTip';
import { freshChips, Hero } from '../parts';

// ชื่องาน cron → คำอธิบายภาษาไทย
const JOB_LABEL: Record<string, string> = {
  'dashboard-refresh': 'ยอดขายรายเซลล์ (หน้าภาพรวม)',
  'kpi-refresh': 'ข้อมูลระดับร้าน (Scorecard)',
  'branch-refresh': 'ยอดรายสาขา / Princ / รายชื่อร้าน',
  'dashboard-backfill': 'คำนวณย้อนหลัง: ยอดรายเซลล์',
  'kpi-backfill': 'คำนวณย้อนหลัง: ข้อมูลระดับร้าน',
  'branch-backfill': 'คำนวณย้อนหลัง: รายสาขา',
  'seller-auto-add': 'เพิ่มรหัสเซลล์ใหม่ (PDC / DC) อัตโนมัติ',
  'manual-refresh': 'อัปเดตยอดขาย (กดจากหน้านี้ · งานชั่วคราว ลบตัวเองเมื่อเสร็จ)',
};
// สถานะของ pg_cron → คำไทย
const RUN_STATUS: Record<string, { text: string; tone: 'up' | 'mid' | 'down' }> = {
  succeeded: { text: 'สำเร็จ', tone: 'up' },
  failed: { text: 'ไม่สำเร็จ', tone: 'down' },
  running: { text: 'กำลังทำงาน', tone: 'mid' },
  starting: { text: 'กำลังเริ่ม', tone: 'mid' },
  connecting: { text: 'กำลังเริ่ม', tone: 'mid' },
  sending: { text: 'กำลังเริ่ม', tone: 'mid' },
};
const BACKFILL_LABEL: Record<string, string> = { dashboard: 'ยอดรายเซลล์', kpi: 'ข้อมูลระดับร้าน', branch: 'รายสาขา / Princ' };

// "30 23,5,10 * * *" (UTC) → "06:30 / 12:30 / 17:30" (เวลาไทย)
function scheduleText(s: string) {
  if (s.trim() === '* * * * *') return 'ทุกนาที (ชั่วคราว)';
  const [min, hour] = s.split(/\s+/);
  if (!/^\d+$/.test(min) || !/^[\d,]+$/.test(hour)) return s;
  return hour.split(',').map((h) => `${String((Number(h) + 7) % 24).padStart(2, '0')}:${min.padStart(2, '0')}`).sort().join(' / ');
}
const nowMs = () => Date.now();

// เหตุที่ระบบยังไม่เพิ่มรหัสเซลล์ให้เอง
function pendingReason(r: SellerUnmapped) {
  if (r.can_add) return null;
  if (!r.principals) return 'หา Princ ไม่ได้';
  if (r.giv < 1000) return 'ยอด 45 วันต่ำกว่า 1,000 บาท';
  return 'ต้องตรวจเอง';
}

// ตรวจชีต BEST ของเดือนล่าสุดที่ชีตมี (ย้ายมาจากหน้ายอดขายรายทีม — ผู้ใช้ทั่วไปไม่ต้องเห็น)
async function sheetCheck(latestDate: string): Promise<{ ym: string; warnings: SheetWarning[]; missing: MissingSeller[]; blanks: BlankGivRow[] } | null> {
  const months = await sheetMonths();
  const ym = months[months.length - 1];
  if (!ym) return null;
  const [y, m] = ym.split('-').map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  const end = latestDate < monthEnd ? addDays(latestDate, 1) : monthEnd;
  const [t, sales] = await Promise.all([getTargets(ym, ym), getBranchPrinc(`${ym}-01`, end)]);
  return {
    ym, warnings: t.warnings,
    missing: sales ? missingSellers(t.rows, sales) : [],
    blanks: sales ? blankGivRows(t.rows, sales) : [],
  };
}

export default async function StatusPage() {
  const me = await requireEmployee();
  if (me.role !== 'admin') redirect('/dashboard');

  let errorMessage: string | null = null;
  let health: Health | null = null;
  let jobs: CronJob[] | null = null;
  let backfill: { name: string; next_month: string }[] | null = null;
  let sellerAuto: { recent: SellerAuto[]; pending: SellerUnmapped[] } | null = null;
  let manual: ManualRefresh | null = null;
  let lastRefresh: string | null = null;
  let check: Awaited<ReturnType<typeof sheetCheck>> = null;
  let checkErr = '';
  // อ่านชีตไม่ได้ไม่ให้หน้าล้ม — เก็บข้อความ error ไว้แสดง
  const settle = <T,>(p: Promise<T>) => p.then((v) => ({ v, e: '' }), (e: unknown) => ({ v: null, e: e instanceof Error ? e.message : String(e) }));
  let tRes: { v: Awaited<ReturnType<typeof targetsInfo>> | null; e: string } = { v: null, e: '' };
  let sRes: { v: Awaited<ReturnType<typeof stangsInfo>> | null; e: string } = { v: null, e: '' };
  let dbRes: { v: StangsSync | null; e: string } = { v: null, e: '' };
  try {
    const latest = await getLatestDate();
    [health, jobs, backfill, sellerAuto, manual, tRes, sRes, dbRes, lastRefresh] = await Promise.all([
      checkHealth(latest), getCronStatus(), getBackfillStatus(), getSellerAuto().catch(() => null), getManualRefresh().catch(() => null),
      settle(targetsInfo()), settle(stangsInfo()), settle(lastStangsSync()), getLastRefresh(),
    ]);
    try { check = await sheetCheck(latest); } catch (err) { checkErr = err instanceof Error ? err.message : String(err); }
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด';
  }
  const checkedAt = nowMs();
  const tInfo = tRes.v, tErr = tRes.e, sInfo = sRes.v, sErr = sRes.e, sync = dbRes.v, syncErr = dbRes.e;
  const failing = (jobs ?? []).filter((j) => j.last_status === 'failed' || j.fails_24h > 0);
  const missingJobs = jobs ? REQUIRED_JOBS.filter((r) => !jobs!.some((j) => j.jobname === r.name)) : [];
  const willAdd = (sellerAuto?.pending ?? []).filter((r) => r.can_add).length;

  return (
    <>
      <LoadingDone error={errorMessage} />
      <Hero crumb="แดชบอร์ด / สถานะระบบ" title="สถานะระบบ" subtitle="ความครบของข้อมูล · รอบอัปเดตอัตโนมัติ · คำนวณย้อนหลัง"
        chips={health ? freshChips(health.latestDate, lastRefresh) : []} />
      <main className="container">
        {/* หน้านี้คือหน้าสถานะระบบเอง → แถบเตือนไม่ต้องมีลิงก์ / ไม่ต้องบอกให้แจ้งผู้ดูแล */}
        {health && (health.issues.length
          ? (
            <div className={`health ${health.issues.some((i) => i.level === 'bad') ? 'bad' : 'warn'}`} role="status">
              <b>{health.issues.some((i) => i.level === 'bad') ? 'ตัวเลขอาจยังไม่อัปเดตล่าสุด' : 'ตรวจพบความผิดปกติของข้อมูล'}</b>
              <ul>{health.issues.map((i) => <li key={i.text}>{i.text}</li>)}</ul>
            </div>
          )
          : <div className="health ok" role="status"><b>✅ ข้อมูลปกติ</b> ยอดขายถึง {formatDate(health.latestDate < addDays(todayBangkok(), -1) ? health.latestDate : addDays(todayBangkok(), -1))} · ทุกบริษัทมีข้อมูลขายเข้าตามปกติ และรอบอัปเดตอัตโนมัติทำงานปกติ</div>)}

        {/* ── ตรวจชีต BEST (เดือนล่าสุดที่ชีตมี) ── */}
        {check && (
          <TeamRecon recon={[]} missing={check.missing} blanks={check.blanks} warnings={check.warnings}
            sheetUpdated="" sysFrom="" sysTo="" lastRefresh={lastRefresh} noSheetText="" multiMonth={false} />
        )}
        {check && <p className="muted" style={{ marginTop: -8 }}>ตรวจชีต BEST เดือน {formatThaiMonth(check.ym)} (เดือนล่าสุดที่ชีตมี)</p>}
        {checkErr && <div className="health warn" role="status"><b>ตรวจชีต BEST ไม่สำเร็จ</b> {checkErr}</div>}

        {/* ── อัปเดตยอดขายทันที (ไม่ต้องรอรอบ 06:30 / 12:30 / 17:30) ── */}
        <section className="card">
          <h3 className="card-title">อัปเดตยอดขายตอนนี้</h3>
          <p className="card-sub">
            หลังบ้านโหลดยอดใหม่เข้าระบบแล้ว กดปุ่มนี้ให้หน้าเว็บคำนวณใหม่ทันที (ต้นเดือนก่อน → วันนี้ · ยอดรายเซลล์ / ระดับร้าน / รายสาขา + เพิ่มรหัสเซลล์ใหม่)
            · ใช้เวลาราว 1–4 นาที เสร็จแล้วหน้าเว็บอัปเดตเอง
          </p>
          <DataRefreshButton initial={manual} checkedAt={checkedAt} />
        </section>

        {/* ── ข้อมูลจาก Google Sheet: อ่านทุกแถว (ไม่สน filter) · กดดึงใหม่ได้ทันที ── */}
        <section className="card">
          <header className="card-head">
            <div>
              <h3 className="card-title">ข้อมูลจาก Google Sheet</h3>
              <p className="card-sub">
                Target / BE: หน้าเว็บอ่านชีตใหม่เองทุก 5 นาที ·
                STANGS: บันทึกจากชีตเก็บไว้ อัตโนมัติเมื่อมีคนเปิดหน้า STANGS และครั้งล่าสุดเกิน 1 ชม. หรือครั้งแรกหลัง 06:30 และหลัง 07:00 ของทุกวัน (หรือกดปุ่ม) ·
                แต่ละครั้งแทนที่เฉพาะวันที่ที่มีในชีต วันที่ต้องอยู่ภายใน 60 วันจากวันนี้ — ถ้าชีตมีวันที่ผิดจะไม่บันทึกและไม่ลบข้อมูลเดิม ·
                อ่านทุกแถวแม้มีคนเปิด filter ค้างไว้
              </p>
            </div>
            <div className="st-actions">
              <RefreshButton className="btn btn-primary" label="↻ อ่าน Target / BE จากชีตใหม่" />
              <StangsSyncButton where="status" />
            </div>
          </header>
          <table className="rtable status-table">
            <thead>
              <tr><th>ชีต</th><th>อ่านล่าสุด</th><th>ข้อมูลที่อ่านได้</th><th>สถานะ</th></tr>
            </thead>
            <tbody>
              <tr>
                <td><b>BEST - Estimate</b><span className="muted st-job"> Target / BE / ทีม / Channel</span></td>
                <td data-label="อ่านล่าสุด">{tInfo ? fmtDateTime(new Date(tInfo.loadedAt).toISOString()) : '–'}</td>
                <td data-label="ข้อมูลที่อ่านได้">
                  {tInfo ? <>{fmtInt(tInfo.rows)} แถว · {tInfo.months.length} เดือน{tInfo.months.length ? ` (${formatRange(tInfo.months[0], tInfo.months[tInfo.months.length - 1])})` : ''}{tInfo.updatedAt ? ` · ชีตอัปเดต ${tInfo.updatedAt}` : ''}</> : '–'}
                </td>
                <td data-label="สถานะ">{tInfo ? <span className="sc-chip up">ปกติ</span> : <><span className="sc-chip down">อ่านไม่ได้</span><span className="st-err">{tErr}</span></>}</td>
              </tr>
              <tr>
                <td><b>STANGS (ในชีต)</b><span className="muted st-job"> Seller / Visit (แผน) / Compliance (เข้าพบ)</span></td>
                <td data-label="อ่านล่าสุด">{sInfo ? fmtDateTime(new Date(sInfo.loadedAt).toISOString()) : '–'}</td>
                <td data-label="ข้อมูลที่อ่านได้">
                  {sInfo ? <>
                    เซลล์ {fmtInt(sInfo.sellers)} คน · แผน {fmtInt(sInfo.planRows)} ร้าน ({fmtInt(sInfo.planSellers)} คน) · เข้าพบ {fmtInt(sInfo.visits)} ครั้ง ·
                    วันที่ {sInfo.firstDate ? formatDate(sInfo.firstDate) : '–'} – {sInfo.lastDate ? formatDate(sInfo.lastDate) : '–'} · เข้าพบล่าสุด {sInfo.latest ? formatDate(sInfo.latest) : '–'}
                    {sInfo.bad > 0 && <span className="st-err">วันที่ผิด {fmtInt(sInfo.bad)} แถว เช่น {sInfo.badSample.join(' · ')}</span>}
                    {sInfo.missing.length > 0 && <span className="st-err">หาคอลัมน์ไม่เจอ: {sInfo.missing.join(', ')}</span>}
                  </> : '–'}
                </td>
                <td data-label="สถานะ">
                  {!sInfo ? <><span className="sc-chip down">อ่านไม่ได้</span><span className="st-err">{sErr}</span></>
                    : sInfo.missing.length || sInfo.bad ? <span className="sc-chip down">ต้องแก้ชีตก่อน (ยังไม่บันทึก)</span>
                    : sInfo.planSellers < sInfo.sellers ? <span className="sc-chip mid">แผนมีแค่ {sInfo.planSellers} จาก {sInfo.sellers} คน</span>
                    : <span className="sc-chip up">ปกติ</span>}
                </td>
              </tr>
              <tr>
                <td><b>STANGS ที่บันทึกไว้</b><span className="muted st-job"> ข้อมูลที่หน้า STANGS KPI ใช้</span></td>
                <td data-label="บันทึกล่าสุด">{sync ? fmtDateTime(sync.at) : '–'}</td>
                <td data-label="ข้อมูลที่บันทึก">
                  {syncErr ? 'ยังไม่ได้รัน supabase/stangs.sql ในฐานข้อมูล'
                    : !sync ? 'ยังไม่เคยบันทึก'
                    : sync.ok ? <>{plainDates(sync.message)} · เซลล์ {fmtInt(sync.sellers ?? 0)} คน · แผน {fmtInt(sync.plan_rows ?? 0)} ร้าน · เข้าพบ {fmtInt(sync.visits ?? 0)} ครั้ง</>
                    : <span className="st-err">{plainDates(sync.message)}</span>}
                </td>
                <td data-label="สถานะ">
                  {syncErr ? <span className="sc-chip mid">รอรัน SQL</span>
                    : !sync ? <span className="sc-chip mid">ยังไม่เคยบันทึก</span>
                    : sync.ok ? <span className="sc-chip up">บันทึกแล้ว</span>
                    : <span className="sc-chip down">ไม่สำเร็จ (ข้อมูลเดิมยังอยู่)</span>}
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* ── ความครบของข้อมูลรายบริษัท ── */}
        {health && (
          <section className="card">
            <header className="card-head">
              <div>
                <h3 className="card-title">ความครบของข้อมูล (จำนวนบรรทัดขาย)</h3>
                <p className="card-sub">
                  เตือนเมื่อบริษัทไหนไม่มีข้อมูลขายเข้าเลย 2 วันติดกัน (ไม่นับวันนี้ / วันที่ 1–3 ของเดือน / หยุดยาว) ·
                  ยอด 7 วันเทียบ 4 สัปดาห์ก่อนแสดงไว้ดูประกอบ — ช่วงปิดเดือน PDC / DC ต่ำกว่าปกติเป็นเรื่องปกติ
                </p>
              </div>
              <RefreshButton label="↻ ตรวจใหม่" />
            </header>
            <table className="rtable status-table">
              <thead>
                <tr>
                  <th>บริษัท</th>
                  <th>สถานะ<InfoTip title="สถานะ">แดงเมื่อบริษัทนั้นไม่มีบรรทัดขายเข้าเลยติดกัน 2 วันที่จบแล้วขึ้นไป · ไม่นับวันนี้ วันที่ 1–3 ของเดือน และช่วงปีใหม่ / สงกรานต์ / 1–3 พ.ค.</InfoTip></th>
                  <th className="r">บรรทัดเมื่อวาน ({formatDate(health.checkDay)})<InfoTip title="บรรทัดเมื่อวาน">จำนวนบรรทัดสินค้าในบิลขายและใบลดหนี้ ของวันที่ {formatDate(health.checkDay)} (เฉพาะเซลล์ที่นับยอด)</InfoTip></th>
                  <th className="r">บรรทัด 7 วันล่าสุด<InfoTip title="บรรทัด 7 วันล่าสุด">รวมบรรทัดขาย 7 วันล่าสุดที่จบแล้ว ({formatDate(addDays(health.checkDay, -6))} – {formatDate(health.checkDay)})</InfoTip></th>
                  <th className="r">เฉลี่ยต่อสัปดาห์ ของ 4 สัปดาห์ก่อนหน้า<InfoTip title="เฉลี่ยต่อสัปดาห์" align="end">รวมบรรทัดขาย 28 วันก่อนช่วง 7 วันล่าสุด ÷ 4</InfoTip></th>
                  <th className="r">7 วันล่าสุด ÷ เฉลี่ย 4 สัปดาห์ก่อน (%)<InfoTip title="7 วันล่าสุด ÷ เฉลี่ย 4 สัปดาห์ก่อน" align="end">บรรทัด 7 วันล่าสุด ÷ เฉลี่ยต่อสัปดาห์ของ 4 สัปดาห์ก่อนหน้า × 100 · 100% = เท่าปกติ · ไม่ใช้เตือน (ช่วงปิดเดือนต่ำได้ตามปกติ)</InfoTip></th>
                  <th className="r">GIV 7 วันล่าสุด<InfoTip title="GIV 7 วันล่าสุด" align="end">ยอดก่อนหักส่วนลด 7 วันล่าสุด หักใบลดหนี้แล้ว (เฉพาะเซลล์ที่นับยอด)</InfoTip></th>
                </tr>
              </thead>
              <tbody>
                {health.weekly.map((w) => (
                  <tr key={w.company}>
                    <td className="strong">{w.company}</td>
                    <td data-label="สถานะ">
                      {w.streak >= 2
                        ? <span className="sc-chip down">ไม่มีข้อมูล {w.streak} วัน</span>
                        : <span className="sc-chip up">ข้อมูลเข้าปกติ</span>}
                    </td>
                    <td data-label="บรรทัดเมื่อวาน" className="r">{fmtInt(w.lastDay)}</td>
                    <td data-label="บรรทัด 7 วันล่าสุด" className="r strong">{fmtInt(w.last7)}</td>
                    <td data-label="เฉลี่ยต่อสัปดาห์ (4 สัปดาห์ก่อน)" className="r">{fmtInt(w.avgWeek)}</td>
                    <td data-label="7 วัน ÷ เฉลี่ย (%)" className="r muted">{w.ratio === null ? '–' : `${w.ratio.toFixed(0)}%`}</td>
                    <td data-label="GIV 7 วันล่าสุด" className="r muted">{fmtInt(w.giv7)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {/* ── รอบอัปเดตอัตโนมัติ ── */}
        <section className="card">
          <header className="card-head">
            <div>
              <h3 className="card-title">รอบอัปเดตอัตโนมัติ (pg_cron)</h3>
              <p className="card-sub">
                {!jobs ? 'ยังอ่านสถานะไม่ได้' : failing.length ? `⚠ มี ${failing.length} งานที่ไม่สำเร็จใน 24 ชม.` : 'ทุกงานทำงานปกติ'}
                {missingJobs.length > 0 && ` · ⚠ ไม่พบงาน ${missingJobs.map((r) => r.name).join(', ')}`} · เวลาไทย
              </p>
            </div>
          </header>
          {!jobs ? (
            <p className="empty">ยังอ่านสถานะรอบอัปเดตไม่ได้ — ต้องรัน supabase/security.sql ในฐานข้อมูลก่อน</p>
          ) : (
            <table className="rtable status-table">
              <thead>
                <tr>
                  <th>งาน</th>
                  <th>รอบเวลา<InfoTip title="รอบเวลา">เวลาไทยที่งานเริ่มทำงานทุกวัน</InfoTip></th>
                  <th>รอบล่าสุด<InfoTip title="รอบล่าสุด">ผลของการทำงานครั้งล่าสุด และเวลาที่เริ่ม</InfoTip></th>
                  <th>สำเร็จล่าสุด<InfoTip title="สำเร็จล่าสุด" align="end">เวลาที่ทำงานสำเร็จครั้งล่าสุด · งานยอดขายเกิน 14 ชม. ไม่สำเร็จ = ขึ้นแถบเตือนทุกหน้า</InfoTip></th>
                  <th className="r">ไม่สำเร็จใน 24 ชม.<InfoTip title="ไม่สำเร็จใน 24 ชม." align="end">จำนวนครั้งที่ทำงานไม่สำเร็จใน 24 ชั่วโมงล่าสุด</InfoTip></th>
                </tr>
              </thead>
              <tbody>
                {missingJobs.map((r) => (
                  <tr key={r.name} className="st-fail">
                    <td><b>{JOB_LABEL[r.name] ?? r.label}</b><span className="muted st-job"> {r.name}</span></td>
                    <td data-label="รอบเวลา">–</td>
                    <td data-label="รอบล่าสุด"><span className="sc-chip down">ไม่พบงานนี้</span></td>
                    <td data-label="สำเร็จล่าสุด">–</td>
                    <td data-label="ไม่สำเร็จใน 24 ชม." className="r">–</td>
                  </tr>
                ))}
                {jobs.map((j) => {
                  const st = j.last_status ? RUN_STATUS[j.last_status] ?? { text: j.last_status, tone: 'mid' as const } : null;
                  return (
                    <tr key={j.jobname} className={j.last_status === 'failed' ? 'st-fail' : ''}>
                      <td>
                        <b>{JOB_LABEL[j.jobname] ?? j.jobname}</b>
                        <span className="muted st-job"> {j.jobname}{j.active ? '' : ' · ปิดอยู่'}</span>
                        {j.last_status === 'failed' && j.last_message && <span className="st-err">{j.last_message}</span>}
                      </td>
                      <td data-label="รอบเวลา">{scheduleText(j.schedule)}</td>
                      <td data-label="รอบล่าสุด">
                        <span className={`sc-chip ${st?.tone ?? 'mid'}`}>{st?.text ?? 'ยังไม่เคยทำงาน'}</span>{' '}
                        <span className="muted">{fmtDateTime(j.last_start)}</span>
                      </td>
                      <td data-label="สำเร็จล่าสุด">{fmtDateTime(j.last_ok)}</td>
                      <td data-label="ไม่สำเร็จใน 24 ชม." className="r">{j.fails_24h ? <b className="growth-down">{j.fails_24h}</b> : '0'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </section>

        {/* ── รหัสเซลล์ใหม่ (PDC / DC): เพิ่มอัตโนมัติ + ที่ยังเพิ่มเองไม่ได้ ── */}
        <section className="card">
          <header className="card-head">
            <div>
              <h3 className="card-title">รหัสเซลล์ใหม่ (PDC / DC)</h3>
              <p className="card-sub">
                PDC / DC นับยอดเฉพาะเซลล์ที่อยู่ในตารางจับคู่เซลล์ → Princ (seller_principal) · ระบบเพิ่มรหัสใหม่ให้เองทุกรอบอัปเดต (06:45 / 12:45 / 17:45)
                เมื่อมียอดใน 45 วัน ≥ 1,000 บาท · Princ ดูจากหัวรหัสสินค้าที่ขาย · ไม่นับรหัสระบบ ADMIN / ADS / GSM / -No Sales Employee-
              </p>
            </div>
          </header>
          {!sellerAuto ? (
            <p className="empty">ยังอ่านข้อมูลส่วนนี้ไม่ได้ — ต้องรัน supabase/seller_auto.sql ในฐานข้อมูลก่อน</p>
          ) : (
            <>
              <h4 className="cg-title">เพิ่มอัตโนมัติล่าสุด</h4>
              {sellerAuto.recent.length === 0 ? <p className="muted">ยังไม่มีรหัสใหม่ที่ระบบเพิ่มให้</p> : (
                <table className="rtable status-table">
                  <thead><tr><th>เพิ่มเมื่อ</th><th>บริษัท</th><th>เซลล์</th><th>สาขา</th><th>Princ</th><th className="r">GIV ช่วงที่ตรวจ</th><th>ขายครั้งแรก – ล่าสุด</th></tr></thead>
                  <tbody>
                    {sellerAuto.recent.map((r) => (
                      <tr key={`${r.company_code}|${r.seller}|${r.added_at}`}>
                        <td>{fmtDateTime(r.added_at)}</td>
                        <td data-label="บริษัท" className="strong">{r.company_code}</td>
                        <td data-label="เซลล์"><span className="code">{r.seller}</span></td>
                        <td data-label="สาขา">{r.branch ?? '–'}</td>
                        <td data-label="Princ">{r.principals}</td>
                        <td data-label="GIV" className="r">{fmtInt(r.giv)}</td>
                        <td data-label="ขายครั้งแรก – ล่าสุด" className="muted">{r.first_d ? formatDate(r.first_d) : '–'} – {r.last_d ? formatDate(r.last_d) : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {sellerAuto.pending.length > 0 && (
                <>
                  <h4 className="cg-title">
                    ยังไม่ได้อยู่ในตารางจับคู่ (45 วันล่าสุด)
                    {willAdd > 0 ? ` — ${willAdd} รหัสจะเพิ่มอัตโนมัติรอบหน้า ที่เหลือถ้าเป็นเซลล์จริงให้เพิ่มเอง` : ' — ถ้าเป็นเซลล์จริงให้เพิ่มเอง'}
                  </h4>
                  <table className="rtable status-table">
                    <thead><tr><th>บริษัท</th><th>เซลล์</th><th>สาขา</th><th>Princ ที่เดาได้</th><th className="r">GIV 45 วัน</th><th>ขายล่าสุด</th><th>สถานะ</th></tr></thead>
                    <tbody>
                      {[...sellerAuto.pending].sort((a, b) => Number(a.can_add) - Number(b.can_add)).map((r) => {
                        const why = pendingReason(r);
                        return (
                          <tr key={`${r.company_code}|${r.seller}`}>
                            <td className="strong">{r.company_code}</td>
                            <td data-label="เซลล์"><span className="code">{r.seller}</span></td>
                            <td data-label="สาขา">{r.branch ?? '–'}</td>
                            <td data-label="Princ">{r.principals ?? '–'}</td>
                            <td data-label="GIV 45 วัน" className="r">{fmtInt(r.giv)}</td>
                            <td data-label="ขายล่าสุด" className="muted">{formatDate(r.last_d)}</td>
                            <td data-label="สถานะ">
                              {why ? <span className="sc-chip mid">ต้องเพิ่มเอง · {why}</span> : <span className="sc-chip up">จะเพิ่มอัตโนมัติรอบหน้า</span>}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </>
          )}
        </section>

        {/* ── คำนวณย้อนหลัง ── */}
        {backfill && (
          <section className="card">
            <h3 className="card-title">คำนวณย้อนหลัง</h3>
            <p className="card-sub">เดือนที่กำลังคำนวณอยู่ — ย้อนถึงต้นข้อมูลแล้ว = เสร็จ</p>
            <ul className="st-backfill">
              {backfill.map((b) => {
                const done = !jobs?.some((j) => j.jobname === `${b.name}-backfill` && j.active);
                return (
                  <li key={b.name}>
                    <span>{BACKFILL_LABEL[b.name] ?? b.name}</span>
                    <span className={`sc-chip ${done ? 'up' : 'mid'}`}>{done ? 'เสร็จแล้ว' : `กำลังคำนวณย้อนหลัง · อยู่ที่ ${formatThaiMonth(b.next_month.slice(0, 7))}`}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
