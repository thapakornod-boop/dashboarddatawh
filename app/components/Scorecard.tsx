'use client';

// Scorecard รายบริษัท — การ์ด (ค่าเริ่มต้น) หรือตารางละเอียด: 1 แถว = 1 บริษัท (+ รวมทั้งหมด) · คอลัมน์ = ตัวเลขจริงสองฝั่ง + %
//   สีใช้กฎเดียวทั้งหน้า: ตัวที่เทียบ "ทั้งเดือน" (Target / ปีก่อนทั้งเดือน / เฉลี่ย 3, 6 เดือน) เทียบ Time gone (paceOf)
//   ตัวที่เทียบ "ปีก่อนช่วงเดียวกัน" (สะสมตั้งแต่ ม.ค. / ปีงบ P&G) เทียบ 100% (paceOfIndex) แสดงเป็น +5.3%
import { useState, type ReactNode } from 'react';
import type { Scorecard as ScorecardData, CompanyScore } from '@/app/lib/scorecard';
import type { TimeGone } from '@/app/lib/workdays';
import { COMPANY_COLORS, fmtInt, fmtShort, fmtYoY, paceFillOf, paceOf, paceOfIndex, paceText, type Pace } from '@/app/lib/format';
import { SELLER_TYPE_LABEL, type SellerType } from '@/app/lib/sellerType';
import { TIP } from '@/app/lib/overviewTips';
import InfoTip from '@/app/components/InfoTip';
import PaceLegend from '@/app/components/PaceLegend';
import { SECTION_FAIL_TEXT } from '@/app/components/SectionBoundary';

export type TypeStat = { type: SellerType; sellers: number; sellerDays: number; bills: number; lines: number; giv: number; niv: number };
type Metric = 'giv' | 'niv';
type View = 'board' | 'cards' | 'tables';
const VIEWS: [View, string][] = [['board', 'ภาพรวม'], ['cards', 'การ์ด'], ['tables', 'ตารางละเอียด']];
type Col = { head: string; note: string; tip?: string; cell: (co: string) => ReactNode; total?: () => ReactNode };

const fmt1 = (n: number | null) => (n == null ? '–' : n.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const div = (a: number | undefined | null, b: number | undefined | null) => (a != null && b ? a / b : null);
const num = (n: number | null | undefined) => (n == null ? '–' : fmtInt(n));
const pctOf = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? (a / b) * 100 : null);
const short = (n: number | null | undefined) => (n == null ? '–' : fmtShort(n));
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

