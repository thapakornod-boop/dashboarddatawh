'use client';

// Scorecard รายบริษัท — ภาพรวม (ค่าเริ่มต้น) หรือตารางละเอียด 7 ข้อในจอเดียว: 1 แถว = 1 บริษัท (+ รวมทั้งหมด) · คอลัมน์ = ตัวเลขจริงสองฝั่ง + %
//   สีใช้กฎเดียวทั้งหน้า: ตัวที่เทียบ "ทั้งเดือน" (Target / ปีก่อนทั้งเดือน / เฉลี่ย 3, 6 เดือน) เทียบ Time gone (paceOf)
//   ตัวที่เทียบ "ปีก่อนช่วงเดียวกัน" (สะสมตั้งแต่ ม.ค. / ปีงบ P&G) เทียบ 100% (paceOfIndex) แสดงเป็น +5.3%
import { useState, type ReactNode } from 'react';
import type { Scorecard as ScorecardData, CompanyScore } from '@/app/lib/scorecard';
import type { TimeGone } from '@/app/lib/workdays';
import { COMPANY_COLORS, fmtInt, fmtYoY, paceFillOf, paceOf, paceOfIndex, paceText, type Pace } from '@/app/lib/format';
import { rank as branchRank } from '@/app/lib/branchOrder';
import { SELLER_TYPE_LABEL, type SellerType } from '@/app/lib/sellerType';
import { TIP } from '@/app/lib/overviewTips';
import InfoTip from '@/app/components/InfoTip';
import PaceLegend from '@/app/components/PaceLegend';
import { SECTION_FAIL_TEXT } from '@/app/components/SectionBoundary';

export type TypeStat = { type: SellerType; sellers: number; sellerDays: number; bills: number; lines: number; giv: number; niv: number };
type Metric = 'giv' | 'niv';
export type ScBranch = { company: string; branch: string; cur: { giv: number; niv: number }; prev: { giv: number; niv: number } };
type View = 'board' | 'branch' | 'tables';
const VIEWS: [View, string][] = [['board', 'ภาพรวม'], ['branch', 'รายสาขา'], ['tables', 'ตารางละเอียด']];

const fmt1 = (n: number | null) => (n == null ? '–' : n.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const div = (a: number | undefined | null, b: number | undefined | null) => (a != null && b ? a / b : null);
const num = (n: number | null | undefined) => (n == null ? '–' : fmtInt(n));
const pctOf = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? (a / b) * 100 : null);
const CHIP: Record<Pace, string> = { ok: 'up', warn: 'mid', bad: 'down', none: 'none' };

// % เทียบตัวที่เป็น "ทั้งเดือน" → สีเทียบ Time gone (3 ระดับ + เทา)
function TgChip({ p, tg }: { p: number | null; tg: number }) {
  if (p == null) return <span className="muted">–</span>;
  const pace = paceOf(p, tg);
  return <b className={`sc-chip ${CHIP[pace]}`}>{pace === 'ok' ? '▲ ' : pace === 'none' ? '' : '▼ '}{p.toFixed(1)}%</b>;
}

// เทียบปีก่อนช่วงเดียวกัน → "+5.3%" พร้อมบรรทัดรอง "= 105.3% ของปีก่อน" · สีเทียบ 100%
function YoYChip({ cur, base, sub = true }: { cur: number | null | undefined; base: number | null | undefined; sub?: boolean }) {
  if (cur == null || !base) return <span className="muted">–</span>;
  const idx = (cur / base) * 100;
  const pace = paceOfIndex(idx);
  return (
    <span className="ov-yoy">
      <b className={`sc-chip ${CHIP[pace]}`}>{pace === 'ok' ? '▲ ' : '▼ '}{fmtYoY(idx)}</b>
      {sub && <small>= {idx.toFixed(1)}% ของปีก่อน</small>}
    </span>
  );
}

