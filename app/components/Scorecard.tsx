'use client';

// Scorecard รายบริษัท — ตารางแบบเดียวกับ "ยอดขายรายสาขา": 1 แถว = 1 บริษัท (+ Group) · คอลัมน์ = ตัวเลขจริงสองฝั่ง + %
//   หัวคอลัมน์เป็นภาษาอังกฤษตามไฟล์ KPI ฝ่ายขาย พร้อมคำอธิบายภาษาไทยตัวเล็กใต้หัว · ใต้ชื่อตารางมีวิธีคิด
import { useState, type ReactNode } from 'react';
import type { Scorecard as ScorecardData, CompanyScore } from '@/app/lib/scorecard';
import type { TimeGone } from '@/app/lib/workdays';
import { COMPANY_COLORS, fmtInt, fmtShort } from '@/app/lib/format';
import { SELLER_TYPE_LABEL, type SellerType } from '@/app/lib/sellerType';

export type TypeStat = { type: SellerType; sellers: number; sellerDays: number; bills: number; lines: number; giv: number; niv: number };
type Metric = 'giv' | 'niv';
type View = 'cards' | 'tables';
type Col = { head: string; note: string; cell: (co: string) => ReactNode; total?: () => ReactNode };

const fmt1 = (n: number | null) => (n == null ? '–' : n.toLocaleString('th-TH', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
const div = (a: number | undefined | null, b: number | undefined | null) => (a != null && b ? a / b : null);
const num = (n: number | null | undefined) => (n == null ? '–' : fmtInt(n));

// % เทียบฐาน: ≥ 100 เขียว ▲ / ต่ำกว่า แดง ▼ (เป็นตัวเดียวที่มีสี)
function Index({ cur, base }: { cur: number | null | undefined; base: number | null | undefined }) {
  if (cur == null || !base) return <span className="muted">–</span>;
  const p = (cur / base) * 100;
  return <b className={`sc-chip ${p >= 100 ? 'up' : 'down'}`}>{p >= 100 ? '▲' : '▼'} {p.toFixed(1)}%</b>;
}

function ScoreTable({ title, desc, companies, cols, group = true }: {
  title: string; desc: ReactNode; companies: string[]; cols: Col[]; group?: boolean;
}) {
  return (
    <div className="sc3">
      <div className="sc3-head"><b>{title}</b><span>{desc}</span></div>
      <table className="rtable sc3-table">
        <thead>
          <tr>
            <th>Company</th>
            {cols.map((c) => <th key={c.head} className="r"><span className="sc3-th">{c.head}<small>{c.note}</small></span></th>)}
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
              <td className="strong">Group</td>
              {cols.map((c) => <td key={c.head} className="r strong" data-label={c.head}>{c.total ? c.total() : ''}</td>)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

// ── มุมมองการ์ด: 1 การ์ด = 1 บริษัท ──
const pctOf = (a: number | null | undefined, b: number | null | undefined) => (a != null && b ? (a / b) * 100 : null);
const short = (n: number | null | undefined) => (n == null ? '–' : fmtShort(n));

// ป้าย % : mode 'tg' = เทียบ Time gone (เดือนที่ยังไม่จบ) · 'idx' = เทียบ 100%
function Chip({ p, tg, mode }: { p: number | null; tg: number; mode: 'tg' | 'idx' }) {
  if (p == null) return <span className="muted">–</span>;
  const good = mode === 'tg' ? p >= tg : p >= 100;
  return <b className={`sc-chip ${good ? 'up' : 'down'}`}>{good ? '▲' : '▼'} {p.toFixed(1)}%</b>;
}

function CardRow({ label, hint, nums, children }: { label: string; hint: string; nums: ReactNode; children: ReactNode }) {
  return (
    <li className="scc-row" title={hint}>
      <span className="scc-label">{label}<small>{nums}</small></span>
      <span className="scc-val">{children}</span>
    </li>
  );
}

export default function Scorecard({
  sc, companies, targets, tg, monthLabel, rangeLabel, labels, typeStats, maxRangeMonths, baseFull = {},
}: {
  baseFull?: Record<string, { giv: number; niv: number }>;
  sc: ScorecardData; companies: string[]; targets: Record<string, { target: number; be: number }>;
  tg: TimeGone; monthLabel: string; rangeLabel: string;
  labels: { cy: string; fy: string; p3: string; p6: string; storesP3: string };
  typeStats: Record<string, TypeStat[]> | null; maxRangeMonths: number;
}) {
  const [metric, setMetric] = useState<Metric>('giv');
  const [view, setView] = useState<View>('cards');
  const M = metric.toUpperCase();
  const S = (co: string): CompanyScore | undefined => sc.byCompany[co];
  // รวม Group จากทุกบริษัท
  const sum = (get: (s: CompanyScore) => number | undefined | null) =>
    companies.reduce((t, co) => t + (S(co) ? get(S(co)!) ?? 0 : 0), 0);
  const avgOf = (s: CompanyScore, p: 'p3' | 'p6') => {
    const n = p === 'p3' ? s.p3Months : s.p6Months;
    return s[p] && n ? s[p]![metric] / n : null;
  };
  const wait = <span className="muted">{sc.kpiReady ? '–' : 'รอข้อมูล'}</span>;

  // ── 1. Sales vs Target (Target ตั้งเป็น GIV เสมอ) ──
  const tgt = (co: string) => targets[co]?.target ?? 0;
  // % vs Target เทียบ Time gone: มากกว่า = เขียว · ไม่ถึง = สีปกติ
  const vsTg = (p: number | null) => p == null ? '–' : <b className={p * 100 >= tg.pct ? 'sc-good' : undefined}>{(p * 100).toFixed(1)}%</b>;
  const vsTarget: Col[] = [
    { head: 'Target', note: 'เป้าทั้งเดือน (GIV)', cell: (co) => num(tgt(co)), total: () => num(companies.reduce((t, co) => t + tgt(co), 0)) },
    { head: 'Sales MTD', note: 'GIV เดือนนี้ถึงวันล่าสุด', cell: (co) => <b>{num(S(co)?.month?.giv)}</b>, total: () => num(sum((s) => s.month?.giv)) },
    { head: 'Time gone', note: 'วันทำงานที่ผ่านไป ÷ ทั้งเดือน', cell: () => <span className="muted">{tg.pct.toFixed(1)}%</span>, total: () => `${tg.pct.toFixed(1)}%` },
    {
      head: '% vs Target', note: 'เขียว = มากกว่า Time gone',
      cell: (co) => vsTg(div(S(co)?.month?.giv, tgt(co))),
      total: () => vsTg(div(sum((s) => s.month?.giv), companies.reduce((a, co) => a + tgt(co), 0))),
    },
  ];

  // ── 2. Sales vs Base / YA ──
  const yoy = (title: string, desc: ReactNode, cur: (s: CompanyScore) => number | undefined, base: (s: CompanyScore) => number | undefined, onlySdo = false) => {
    const cos = onlySdo ? companies.filter((c) => c === 'SDO') : companies;
    return cos.length === 0 ? null : (
      <ScoreTable title={title} desc={desc} companies={cos} group={!onlySdo} cols={[
        { head: 'YA', note: 'ช่วงเดียวกันของปีก่อน', cell: (co) => num(S(co) ? base(S(co)!) : null), total: () => num(sum(base)) },
        { head: `Sales ${M}`, note: 'ปีนี้', cell: (co) => <b>{num(S(co) ? cur(S(co)!) : null)}</b>, total: () => num(sum(cur)) },
        { head: 'Index', note: 'ปีนี้ ÷ ปีก่อน × 100', cell: (co) => <Index cur={S(co) ? cur(S(co)!) : null} base={S(co) ? base(S(co)!) : null} />, total: () => <Index cur={sum(cur)} base={sum(base)} /> },
      ]} />
    );
  };
  // ── 2. Sales vs Base: Base = เดือนเดียวกันของปีก่อน "เต็มเดือน" (แบบเดียวกับ Target) ──
  const bf = (co: string) => baseFull[co]?.[metric] ?? 0;
  const bfTotal = () => companies.reduce((t, co) => t + bf(co), 0);
  const vsBase: Col[] = [
    { head: 'Base', note: 'เดือนเดียวกันปีก่อน เต็มเดือน', cell: (co) => num(bf(co) || null), total: () => num(bfTotal() || null) },
    { head: `Sales ${M} MTD`, note: 'เดือนนี้ถึงวันล่าสุด', cell: (co) => <b>{num(S(co)?.month?.[metric])}</b>, total: () => num(sum((s) => s.month?.[metric])) },
    { head: 'Time gone', note: 'วันทำงานที่ผ่านไป ÷ ทั้งเดือน', cell: () => <span className="muted">{tg.pct.toFixed(1)}%</span>, total: () => `${tg.pct.toFixed(1)}%` },
    { head: '% vs Base', note: 'เขียว = มากกว่า Time gone', cell: (co) => vsTg(div(S(co)?.month?.[metric], bf(co))), total: () => vsTg(div(sum((s) => s.month?.[metric]), bfTotal())) },
  ];

  // ── 3. Sales vs ค่าเฉลี่ย 3 / 6 เดือนก่อน ──
  const vsAvg: Col[] = [
    { head: 'Avg P3', note: `เฉลี่ย/เดือน ${labels.p3}`, cell: (co) => num(S(co) ? avgOf(S(co)!, 'p3') : null), total: () => num(companies.reduce((t, co) => t + (S(co) ? avgOf(S(co)!, 'p3') ?? 0 : 0), 0)) },
    { head: 'Avg P6', note: `เฉลี่ย/เดือน ${labels.p6}`, cell: (co) => num(S(co) ? avgOf(S(co)!, 'p6') : null), total: () => num(companies.reduce((t, co) => t + (S(co) ? avgOf(S(co)!, 'p6') ?? 0 : 0), 0)) },
    { head: `Sales ${M} MTD`, note: 'เดือนนี้ถึงวันล่าสุด', cell: (co) => <b>{num(S(co)?.month?.[metric])}</b>, total: () => num(sum((s) => s.month?.[metric])) },
    { head: '% vs P3', note: 'เดือนนี้ ÷ Avg P3 × 100', cell: (co) => <Index cur={S(co)?.month?.[metric]} base={S(co) ? avgOf(S(co)!, 'p3') : null} />, total: () => <Index cur={sum((s) => s.month?.[metric])} base={companies.reduce((t, co) => t + (S(co) ? avgOf(S(co)!, 'p3') ?? 0 : 0), 0)} /> },
    { head: '% vs P6', note: 'เดือนนี้ ÷ Avg P6 × 100', cell: (co) => <Index cur={S(co)?.month?.[metric]} base={S(co) ? avgOf(S(co)!, 'p6') : null} />, total: () => <Index cur={sum((s) => s.month?.[metric])} base={companies.reduce((t, co) => t + (S(co) ? avgOf(S(co)!, 'p6') ?? 0 : 0), 0)} /> },
  ];

  // ── 4. Active Stores ──
  const stores: Col[] = [
    {
      head: 'Active Stores', note: 'SDO นับ 3 เดือน · PDC/DC นับเดือนนี้',
      cell: (co) => S(co)?.storesActive ? <b>{fmtInt(S(co)!.storesActive!.active_stores)}</b> : wait,
    },
    {
      head: 'Active Stores (ช่วงที่เลือก)', note: `ร้านที่ยอดรวม > 0 ใน ${rangeLabel}`,
      cell: (co) => sc.rangeTooLong ? <span className="muted">เกิน {maxRangeMonths} เดือน</span> : S(co)?.storesRange ? <b>{fmtInt(S(co)!.storesRange!.active_stores)}</b> : wait,
    },
    { head: 'Bills', note: 'จำนวนบิลขายเดือนนี้', cell: (co) => num(S(co)?.month?.bills), total: () => num(sum((s) => s.month?.bills)) },
  ];

  // ── มุมมองการ์ด: ค่าของแต่ละบริษัท + Group (รวมทุกบริษัท) ──
  const card = (co: string | null) => {
    const one = (fn: (s: CompanyScore) => number | null | undefined) => (co ? (S(co) ? fn(S(co)!) ?? null : null) : sum((s) => fn(s)));
    return {
      target: co ? tgt(co) : companies.reduce((a, c) => a + tgt(c), 0),
      giv: one((s) => s.month?.giv),
      cur: one((s) => s.month?.[metric]),
      base: co ? bf(co) || null : bfTotal() || null,
      cyCur: one((s) => s.cy.cur?.[metric]), cyPrev: one((s) => s.cy.prev?.[metric]),
      fyCur: co === 'SDO' ? one((s) => s.fy.cur?.[metric]) : null, fyPrev: co === 'SDO' ? one((s) => s.fy.prev?.[metric]) : null,
      p3: co ? (S(co) ? avgOf(S(co)!, 'p3') : null) : companies.reduce((a, c) => a + (S(c) ? avgOf(S(c)!, 'p3') ?? 0 : 0), 0),
      p6: co ? (S(co) ? avgOf(S(co)!, 'p6') : null) : companies.reduce((a, c) => a + (S(c) ? avgOf(S(c)!, 'p6') ?? 0 : 0), 0),
      stores: co ? S(co)?.storesActive?.active_stores ?? null : null,
      storesRange: co && !sc.rangeTooLong ? S(co)?.storesRange?.active_stores ?? null : null,
      bills: one((s) => s.month?.bills),
    };
  };
  const cardKeys: (string | null)[] = companies.length > 1 ? [null, ...companies] : companies; // Group ก่อน

  // ── 5. การเข้าพบ แยกประเภทเซลล์ ──
  const visitRows = companies.flatMap((co) => (typeStats?.[co] ?? []).filter((t) => t.bills > 0).map((t) => ({ co, t })));

  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h3 className="card-title">Scorecard รายบริษัท · {monthLabel}</h3>
          <p className="card-sub">
            ทุกตารางแสดงตัวเลขจริงทั้งสองฝั่ง แล้วค่อยเป็น % · ▲ เขียว = ถึง / เกินฐาน · ▼ แดง = ต่ำกว่าฐาน ·
            Time gone {tg.pct.toFixed(1)}% ({tg.elapsed} จาก {tg.total} วันทำงาน)
          </p>
        </div>
        <div className="scc-toggles">
          <div className="seg" role="tablist" aria-label="มุมมอง">
            <button type="button" role="tab" aria-selected={view === 'cards'} className={view === 'cards' ? 'on' : ''} onClick={() => setView('cards')}>การ์ด</button>
            <button type="button" role="tab" aria-selected={view === 'tables'} className={view === 'tables' ? 'on' : ''} onClick={() => setView('tables')}>ตารางละเอียด</button>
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

      {view === 'cards' && (
        <>
          <div className="scc-grid">
            {cardKeys.map((co) => {
              const v = card(co);
              const pT = pctOf(v.giv, v.target);
              const types = co ? (typeStats?.[co] ?? []).filter((x) => x.bills > 0) : [];
              return (
                <article key={co ?? 'group'} className={`scc${co ? '' : ' scc-group'}`} style={co ? { borderTopColor: COMPANY_COLORS[co] } : undefined}>
                  <header className="scc-head">
                    <b>{co ? <><span className="dot" style={{ background: COMPANY_COLORS[co] }} />{co}</> : 'Group (รวม)'}</b>
                    {!co && <span className="muted">SDO + PDC + DC</span>}
                  </header>

                  {/* Sales vs Target: แถบ % เทียบเส้น Time gone */}
                  <div className="scc-hero">
                    <span className="eyebrow">Sales vs Target (GIV)</span>
                    <span className={`scc-big ${pT == null ? '' : pT >= tg.pct ? 'good' : 'bad'}`}>{pT == null ? '–' : `${pT.toFixed(1)}%`}</span>
                    <span className="scc-bar" aria-hidden="true">
                      <span className={`scc-fill ${pT != null && pT >= tg.pct ? 'good' : 'bad'}`} style={{ width: `${Math.min(pT ?? 0, 100)}%` }} />
                      <span className="scc-tg" style={{ left: `${Math.min(tg.pct, 100)}%` }} />
                    </span>
                    <span className="scc-cap">{short(v.giv)} / {short(v.target || null)} · Time gone {tg.pct.toFixed(1)}%{pT != null ? (pT >= tg.pct ? ' · ทันเป้า' : ` · ขาด ${(tg.pct - pT).toFixed(1)}%`) : ''}</span>
                  </div>

                  <ul className="scc-list">
                    <CardRow label="vs Base" hint="เดือนนี้ ÷ เดือนเดียวกันปีก่อนเต็มเดือน · เขียว = ถึง Time gone" nums={<>{short(v.cur)} / {short(v.base)}</>}>
                      <Chip p={pctOf(v.cur, v.base)} tg={tg.pct} mode="tg" />
                    </CardRow>
                    <CardRow label="vs YA (CY)" hint={`สะสม ${labels.cy} ÷ ช่วงเดียวกันปีก่อน`} nums={<>{short(v.cyCur)} / {short(v.cyPrev)}</>}>
                      <Chip p={pctOf(v.cyCur, v.cyPrev)} tg={tg.pct} mode="idx" />
                    </CardRow>
                    {co === 'SDO' && (
                      <CardRow label="vs YA (FYTD)" hint={`ปีงบ P&G ${labels.fy} ÷ ช่วงเดียวกันปีก่อน`} nums={<>{short(v.fyCur)} / {short(v.fyPrev)}</>}>
                        <Chip p={pctOf(v.fyCur, v.fyPrev)} tg={tg.pct} mode="idx" />
                      </CardRow>
                    )}
                    <CardRow label="vs Avg 3 เดือน" hint={`เดือนนี้ ÷ เฉลี่ยต่อเดือน ${labels.p3} · เขียว = ถึง Time gone`} nums={<>{short(v.cur)} / {short(v.p3)}</>}>
                      <Chip p={pctOf(v.cur, v.p3)} tg={tg.pct} mode="tg" />
                    </CardRow>
                    <CardRow label="vs Avg 6 เดือน" hint={`เดือนนี้ ÷ เฉลี่ยต่อเดือน ${labels.p6} · เขียว = ถึง Time gone`} nums={<>{short(v.cur)} / {short(v.p6)}</>}>
                      <Chip p={pctOf(v.cur, v.p6)} tg={tg.pct} mode="tg" />
                    </CardRow>
                  </ul>

                  <div className="scc-stats">
                    {co && (
                      <div title={co === 'SDO' ? `ร้านที่ยอดรวม > 0 ใน ${labels.storesP3}` : 'ร้านที่ยอดรวม > 0 เดือนนี้'}>
                        <span>Active Stores<small>{co === 'SDO' ? '3 เดือน' : 'เดือนนี้'}</small></span>
                        <b>{v.stores == null ? (sc.kpiReady ? '–' : 'รอข้อมูล') : fmtInt(v.stores)}</b>
                      </div>
                    )}
                    {co && (
                      <div title={`ร้านที่ยอดรวม > 0 ใน ${rangeLabel}`}>
                        <span>Active Stores<small>ช่วงที่เลือก</small></span>
                        <b>{sc.rangeTooLong ? <span className="muted">เกิน {maxRangeMonths} เดือน</span> : v.storesRange == null ? '–' : fmtInt(v.storesRange)}</b>
                      </div>
                    )}
                    <div><span>Bills<small>เดือนนี้</small></span><b>{v.bills == null ? '–' : fmtInt(v.bills)}</b></div>
                  </div>

                  {types.length > 0 && (
                    <table className="scc-types">
                      <thead><tr><th>ประเภท</th><th className="r" title="บิล ÷ วันทำงานรวม">Call/Day</th><th className="r" title="บรรทัดสินค้า ÷ บิล">Line/Bill</th><th className="r" title={`${M} ÷ บิล`}>฿/Bill</th></tr></thead>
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
          <p className="scc-note">
            <b>อ่านยังไง:</b> ▲ เขียว = ดี · ▼ แดง = ต่ำกว่าเกณฑ์ ·
            ตัวที่เทียบ <b>ทั้งเดือน</b> (Target / Base / Avg 3, 6 เดือน) ใช้เกณฑ์ <b>Time gone {tg.pct.toFixed(1)}%</b> เพราะเดือนนี้ยังไม่จบ ·
            ตัวที่เทียบ <b>ปีก่อนช่วงเดียวกัน</b> (YA CY / FYTD) ใช้เกณฑ์ 100% ·
            ตัวเลขเล็ก = ยอดจริง (ปีนี้ / ฐาน) · ชี้ที่แต่ละแถวเพื่อดูวิธีคิด · กด <b>ตารางละเอียด</b> เพื่อดูตัวเลขเต็ม
          </p>
        </>
      )}

      {view === 'tables' && (
      <div className="sc3-list">
        <ScoreTable title="1. Sales vs Target" companies={companies} cols={vsTarget}
          desc={<>ยอดขายเดือนนี้เทียบเป้าทั้งเดือนจาก Google Sheet · % สีเขียว = ถึง Time gone แล้ว (ใช้ GIV เสมอ เพราะ Target ตั้งเป็น GIV)</>} />

        <ScoreTable title="2. Sales vs Base" companies={companies} cols={vsBase}
          desc={<>{M} เดือนนี้ ({monthLabel}) เทียบ Base = ยอดเดือนเดียวกันของปีก่อน <b>เต็มเดือน</b> · % สีเขียว = มากกว่า Time gone แล้ว</>} />

        {yoy('3. Sales vs YA (CY)', <>{M} สะสมตั้งแต่ ม.ค. ถึงปัจจุบัน ({labels.cy}) เทียบช่วงเดียวกันของปีก่อน</>, (s) => s.cy.cur?.[metric], (s) => s.cy.prev?.[metric])}

        {yoy('4. Sales vs YA (FYTD) · SDO', <>{M} สะสมตามปีงบ P&amp;G เริ่ม ก.ค. ({labels.fy}) เทียบช่วงเดียวกันของปีก่อน · ใช้กับ SDO เท่านั้น</>, (s) => s.fy.cur?.[metric], (s) => s.fy.prev?.[metric], true)}

        <ScoreTable title="5. Sales P3 / P6" companies={companies} cols={vsAvg}
          desc={<>Avg = ยอดรวม 3 / 6 เดือนก่อนหน้า ÷ จำนวนเดือน · % = เดือนนี้ ÷ Avg × 100 (เดือนที่ยังไม่จบจะต่ำกว่า 100% เป็นปกติ)</>} />

        <ScoreTable title="6. Active Stores" companies={companies} cols={stores}
          desc={<>จำนวนร้านไม่ซ้ำที่ยอดซื้อรวม &gt; 0 (1 ร้านนับ 1 ไม่ว่าซื้อกี่บิล) · SDO นับ 3 เดือน ({labels.storesP3}) · PDC / DC นับเดือนนี้ ไม่รวมเอกสาร RFCCA</>} />

        <div className="sc3">
          <div className="sc3-head">
            <b>7. Productivity · แยกประเภทเซลล์</b>
            <span>
              Credit / Van / Presale วันทำงานไม่เท่ากัน จึงคิดแยก ·
              <b> Avg Work Days</b> = วันที่เซลล์แต่ละคนมีบิล รวมกัน ÷ จำนวนเซลล์ ·
              <b> Call/Day</b> = บิล ÷ วันทำงานรวม ·
              <b> Line/Bill</b> = บรรทัดสินค้า ÷ บิล (PDC / DC นับเฉพาะบรรทัด &gt; 1 บาท) ·
              <b> Baht/Bill</b> = {M} ÷ บิล
            </span>
          </div>
          {!typeStats ? (
            <p className="empty">รอข้อมูลรายเซลล์ — รัน supabase/seller_kpi.sql ใน Supabase ก่อน</p>
          ) : (
            <table className="rtable sc3-table">
              <thead>
                <tr>
                  <th>Company · Type</th>
                  <th className="r"><span className="sc3-th">Sellers<small>เซลล์ที่มีบิล</small></span></th>
                  <th className="r"><span className="sc3-th">Avg Work Days<small>วันทำงานเฉลี่ย/คน</small></span></th>
                  <th className="r"><span className="sc3-th">Bills<small>จำนวนบิล</small></span></th>
                  <th className="r"><span className="sc3-th">Call/Day<small>บิล/คน/วัน</small></span></th>
                  <th className="r"><span className="sc3-th">Line/Bill<small>บรรทัด/บิล</small></span></th>
                  <th className="r"><span className="sc3-th">Baht/Bill<small>{M}/บิล</small></span></th>
                </tr>
              </thead>
              <tbody>
                {visitRows.map(({ co, t }, i) => (
                  <tr key={`${co}|${t.type}`} className={i > 0 && visitRows[i - 1].co !== co ? 'sc3-break' : ''}>
                    <td className="strong"><span className="dot" style={{ background: COMPANY_COLORS[co] }} />{co} · {SELLER_TYPE_LABEL[t.type]}</td>
                    <td className="r" data-label="Sellers">{fmtInt(t.sellers)}</td>
                    <td className="r" data-label="Avg Work Days">{fmt1(div(t.sellerDays, t.sellers))}</td>
                    <td className="r" data-label="Bills">{fmtInt(t.bills)}</td>
                    <td className="r strong" data-label="Call/Day">{fmt1(div(t.bills, t.sellerDays))}</td>
                    <td className="r strong" data-label="Line/Bill">{fmt1(div(t.lines, t.bills))}</td>
                    <td className="r" data-label="Baht/Bill">{t.bills ? fmtInt(t[metric] / t.bills) : '–'}</td>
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
          ช่อง &quot;รอข้อมูล&quot; (Active Stores) จะขึ้นหลังรัน supabase/kpi_store.sql และรอคำนวณย้อนหลังเสร็จ
        </p>
      )}
    </section>
  );
}
