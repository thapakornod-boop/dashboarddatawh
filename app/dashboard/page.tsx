import {
  getLG014Summary,
  getLatestDate,
  getAvailableMonths,
  getLastRefresh,
  monthToRange,
  shiftYears,
  addDays,
  getBranchPrinc,
  getSellerKpi,
  BranchPrincRow,
  SellerKpi,
  LG014SellerRow,
} from '@/app/lib/api';
import { getTargets, preloadTargets, TargetRow } from '@/app/lib/targets';
import { timeGone, TimeGone } from '@/app/lib/workdays';
import { lastYear, loadScorecard, Scorecard, MAX_RANGE_MONTHS } from '@/app/lib/scorecard';
import { BranchSales, type BranchTarget } from '@/app/components/BranchSales';
import ScorecardView, { type ScBranch, type TypeStat } from '@/app/components/Scorecard';
import { SELLER_TYPES, sellerTypeOf, type SellerType } from '@/app/lib/sellerType';
import {
  COMPANY_COLORS, PACE_LEGEND, fmtInt, fmtNum, fmtPct, paceColor, pctOf,
} from '@/app/lib/format';
import { PaceBar } from '@/app/components/ui';
import { LoadingDone } from '@/app/components/Loading';
import { requireEmployee } from '@/app/lib/session';
import CompanyShare, { CompanyPrincRow, type SellerTarget } from '@/app/components/CompanyShare';
import {
  COMPANY_ORDER, companyFromParams, currentYMBangkok, formatDate, formatRange, formatThaiMonth, isPartialMonth, monthAbbr,
  monthCloseNote, normalizeCompany, periodLabel, rangeFromParams, shiftYM, showBeFor,
} from '@/app/lib/period';
import { EarlyMonthNote, freshChips, HealthBanner, Hero, RangeFilter } from './parts';
import SectionNav from '@/app/components/SectionNav';
import { checkHealth, type HealthIssue } from '@/app/lib/health';
import InfoTip from '@/app/components/InfoTip';
import PaceLegend from '@/app/components/PaceLegend';
import OverviewTrend, { type TrendPoint } from '@/app/components/OverviewTrend';
import OverviewExport, { type ExportSheet } from '@/app/components/OverviewExport';
import SectionBoundary, { SectionFail } from '@/app/components/SectionBoundary';
import { rank as branchRank } from '@/app/lib/branchOrder';
import { TIP } from '@/app/lib/overviewTips';

function sumGIVNIV(rows: LG014SellerRow[]) {
  return rows.reduce(
    (acc, r) => { acc.GIV += r.GIV ?? 0; acc.NIV += r.NIV ?? 0; return acc; },
    { GIV: 0, NIV: 0 }
  );
}

function sumTargets(rows: TargetRow[]) {
  return rows.reduce(
    (acc, r) => { acc.target += r.target; acc.be += r.be; return acc; },
    { target: 0, be: 0 }
  );
}

// รวมยอดหลายเดือนเป็นรายเซลล์ (key = บริษัท + รหัสเซลล์)
function mergeSellers(blocks: LG014SellerRow[][]): LG014SellerRow[] {
  const map = new Map<string, LG014SellerRow>();
  for (const rows of blocks) {
    for (const r of rows) {
      const key = `${r.Company}|${r.Seller}`;
      const cur = map.get(key);
      if (cur) { cur.GIV += r.GIV; cur.NIV += r.NIV; }
      else map.set(key, { ...r });
    }
  }
  return Array.from(map.values());
}

type GivNiv = { GIV: number; NIV: number };
type PeriodStat = {
  label: string; range: string; prevRange: string; n: number;
  cur: GivNiv; prev: GivNiv; hasPrev: boolean;
  target: number; be: number; tg: TimeGone; targetComplete: boolean;
};
type CompanyStat = { company: string; cur: GivNiv; prev: GivNiv; target: number; be: number; sellers: number };