function ScoreTable({ title, desc, tip, companies, cols, group = true }: {
  title: string; desc: ReactNode; tip?: string; companies: string[]; cols: Col[]; group?: boolean;
}) {
  return (
    <div className="sc3">
      <div className="sc3-head">
        <b>{title}{tip && <InfoTip title={title}>{tip}</InfoTip>}</b>
        <span>{desc}</span>
      </div>
      <table className="rtable sc3-table">
        <thead>
          <tr>
            <th>บริษัท</th>
            {cols.map((c, i) => (
              <th key={c.head} className="r">
                <span className="sc3-th">
                  <span className="ov-th">{c.head}{c.tip && <InfoTip title={c.head} align={i === 0 ? 'start' : 'end'}>{c.tip}</InfoTip>}</span>
                  <small>{c.note}</small>
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {companies.map((co) => (
            <tr key={co}>
              <td className="strong"><span className="dot" style={{ background: COMPANY_COLORS[co] }} />{co}</td>
              {cols.map((c) => <td key={c.head} className="r" data-label={c.head}>{c.cell(co)}</td>)}
            </tr>
          ))}
        </tbody>
        {group && companies.length > 1 && (
          <tfoot>
            <tr>
              <td className="strong">รวมทั้งหมด</td>
              {cols.map((c) => <td key={c.head} className="r strong" data-label={c.head}>{c.total ? c.total() : ''}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function CardRow({ label, tip, nums, children }: { label: string; tip: string; nums: ReactNode; children: ReactNode }) {
  return (
    <li className="scc-row">
      <span className="scc-label">
        <span className="ov-th">{label}<InfoTip title={label}>{tip}</InfoTip></span>
        <small>{nums}</small>
      </span>
      <span className="scc-val">{children}</span>
    </li>
  );
}

export default function Scorecard({
  sc, companies, targets, tg, monthLabel, rangeLabel, labels, typeStats, maxRangeMonths, baseFull = {}, notes = [], isAdmin = false,
}: {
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
  const tgCell = () => <span className="muted">{tg.pct.toFixed(1)}%</span>;

  // ── 1. ยอดขายเทียบ Target (Target ตั้งเป็น GIV เสมอ) ──
  const tgt = (co: string) => targets[co]?.target ?? 0;
  const tgtSum = () => companies.reduce((t, co) => t + tgt(co), 0);
  const vsTarget: Col[] = [
    { head: 'Target', note: 'เป้าทั้งเดือน (GIV)', tip: TIP.target, cell: (co) => num(tgt(co) || null), total: () => num(tgtSum() || null) },
    { head: 'ยอดขาย GIV', note: 'เดือนที่เลือก', tip: TIP.giv, cell: (co) => <b>{num(S(co)?.month?.giv)}</b>, total: () => num(sum((s) => s.month?.giv)) },
    { head: 'Time gone', note: 'วันทำงานที่ผ่านไป ÷ ทั้งเดือน', tip: TIP.timeGone, cell: tgCell, total: tgCell },
    {
      head: '% ทำได้ (GIV ÷ Target)', note: 'สีเทียบ Time gone', tip: TIP.vsTarget,
      cell: (co) => <TgChip p={pctOf(S(co)?.month?.giv, tgt(co))} tg={tg.pct} />,
      total: () => <TgChip p={pctOf(sum((s) => s.month?.giv), tgtSum())} tg={tg.pct} />,
    },
  ];

  // ── 2. ยอดขายเทียบปีก่อน (ทั้งเดือน) แบบเดียวกับ Target ──
  const bf = (co: string) => baseFull[co]?.[metric] ?? 0;
  const bfTotal = () => companies.reduce((t, co) => t + bf(co), 0);
  const vsBase: Col[] = [
    { head: 'ปีก่อน (ทั้งเดือน)', note: 'เดือนเดียวกันปีก่อน เต็มเดือน', tip: TIP.base, cell: (co) => num(bf(co) || null), total: () => num(bfTotal() || null) },
    { head: `ยอดขาย ${M}`, note: 'เดือนที่เลือก', tip: metric === 'giv' ? TIP.giv : TIP.niv, cell: (co) => <b>{num(S(co)?.month?.[metric])}</b>, total: () => num(sum((s) => s.month?.[metric])) },
    { head: 'Time gone', note: 'วันทำงานที่ผ่านไป ÷ ทั้งเดือน', tip: TIP.timeGone, cell: tgCell, total: tgCell },
    { head: '% เทียบปีก่อน', note: 'สีเทียบ Time gone', tip: TIP.base, cell: (co) => <TgChip p={pctOf(S(co)?.month?.[metric], bf(co))} tg={tg.pct} />, total: () => <TgChip p={pctOf(sum((s) => s.month?.[metric]), bfTotal())} tg={tg.pct} /> },
  ];

  // ── 3–4. เทียบปีก่อน ช่วงเดียวกัน (สะสม) ──
  const yoy = (title: string, desc: ReactNode, tip: string, cur: (s: CompanyScore) => number | undefined, base: (s: CompanyScore) => number | undefined, onlySdo = false) => {
    const cos = onlySdo ? companies.filter((c) => c === 'SDO') : companies;
    return cos.length === 0 ? null : (
      <ScoreTable title={title} desc={desc} tip={tip} companies={cos} group={!onlySdo} cols={[
        { head: 'ปีก่อน (ช่วงเดียวกัน)', note: 'ถึงวันเดียวกันของปีก่อน', tip: TIP.yoySame, cell: (co) => num(S(co) ? base(S(co)!) : null), total: () => num(sum(base)) },
        { head: `ยอดขาย ${M} ปีนี้`, note: 'สะสมถึงวันล่าสุด', cell: (co) => <b>{num(S(co) ? cur(S(co)!) : null)}</b>, total: () => num(sum(cur)) },
        { head: 'เทียบปีก่อน', note: 'โตขึ้น / ลดลงกี่ %', tip: TIP.yoySame, cell: (co) => <YoYChip cur={S(co) ? cur(S(co)!) : null} base={S(co) ? base(S(co)!) : null} />, total: () => <YoYChip cur={sum(cur)} base={sum(base)} /> },
      ]} />
    );
  };

  // ── 5. เทียบค่าเฉลี่ย 3 / 6 เดือนก่อน (เดือนนี้อาจยังไม่จบ → สีเทียบ Time gone) ──
  const vsAvg: Col[] = [
    { head: 'เฉลี่ย 3 เดือนก่อน', note: labels.p3, tip: TIP.avgP, cell: (co) => num(S(co) ? avgOf(S(co)!, 'p3') : null), total: () => num(avgSum('p3')) },
    { head: 'เฉลี่ย 6 เดือนก่อน', note: labels.p6, tip: TIP.avgP, cell: (co) => num(S(co) ? avgOf(S(co)!, 'p6') : null), total: () => num(avgSum('p6')) },
    { head: `ยอดขาย ${M}`, note: 'เดือนที่เลือก', cell: (co) => <b>{num(S(co)?.month?.[metric])}</b>, total: () => num(sum((s) => s.month?.[metric])) },
    { head: '% เทียบเฉลี่ย 3 เดือน', note: 'สีเทียบ Time gone', tip: TIP.avgP, cell: (co) => <TgChip p={pctOf(S(co)?.month?.[metric], S(co) ? avgOf(S(co)!, 'p3') : null)} tg={tg.pct} />, total: () => <TgChip p={pctOf(sum((s) => s.month?.[metric]), avgSum('p3'))} tg={tg.pct} /> },
    { head: '% เทียบเฉลี่ย 6 เดือน', note: 'สีเทียบ Time gone', tip: TIP.avgP, cell: (co) => <TgChip p={pctOf(S(co)?.month?.[metric], S(co) ? avgOf(S(co)!, 'p6') : null)} tg={tg.pct} />, total: () => <TgChip p={pctOf(sum((s) => s.month?.[metric]), avgSum('p6'))} tg={tg.pct} /> },
  ];

  // ── 6. ร้านที่ซื้อ (Active Stores) ──
  const stores: Col[] = [
    {
      head: 'ร้านที่ซื้อ (Active Stores)', note: 'SDO นับ 3 เดือน · PDC / DC นับเดือนนี้', tip: TIP.stores,
      cell: (co) => S(co)?.storesActive ? <b>{fmtInt(S(co)!.storesActive!.active_stores)}</b> : wait,
    },
    {
      head: 'ร้านที่ซื้อ ช่วงที่เลือก', note: `ยอดรวม > 0 ใน ${rangeLabel}`, tip: TIP.storesRange,
      cell: (co) => sc.rangeTooLong ? <span className="muted">เกิน {maxRangeMonths} เดือน</span> : S(co)?.storesRange ? <b>{fmtInt(S(co)!.storesRange!.active_stores)}</b> : wait,
    },
    { head: 'บิล', note: 'บิลขายเดือนนี้', tip: TIP.bills, cell: (co) => num(S(co)?.month?.bills), total: () => num(sum((s) => s.month?.bills)) },
  ];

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

  // ── 7. ประสิทธิภาพการขาย แยกประเภทเซลล์ ──
  const visitRows = companies.flatMap((co) => (typeStats?.[co] ?? []).filter((t) => t.bills > 0).map((t) => ({ co, t })));

  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h3 className="card-title">Scorecard รายบริษัท · {monthLabel}</h3>
          <p className="card-sub">
            คิดเฉพาะเดือนสุดท้ายของช่วงที่เลือก · Time gone {tg.pct.toFixed(1)}% ({tg.elapsed} จาก {tg.total} วันทำงาน) · ตัวเลขเล็ก = ยอดจริง (ปีนี้ / ตัวเทียบ) · แตะ ⓘ เพื่อดูวิธีคิด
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
        const rows: { label: string; sub: string; tip: string; kind: 'tg' | 'yoy'; pair: (v: V, co: string | null) => [number | null, number | null] | null; bar?: boolean }[] = [
          { label: 'ยอดขายเทียบ Target', sub: 'GIV ÷ เป้าทั้งเดือน', tip: TIP.vsTarget, kind: 'tg', pair: (v) => [v.giv, v.target || null], bar: true },
          { label: 'เทียบปีก่อน (ทั้งเดือน)', sub: `${M} ÷ ปีก่อนเต็มเดือน`, tip: TIP.base, kind: 'tg', pair: (v) => [v.cur, v.base] },
          { label: 'โต / ลด เทียบปีก่อน', sub: `สะสม ${labels.cy} ช่วงเดียวกัน`, tip: `${TIP.yoySame} · ${TIP.cy}`, kind: 'yoy', pair: (v) => [v.cyCur, v.cyPrev] },
          ...(companies.includes('SDO') ? [{ label: 'โต / ลด ปีงบ P&G', sub: `SDO เท่านั้น · ${labels.fy}`, tip: `${TIP.yoySame} · ${TIP.fy}`, kind: 'yoy' as const, pair: (v: V, co: string | null) => (co === 'SDO' ? [v.fyCur, v.fyPrev] as [number | null, number | null] : null) }] : []),
          { label: 'เทียบเฉลี่ย 3 เดือนก่อน', sub: labels.p3, tip: TIP.avgP, kind: 'tg', pair: (v) => [v.cur, v.p3] },
          { label: 'เทียบเฉลี่ย 6 เดือนก่อน', sub: labels.p6, tip: TIP.avgP, kind: 'tg', pair: (v) => [v.cur, v.p6] },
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
                          <small>{short(cur)} / {short(base)}</small>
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
            <p className="bd-foot">ตัวเลขเล็กใต้ % = ยอดจริง (ปีนี้ / ตัวเทียบ) · ขีดดำบนแถบ = Time gone · ประสิทธิภาพการขายแยกประเภทเซลล์ ดูได้ที่ &quot;การ์ด&quot; หรือ &quot;ตารางละเอียด&quot;</p>
          </div>
        );
      })()}

      {view === 'cards' && (
        <div className="scc-grid">
          {cardKeys.map((co) => {
            const v = card(co);
            const pT = pctOf(v.giv, v.target);
            const pace = paceOf(pT, tg.pct);
            const types = co ? (typeStats?.[co] ?? []).filter((x) => x.bills > 0) : [];
            return (
              <article key={co ?? 'group'} className={`scc${co ? '' : ' scc-group'}`} style={co ? { borderTopColor: COMPANY_COLORS[co] } : undefined}>
                <header className="scc-head">
                  <b>{co ? <><span className="dot" style={{ background: COMPANY_COLORS[co] }} />{co}</> : 'รวมทั้งหมด'}</b>
                  {!co && <span className="muted">{companies.join(' + ')}</span>}
                </header>

                {/* ยอดขายเทียบ Target: แถบ % เทียบเส้น Time gone */}
                <div className="scc-hero">
                  <span className="eyebrow">ยอดขายเทียบ Target (GIV)<InfoTip title="ยอดขายเทียบ Target">{TIP.vsTarget}</InfoTip></span>
                  <span className="scc-big" style={{ color: pT == null ? undefined : paceText(pace) }}>{pT == null ? '–' : `${pT.toFixed(1)}%`}</span>
                  <span className="scc-bar" aria-hidden="true">
                    <span className="scc-fill" style={{ width: `${Math.min(Math.max(pT ?? 0, 0), 100)}%`, background: paceFillOf(pace) }} />
                    {tg.pct > 0 && <span className="scc-tg" style={{ left: `${Math.min(tg.pct, 100)}%` }} />}
                  </span>
                  <span className="scc-cap">
                    {short(v.giv)} / {short(v.target || null)} · Time gone {tg.pct.toFixed(1)}%
                    {pT == null || pace === 'none' ? '' : pace === 'ok' ? ' · ทันเวลา' : ` · ช้ากว่า Time gone ${(tg.pct - pT).toFixed(1)} จุด`}
                  </span>
                </div>

                <ul className="scc-list">
                  <CardRow label="เทียบปีก่อน (ทั้งเดือน)" tip={TIP.base} nums={<>{short(v.cur)} / {short(v.base)}</>}>
                    <TgChip p={pctOf(v.cur, v.base)} tg={tg.pct} />
                  </CardRow>
                  <CardRow label="เทียบปีก่อน ช่วงเดียวกัน" tip={`${TIP.yoySame} · ${TIP.cy}`} nums={<>สะสม {labels.cy} · {short(v.cyCur)} / {short(v.cyPrev)}</>}>
                    <YoYChip cur={v.cyCur} base={v.cyPrev} />
                  </CardRow>
                  {co === 'SDO' && (
                    <CardRow label="เทียบปีก่อน ปีงบ P&G" tip={`${TIP.yoySame} · ${TIP.fy}`} nums={<>{labels.fy} · {short(v.fyCur)} / {short(v.fyPrev)}</>}>
                      <YoYChip cur={v.fyCur} base={v.fyPrev} />
                    </CardRow>
                  )}
                  <CardRow label="เทียบเฉลี่ย 3 เดือนก่อน" tip={TIP.avgP} nums={<>{labels.p3} · {short(v.cur)} / {short(v.p3)}</>}>
                    <TgChip p={pctOf(v.cur, v.p3)} tg={tg.pct} />
                  </CardRow>
                  <CardRow label="เทียบเฉลี่ย 6 เดือนก่อน" tip={TIP.avgP} nums={<>{labels.p6} · {short(v.cur)} / {short(v.p6)}</>}>
                    <TgChip p={pctOf(v.cur, v.p6)} tg={tg.pct} />
                  </CardRow>
                </ul>

                <div className="scc-stats">
                  {co && (
                    <div>
                      <span className="ov-th">ร้านที่ซื้อ<small>{co === 'SDO' ? `3 เดือน (${labels.storesP3})` : 'เดือนนี้'}</small><InfoTip title="ร้านที่ซื้อ (Active Stores)">{TIP.stores}</InfoTip></span>
                      <b>{v.stores == null ? (sc.kpiReady ? '–' : 'รอข้อมูล') : fmtInt(v.stores)}</b>
                    </div>
                  )}
                  {co && (
                    <div>
                      <span className="ov-th">ร้านที่ซื้อ<small>ช่วงที่เลือก</small><InfoTip title="ร้านที่ซื้อ ช่วงที่เลือก">{TIP.storesRange}</InfoTip></span>
                      <b>{sc.rangeTooLong ? <span className="muted">เกิน {maxRangeMonths} เดือน</span> : v.storesRange == null ? '–' : fmtInt(v.storesRange)}</b>
                    </div>
                  )}
                  <div>
                    <span className="ov-th">บิล<small>เดือนนี้</small><InfoTip title="บิล">{TIP.bills}</InfoTip></span>
                    <b>{v.bills == null ? '–' : fmtInt(v.bills)}</b>
                  </div>
                </div>

                {types.length > 0 && (
                  <table className="scc-types">
                    <thead>
                      <tr>
                        <th><span className="ov-th">ประเภท<InfoTip title="ประสิทธิภาพการขาย">{TIP.productivity}</InfoTip></span></th>
                        <th className="r">บิล / วัน<small className="ov-sub">นับวันที่มีบิล</small></th>
                        <th className="r">รายการ / บิล</th>
                        <th className="r">บาท / บิล</th>
                      </tr>
                    </thead>
                    <tbody>
                      {types.map((x) => (
                        <tr key={x.type}>
                          <td>{SELLER_TYPE_LABEL[x.type]} <small className="muted">{x.sellers} คน</small></td>
                          <td className="r">{fmt1(div(x.bills, x.sellerDays))}</td>
                          <td className="r">{fmt1(div(x.lines, x.bills))}</td>
                          <td className="r">{fmtInt(x[metric] / x.bills)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </article>
            );
          })}
        </div>
      )}

      {view === 'tables' && (
      <div className="sc3-list">
        <ScoreTable title="1. ยอดขายเทียบ Target" companies={companies} cols={vsTarget} tip={TIP.vsTarget}
          desc={<>ยอดขายเดือนที่เลือก ({monthLabel}) เทียบเป้าทั้งเดือนจากชีต BEST · ใช้ GIV เสมอ เพราะ Target ตั้งเป็น GIV</>} />

        <ScoreTable title="2. ยอดขายเทียบปีก่อน (ทั้งเดือน)" companies={companies} cols={vsBase} tip={TIP.base}
          desc={<>{M} เดือนที่เลือก เทียบยอดเดือนเดียวกันของปีก่อน <b>เต็มเดือน</b> (แบบเดียวกับ Target)</>} />

        {yoy('3. เทียบปีก่อน ช่วงเดียวกัน · สะสมตั้งแต่ ม.ค.', <>{M} สะสม {labels.cy} เทียบช่วงวันเดียวกันของปีก่อน</>, `${TIP.yoySame} · ${TIP.cy}`, (s) => s.cy.cur?.[metric], (s) => s.cy.prev?.[metric])}

        {yoy('4. เทียบปีก่อน ช่วงเดียวกัน · ปีงบ P&G (SDO)', <>{M} สะสมตามปีงบ P&amp;G เริ่ม ก.ค. ({labels.fy}) เทียบช่วงเดียวกันของปีก่อน · ใช้กับ SDO เท่านั้น</>, `${TIP.yoySame} · ${TIP.fy}`, (s) => s.fy.cur?.[metric], (s) => s.fy.prev?.[metric], true)}

        <ScoreTable title="5. เทียบค่าเฉลี่ย 3 / 6 เดือนก่อน" companies={companies} cols={vsAvg} tip={TIP.avgP}
          desc={<>เฉลี่ย = ยอดรวม 3 / 6 เดือนเต็มก่อนหน้า ÷ จำนวนเดือน · % = เดือนนี้ ÷ ค่าเฉลี่ย × 100</>} />

        <ScoreTable title="6. ร้านที่ซื้อ (Active Stores)" companies={companies} cols={stores} tip={TIP.stores}
          desc={<>จำนวนร้านไม่ซ้ำที่ยอดซื้อรวม &gt; 0 (1 ร้านนับ 1 ไม่ว่าซื้อกี่บิล) · SDO นับ 3 เดือน ({labels.storesP3}) · PDC / DC นับเดือนนี้ ไม่รวมเอกสาร RFCCA</>} />

        <div className="sc3">
          <div className="sc3-head">
            <b>7. ประสิทธิภาพการขาย · แยกประเภทเซลล์<InfoTip title="ประสิทธิภาพการขาย">{TIP.productivity}</InfoTip></b>
            <span>Credit / Van / Presale วันทำงานไม่เท่ากัน จึงคิดแยก · บิล / วัน นับเฉพาะวันที่มีบิล</span>
          </div>
          {!typeStats ? (
            <p className="empty">
              {SECTION_FAIL_TEXT}
              {isAdmin && <code className="ov-code">ยังไม่มีข้อมูลรายเซลล์ (dashboard_kpi_seller · supabase/seller_kpi.sql)</code>}
            </p>
          ) : (
            <table className="rtable sc3-table">
              <thead>
                <tr>
                  <th>บริษัท · ประเภท</th>
                  <th className="r"><span className="sc3-th">เซลล์<small>ที่มีบิล</small></span></th>
                  <th className="r"><span className="sc3-th">วันที่มีบิล<small>เฉลี่ย / คน</small></span></th>
                  <th className="r"><span className="sc3-th">บิล<small>จำนวนบิล</small></span></th>
                  <th className="r"><span className="sc3-th">บิล / วัน<small>นับวันที่มีบิล</small></span></th>
                  <th className="r"><span className="sc3-th">รายการ / บิล<small>บรรทัดสินค้า ÷ บิล</small></span></th>
                  <th className="r"><span className="sc3-th">บาท / บิล<small>{M} ÷ บิล</small></span></th>
                </tr>
              </thead>
              <tbody>
                {visitRows.map(({ co, t }, i) => (
                  <tr key={`${co}|${t.type}`} className={i > 0 && visitRows[i - 1].co !== co ? 'sc3-break' : ''}>
                    <td className="strong"><span className="dot" style={{ background: COMPANY_COLORS[co] }} />{co} · {SELLER_TYPE_LABEL[t.type]}</td>
                    <td className="r" data-label="เซลล์ที่มีบิล">{fmtInt(t.sellers)}</td>
                    <td className="r" data-label="วันที่มีบิลเฉลี่ย / คน">{fmt1(div(t.sellerDays, t.sellers))}</td>
                    <td className="r" data-label="บิล">{fmtInt(t.bills)}</td>
                    <td className="r strong" data-label="บิล / วัน (นับวันที่มีบิล)">{fmt1(div(t.bills, t.sellerDays))}</td>
                    <td className="r strong" data-label="รายการ / บิล">{fmt1(div(t.lines, t.bills))}</td>
                    <td className="r" data-label="บาท / บิล">{t.bills ? fmtInt(t[metric] / t.bills) : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      )}

      {!sc.kpiReady && (
        <p className="note" style={{ marginTop: 12 }}>
          ช่อง &quot;รอข้อมูล&quot; (ร้านที่ซื้อ) ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ
          {isAdmin && <code className="ov-code">ยังไม่มีข้อมูลร้านค้า (dashboard_kpi · supabase/kpi_store.sql และรอคำนวณย้อนหลัง)</code>}
        </p>
      )}
    </section>
  );
}