export default function Scorecard({
  sc, companies, targets, tg, monthLabel, rangeLabel, labels, typeStats, maxRangeMonths, baseFull = {}, branches = null, notes = [], isAdmin = false,
}: {
  branches?: ScBranch[] | null;
  baseFull?: Record<string, { giv: number; niv: number }>;
  sc: ScorecardData; companies: string[]; targets: Record<string, { target: number; be: number }>;
  tg: TimeGone; monthLabel: string; rangeLabel: string;
  labels: { cy: string; fy: string; p3: string; p6: string; storesP3: string };
  typeStats: Record<string, TypeStat[]> | null; maxRangeMonths: number;
  notes?: string[]; isAdmin?: boolean;
}) {
  const [metric, setMetric] = useState<Metric>('giv');
  const [view, setView] = useState<View>('board');
  const M = metric.toUpperCase();
  const S = (co: string): CompanyScore | undefined => sc.byCompany[co];
  // รวมทุกบริษัท
  const sum = (get: (s: CompanyScore) => number | undefined | null) =>
    companies.reduce((t, co) => t + (S(co) ? get(S(co)!) ?? 0 : 0), 0);
  const avgOf = (s: CompanyScore, p: 'p3' | 'p6') => {
    const n = p === 'p3' ? s.p3Months : s.p6Months;
    return s[p] && n ? s[p]![metric] / n : null;
  };
  const avgSum = (p: 'p3' | 'p6') => companies.reduce((t, co) => t + (S(co) ? avgOf(S(co)!, p) ?? 0 : 0), 0);
  const wait = <span className="muted">{sc.kpiReady ? '–' : 'รอข้อมูล'}</span>;
  // ── 1. ยอดขายเทียบ Target (Target ตั้งเป็น GIV เสมอ) ──
  const tgt = (co: string) => targets[co]?.target ?? 0;
  const tgtSum = () => companies.reduce((t, co) => t + tgt(co), 0);
  // ── 2. ยอดขายเทียบปีก่อน (ทั้งเดือน) แบบเดียวกับ Target ──
  const bf = (co: string) => baseFull[co]?.[metric] ?? 0;
  const bfTotal = () => companies.reduce((t, co) => t + bf(co), 0);
  // ── มุมมองการ์ด: ค่าของแต่ละบริษัท + รวมทั้งหมด ──
  const card = (co: string | null) => {
    const one = (fn: (s: CompanyScore) => number | null | undefined) => (co ? (S(co) ? fn(S(co)!) ?? null : null) : sum((s) => fn(s)));
    return {
      target: co ? tgt(co) : tgtSum(),
      giv: one((s) => s.month?.giv),
      cur: one((s) => s.month?.[metric]),
      base: co ? bf(co) || null : bfTotal() || null,
      cyCur: one((s) => s.cy.cur?.[metric]), cyPrev: one((s) => s.cy.prev?.[metric]),
      fyCur: co === 'SDO' ? one((s) => s.fy.cur?.[metric]) : null, fyPrev: co === 'SDO' ? one((s) => s.fy.prev?.[metric]) : null,
      p3: co ? (S(co) ? avgOf(S(co)!, 'p3') : null) : avgSum('p3'),
      p6: co ? (S(co) ? avgOf(S(co)!, 'p6') : null) : avgSum('p6'),
      stores: co ? S(co)?.storesActive?.active_stores ?? null : null,
      storesRange: co && !sc.rangeTooLong ? S(co)?.storesRange?.active_stores ?? null : null,
      bills: one((s) => s.month?.bills),
    };
  };
  const cardKeys: (string | null)[] = companies.length > 1 ? [null, ...companies] : companies; // รวมทั้งหมดก่อน

  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h3 className="card-title">Scorecard รายบริษัท · {monthLabel}</h3>
          <p className="card-sub">
            คิดเฉพาะเดือนสุดท้ายของช่วงที่เลือก · Time gone {tg.pct.toFixed(1)}% ({tg.elapsed} จาก {tg.total} วันทำงาน) · แตะ ⓘ เพื่อดูวิธีคิด
          </p>
        </div>
        <div className="scc-toggles">
          <div className="seg" role="tablist" aria-label="มุมมอง">
            {VIEWS.map(([v, label]) => (
              <button key={v} type="button" role="tab" aria-selected={view === v} className={view === v ? 'on' : ''} onClick={() => setView(v)}>{label}</button>
            ))}
          </div>
          <div className="seg" role="tablist" aria-label="ตัวชี้วัด">
            {(['giv', 'niv'] as Metric[]).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={metric === m} className={metric === m ? 'on' : ''} onClick={() => setMetric(m)}>
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>
      </header>

      <div className="ov-legends">
        <PaceLegend tgPct={tg.pct} />
        <PaceLegend index />
      </div>
      {notes.map((n) => <p key={n} className="note ov-note">{n}</p>)}

      {view === 'board' && (() => {
        const vals = cardKeys.map((co) => ({ co, v: card(co) }));
        type V = ReturnType<typeof card>;
        // แถว = ตัวชี้วัด · คอลัมน์ = บริษัท · ตัวเลขใหญ่ + พื้นสีตามผล อ่านได้จากไกล
        const rows: { label: string; sub: string; tip: string; kind: 'tg' | 'yoy'; pair: (v: V, co: string | null) => [number | null, number | null] | null; base: string; bar?: boolean }[] = [
          { label: 'ยอดขายเทียบ Target', sub: 'GIV ÷ เป้าทั้งเดือน', tip: TIP.vsTarget, kind: 'tg', pair: (v) => [v.giv, v.target || null], base: 'Target', bar: true },
          { label: 'เทียบปีก่อน (ทั้งเดือน)', sub: `${M} ÷ ปีก่อนเต็มเดือน`, tip: TIP.base, kind: 'tg', pair: (v) => [v.cur, v.base], base: 'ปีก่อน' },
          { label: 'โต / ลด เทียบปีก่อน', sub: `สะสม ${labels.cy} ช่วงเดียวกัน`, tip: `${TIP.yoySame} · ${TIP.cy}`, kind: 'yoy', pair: (v) => [v.cyCur, v.cyPrev], base: 'ปีก่อน' },
          ...(companies.includes('SDO') ? [{ label: 'โต / ลด ปีงบ P&G', sub: `SDO เท่านั้น · ${labels.fy}`, tip: `${TIP.yoySame} · ${TIP.fy}`, kind: 'yoy' as const, base: 'ปีก่อน', pair: (v: V, co: string | null) => (co === 'SDO' ? [v.fyCur, v.fyPrev] as [number | null, number | null] : null) }] : []),
          { label: 'เทียบเฉลี่ย 3 เดือนก่อน', sub: labels.p3, tip: TIP.avgP, kind: 'tg', pair: (v) => [v.cur, v.p3], base: 'เฉลี่ย 3 ด.' },
          { label: 'เทียบเฉลี่ย 6 เดือนก่อน', sub: labels.p6, tip: TIP.avgP, kind: 'tg', pair: (v) => [v.cur, v.p6], base: 'เฉลี่ย 6 ด.' },
        ];
        return (
          <div className="bd-wrap">
            <table className="bd">
              <thead>
                <tr>
                  <th className="bd-corner">ตัวชี้วัด</th>
                  {vals.map(({ co }) => (
                    <th key={co ?? 'group'} className={co ? '' : 'bd-group'} style={{ borderTopColor: co ? COMPANY_COLORS[co] : '#0F2A6B' }}>
                      {co ?? 'รวมทั้งหมด'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.label} className={r.bar ? 'bd-main' : ''}>
                    <th scope="row">
                      <span className="ov-th">{r.label}<InfoTip title={r.label}>{r.tip}</InfoTip></span>
                      <small>{r.sub}</small>
                    </th>
                    {vals.map(({ co, v }) => {
                      const pr = r.pair(v, co);
                      if (!pr || pr[0] == null || !pr[1]) return <td key={co ?? 'group'} className="bd-cell bd-na">–</td>;
                      const [cur, base] = pr;
                      const p = (cur / base) * 100;
                      const pace = r.kind === 'tg' ? paceOf(p, tg.pct) : paceOfIndex(p);
                      return (
                        <td key={co ?? 'group'} className={`bd-cell ${pace}`}>
                          <b className="bd-num" style={{ color: paceText(pace) }}>
                            {r.kind === 'yoy' ? `${p >= 100 ? '▲' : '▼'} ${fmtYoY(p)}` : `${p.toFixed(1)}%`}
                          </b>
                          {r.bar && (
                            <span className="scc-bar" aria-hidden="true">
                              <span className="scc-fill" style={{ width: `${Math.min(Math.max(p, 0), 100)}%`, background: paceFillOf(pace) }} />
                              {tg.pct > 0 && <span className="scc-tg" style={{ left: `${Math.min(tg.pct, 100)}%` }} />}
                            </span>
                          )}
                          <span className="bd-amt">
                            <span><i>{r.bar ? 'GIV' : 'ปีนี้'}</i><b style={{ color: paceText(pace) }}>{fmtInt(cur)}</b></span>
                            <span><i>{r.base}</i><b>{fmtInt(base)}</b></span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
                <tr className="bd-count">
                  <th scope="row">
                    <span className="ov-th">ร้านที่ซื้อ<InfoTip title="ร้านที่ซื้อ (Active Stores)">{TIP.stores}</InfoTip></span>
                    <small>SDO 3 เดือน ({labels.storesP3}) · PDC / DC เดือนนี้</small>
                  </th>
                  {vals.map(({ co, v }) => (
                    <td key={co ?? 'group'} className="bd-cell bd-plain">
                      <b className="bd-num">{!co ? '–' : v.stores == null ? (sc.kpiReady ? '–' : 'รอข้อมูล') : fmtInt(v.stores)}</b>
                    </td>
                  ))}
                </tr>
                <tr className="bd-count">
                  <th scope="row">
                    <span className="ov-th">บิล<InfoTip title="บิล">{TIP.bills}</InfoTip></span>
                    <small>บิลขายเดือนนี้</small>
                  </th>
                  {vals.map(({ co, v }) => (
                    <td key={co ?? 'group'} className="bd-cell bd-plain"><b className="bd-num">{v.bills == null ? '–' : fmtInt(v.bills)}</b></td>
                  ))}
                </tr>
              </tbody>
            </table>
            <p className="bd-foot">ตัวเลขใต้ % = ยอดขายจริงเต็มจำนวน (บาท) · บรรทัดบนสี = ปีนี้ · บรรทัดล่าง = ตัวเทียบ · ขีดดำบนแถบ = Time gone · ประสิทธิภาพการขายแยกประเภทเซลล์ ดูได้ที่ &quot;ตารางละเอียด&quot;</p>
          </div>
        );
      })()}

      {view === 'branch' && (() => {
        // แบบตาราง Excel ของฝ่ายขาย: สาขา | ปีก่อน | ปีนี้ | Index | เฉลี่ยต่อเดือน · สะสมต้นปี → ปลายช่วง เทียบช่วงเดียวกันปีก่อน
        if (!branches) return <p className="note ov-note">{SECTION_FAIL_TEXT}</p>;
        const y = sc.ranges.cy.from.slice(0, 4);
        const nMonths = Number(sc.ranges.month.from.slice(5, 7));
        const partial = sc.ranges.month.to.slice(0, 7) === sc.ranges.month.from.slice(0, 7); // เดือนปลายทางยังไม่จบ
        const line = (key: string, name: string, cur: number, prev: number, kind: '' | 'br-total' | 'br-grand' = '', color?: string) => {
          const idx = prev ? (cur / prev) * 100 : null;
          const pace = idx == null ? 'none' : paceOfIndex(idx);
          return (
            <tr key={key} className={kind}>
              <th scope="row" style={color ? { boxShadow: `inset 4px 0 0 ${color}` } : undefined}>{name}</th>
              <td>{fmtInt(prev)}</td>
              <td><b>{fmtInt(cur)}</b></td>
              <td className={`br-idx ${pace}`} style={{ color: paceText(pace) }}>{idx == null ? '–' : idx.toFixed(1)}</td>
              <td>{fmtInt(cur / nMonths)}</td>
            </tr>
          );
        };
        const groups = companies.map((co) => {
          const rows = branches.filter((b) => b.company === co && (Math.abs(b.cur[metric]) >= 1 || Math.abs(b.prev[metric]) >= 1))
            .sort((a, b) => branchRank(a.branch) - branchRank(b.branch) || a.branch.localeCompare(b.branch));
          return { co, rows, cur: rows.reduce((t, r) => t + r.cur[metric], 0), prev: rows.reduce((t, r) => t + r.prev[metric], 0) };
        });
        // ตารางเดียว หัวคอลัมน์ชุดเดียว · แต่ละบริษัทเป็นช่วง (หัวบริษัท → สาขา → Group) · ท้ายสุดรวมทุกบริษัท
        return (
          <div className="br-wrap">
            <table className="br">
              <thead>
                <tr>
                  <th scope="col" className="br-co">สาขา · {M}</th>
                  <th scope="col">CY{Number(y) - 1}</th>
                  <th scope="col">CYTD{y}</th>
                  <th scope="col">Index</th>
                  <th scope="col">เฉลี่ย / เดือน</th>
                </tr>
              </thead>
              {groups.map((g) => (
                <tbody key={g.co}>
                  <tr className="br-head"><th colSpan={5} style={{ color: COMPANY_COLORS[g.co], boxShadow: `inset 4px 0 0 ${COMPANY_COLORS[g.co]}` }}>{g.co}</th></tr>
                  {g.rows.map((r) => line(r.branch, r.branch, r.cur[metric], r.prev[metric], '', COMPANY_COLORS[g.co]))}
                  {line('total', `Group ${g.co}`, g.cur, g.prev, 'br-total', COMPANY_COLORS[g.co])}
                </tbody>
              ))}
              {groups.length > 1 && (
                <tbody>
                  {line('grand', 'รวมทั้งหมด', groups.reduce((t, g) => t + g.cur, 0), groups.reduce((t, g) => t + g.prev, 0), 'br-grand')}
                </tbody>
              )}
            </table>
            <p className="bd-foot">
              สะสม {labels.cy} เทียบช่วงเดียวกันปีก่อน (CY{Number(y) - 1} = ปีก่อนช่วงเดียวกัน ไม่ใช่ทั้งปี) · Index = ปีนี้ ÷ ปีก่อน × 100 (เขียว ≥ 100 · ส้ม ต่ำกว่าไม่เกิน 10 · แดง ต่ำกว่านั้น)
              · เฉลี่ย / เดือน = ปีนี้ ÷ {nMonths} เดือน{partial ? ' (รวมเดือนล่าสุดที่ยังไม่จบ)' : ''} · สาขา PDC / DC ตามสาขาของเซลล์ในชีต
            </p>
          </div>
        );
      })()}

      {view === 'tables' && (() => {
        const vals = cardKeys.map((co) => ({ co, v: card(co) }));
        type V = ReturnType<typeof card>;
        type Line = { label: ReactNode; cell: (v: V, co: string | null) => ReactNode };
        const typesOf = (co: string | null) => (co ? (typeStats?.[co] ?? []).filter((x) => x.bills > 0) : []);
        const allTypes = [...new Set(companies.flatMap((co) => typesOf(co).map((x) => x.type)))];
        const secs: { title: string; tip: string; note: ReactNode; lines: Line[] }[] = [
          { title: 'ยอดขายเทียบ Target', tip: TIP.vsTarget, note: 'ใช้ GIV เสมอ (Target ตั้งเป็น GIV)', lines: [
            { label: 'Target (เป้าทั้งเดือน)', cell: (v) => num(v.target || null) },
            { label: 'ยอดขาย GIV', cell: (v) => <b>{num(v.giv)}</b> },
            { label: <>% ทำได้ <small>Time gone {tg.pct.toFixed(1)}%</small></>, cell: (v) => <TgChip p={pctOf(v.giv, v.target || null)} tg={tg.pct} /> },
          ] },
          { title: 'เทียบปีก่อน (ทั้งเดือน)', tip: TIP.base, note: 'ปีก่อนเต็มเดือน แบบเดียวกับ Target', lines: [
            ...(metric === 'niv' ? [{ label: 'ยอดขาย NIV', cell: (v: V) => <b>{num(v.cur)}</b> }] : []),
            { label: 'ปีก่อน เต็มเดือน', cell: (v) => num(v.base) },
            { label: '% เทียบปีก่อน', cell: (v) => <TgChip p={pctOf(v.cur, v.base)} tg={tg.pct} /> },
          ] },
          { title: 'ปีก่อน ช่วงเดียวกัน', tip: `${TIP.yoySame} · ${TIP.cy}`, note: `สะสม ${labels.cy}`, lines: [
            { label: 'ปีก่อน (ถึงวันเดียวกัน)', cell: (v) => num(v.cyPrev) },
            { label: `ปีนี้ ${M}`, cell: (v) => <b>{num(v.cyCur)}</b> },
            { label: 'โต / ลด', cell: (v) => <YoYChip cur={v.cyCur} base={v.cyPrev} sub={false} /> },
          ] },
          ...(companies.includes('SDO') ? [{ title: 'ปีงบ P&G (SDO)', tip: `${TIP.yoySame} · ${TIP.fy}`, note: `เริ่ม ก.ค. · ${labels.fy}`, lines: [
            { label: 'ปีก่อน (ถึงวันเดียวกัน)', cell: (v: V) => num(v.fyPrev) },
            { label: `ปีนี้ ${M}`, cell: (v: V) => <b>{num(v.fyCur)}</b> },
            { label: 'โต / ลด', cell: (v: V) => <YoYChip cur={v.fyCur} base={v.fyPrev} sub={false} /> },
          ] as Line[] }] : []),
          { title: 'เทียบค่าเฉลี่ย 3 / 6 เดือนก่อน', tip: TIP.avgP, note: 'เฉลี่ย = ยอดรวมเดือนเต็ม ÷ จำนวนเดือน', lines: [
            { label: <>เฉลี่ย 3 เดือน <small>{labels.p3}</small></>, cell: (v) => num(v.p3) },
            { label: <>เฉลี่ย 6 เดือน <small>{labels.p6}</small></>, cell: (v) => num(v.p6) },
            { label: '% เทียบเฉลี่ย 3 เดือน', cell: (v) => <TgChip p={pctOf(v.cur, v.p3)} tg={tg.pct} /> },
            { label: '% เทียบเฉลี่ย 6 เดือน', cell: (v) => <TgChip p={pctOf(v.cur, v.p6)} tg={tg.pct} /> },
          ] },
          { title: 'ร้านที่ซื้อ (Active Stores)', tip: TIP.stores, note: 'ร้านไม่ซ้ำที่ยอดรวม > 0', lines: [
            { label: <>ร้านที่ซื้อ <small>SDO 3 เดือน · PDC / DC เดือนนี้</small></>, cell: (v, co) => (!co ? '–' : v.stores == null ? wait : <b>{fmtInt(v.stores)}</b>) },
            { label: <>ร้านที่ซื้อ ช่วงที่เลือก <small>{rangeLabel}</small></>, cell: (v, co) => (!co ? '–' : sc.rangeTooLong ? <span className="muted">เกิน {maxRangeMonths} เดือน</span> : v.storesRange == null ? wait : <b>{fmtInt(v.storesRange)}</b>) },
            { label: 'บิล (เดือนนี้)', cell: (v) => num(v.bills) },
          ] },
          { title: 'ประสิทธิภาพการขาย', tip: TIP.productivity, note: <>แยกประเภทเซลล์ · ตัวเลข = บิล / วัน · รายการ / บิล · บาท / บิล ({M}) · นับเฉพาะวันที่มีบิล</>, lines: allTypes.length === 0 ? [{ label: '–', cell: () => <span className="muted">–</span> }] : allTypes.map((t) => ({
            label: SELLER_TYPE_LABEL[t],
            cell: (_v: V, co: string | null) => {
              const x = typesOf(co).find((y) => y.type === t);
              return x ? <span className="sm-eff"><b>{fmt1(div(x.bills, x.sellerDays))}</b> · {fmt1(div(x.lines, x.bills))} · {fmtInt(x[metric] / x.bills)}</span> : <span className="muted">–</span>;
            },
          })) },
        ];
        return (
          <div className="sm-wrap">
            <table className="sm">
              <colgroup><col className="sm-c1" /><col className="sm-c2" />{vals.map(({ co }) => <col key={co ?? 'group'} />)}</colgroup>
              <thead>
                <tr>
                  <th colSpan={2} className="sm-corner">ตัวชี้วัด · {monthLabel}</th>
                  {vals.map(({ co }) => (
                    <th key={co ?? 'group'} className={co ? '' : 'sm-group'} style={{ borderTopColor: co ? COMPANY_COLORS[co] : '#0F2A6B' }}>{co ?? 'รวมทั้งหมด'}</th>
                  ))}
                </tr>
              </thead>
              {secs.map((s, si) => (
                <tbody key={s.title} className={si % 2 ? 'sm-alt' : ''}>
                  {s.lines.map((l, i) => (
                    <tr key={i}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={s.lines.length} className="sm-title">
                          <span className="ov-th">{si + 1}. {s.title}<InfoTip title={s.title}>{s.tip}</InfoTip></span>
                          <small>{s.note}</small>
                        </th>
                      )}
                      <td className="sm-label">{l.label}</td>
                      {vals.map(({ co, v }) => <td key={co ?? 'group'} className={`r${co ? '' : ' sm-group'}`}>{l.cell(v, co)}</td>)}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
            {!typeStats && <p className="note ov-note">ข้อ 7: {SECTION_FAIL_TEXT}{isAdmin && <code className="ov-code">ยังไม่มีข้อมูลรายเซลล์ (dashboard_kpi_seller · supabase/seller_kpi.sql)</code>}</p>}
          </div>
        );
      })()}

      {!sc.kpiReady && (
        <p className="note" style={{ marginTop: 12 }}>
          ช่อง &quot;รอข้อมูล&quot; (ร้านที่ซื้อ) ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ
          {isAdmin && <code className="ov-code">ยังไม่มีข้อมูลร้านค้า (dashboard_kpi · supabase/kpi_store.sql และรอคำนวณย้อนหลัง)</code>}
        </p>
      )}
    </section>
  );
}