// ── ไอคอน KPI ──
function Svg({ children }: { children: React.ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}
const IconClock = () => <Svg><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></Svg>;
const IconTarget = () => <Svg><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1" /></Svg>;
const IconTrend = () => <Svg><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></Svg>;

// ฐานปีก่อนของช่วงที่เลือก: full = ยอดเดือนเดียวกันของปีก่อน "ทั้งเดือน" (เทียบแบบเดียวกับ Target)
//   hasPrev = มียอดปีก่อนอย่างน้อยบางเดือน · ok = ทุกเดือนในช่วงมียอดปีก่อน (ไม่ครบไม่คิด % กัน % สูงเกินจริง)
type BaseStat = { full: GivNiv; fullLabel: string; hasPrev: boolean; ok: boolean };

// "ม.ค. – พ.ย. 2025 (11 เดือน)" ถ้าเดือนติดกัน ไม่งั้นแสดงรายชื่อ (ยาวเกินตัดท้าย)
function monthsText(ms: string[], all: string[]) {
  if (ms.length <= 2) return ms.map(formatThaiMonth).join(', ');
  const idx = ms.map((m) => all.indexOf(m));
  const together = idx.every((v, i) => i === 0 || v === idx[i - 1] + 1);
  if (together) return `${formatRange(ms[0], ms[ms.length - 1])} (${ms.length} เดือน)`;
  return `${ms.slice(0, 3).map(formatThaiMonth).join(', ')}${ms.length > 3 ? ` และอีก ${ms.length - 3} เดือน` : ''}`;
}

/// ── KPI แถวบน: Target → ปีก่อน → Time gone · ตัวเลขยอด / เป้าตัวใหญ่ ให้เห็นชัดว่าเทียบอะไรกับอะไร ──
function PaceStrip({ tg, giv, target, targetOk, targetNote, base, baseNote, perLabel, nMonths }: {
  tg: TimeGone; giv: number; target: number; targetOk: boolean; targetNote: string | null;
  base: BaseStat; baseNote: string | null; perLabel: string; nMonths: number;
}) {
  const achieved = targetOk ? pctOf(giv, target) : null;
  // ปีก่อน = ยอด "ทั้งเดือน" (เหมือน Target) → สีเทียบ Time gone
  const vsBase = base.ok ? pctOf(giv, base.full.GIV) : null;
  const asOf = `${Number(tg.asOf.slice(8, 10))} ${monthAbbr(tg.asOf.slice(0, 7))}`;
  return (
    <section className="card kpis kpis-3">
      <div className="kpi">
        <span className="kpi-top"><span className="kpi-ic"><IconTarget /></span><span className="eyebrow">GIV เทียบ Target</span><InfoTip title="GIV เทียบ Target">{TIP.vsTarget}</InfoTip></span>
        <div className="kpi-pair">
          <span><small>ยอดทำได้ · {perLabel}</small><b>{fmtInt(giv)}</b></span>
          <span><small>{nMonths > 1 ? `Target รวม ${nMonths} เดือน` : 'Target ทั้งเดือน'}</small><b className="kpi-goal">{target ? fmtInt(target) : '–'}</b></span>
        </div>
        <span className="kpi-pct">
          <b style={{ color: paceColor(achieved, tg.pct) }}>{fmtPct(achieved)}</b>
          <PaceBar pct={achieved} timeGonePct={tg.pct} size="sm" />
        </span>
        {targetNote && <span className="kpi-cap ov-warn">{targetNote}</span>}
      </div>
      <div className="kpi">
        <span className="kpi-top"><span className="kpi-ic"><IconTrend /></span><span className="eyebrow">GIV เทียบปีก่อน (ทั้งเดือน)</span><InfoTip title="GIV เทียบปีก่อน (ทั้งเดือน)">{TIP.base}</InfoTip></span>
        <div className="kpi-pair">
          <span><small>ยอดทำได้ · {perLabel}</small><b>{fmtInt(giv)}</b></span>
          <span><small>ปีก่อน (ทั้งเดือน)</small><b className="kpi-goal">{base.hasPrev ? fmtInt(base.full.GIV) : '–'}</b></span>
        </div>
        <span className="kpi-pct">
          <b style={{ color: paceColor(vsBase, tg.pct) }}>{fmtPct(vsBase)}</b>
          <PaceBar pct={vsBase} timeGonePct={tg.pct} size="sm" />
        </span>
        <span className="kpi-cap">ปีก่อน = {base.fullLabel}</span>
        {baseNote && <span className="kpi-cap ov-warn">{baseNote}</span>}
      </div>
      <div className="kpi">
        <span className="kpi-top"><span className="kpi-ic"><IconClock /></span><span className="eyebrow">Time gone</span><InfoTip title="Time gone" align="end">{TIP.timeGone}</InfoTip></span>
        <div className="kpi-pair">
          <span><small>วันทำงานที่ผ่านไป</small><b>{tg.elapsed} วัน</b></span>
          <span><small>{nMonths > 1 ? 'วันทำงานทั้งช่วง' : 'วันทำงานทั้งเดือน'}</small><b className="kpi-goal">{tg.total} วัน</b></span>
        </div>
        <span className="kpi-pct">
          <b>{tg.pct.toFixed(1)}%</b>
          <span className="bar bar-sm"><span className="bar-fill" style={{ width: `${Math.min(tg.pct, 100)}%`, background: 'var(--primary)' }} /></span>
        </span>
        <span className="kpi-cap">
          {tg.pct >= 100 ? 'ช่วงนี้จบแล้ว Time gone = 100%' : `วันทำงาน = จันทร์–เสาร์ วันที่ 3–28 (ปิดยอดวันที่ 28) · นับถึงเมื่อวาน (${asOf})`}
        </span>
      </div>
    </section>
  );
}

// ── ตัวเลขที่ผู้บริหารถามบ่อย (เลือกเดือนปัจจุบันเดือนเดียว และมี Target): ยังขาดเป้า · ต้องขายวันละ · คาดการณ์ปิดเดือน ──
function ExecStrip({ tg, giv, target, be, showBe }: { tg: TimeGone; giv: number; target: number; be: number; showBe: boolean }) {
  const gap = target - giv;
  const daysLeft = Math.max(tg.total - tg.elapsed, 0);
  const forecast = tg.elapsed > 0 && tg.pct < 100 ? giv / (tg.pct / 100) : null;
  return (
    <section className="card ov-exec" aria-label="ตัวเลขสำคัญของเดือนนี้">
      <div className="ov-exec-item">
        <span className="eyebrow">{gap > 0 ? 'ยังขาดเป้า' : 'ถึงเป้าแล้ว'}<InfoTip title="ยังขาดเป้า">{TIP.gap}</InfoTip></span>
        <b>{fmtInt(Math.abs(gap))} <small>บาท</small></b>
        <span className="muted">{gap > 0 ? `Target ${fmtInt(target)} − GIV ${fmtInt(giv)}` : `เกินเป้ามาแล้ว ${fmtInt(-gap)} บาท`}</span>
      </div>
      <div className="ov-exec-item">
        <span className="eyebrow">ต้องขายเฉลี่ยวันละ<InfoTip title="ต้องขายเฉลี่ยวันละ">{TIP.perDay}</InfoTip></span>
        <b>{gap > 0 && daysLeft > 0 ? <>{fmtInt(gap / daysLeft)} <small>บาท</small></> : '–'}</b>
        <span className="muted">{daysLeft > 0 ? `ในวันทำงานที่เหลือ ${daysLeft} วัน (จันทร์–เสาร์ ถึงสิ้นเดือน)` : 'ไม่มีวันทำงานเหลือในเดือนนี้'}</span>
      </div>
      <div className="ov-exec-item">
        <span className="eyebrow">คาดการณ์ปิดเดือน<InfoTip title="คาดการณ์ปิดเดือน" align="end">{TIP.forecast}</InfoTip></span>
        <b>{forecast != null ? <>{fmtInt(forecast)} <small>บาท</small></> : '–'}</b>
        <span className="muted">
          {forecast != null ? `ถ้าขายอัตราเดิม = ${fmtPct(pctOf(forecast, target))} ของเป้า` : 'ยังคาดการณ์ไม่ได้ เพราะ Time gone ยังเป็น 0%'}
          {showBe && be ? <><br />ทีมขายคาด (BE) {fmtInt(be)} = {fmtPct(pctOf(be, target))} ของเป้า</> : null}
        </span>
      </div>
    </section>
  );
}

// แถว "เทียบ": ตัวเทียบ | ยอดของตัวเทียบ | ยอดช่วงนี้ | % (ยอดช่วงนี้ ÷ ตัวเทียบ) — ตัวเทียบทุกตัวเป็นยอด "ทั้งเดือน" → สีเทียบ Time gone
function VsRow({ label, sub, cur, base, tgPct, missing, noPct }: {
  label: string; sub?: string; cur: number; base: number; tgPct: number; missing?: string; noPct?: boolean;
}) {
  const pct = noPct ? null : pctOf(cur, base);
  return (
    <div className="vs-row">
      <div className="vs-name"><b>{label}</b>{sub && <span className="muted">{sub}</span>}</div>
      <div className="vs-base" data-label="ตัวเทียบ">{base ? fmtInt(base) : <span className="muted">{missing ?? '–'}</span>}</div>
      <div className="vs-diff" data-label="ยอดช่วงนี้">{fmtInt(cur)}</div>
      <div className="vs-pct" data-label="% ของตัวเทียบ">
        {pct == null ? <span className="muted">–</span> : <b style={{ color: paceColor(pct, tgPct) }}>{fmtPct(pct)}</b>}
      </div>
      <div className="vs-bar"><PaceBar pct={pct} timeGonePct={tgPct} size="sm" /></div>
    </div>
  );
}

// การ์ด GIV / NIV: ยอดตอนนี้ตัวใหญ่ แล้ว "เทียบ" กับตัวเทียบทีละตัว
// Target / BE ในชีตตั้งเป็นยอด GIV จึงมีเฉพาะการ์ด GIV
function MetricCard({ label, sub, cur, base, goal, tg, notes = [], showBe = true, perLabel, nMonths }: {
  label: 'GIV' | 'NIV'; sub: string; cur: number; base: BaseStat;
  goal?: { target: number; be: number; ok: boolean }; tg: TimeGone; notes?: (string | null)[]; showBe?: boolean;
  perLabel: string; nMonths: number;
}) {
  return (
    <section className="card metric">
      <header className="metric-head">
        <h3 className={`metric-name metric-${label.toLowerCase()}`}>{label}</h3>
        <span className="card-sub">{sub}<InfoTip title={label} align="end">{label === 'GIV' ? TIP.giv : TIP.niv} · {TIP.sellers}</InfoTip></span>
      </header>
      <div className="metric-val">{fmtNum(cur)}</div>
      <div className="card-sub">บาท · {perLabel}</div>

      <div className="vs">
        <div className="vs-row vs-head">
          <div>เทียบกับ</div><div>ตัวเทียบ</div><div>ยอดช่วงนี้</div>
          <div><span className="ov-th">%<InfoTip title="%" align="end">% = ยอดช่วงนี้ ÷ ตัวเทียบ × 100 · ตัวเทียบทุกตัวเป็นยอดทั้งเดือน จึงดูสีเทียบกับ Time gone</InfoTip></span></div>
        </div>
        {goal && (
          <>
            <VsRow label="Target" sub={nMonths > 1 ? `รวม ${nMonths} เดือน` : 'ทั้งเดือน'} cur={cur} base={goal.target} tgPct={tg.pct} noPct={!goal.ok} />
            {showBe && <VsRow label="BE" sub="ทีมขายคาดว่าจะปิดเดือนได้" cur={cur} base={goal.be} tgPct={tg.pct} noPct={!goal.ok} />}
          </>
        )}
        <VsRow label="ปีก่อน (ทั้งเดือน)" sub={base.fullLabel}
          cur={cur} base={base.hasPrev ? base.full[label] : 0} tgPct={tg.pct} missing="ยังไม่มีข้อมูล" noPct={!base.ok} />
      </div>
      <p className="vs-foot">
        <b>Time gone {tg.pct.toFixed(1)}%</b>
        {showBe && goal && goal.target && goal.be ? ` · ทีมขายคาดว่าจะปิดเดือนได้ ${fmtPct(pctOf(goal.be, goal.target))} ของเป้า` : ''}
      </p>
      {notes.filter(Boolean).map((n) => <div key={n} className="note ov-note">{n}</div>)}
    </section>
  );
}

// ── ตารางยอดสะสม / ค่าเฉลี่ย (ช่วงที่เลือก · 3 เดือน · 6 เดือน) แยก GIV / NIV — ซ่อนอยู่ (SHOW_PERIODS) ──
// จอเล็กแสดงเป็นการ์ดรายช่วง (ไม่มี scroll ด้านข้าง)
function PeriodTable({ metric, periods }: { metric: 'GIV' | 'NIV'; periods: PeriodStat[] }) {
  const isGiv = metric === 'GIV';
  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h3 className="card-title">{metric} · ยอดสะสมและค่าเฉลี่ย</h3>
          <p className="card-sub">{isGiv ? 'ยอดก่อนหักส่วนลด · เทียบปีก่อน / Target' : 'ยอดสุทธิ · เทียบปีก่อน'} · เฉลี่ยต่อเดือน = ยอดรวม ÷ จำนวนเดือน</p>
        </div>
      </header>
      <table className="rtable periods">
        <thead>
          <tr>
            <th>ช่วงเวลา</th>
            <th className="r">ยอดรวม</th>
            <th className="r">เฉลี่ยต่อเดือน</th>
            <th className="r">ปีก่อน (ช่วงเดียวกัน) · % เทียบ</th>
            {isGiv && <th className="r">Target · % เทียบ</th>}
          </tr>
        </thead>
        <tbody>
          {periods.map((p) => {
            const cur = p.cur[metric];
            const prev = p.prev[metric];
            const tPct = pctOf(cur, p.target);
            const yPct = p.hasPrev ? pctOf(cur, prev) : null;
            return (
              <tr key={p.label}>
                <td data-label="ช่วงเวลา">
                  <span className="stack left"><b>{p.label}</b><span className="muted">{p.range}{p.n > 1 ? ` · ${p.n} เดือน` : ''}</span></span>
                </td>
                <td data-label="ยอดรวม" className="r"><b className="num-lg">{fmtInt(cur)}</b></td>
                <td data-label="เฉลี่ยต่อเดือน" className="r">{p.n ? fmtInt(cur / p.n) : '–'}</td>
                <td data-label="ปีก่อน (ช่วงเดียวกัน) · % เทียบ" className="r" title={p.prevRange}>
                  <span className="stack">
                    <span>{p.hasPrev ? fmtInt(prev) : <span className="muted">ยังไม่มีข้อมูล</span>}</span>
                    {yPct == null ? <span className="muted">–</span> : <b className={`sc-chip ${yPct >= 100 ? 'up' : 'down'}`}>{fmtPct(yPct)}</b>}
                  </span>
                </td>
                {isGiv && (
                  <td data-label="Target · % เทียบ" className="r">
                    <span className="stack">
                      <span>{p.target ? fmtInt(p.target) : '–'}{!p.targetComplete && p.target ? <span className="warn-mark" title="บางเดือนในช่วงนี้ไม่มี Target ในชีต"> *</span> : null}</span>
                      <span className="pct-cell"><PaceBar pct={tPct} timeGonePct={p.tg.pct} size="sm" /><b style={{ color: paceColor(tPct, p.tg.pct) }}>{fmtPct(tPct)}</b></span>
                    </span>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

// ── การ์ดรายบริษัท: ยอด → เทียบ Target → เทียบปีก่อน (ทั้งเดือน) ──
function CompanyCards({ stats, tg, targetOk, baseLabel, baseOf }: {
  stats: CompanyStat[]; tg: TimeGone; targetOk: boolean; baseLabel: string;
  baseOf: (co: string) => { value: number; any: boolean; ok: boolean; note: string | null };
}) {
  const totalGiv = stats.reduce((s, c) => s + c.cur.GIV, 0);
  return (
    <div className="grid-3">
      {stats.map((c) => {
        const tPct = targetOk ? pctOf(c.cur.GIV, c.target) : null;
        const b = baseOf(c.company);
        const bv = b.any ? b.value : 0;
        const bPct = b.ok && bv ? pctOf(c.cur.GIV, bv) : null;
        return (
          <section className="card co" key={c.company} style={{ '--co-color': COMPANY_COLORS[c.company] } as React.CSSProperties}>
            <header className="co-head">
              <h3 className="co-name"><span className="dot" style={{ background: COMPANY_COLORS[c.company] }} />{c.company}</h3>
              <span className="pill">สัดส่วน {totalGiv ? ((c.cur.GIV / totalGiv) * 100).toFixed(1) : '0.0'}%<InfoTip title="สัดส่วน" align="end">{TIP.share}</InfoTip></span>
            </header>
            <div className="co-cols">
              <div className="co-col"><span className="eyebrow">GIV</span><span className="co-val">{fmtInt(c.cur.GIV)}</span></div>
              <div className="co-col"><span className="eyebrow">NIV</span><span className="co-val">{fmtInt(c.cur.NIV)}</span></div>
            </div>
            <div className="co-vs">
              <div className="co-vs-row">
                <span className="co-vs-name"><span className="ov-th">เทียบ Target<InfoTip title="เทียบ Target">{TIP.vsTarget}</InfoTip></span></span>
                <span className="co-vs-num">{c.target ? fmtInt(c.target) : '–'}</span>
                <b className="co-vs-pct" style={{ color: paceColor(tPct, tg.pct) }}>{fmtPct(tPct)}</b>
                <span className="co-vs-bar"><PaceBar pct={tPct} timeGonePct={tg.pct} size="sm" /></span>
              </div>
              <div className="co-vs-row">
                <span className="co-vs-name"><span className="ov-th">เทียบปีก่อน<InfoTip title="เทียบปีก่อน (ทั้งเดือน)">{TIP.base}</InfoTip></span><span className="muted"> ทั้งเดือน · {baseLabel}</span></span>
                <span className="co-vs-num">{bv ? fmtInt(bv) : '–'}</span>
                <b className="co-vs-pct" style={{ color: paceColor(bPct, tg.pct) }}>{fmtPct(bPct)}</b>
                <span className="co-vs-bar"><PaceBar pct={bPct} timeGonePct={tg.pct} size="sm" /></span>
                {b.note && <span className="co-vs-note ov-warn">{b.note}</span>}
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}

// ส่วน "ยอดสะสมและค่าเฉลี่ยย้อนหลัง" ซ่อนไว้ก่อนตามที่ขอ — เปลี่ยนเป็น true เพื่อแสดงอีกครั้ง (ซ่อนอยู่ = ไม่ดึงข้อมูลของส่วนนี้)
const SHOW_PERIODS = false;

// ── Page ──────────────────────────────────────────────────────────
export default async function SalesOverviewPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  // ต้องเข้าสู่ระบบก่อน (ตรวจ cookie + พนักงานยังอยู่ในตาราง employees และ is_active)
  const me = await requireEmployee();
  const isAdmin = me.role === 'admin';
  const params = await searchParams;
  const companyFilter = companyFromParams(params);
  const byCompany = <T,>(rows: T[], co: (r: T) => string) =>
    companyFilter === 'all' ? rows : rows.filter((r) => normalizeCompany(co(r)) === companyFilter);

  let errorMessage: string | null = null;
  let targetError = null as string | null;
  let scorecardError = null as string | null;
  // แถบเตือนข้อมูลไม่อัปเดต / เข้าไม่ครบ (ตรวจไม่สำเร็จก็ไม่ขวางหน้า)
  let healthIssues: HealthIssue[] = [];
  let months: string[] = [];
  let latestDate = '';
  let lastRefresh: string | null = null;
  let fromYM = '';
  let toYM = '';
  let rangeMonths: string[] = [];
  let trendMonths: string[] = [];
  let last3: string[] = [];
  let last6: string[] = [];
  const curByYM  = new Map<string, LG014SellerRow[]>();
  const prevByYM = new Map<string, LG014SellerRow[]>();
  let targetRows: TargetRow[] = [];
  let targetMonths: string[] = [];
  let scorecard: Scorecard | null = null;
  let princDetailPrev: BranchPrincRow[] | null = null;
  let princDetailPrevFull: BranchPrincRow[] | null = null; // ปีก่อนทั้งเดือน
  let sellerKpi: SellerKpi[] | null = null;
  let baseSplit = false;
  const prevFullByYM = new Map<string, LG014SellerRow[]>();
  // สัดส่วนยอดขาย: ยอดราย สาขา × เซลล์ × Princ (Princ แยกตามรหัสสินค้า) ไว้เจาะดูว่าสาขา / เซลล์ไหนขายดี
  let princDetail: BranchPrincRow[] | null = null;
  // Scorecard มุมมองรายสาขา: สะสมต้นปีปฏิทิน → ปลายช่วง เทียบช่วงเดียวกันปีก่อน
  let ytdBranchCur: BranchPrincRow[] | null = null;
  let ytdBranchPrev: BranchPrincRow[] | null = null;

  try {
    preloadTargets();
    [latestDate, months] = await Promise.all([getLatestDate(), getAvailableMonths()]);

    // ช่วงเดือนที่เลือก (ค่าเริ่มต้น = เดือนล่าสุด) ถ้าเลือกกลับด้านก็สลับให้
    ({ fromYM, toYM } = rangeFromParams(params, months, latestDate));

    rangeMonths = months.filter((m) => m >= fromYM && m <= toYM);
    // กราฟแนวโน้ม = เดือนในช่วงที่เลือก ถ้าเลือกน้อยกว่า 3 เดือนให้แสดง 6 เดือนล่าสุดถึงเดือนปลายทาง
    trendMonths = rangeMonths.length >= 3 ? rangeMonths : months.filter((m) => m <= toYM).slice(-6);
    // ย้อนหลัง 3 / 6 เดือน (ตารางที่ซ่อนอยู่) นับถึงเดือนปลายทางของ filter
    last6 = months.filter((m) => m <= toYM).slice(-6);
    last3 = last6.slice(-3);
    // ดึงยอดเฉพาะเดือนที่ใช้จริง — ตาราง 3 / 6 เดือนซ่อนอยู่ จึงไม่ดึงเดือนของตารางนั้น
    const fetchMonths = Array.from(new Set([...rangeMonths, ...trendMonths, ...(SHOW_PERIODS ? last6 : [])])).sort();
    // Target อ่านจาก cache ของชีต (ไม่ยิงเพิ่ม) — คงช่วงเดิมไว้ เพราะชื่อ / ประเภท / สาขาของเซลล์จับจากแถวในช่วงนี้
    const targetsFrom = [...rangeMonths, ...trendMonths, ...last6].sort()[0] ?? fromYM;

    // เดือนปัจจุบันยังไม่จบ → เทียบปีก่อนแค่วันที่เท่ากัน (เช่น 1–30 ต.ค. เทียบ 1–30 ต.ค.)
    const prevRange = (m: string) => {
      const r = monthToRange(shiftYM(m, 1));
      if (m === latestDate.slice(0, 7)) r.endDate = shiftYears(latestDate, 1);
      return r;
    };

    // ดึงรายเดือน (ปีนี้ + ปีก่อน) แล้วค่อยรวมเป็นช่วง — ตารางสรุปรายวันเร็วพอ และ cache ไว้ 5 นาที
    // ยอดรายสาขา: ช่วงที่เลือก (เดือนปัจจุบันนับถึงวันที่ข้อมูลล่าสุด) เทียบช่วงเดียวกันปีก่อน
    const monthEnd = addDays(monthToRange(toYM).endDate, 1);
    const rangeEnd = latestDate < monthEnd ? addDays(latestDate, 1) : monthEnd;
    const branchRange = { from: `${fromYM}-01`, to: rangeEnd };
    const branchPrev = lastYear(branchRange);
    const baseFullRange = lastYear({ from: branchRange.from, to: monthEnd }); // ปีก่อนทั้งเดือน
    // ช่วงที่เลือกมีเดือนปัจจุบัน → ดึงเดือนเดียวกันของปีก่อน "ทั้งเดือน" เพิ่ม
    const latestYM = latestDate.slice(0, 7);
    baseSplit = rangeMonths.includes(latestYM);

    const ytdRange = { from: `${toYM.slice(0, 4)}-01-01`, to: rangeEnd };
    const [cur, prev, targets, sc, bp, bpPrev, health, fullPrev, skpi, bpPrevFull, refreshAt, ytdCur, ytdPrev] = await Promise.all([
      Promise.all(fetchMonths.map((m) => getLG014Summary(monthToRange(m)))),
      Promise.all(fetchMonths.map((m) => getLG014Summary(prevRange(m)))),
      getTargets(targetsFrom, toYM).catch((err: unknown) => {
        targetError = err instanceof Error ? err.message : 'อ่าน Target ไม่สำเร็จ';
        return { rows: [] as TargetRow[], months: [] as string[], updatedAt: '' };
      }),
      // Scorecard รายบริษัท — โหลดไม่สำเร็จ = เสียเฉพาะส่วน Scorecard ไม่ใช่ทั้งหน้า
      loadScorecard({
        toYM, fromYM, latestDate, months,
        companies: companyFilter === 'all' ? COMPANY_ORDER : [companyFilter],
      }).catch((err: unknown) => {
        scorecardError = err instanceof Error ? err.message : String(err);
        return null;
      }),
      getBranchPrinc(branchRange.from, branchRange.to).catch(() => null),
      getBranchPrinc(branchPrev.from, branchPrev.to).catch(() => null),
      checkHealth(latestDate).catch(() => null),
      baseSplit ? getLG014Summary(monthToRange(shiftYM(latestYM, 1))) : Promise.resolve(null),
      // ตัวชี้วัดรายเซลล์ของเดือนปลายทาง (Scorecard แยก Credit / Van)
      getSellerKpi(`${toYM}-01`, rangeEnd).catch(() => null),
      // ปีก่อนทั้งเดือน ราย สาขา × เซลล์ × Princ — ช่วงที่จบเดือนแล้วใช้ชุดเดียวกับ bpPrev
      baseSplit ? getBranchPrinc(baseFullRange.from, baseFullRange.to).catch(() => null) : Promise.resolve(undefined),
      // เวลารอบอัปเดตยอดขายล่าสุด (ชิปบนหัวเพจ)
      getLastRefresh(),
      getBranchPrinc(ytdRange.from, ytdRange.to).catch(() => null),
      getBranchPrinc(lastYear(ytdRange).from, lastYear(ytdRange).to).catch(() => null),
    ]);
    ytdBranchCur = ytdCur;
    ytdBranchPrev = ytdPrev;
    princDetail = bp;
    princDetailPrev = bpPrev;
    princDetailPrevFull = bpPrevFull === undefined ? bpPrev : bpPrevFull;
    sellerKpi = skpi;
    healthIssues = health?.issues ?? [];
    scorecard = sc;
    lastRefresh = refreshAt;
    fetchMonths.forEach((m, i) => {
      curByYM.set(m, cur[i].bySeller);
      prevByYM.set(m, prev[i].bySeller);
      // ปีก่อนแบบ "ทั้งเดือน": เดือนปัจจุบันใช้ชุดที่ดึงเพิ่ม เดือนอื่นเท่ากับชุดปกติ
      prevFullByYM.set(m, m === latestYM && fullPrev ? fullPrev.bySeller : prev[i].bySeller);
    });
    targetRows   = targets.rows;
    targetMonths = targets.months;
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด';
  }

  const pick = (map: Map<string, LG014SellerRow[]>, ms: string[]) =>
    byCompany(mergeSellers(ms.map((m) => map.get(m) ?? [])), (r) => r.Company);
  const targetsIn = (ms: string[]) => byCompany(targetRows.filter((t) => ms.includes(t.ym)), (r) => r.company);

  const curRows  = pick(curByYM, rangeMonths);
  const prevRows = pick(prevByYM, rangeMonths);
  const targets  = targetsIn(rangeMonths);
  const latestYM = latestDate.slice(0, 7);

  const grandCurrent  = sumGIVNIV(curRows);
  const grandTarget   = sumTargets(targets);
  // เดือนที่ปีก่อนไม่มีข้อมูลให้บอกว่า "ยังไม่มีข้อมูล" แทนการโชว์ 0
  const hasPrev = prevRows.length > 0;
  // Time gone นับถึงเมื่อวาน (ยอดขายเข้าช้า 1 วัน) เริ่มนับวันที่ 3 — ดู lib/workdays
  const tg = timeGone(rangeMonths);

  const rangeLabel = fromYM ? formatRange(fromYM, toYM) : '';
  // ป้ายช่วงของยอด แทนคำว่า MTD: "1–2 ธ.ค. 2026" / "ทั้งเดือน พ.ย. 2026" / "ก.ย. – พ.ย. 2026"
  const perLabel = fromYM && latestDate ? periodLabel(fromYM, toYM, latestDate) : rangeLabel;
  // BE แสดงเฉพาะตอนเลือกเดือนปัจจุบันเดือนเดียว (เดือนย้อนหลัง / หลายเดือน ซ่อนทุกจุด)
  const showBe = showBeFor(fromYM, toYM, latestDate);
  // ต้นเดือน (Time gone 0%) และช่วงที่เลือกเป็นเดือนปัจจุบัน → แถบ "เดือนนี้เพิ่งเริ่ม" (% ทุกตัวเป็นสีเทา)
  const earlyMonth = !errorMessage && rangeMonths.includes(currentYMBangkok()) && tg.elapsed === 0;
  // ช่วงที่รวมเดือนปัจจุบัน (ยังไม่จบเดือน) ให้บอกวันที่ตัดด้วย เช่น "ต.ค. 2025 (ถึง 30/10/2025)"
  const prevLabelOf = (ms: string[]) => !ms.length ? '' :
    formatRange(shiftYM(ms[0], 1), shiftYM(ms[ms.length - 1], 1)) +
    (ms[ms.length - 1] === latestYM ? ` (ถึง ${formatDate(shiftYears(latestDate, 1))})` : '');
  const prevRangeLabel = prevLabelOf(rangeMonths);

  // ── ปีก่อนครบทุกเดือนไหม (B6): ไม่ครบ = ไม่คิด % เทียบปีก่อน (กันยอด 23 เดือนเทียบฐาน 11 เดือน) ──
  const hasBaseRows = (ym: string, co?: string) => (prevFullByYM.get(ym) ?? []).some((r) => {
    const c = normalizeCompany(r.Company);
    return co ? c === co : companyFilter === 'all' || c === companyFilter;
  });
  const baseMissingOf = (co?: string) => rangeMonths.filter((m) => !hasBaseRows(m, co));
  const baseNoteOf = (missing: string[]) => {
    if (!missing.length || !rangeMonths.length) return null;
    if (missing.length === rangeMonths.length) return `ยังไม่มียอดปีก่อนของช่วงนี้ (ระบบมียอดขายตั้งแต่ ${months[0] ? formatThaiMonth(months[0]) : '–'})`;
    return `ปีก่อนไม่มียอดของ ${monthsText(missing.map((m) => shiftYM(m, 1)), rangeMonths.map((m) => shiftYM(m, 1)))} จึงไม่คิด % เทียบปีก่อนของช่วงนี้`;
  };
  const baseMissing = baseMissingOf();
  const baseOk = rangeMonths.length > 0 && baseMissing.length === 0;
  const baseNote = baseNoteOf(baseMissing);
  const baseStat: BaseStat = {
    full: sumGIVNIV(pick(prevFullByYM, rangeMonths)),
    fullLabel: rangeMonths.length ? `${formatRange(shiftYM(rangeMonths[0], 1), shiftYM(rangeMonths[rangeMonths.length - 1], 1))} ทั้งเดือน` : '',
    hasPrev: baseMissing.length < rangeMonths.length,
    ok: baseOk,
  };

  // ── Target ครบทุกเดือนไหม: ไม่ครบ = ไม่คิด % เทียบ Target และเตือนทุกที่ที่มี % เทียบ Target ──
  const missingTargetMonths = rangeMonths.filter((m) => !targetMonths.includes(m));
  const targetOk = !targetError && missingTargetMonths.length === 0;
  const targetNote = targetError
    ? `อ่าน Target จากชีต BEST ไม่สำเร็จ จึงยังไม่มี % เทียบ Target ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ${isAdmin ? ` (${targetError})` : ''}`
    : missingTargetMonths.length > 0
      ? `ชีต BEST ยังไม่มี Target ของ ${monthsText(missingTargetMonths, rangeMonths)}${missingTargetMonths.length < rangeMonths.length ? ' จึงไม่คิด % เทียบ Target ของช่วงนี้' : ''}`
      : null;
  const shareNotes = [targetNote, baseNote].filter((n): n is string => !!n);

  // ── ยอดสะสม / ค่าเฉลี่ย: ช่วงที่เลือก, 3 เดือน, 6 เดือน (ซ่อนอยู่ → ไม่คิด) ──
  const periodStats = (label: string, ms: string[]): PeriodStat => {
    const prevList = pick(prevByYM, ms);
    const t = sumTargets(targetsIn(ms));
    return {
      label,
      range: ms.length ? formatRange(ms[0], ms[ms.length - 1]) : '–',
      prevRange: prevLabelOf(ms),
      n: ms.length,
      cur: sumGIVNIV(pick(curByYM, ms)),
      prev: sumGIVNIV(prevList),
      hasPrev: prevList.length > 0,
      target: t.target,
      be: t.be,
      tg: timeGone(ms),
      targetComplete: ms.every((m) => targetMonths.includes(m)),
    };
  };
  const periods = SHOW_PERIODS ? [
    periodStats(`ช่วงที่เลือก`, rangeMonths),
    periodStats('3 เดือนล่าสุด', last3),
    periodStats('6 เดือนล่าสุด', last6),
  ] : [];

  // ── รายบริษัท ──
  const companies = companyFilter === 'all' ? COMPANY_ORDER : [companyFilter];
  const companyStats: CompanyStat[] = companies.map((co) => {
    const of = <T,>(rows: T[], get: (r: T) => string) => rows.filter((r) => normalizeCompany(get(r)) === co);
    const t = sumTargets(of(targets, (r) => r.company));
    const mine = of(curRows, (r) => r.Company);
    return {
      company: co,
      cur: sumGIVNIV(mine),
      prev: sumGIVNIV(of(prevRows, (r) => r.Company)),
      target: t.target,
      be: t.be,
      sellers: mine.filter((r) => Math.abs(r.GIV) >= 1).length, // เซลล์ที่มียอดขายในช่วง
    };
  });

  const princRows: CompanyPrincRow[] = curRows.map((r) => ({ company: r.Company, princ: r.Princ, giv: r.GIV, niv: r.NIV }));
  // ชื่อเซลล์จากชีต (เดือนล่าสุดชนะ) — SDO ในชีตเป็นรหัสเขต จึงอาจไม่มีชื่อ
  // สาขาของเซลล์ PDC / DC ตามชีต (key "เซลล์|princ" และ "เซลล์") — ใช้แทนสาขาที่ออกบิล เหมือนหน้ายอดขายรายทีม
  const sellerNames: Record<string, string> = {};
  const sellerChannels: Record<string, string> = {}; // ประเภทเซลล์ตามคอลัมน์ Channel ในชีต เช่น VAN / CREDIT / PRESALE
  const sheetBranch: Record<string, string> = {};
  for (const t of [...targetRows].sort((a, b) => a.ym.localeCompare(b.ym))) {
    // รหัสเดียวกันใช้คนละบริษัทได้ (เช่น RCR001 DC = KHA คนหนึ่ง · PDC = AST/ULT/PRA อีกคน) → เก็บแยก "บริษัท|เซลล์" ด้วย
    const co = normalizeCompany(t.company);
    if (t.name) { sellerNames[`${co}|${t.seller}`] = t.name; sellerNames[t.seller] ??= t.name; }
    if (t.channel) sellerChannels[t.seller] = t.channel.toUpperCase();
    if (t.branch && normalizeCompany(t.company) !== 'SDO') {
      sheetBranch[`${t.seller}|${t.principal}`] = t.branch;
      sheetBranch[t.seller] = t.branch;
    }
  }
  const toSheetBranch = (rows: BranchPrincRow[] | null) => rows?.map((r) => ({
    ...r,
    branch: r.company === 'SDO' ? r.branch : sheetBranch[`${r.seller}|${r.principal}`] ?? sheetBranch[r.seller] ?? r.branch,
  })) ?? null;
  const princDetailRows = toSheetBranch(princDetail);
  // ปีก่อนจัดสาขาด้วยโครงสร้างปัจจุบันเหมือนกัน → เทียบสาขาเดียวกันได้ตรง
  const princDetailPrevRows = toSheetBranch(princDetailPrev) ?? [];
  const princDetailBaseRows = toSheetBranch(princDetailPrevFull) ?? [];
  // Scorecard รายสาขา: บริษัท × สาขา (ปีก่อนจัดสาขาด้วยโครงสร้างปัจจุบันเหมือนกัน)
  const scBranches: ScBranch[] | null = ytdBranchCur && ytdBranchPrev ? (() => {
    const m = new Map<string, ScBranch>();
    const at = (co: string, br: string) => {
      const k = `${co}|${br}`;
      let x = m.get(k);
      if (!x) m.set(k, (x = { company: co, branch: br, cur: { giv: 0, niv: 0 }, prev: { giv: 0, niv: 0 } }));
      return x;
    };
    for (const r of toSheetBranch(ytdBranchCur) ?? []) { const x = at(r.company, r.branch).cur; x.giv += r.giv; x.niv += r.niv; }
    for (const r of toSheetBranch(ytdBranchPrev) ?? []) { const x = at(r.company, r.branch).prev; x.giv += r.giv; x.niv += r.niv; }
    return [...m.values()];
  })() : null;
  // ปีก่อนทั้งเดือน รายบริษัท (การ์ดรายบริษัท / สัดส่วนยอดขาย)
  const baseFullRows = pick(prevFullByYM, rangeMonths);
  const baseFullOf = (co: string) => sumGIVNIV(baseFullRows.filter((r) => normalizeCompany(r.Company) === co));
  const baseOfCo = (co: string) => {
    const missing = baseMissingOf(co);
    return {
      value: baseFullOf(co).GIV,
      any: missing.length < rangeMonths.length,
      ok: rangeMonths.length > 0 && missing.length === 0,
      // คำเตือนรายบริษัทแสดงเมื่อต่างจากคำเตือนรวม (ที่แสดงอยู่แล้วด้านบน)
      note: missing.length && missing.length !== baseMissing.length ? baseNoteOf(missing) : null,
    };
  };
  const branchTargets: BranchTarget[] = targets.map((t) => ({
    company: normalizeCompany(t.company), branch: t.branch, principal: t.principal, target: t.target, be: t.be,
  }));
  // Target รายเซลล์ × Princ (หน้าต่างเจาะดู Principal) — SDO ในชีตเป็นรหัสเขต จึงจับคู่รายคนไม่ได้
  const sellerTargets: SellerTarget[] = targets.map((t) => ({
    company: normalizeCompany(t.company), seller: t.seller, principal: t.principal, target: t.target,
  }));

  // ── Scorecard: คิดเฉพาะเดือนปลายทาง ──
  const scTg = timeGone([toYM]);
  const scTargets = Object.fromEntries(companies.map((co) => [co, sumTargets(targetRows.filter((t) => t.ym === toYM && normalizeCompany(t.company) === co))]));
  const scBase = Object.fromEntries(companies.map((co) => {
    const b = sumGIVNIV((prevFullByYM.get(toYM) ?? []).filter((r) => normalizeCompany(r.Company) === co));
    return [co, { giv: b.GIV, niv: b.NIV }];
  }));
  const scNotes = targetError && targetNote ? [targetNote]
    : toYM && !targetMonths.includes(toYM) ? [`ชีต BEST ยังไม่มี Target ของ ${formatThaiMonth(toYM)}`] : [];
  const scMonthLabel = toYM ? formatThaiMonth(toYM) + (toYM === latestYM ? ` (ถึง ${formatDate(latestDate)})` : '') : '';
  // การเข้าพบ แยกประเภทเซลล์ (Credit / Van / Presale)
  const typeStats: Record<string, TypeStat[]> | null = sellerKpi && Object.fromEntries(companies.map((co) => {
    const by = new Map<SellerType, TypeStat>();
    for (const r of sellerKpi!.filter((x) => x.company === co)) {
      const type = sellerTypeOf(co, r.seller, sellerChannels);
      const s = by.get(type) ?? { type, sellers: 0, sellerDays: 0, bills: 0, lines: 0, giv: 0, niv: 0 };
      if (r.bills > 0) s.sellers += 1;
      s.sellerDays += r.workDays;
      s.bills += r.bills;
      s.lines += co === 'SDO' ? r.lines : r.linesGt1; // PDC / DC นับเฉพาะบรรทัดยอด > 1 บาท
      s.giv += r.giv;
      s.niv += r.niv;
      by.set(type, s);
    }
    return [co, SELLER_TYPES.map((t) => by.get(t)).filter((x): x is TypeStat => !!x)];
  }));
  const ymRange = (r: { from: string; to: string }) => formatRange(r.from.slice(0, 7), addDays(r.to, -1).slice(0, 7));
  const scLabels = scorecard ? {
    cy: ymRange(scorecard.ranges.cy), fy: ymRange(scorecard.ranges.fy),
    p3: ymRange(scorecard.ranges.p3), p6: ymRange(scorecard.ranges.p6), storesP3: ymRange(scorecard.ranges.storesP3),
  } : null;

  // ── กราฟแนวโน้ม: GIV / NIV + GIV ปีก่อนทั้งเดือน · เดือนที่ยังไม่จบ = จุดกลวง ──
  const trendPoints: TrendPoint[] = trendMonths.map((m) => {
    const ly = byCompany(prevFullByYM.get(m) ?? [], (r) => r.Company);
    return {
      month: m,
      ...sumGIVNIV(byCompany(curByYM.get(m) ?? [], (r) => r.Company)),
      lyGIV: ly.length ? sumGIVNIV(ly).GIV : null,
    };
  });
  const partialYM = latestYM && isPartialMonth(latestYM, latestDate) && trendMonths.includes(latestYM) ? latestYM : null;
  const partialLabel = partialYM ? `ถึง ${Number(latestDate.slice(8, 10))} ${monthAbbr(partialYM)}` : '';

  // ── ตัวเลขผู้บริหาร (F2): เดือนปัจจุบันเดือนเดียว ยังไม่จบ และมี Target ครบ ──
  const showExec = !errorMessage && fromYM === toYM && tg.pct < 100 && targetOk && grandTarget.target > 0;

  // ── Excel หน้าภาพรวม (ตัวเลขชุดเดียวกับบนจอ) ──
  const closeNote = monthCloseNote();
  const xInfo: [string, string][] = [
    ['ช่วง', perLabel],
    ['บริษัท', companyFilter === 'all' ? 'SDO / PDC / DC' : companyFilter],
    ['ยอดขายถึง', latestDate ? `${formatDate(latestDate)}${lastRefresh ? ` · อัปเดต ${lastRefresh}` : ''}` : '–'],
    ['หมายเหตุ', closeNote ? `${closeNote} ตัวเลขของเดือนนั้นอาจยังเปลี่ยน` : 'ยอดของเดือนก่อนอาจยังเปลี่ยนได้จนปิดยอดราววันที่ 4–5 ของเดือนถัดไป'],
  ];
  const pctX = (a: number, b: number, ok = true) => (ok && b ? (a / b) * 100 : null);
  const xNotes = [`สี % : ${PACE_LEGEND}`, ...shareNotes];
  const exportSheets: ExportSheet[] = [];
  if (!errorMessage) {
    // 1. สรุปรายบริษัท
    exportSheets.push({
      name: 'สรุปรายบริษัท',
      title: `สรุปยอดขายรายบริษัท · ${perLabel}`,
      info: [...xInfo, ['Time gone', `${tg.pct.toFixed(1)}% (${tg.elapsed} จาก ${tg.total} วันทำงาน)`]],
      cols: [
        { header: 'บริษัท', width: 12 },
        { header: 'GIV', fmt: 'int', width: 16, bar: true },
        { header: 'NIV', fmt: 'int', width: 16 },
        { header: 'สัดส่วน GIV', fmt: 'pct', width: 12 },
        { header: 'Target (GIV)', fmt: 'int', width: 16 },
        { header: '% ทำได้ (GIV ÷ Target)', fmt: 'pct', width: 14 },
        { header: `ปีก่อน GIV (ทั้งเดือน) ${baseStat.fullLabel}`, fmt: 'int', width: 18 },
        { header: '% เทียบปีก่อน (ทั้งเดือน)', fmt: 'pct', width: 14 },
        ...(showBe ? [{ header: 'BE', fmt: 'int' as const, width: 16 }, { header: 'BE ÷ Target', fmt: 'pct' as const, width: 12 }] : []),
      ],
      rows: companyStats.map((c) => {
        const b = baseOfCo(c.company);
        return [
          c.company, c.cur.GIV, c.cur.NIV, pctX(c.cur.GIV, grandCurrent.GIV),
          c.target || null, pctX(c.cur.GIV, c.target, targetOk),
          b.any ? b.value : null, pctX(c.cur.GIV, b.value, b.ok),
          ...(showBe ? [c.be || null, pctX(c.be, c.target)] : []),
        ];
      }),
      total: [
        'รวมทั้งหมด', grandCurrent.GIV, grandCurrent.NIV, grandCurrent.GIV ? 100 : null,
        grandTarget.target || null, pctX(grandCurrent.GIV, grandTarget.target, targetOk),
        baseStat.hasPrev ? baseStat.full.GIV : null, pctX(grandCurrent.GIV, baseStat.full.GIV, baseOk),
        ...(showBe ? [grandTarget.be || null, pctX(grandTarget.be, grandTarget.target)] : []),
      ],
      coColor: 0,
      pace: [{ col: 5, rule: 'tg', tg: tg.pct }, { col: 7, rule: 'tg', tg: tg.pct }],
      notes: [...xNotes, 'GIV / NIV = ยอดจากบิลในระบบ · Target / BE จากชีต BEST - Estimate · % ทำได้ คิดจาก GIV ÷ Target เสมอ'],
    });

    // 2. รายสาขา (บริษัท × สาขา · สาขา PDC / DC ตามชีต เหมือนบนจอ)
    if (princDetailRows) {
      type BR = { co: string; branch: string; cur: number; niv: number; prev: number; base: number; target: number; be: number };
      const map = new Map<string, BR>();
      const at = (co: string, branch: string) => {
        const k = `${co}|${branch}`;
        let x = map.get(k);
        if (!x) map.set(k, (x = { co, branch, cur: 0, niv: 0, prev: 0, base: 0, target: 0, be: 0 }));
        return x;
      };
      const inScope = (co: string) => companies.includes(co);
      for (const r of princDetailRows) if (inScope(r.company)) { const x = at(r.company, r.branch); x.cur += r.giv; x.niv += r.niv; }
      for (const r of princDetailPrevRows) if (inScope(r.company)) at(r.company, r.branch).prev += r.giv;
      for (const r of princDetailBaseRows) if (inScope(r.company)) at(r.company, r.branch).base += r.giv;
      for (const t of branchTargets) if (inScope(t.company)) { const x = at(t.company, t.branch || '-'); x.target += t.target; x.be += t.be; }
      const list = [...map.values()]
        .filter((v) => Math.abs(v.cur) >= 1 || Math.abs(v.prev) >= 1 || v.target || v.be)
        .sort((a, b) => COMPANY_ORDER.indexOf(a.co) - COMPANY_ORDER.indexOf(b.co) || branchRank(a.branch) - branchRank(b.branch) || a.branch.localeCompare(b.branch));
      const tot = list.reduce((s, v) => ({ cur: s.cur + v.cur, niv: s.niv + v.niv, base: s.base + v.base, target: s.target + v.target, be: s.be + v.be }), { cur: 0, niv: 0, base: 0, target: 0, be: 0 });
      const line = (v: { cur: number; niv: number; base: number; target: number; be: number }) => [
        v.target || null, v.base || null, v.cur, pctX(v.cur, v.target, targetOk), pctX(v.cur, v.base, baseOk), v.niv,
        ...(showBe ? [v.be || null, pctX(v.be, v.target)] : []),
      ];
      exportSheets.push({
        name: 'รายสาขา',
        title: `ยอดขายรายสาขา · ${perLabel}`,
        info: [...xInfo, ['Time gone', `${tg.pct.toFixed(1)}%`]],
        cols: [
          { header: 'บริษัท', width: 10 },
          { header: 'สาขา', width: 10 },
          { header: 'Target (GIV)', fmt: 'int', width: 16 },
          { header: `ปีก่อน GIV (ทั้งเดือน) ${baseStat.fullLabel}`, fmt: 'int', width: 18 },
          { header: 'GIV', fmt: 'int', width: 16, bar: true },
          { header: '% ทำได้ (GIV ÷ Target)', fmt: 'pct', width: 14 },
          { header: '% เทียบปีก่อน (ทั้งเดือน)', fmt: 'pct', width: 14 },
          { header: 'NIV', fmt: 'int', width: 16 },
          ...(showBe ? [{ header: 'BE', fmt: 'int' as const, width: 16 }, { header: 'BE ÷ Target', fmt: 'pct' as const, width: 12 }] : []),
        ],
        rows: list.map((v) => [v.co, v.branch, ...line(v)]),
        total: ['รวมทั้งหมด', '', ...line(tot)],
        coColor: 0,
        pace: [{ col: 5, rule: 'tg', tg: tg.pct }, { col: 6, rule: 'tg', tg: tg.pct }],
        notes: [...xNotes, TIP.branch],
      });
    }

    // 3. Scorecard (GIV · เดือนปลายทาง)
    if (scorecard && scLabels) {
      const S = scorecard.byCompany;
      const avg = (co: string, p: 'p3' | 'p6') => {
        const s = S[co]; const n = p === 'p3' ? s?.p3Months : s?.p6Months;
        return s?.[p] && n ? s[p]!.giv / n : null;
      };
      const growth = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? (a / b) * 100 - 100 : null);
      const rowOf = (co: string | null) => {
        const cos = co ? [co] : companies;
        const sum = (fn: (c: string) => number | null | undefined) => {
          const vals = cos.map(fn);
          return vals.every((v) => v == null) ? null : vals.reduce<number>((t, v) => t + (v ?? 0), 0);
        };
        const target = sum((c) => scTargets[c]?.target || null);
        const giv = sum((c) => S[c]?.month?.giv);
        const base = sum((c) => scBase[c]?.giv || null);
        const cyCur = sum((c) => S[c]?.cy.cur?.giv), cyPrev = sum((c) => S[c]?.cy.prev?.giv);
        const fyCur = co === 'SDO' ? S.SDO?.fy.cur?.giv ?? null : null, fyPrev = co === 'SDO' ? S.SDO?.fy.prev?.giv ?? null : null;
        const p3 = sum((c) => avg(c, 'p3')), p6 = sum((c) => avg(c, 'p6'));
        return [
          co ?? 'รวมทั้งหมด', target, giv, pctX(giv ?? 0, target ?? 0), base, pctX(giv ?? 0, base ?? 0),
          cyCur, cyPrev, growth(cyCur, cyPrev), fyCur, fyPrev, growth(fyCur, fyPrev),
          p3, pctX(giv ?? 0, p3 ?? 0), p6, pctX(giv ?? 0, p6 ?? 0),
          co ? S[co]?.storesActive?.active_stores ?? null : null,
          sum((c) => S[c]?.month?.bills),
        ];
      };
      exportSheets.push({
        name: 'Scorecard',
        title: `Scorecard รายบริษัท (GIV) · ${scMonthLabel}`,
        info: [...xInfo, ['เดือนที่คิด', scMonthLabel], ['Time gone', `${scTg.pct.toFixed(1)}% (${scTg.elapsed} จาก ${scTg.total} วันทำงาน)`]],
        cols: [
          { header: 'บริษัท', width: 12 },
          { header: 'Target (GIV)', fmt: 'int', width: 15 },
          { header: 'ยอดขาย GIV', fmt: 'int', width: 15 },
          { header: '% ทำได้ (GIV ÷ Target)', fmt: 'pct', width: 13 },
          { header: 'ปีก่อน (ทั้งเดือน)', fmt: 'int', width: 15 },
          { header: '% เทียบปีก่อน (ทั้งเดือน)', fmt: 'pct', width: 13 },
          { header: `สะสม ${scLabels.cy}`, fmt: 'int', width: 16 },
          { header: 'ปีก่อน ช่วงเดียวกัน', fmt: 'int', width: 16 },
          { header: 'เทียบปีก่อน (+/− %)', fmt: 'pct', width: 13 },
          { header: `ปีงบ P&G ${scLabels.fy} (SDO)`, fmt: 'int', width: 16 },
          { header: 'ปีก่อน ช่วงเดียวกัน (ปีงบ)', fmt: 'int', width: 16 },
          { header: 'เทียบปีก่อน ปีงบ (+/− %)', fmt: 'pct', width: 13 },
          { header: `เฉลี่ย 3 เดือนก่อน (${scLabels.p3})`, fmt: 'int', width: 16 },
          { header: '% เทียบเฉลี่ย 3 เดือน', fmt: 'pct', width: 13 },
          { header: `เฉลี่ย 6 เดือนก่อน (${scLabels.p6})`, fmt: 'int', width: 16 },
          { header: '% เทียบเฉลี่ย 6 เดือน', fmt: 'pct', width: 13 },
          { header: 'ร้านที่ซื้อ (Active Stores)', fmt: 'int', width: 14 },
          { header: 'บิล', fmt: 'int', width: 12 },
        ],
        rows: companies.map((co) => rowOf(co)),
        total: companies.length > 1 ? rowOf(null) : undefined,
        coColor: 0,
        pace: [
          { col: 3, rule: 'tg', tg: scTg.pct }, { col: 5, rule: 'tg', tg: scTg.pct },
          { col: 8, rule: 'growth' }, { col: 11, rule: 'growth' },
          { col: 13, rule: 'tg', tg: scTg.pct }, { col: 15, rule: 'tg', tg: scTg.pct },
        ],
        notes: [
          `สี % ที่เทียบยอดทั้งเดือน: ${PACE_LEGEND}`,
          'เทียบปีก่อน (+/− %) = ยอดสะสมปีนี้ ÷ ปีก่อนถึงวันเดียวกัน − 100 · เขียว = ไม่น้อยกว่าปีก่อน',
          TIP.stores, ...scNotes,
        ],
      });
    }
  }
  const exportName = `ภาพรวมยอดขาย-${perLabel.replace(/\s+/g, '')}${companyFilter !== 'all' ? `-${companyFilter}` : ''}.xlsx`;

  return (
    <>

      <LoadingDone error={errorMessage ? (isAdmin ? errorMessage : 'ส่วนนี้ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ') : null} />
      <Hero
        crumb="แดชบอร์ด / ภาพรวมยอดขาย"
        title="ภาพรวมยอดขาย"
        subtitle={`${perLabel}${companyFilter !== 'all' ? ` · ${companyFilter}` : ' · SDO / PDC / DC'}`}
        chips={[...(!errorMessage ? [`Time gone ${tg.pct.toFixed(1)}%`] : []), ...(latestDate ? freshChips(latestDate, lastRefresh) : [])]}
      />

        <main className="container">
          {/* ─── Filter (วางทับขอบล่างของ hero) ─── */}
          <RangeFilter months={months} fromYM={fromYM} toYM={toYM} company={companyFilter} />
          {isAdmin && <HealthBanner issues={healthIssues} showLink />}
          <EarlyMonthNote show={earlyMonth} toYM={toYM} company={companyFilter} path="/dashboard" />

          {errorMessage && <SectionFail title="โหลดข้อมูลไม่สำเร็จ" detail={isAdmin ? errorMessage : null} isAdmin={isAdmin} />}

          {!errorMessage && (
            <>
              {/* มือถือ / แท็บเล็ต: แถบลัดไปหัวข้อ (ค้างด้านบนตอนเลื่อน) */}
              <SectionNav items={[
                { id: 'sec-summary', label: 'ภาพรวม' },
                { id: 'sec-company', label: 'แยกตามบริษัท' },
                { id: 'sec-share', label: 'สัดส่วนยอดขาย' },
                { id: 'sec-branch', label: 'รายสาขา' },
                { id: 'sec-scorecard', label: 'Scorecard' },
                { id: 'sec-trend', label: 'แนวโน้ม' },
              ]} />
              <OverviewExport sheets={exportSheets} fileName={exportName}
                hint={`${perLabel} · ไฟล์มี ${exportSheets.length} ชีต: ${exportSheets.map((s) => s.name).join(' · ')} · ตัวเลขชุดเดียวกับบนจอ`} />
              <div className="section sec-anchor" id="sec-summary" style={{ gap: 24 }}>
                {/* ─── 1. Target → ปีก่อน → Time gone ─── */}
                <div className="ov-stack">
                  <PaceStrip tg={tg} giv={grandCurrent.GIV} target={grandTarget.target} targetOk={targetOk} targetNote={targetNote}
                    base={baseStat} baseNote={baseNote} perLabel={perLabel} nMonths={rangeMonths.length} />
                  <PaceLegend tgPct={tg.pct} />
                </div>

                {/* ─── ตัวเลขที่ผู้บริหารถามบ่อย (เดือนปัจจุบัน) ─── */}
                {showExec && <ExecStrip tg={tg} giv={grandCurrent.GIV} target={grandTarget.target} be={grandTarget.be} showBe={showBe} />}

                {/* ─── 2. GIV / NIV เทียบ Target / BE / ปีก่อน ─── */}
                <div className="grid-2">
                  <MetricCard label="GIV" sub="ยอดก่อนหักส่วนลด" cur={grandCurrent.GIV} base={baseStat} perLabel={perLabel} nMonths={rangeMonths.length}
                    goal={{ target: grandTarget.target, be: grandTarget.be, ok: targetOk }} tg={tg} notes={[targetNote, baseNote]} showBe={showBe} />
                  <MetricCard label="NIV" sub="ยอดสุทธิ" cur={grandCurrent.NIV} base={baseStat} tg={tg} perLabel={perLabel} nMonths={rangeMonths.length} notes={[baseNote]} />
                </div>

                {/* ─── 3. รายบริษัท ─── */}
                <div className="section sec-anchor" id="sec-company">
                  <div className="section-title"><h2>ยอดขายแยกตามบริษัท</h2><span>{perLabel} · เทียบ Target และปีก่อน ({baseStat.fullLabel})</span></div>
                  {shareNotes.map((n) => <p key={n} className="note ov-note">{n}</p>)}
                  <CompanyCards stats={companyStats} tg={tg} targetOk={targetOk} baseLabel={baseStat.fullLabel} baseOf={baseOfCo} />
                </div>

                {/* ─── 4. สัดส่วน บริษัท → Principal → กดเจาะดูสาขา / เซลล์ ─── */}
                <SectionBoundary title="สัดส่วนยอดขาย" isAdmin={isAdmin}>
                  {/* key จาก URL → เปลี่ยน filter ด้านบนแล้วบริษัท / Principal ที่เลือกในการ์ดเริ่มใหม่ ไม่ค้างค่าเก่า */}
                  <CompanyShare key={`${fromYM}|${toYM}|${companyFilter}`} id="sec-share" rows={princRows} companies={companies} detail={princDetailRows} sellerNames={sellerNames} sellerChannels={sellerChannels}
                    coStats={Object.fromEntries(companyStats.map((c) => {
                      const b = baseFullOf(c.company);
                      return [c.company, { target: c.target, prev: { giv: b.GIV, niv: b.NIV }, sellers: c.sellers }];
                    }))}
                    nMonths={rangeMonths.length} hasPrev={hasPrev} prevLabel={prevRangeLabel}
                    targets={branchTargets} prevDetail={princDetailBaseRows} baseLabel={baseStat.fullLabel}
                    sellerTargets={sellerTargets} timeGonePct={tg.pct}
                    periodLabel={perLabel} targetOk={targetOk} baseOk={baseOk} notes={shareNotes} />
                </SectionBoundary>

                {/* ─── 5. ยอดขายรายสาขา ─── */}
                <div className="section sec-anchor" id="sec-branch">
                  <div className="section-title"><h2>ยอดขายรายสาขา</h2><span>{perLabel} · Time gone {tg.pct.toFixed(1)}%</span></div>
                  {princDetailRows ? (
                    <SectionBoundary title="ยอดขายรายสาขา" isAdmin={isAdmin}>
                      {/* key จาก URL → ตัวกรองบริษัท / Princ ในการ์ดเริ่มใหม่เมื่อเปลี่ยน filter ด้านบน (B15) */}
                      <BranchSales key={`${fromYM}|${toYM}|${companyFilter}`}
                        cur={princDetailRows} prev={princDetailPrevRows} base={princDetailBaseRows} baseLabel={baseStat.fullLabel} targets={branchTargets} companies={companies}
                        curLabel={perLabel} prevLabel={prevRangeLabel} nMonths={rangeMonths.length} timeGonePct={tg.pct} showBe={showBe}
                        targetOk={targetOk} baseOk={baseOk} notes={shareNotes} />
                    </SectionBoundary>
                  ) : (
                    <SectionFail title="ยอดขายรายสาขา" isAdmin={isAdmin}
                      detail={isAdmin ? 'ไม่ได้ข้อมูลรายสาขา: ฟังก์ชัน dashboard_branch_princ (supabase/princ_store.sql) ยังไม่มี หรือเรียกไม่สำเร็จ' : null} />
                  )}
                </div>

                {/* ─── 6. Scorecard รายบริษัท — พังเฉพาะส่วนนี้ ไม่ลากทั้งหน้า ─── */}
                <div className="section sec-anchor" id="sec-scorecard">
                  <div className="section-title"><h2>Scorecard รายบริษัท</h2><span>{companies.join(' / ')} · ตามนิยาม KPI ฝ่ายขาย</span></div>
                  {scorecard && scLabels ? (
                    <SectionBoundary title="Scorecard รายบริษัท" isAdmin={isAdmin}>
                      <ScorecardView
                        sc={scorecard}
                        companies={companies}
                        targets={scTargets}
                        tg={scTg}
                        rangeLabel={rangeLabel}
                        monthLabel={scMonthLabel}
                        labels={scLabels}
                        typeStats={typeStats}
                        baseFull={scBase}
                        branches={scBranches}
                        maxRangeMonths={MAX_RANGE_MONTHS}
                        notes={scNotes}
                        isAdmin={isAdmin}
                      />
                    </SectionBoundary>
                  ) : (
                    <SectionFail title="Scorecard รายบริษัท" detail={isAdmin ? scorecardError : null} isAdmin={isAdmin} />
                  )}
                </div>

                {/* ─── ยอดสะสม / ค่าเฉลี่ย 3 · 6 เดือน — ซ่อนไว้ก่อน (เปิดด้วย SHOW_PERIODS) ─── */}
                {SHOW_PERIODS && (
                <div className="section">
                  <div className="section-title">
                    <h2>ยอดสะสมและค่าเฉลี่ยย้อนหลัง</h2>
                    <span>นับถึง {formatThaiMonth(toYM)} · เดือนปัจจุบันนับถึง {formatDate(latestDate)}</span>
                  </div>
                  <PeriodTable metric="GIV" periods={periods} />
                  <PeriodTable metric="NIV" periods={periods} />
                </div>

                )}

                {/* ─── 7. แนวโน้ม ─── */}
                <section className="card sec-anchor" id="sec-trend">
                  <header className="card-head">
                    <div>
                      <h3 className="card-title">แนวโน้มยอดขายรายเดือน<InfoTip title="แนวโน้มยอดขาย">{TIP.trend}</InfoTip></h3>
                      <p className="card-sub">{trendMonths.length > 0 ? formatRange(trendMonths[0], trendMonths[trendMonths.length - 1]) : ''} · บาท{partialYM ? ` · ${formatThaiMonth(partialYM)} ยังไม่จบเดือน (${partialLabel})` : ''}</p>
                    </div>
                  </header>
                  <SectionBoundary title="แนวโน้มยอดขาย" isAdmin={isAdmin}>
                    <OverviewTrend points={trendPoints} partialYM={partialYM} partialLabel={partialLabel} />
                  </SectionBoundary>
                </section>

              </div>
            </>
          )}
        </main>
    </>
  );
}
