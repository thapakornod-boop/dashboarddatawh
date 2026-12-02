'use client';

import { useMemo, useRef, useState } from 'react';
import type { BranchPrincRow } from '@/app/lib/api';
import { COMPANY_COLORS, fmtInt, fmtNum, fmtShort, paceColor } from '@/app/lib/format';
import { rank as branchRank } from '@/app/lib/branchOrder';
import { TIP } from '@/app/lib/overviewTips';
import InfoTip from '@/app/components/InfoTip';
import PaceLegend from '@/app/components/PaceLegend';

// สัดส่วนยอดขาย: ภาพรวมทั้งหมดก่อน → เลือกบริษัท → เห็น Principal ทั้งหมดของบริษัทนั้น (ไม่มี scroll)
// → กด Principal เพื่อเจาะดูว่า สาขาไหน / เซลล์คนไหน ขายได้มากที่สุด
// rows   = 1 แถวต่อเซลล์ (ยอดตามตารางสรุปหลัก ใช้เมื่อยังไม่มี detail)
// detail = บริษัท × สาขา × เซลล์ × Princ (Princ แยกตามรหัสสินค้า) — มีแล้วใช้ตัวนี้ทั้งรายการ Princ และการเจาะดู
export type CompanyPrincRow = { company: string; princ: string; giv: number; niv: number };

type Metric = 'giv' | 'niv';
const ALL = 'ทั้งหมด';
const BRANCH_SELLERS = 8; // เซลล์ต่อสาขาที่โชว์ก่อนกด "ดูทั้งหมด"

const R = 70;
const STROKE = 22;
const C = 2 * Math.PI * R;
const GAP = 2.5; // ช่องว่างระหว่างชิ้น (ตามเส้นรอบวง)

// รวมค่าเป็นกลุ่มแล้วเรียงมาก → น้อย
function rankBy<T>(list: T[], key: (r: T) => string, value: (r: T) => number) {
  const m = new Map<string, { key: string; value: number; rows: T[] }>();
  for (const r of list) {
    const k = key(r);
    const x = m.get(k) ?? { key: k, value: 0, rows: [] };
    x.value += value(r);
    x.rows.push(r);
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.value - a.value);
}

// coStats = Target / Base (ยอดปีก่อนทั้งเดือน) / จำนวนเซลล์ที่มียอด ของแต่ละบริษัท (การ์ดบริษัทด้านบน)
export type CoStat = { target: number; prev: { giv: number; niv: number }; sellers: number };

// targets = Target ราย บริษัท × สาขา × Princ (ชีต) · prevDetail = Base ยอดปีก่อนทั้งเดือน ราย สาขา × เซลล์ × Princ — ใช้ในหน้าต่างเจาะดู Principal
export type PrincTarget = { company: string; branch: string; principal: string; target: number };
export type SellerTarget = { company: string; seller: string; principal: string; target: number };

// targetOk / baseOk = ทุกเดือนในช่วงมี Target / ยอดปีก่อน → ไม่ครบไม่คิด % (กัน % สูงเกินจริง) · notes = คำเตือนที่แสดงข้าง %
// periodLabel = ป้ายช่วงของยอด (แทนคำว่า MTD) เช่น "1–2 ธ.ค. 2026" / "ทั้งเดือน พ.ย. 2026"
export default function CompanyShare({
  rows, companies, detail, sellerNames = {}, sellerChannels = {}, nMonths = 1, hasPrev = false,
  targets = [], prevDetail = [], baseLabel = '', sellerTargets = [], timeGonePct = 0, id,
  periodLabel = '', targetOk = true, baseOk = true, notes = [],
}: {
  id?: string;
  rows: CompanyPrincRow[]; companies: string[]; detail?: BranchPrincRow[] | null;
  sellerNames?: Record<string, string>; sellerChannels?: Record<string, string>;
  coStats?: Record<string, CoStat>; nMonths?: number; hasPrev?: boolean; prevLabel?: string;
  targets?: PrincTarget[]; prevDetail?: BranchPrincRow[]; baseLabel?: string;
  sellerTargets?: SellerTarget[]; timeGonePct?: number;
  periodLabel?: string; targetOk?: boolean; baseOk?: boolean; notes?: string[];
}) {
  // "KVN008 (VAN)" — ประเภทจากคอลัมน์ Channel ในชีต · SDO ที่ไม่มีในชีตใช้ตัวอักษรในรหัส เช่น 708PS07 → PS, 700MS03 → MS
  const typeOf = (seller: string) => sellerChannels[seller] ?? (/^\d+([A-Z]+)\d*$/.exec(seller)?.[1] ?? '');
  const withType = (seller: string) => (typeOf(seller) ? `${seller} (${typeOf(seller)})` : seller);
  const [metric, setMetric] = useState<Metric>('giv');
  const [selected, setSelected] = useState<string>(ALL);
  const [princ, setPrinc] = useState<string | null>(null);
  const [openBranches, setOpenBranches] = useState<Set<string>>(new Set());
  const toggleBranch = (b: string) => setOpenBranches((s) => {
    const n = new Set(s);
    if (n.has(b)) n.delete(b); else n.add(b);
    return n;
  });
  const drillRef = useRef<HTMLDivElement>(null);
  const sel = selected === ALL || companies.includes(selected) ? selected : ALL;

  const byCompany = useMemo(() => companies.map((co) => {
    const list = rows.filter((r) => r.company === co);
    return { company: co, value: list.reduce((s, r) => s + r[metric], 0), sellers: list.length };
  }), [rows, companies, metric]);
  const total = byCompany.reduce((s, c) => s + c.value, 0);

  const selRows = useMemo(() => (sel === ALL ? rows : rows.filter((r) => r.company === sel)), [rows, sel]);
  const selDetail = useMemo(
    () => (detail ?? []).filter((r) => companies.includes(r.company) && (sel === ALL || r.company === sel)),
    [detail, companies, sel]
  );

  // รายการ Principal: ใช้ detail (แยก Princ ตามรหัสสินค้า กดเจาะได้) ถ้ามี ไม่งั้นใช้ตารางสรุปหลัก
  const princs = useMemo(() => {
    const src = detail
      ? selDetail.map((r) => ({ company: r.company, princ: r.principal, value: r[metric] }))
      : selRows.map((r) => ({ company: r.company, princ: r.princ, value: r[metric] }));
    const map = new Map<string, { princ: string; value: number; companies: Set<string> }>();
    for (const r of src) {
      const k = r.princ || '(ไม่ระบุ)';
      const cur = map.get(k) ?? { princ: k, value: 0, companies: new Set<string>() };
      cur.value += r.value;
      cur.companies.add(r.company);
      map.set(k, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.value - a.value);
  }, [detail, selDetail, selRows, metric]);
  const selTotal = princs.reduce((s, p) => s + p.value, 0);
  const maxPrinc = Math.max(...princs.map((p) => p.value), 1);
  const sellerCount = detail ? new Set(selDetail.map((r) => `${r.company}|${r.seller}`)).size : selRows.length;

  // ── เจาะดู Principal ที่เลือก: สาขา / เซลล์ ──
  const activePrinc = princ && princs.some((p) => p.princ === princ) ? princ : null;
  const drill = useMemo(() => {
    if (!activePrinc || !detail) return null;
    const inScope = (co: string) => companies.includes(co) && (sel === ALL || co === sel);
    const list = selDetail.filter((r) => r.principal === activePrinc);
    const sum = list.reduce((s, r) => s + r[metric], 0);
    const giv = list.reduce((s, r) => s + r.giv, 0);

    // Target (GIV ปีนี้) / Base (ปีก่อนทั้งเดือน) — รวม รายสาขา และรายเซลล์
    const branchTarget: Record<string, number> = {};
    let target = 0;
    for (const t of targets) {
      if (t.principal !== activePrinc || !inScope(t.company)) continue;
      target += t.target;
      branchTarget[t.branch || '-'] = (branchTarget[t.branch || '-'] ?? 0) + t.target;
    }
    const sellerTarget: Record<string, number> = {};
    for (const t of sellerTargets) {
      if (t.principal !== activePrinc || !inScope(t.company)) continue;
      const k = `${t.company}|${t.seller}`;
      sellerTarget[k] = (sellerTarget[k] ?? 0) + t.target;
    }
    const branchPrev: Record<string, number> = {};
    const sellerBase: Record<string, number> = {};
    let prev = 0;
    for (const r of prevDetail) {
      if (r.principal !== activePrinc || !inScope(r.company)) continue;
      prev += r[metric];
      branchPrev[r.branch || '-'] = (branchPrev[r.branch || '-'] ?? 0) + r[metric];
      const k = `${r.company}|${r.seller}`;
      sellerBase[k] = (sellerBase[k] ?? 0) + r[metric];
    }

    // แต่ละสาขา: ยอดรวม + เซลล์ในสาขานั้น (เรียงยอดมาก → น้อย)
    const branches = rankBy(list, (r) => r.branch || '-', (r) => r[metric])
      .sort((a, b) => b.value - a.value || branchRank(a.key) - branchRank(b.key))
      .map((b) => ({
        ...b,
        giv: b.rows.reduce((s, r) => s + r.giv, 0),
        target: branchTarget[b.key] ?? 0,
        base: branchPrev[b.key] ?? 0,
        sellers: rankBy(b.rows, (r) => `${r.company}|${r.seller}`, (r) => r[metric]).map((s) => ({
          ...s, company: s.rows[0].company, seller: s.rows[0].seller, name: sellerNames[`${s.rows[0].company}|${s.rows[0].seller}`] ?? sellerNames[s.rows[0].seller] ?? '',
          giv: s.rows.reduce((t, r) => t + r.giv, 0),
          target: sellerTarget[s.key] ?? 0,
          base: sellerBase[s.key] ?? 0,
        })),
      }));
    const sellers = rankBy(list, (r) => `${r.company}|${r.seller}`, (r) => r[metric]).map((s) => {
      const r0 = s.rows[0];
      const branch = rankBy(s.rows, (r) => r.branch || '-', (r) => r[metric])[0]?.key ?? '-';
      return { ...s, company: r0.company, seller: r0.seller, name: sellerNames[`${r0.company}|${r0.seller}`] ?? sellerNames[r0.seller] ?? '', branch };
    });
    return { sum, giv, branches, sellers, target, prev };
  }, [activePrinc, detail, selDetail, metric, sellerNames, targets, sellerTargets, prevDetail, companies, sel]);

  const openPrinc = (p: string) => {
    if (!detail) return;
    const next = activePrinc === p ? null : p;
    setPrinc(next);
    setOpenBranches(new Set());
    if (next) requestAnimationFrame(() => drillRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };
  const pickCompany = (co: string) => { setSelected(co); setPrinc(null); };
  const topSellerKey = drill?.sellers[0]?.key;

  // วงล้อม: ยอดติดลบ (เช่นต้นเดือนมีแต่ใบลดหนี้) ไม่มีชิ้น และคิดความยาวจากผลรวมเฉพาะค่าบวก → ชิ้นไม่ล้นวง
  const posTotal = byCompany.reduce((s, c) => s + Math.max(c.value, 0), 0);
  const lens = byCompany.map((c) => (posTotal > 0 ? (Math.max(c.value, 0) / posTotal) * C : 0));
  const slices = byCompany.map((c, i) => ({
    ...c,
    len: lens[i],
    offset: lens.slice(0, i).reduce((s, l) => s + l, 0), // ความยาวสะสมของชิ้นก่อนหน้า
    pct: total ? (c.value / total) * 100 : 0,
  }));
  // ความกว้างแถบ 0–100% เสมอ (ค่าติดลบ / เกิน 100% ไม่ทำให้แถบล้น)
  const clampW = (p: number) => `${Math.min(Math.max(Number.isFinite(p) ? p : 0, 0), 100)}%`;

  const label = metric.toUpperCase();
  const barColor = sel === ALL ? '#1F66E5' : COMPANY_COLORS[sel];
  const pctOf = (v: number, base: number) => (base ? `${((v / base) * 100).toFixed(1)}%` : '–');
  const pctNum = (v: number, base: number) => (base ? (v / base) * 100 : null);

  return (
    <section className="card share sec-anchor" id={id}>
      <header className="card-head">
        <div>
          <h3 className="card-title">
            สัดส่วนยอดขาย{periodLabel ? ` · ${periodLabel}` : ''}
            <InfoTip title="สัดส่วนยอดขาย">
              <span>{TIP.share} (ถ้าเลือก NIV ใช้ NIV แทน)</span>
              <span><b>Principal</b> {TIP.princShare}</span>
              <span>ยอดของบริษัทที่ติดลบ (เช่น มีแต่ใบลดหนี้) จะไม่มีชิ้นในวงกลม</span>
            </InfoTip>
          </h3>
          <p className="card-sub">เลือกบริษัท → กด Principal เพื่อดูว่าสาขาไหน / เซลล์คนไหนขายดีที่สุด</p>
        </div>
        <div className="seg" role="tablist" aria-label="ตัวชี้วัด">
          {(['giv', 'niv'] as Metric[]).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={metric === m}
              className={metric === m ? 'on' : ''} onClick={() => setMetric(m)}>
              {m.toUpperCase()}
            </button>
          ))}
        </div>
      </header>

      {/* ── ภาพรวม: วงล้อม + การ์ดบริษัท ── */}
      <div className="share-top">
        <svg viewBox="0 0 180 180" className="share-donut" role="img" aria-label={`สัดส่วน ${label} ตามบริษัท`}>
          <circle cx="90" cy="90" r={R} fill="none" stroke="#F0F0F3" strokeWidth={STROKE} />
          {slices.map((s) => s.len > 0 && (
            <circle
              key={s.company}
              cx="90" cy="90" r={R} fill="none"
              stroke={COMPANY_COLORS[s.company] ?? '#9C9C9C'}
              strokeWidth={STROKE}
              strokeDasharray={`${Math.max(s.len - GAP, 0.5)} ${C}`}
              strokeDashoffset={-s.offset}
              transform="rotate(-90 90 90)"
              opacity={sel === ALL || sel === s.company ? 1 : 0.25}
              className="share-slice"
              onClick={() => pickCompany(sel === s.company ? ALL : s.company)}
            >
              <title>{`${s.company}: ${fmtNum(s.value)} (${s.pct.toFixed(1)}%)`}</title>
            </circle>
          ))}
          <text x="90" y="80" textAnchor="middle" className="donut-cap">{sel === ALL ? `${label} รวม` : sel}</text>
          <text x="90" y="102" textAnchor="middle" className="donut-val">{fmtShort(sel === ALL ? total : selTotal)}</text>
          <text x="90" y="120" textAnchor="middle" className="donut-cap">
            {sel === ALL ? `${companies.length} บริษัท` : `${total ? ((selTotal / total) * 100).toFixed(1) : '0.0'}%`}
          </text>
        </svg>

        <div className="share-tiles">
          <button type="button" className={`tile ${sel === ALL ? 'on' : ''}`} onClick={() => pickCompany(ALL)} aria-pressed={sel === ALL}>
            <span className="tile-name">ทั้งหมด</span>
            <span className="tile-val">{fmtInt(total)}</span>
            <span className="tile-meta">บาท · 100%</span>
          </button>
          {slices.map((s) => (
            <button key={s.company} type="button" className={`tile ${sel === s.company ? 'on' : ''}`}
              onClick={() => pickCompany(s.company)} aria-pressed={sel === s.company}>
              <span className="tile-name"><span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company}</span>
              <span className="tile-val">{fmtInt(s.value)}</span>
              <span className="tile-meta">บาท · {s.pct.toFixed(1)}%</span>
              <span className="tile-share"><span style={{ width: clampW(s.pct), background: COMPANY_COLORS[s.company] }} /></span>
            </button>
          ))}
        </div>
      </div>

      {/* ── Principal ของที่เลือก: แสดงครบทุกตัว เรียงยอดมาก → น้อย · กดเพื่อเจาะดู ── */}
      <div className="share-detail">
        <div className="share-detail-head">
          <span className="eyebrow">Principal · {sel}{detail ? ' · กดเพื่อดูสาขา / เซลล์' : ''}</span>
          <span className="share-stats">
            <span><b>{fmtNum(selTotal)}</b> บาท</span>
            <span><b>{total ? ((selTotal / total) * 100).toFixed(1) : '0.0'}%</b> ของทั้งหมด</span>
            <span><b>{princs.length}</b> Principal</span>
            <span><b>{sellerCount}</b> เซลล์</span>
          </span>
        </div>
        <ol className="princ-grid">
          {princs.map((p, i) => {
            const on = activePrinc === p.princ;
            const inner = (
              <>
                <span className="princ-rank">{i + 1}</span>
                <span className="princ-main">
                  <span className="princ-name">
                    {p.princ}
                    {sel === ALL && [...p.companies].map((c) => (
                      <span key={c} className="princ-co" style={{ color: COMPANY_COLORS[c] }}>{c}</span>
                    ))}
                  </span>
                  <span className="princ-bar">
                    <span style={{ width: clampW((p.value / maxPrinc) * 100), background: barColor }} />
                  </span>
                </span>
                <span className="princ-num">
                  <span className="princ-val">{fmtShort(p.value)}</span>
                  <span className="princ-share">{selTotal ? ((p.value / selTotal) * 100).toFixed(1) : '0.0'}%</span>
                </span>
              </>
            );
            return (
              <li key={p.princ} className={`princ${detail ? ' princ-click' : ''}${on ? ' on' : ''}`} title={`${p.princ}: ${fmtNum(p.value)}`}>
                {detail
                  ? <button type="button" className="princ-btn" onClick={() => openPrinc(p.princ)} aria-expanded={on}>{inner}</button>
                  : inner}
              </li>
            );
          })}
        </ol>
        {princs.length === 0 && <p className="empty">ไม่มีข้อมูล</p>}
      </div>

      {/* ── เจาะดู Principal: สาขา / เซลล์ ที่ขายได้มากที่สุด ── */}
      {drill && activePrinc && (
        <div className="drill" ref={drillRef}>
          <div className="drill-head">
            <div>
              <span className="eyebrow">เจาะดู Principal</span>
              <h4 className="drill-title">{activePrinc}<span className="muted"> · {sel === ALL ? 'ทุกบริษัท' : sel}</span></h4>
            </div>
            <button type="button" className="clear-btn" onClick={() => setPrinc(null)}>ปิด ✕</button>
          </div>

          <div className="drill-kpis">
            <div className="drill-kpi">
              <span className="eyebrow">{label} รวม</span>
              <b>{fmtInt(drill.sum)}</b>
              <span className="muted">{pctOf(drill.sum, selTotal)} ของ {sel === ALL ? 'ทั้งหมด' : sel}</span>
            </div>
            <div className="drill-kpi hl">
              <span className="eyebrow">🏆 สาขาขายดีสุด</span>
              <b>{drill.branches[0]?.key ?? '–'}</b>
              <span className="muted">{drill.branches[0] ? `${fmtShort(drill.branches[0].value)} · ${pctOf(drill.branches[0].value, drill.sum)}` : ''}</span>
            </div>
            <div className="drill-kpi hl">
              <span className="eyebrow">🏆 เซลล์ยอดสูงสุด</span>
              <b className="drill-who">{drill.sellers[0] ? (drill.sellers[0].name || withType(drill.sellers[0].seller)) : '–'}</b>
              <span className="muted">{drill.sellers[0] ? `${withType(drill.sellers[0].seller)} · ${drill.sellers[0].branch} · ${fmtShort(drill.sellers[0].value)}` : ''}</span>
            </div>
            <div className="drill-kpi">
              <span className="eyebrow">ครอบคลุม</span>
              <b>{drill.branches.length} สาขา · {drill.sellers.length} เซลล์</b>
              <span className="muted">ทั้ง {sel === ALL ? 'ทุกบริษัท' : sel}</span>
            </div>
            {/* Target (ปีนี้) / ปีก่อนทั้งเดือน / ยอดขายเฉลี่ย ของ Principal นี้ · สีเทียบ Time gone (กฎเดียวกับทั้งหน้า) */}
            <div className="drill-kpi">
              <span className="eyebrow">Target (GIV)<InfoTip title="Target ของ Principal">{TIP.vsTarget}</InfoTip></span>
              <b>{drill.target ? fmtInt(drill.target) : '–'}</b>
              <span className="muted">
                {!drill.target ? 'ไม่มี Target ในชีต'
                  : !targetOk ? 'บางเดือนในช่วงไม่มี Target จึงไม่คิด %'
                  : <>ทำได้ <b style={{ color: paceColor(pctNum(drill.giv, drill.target), timeGonePct) }}>{pctOf(drill.giv, drill.target)}</b> ของ Target{metric === 'niv' ? ' (คิดจาก GIV เสมอ)' : ''}</>}
              </span>
            </div>
            <div className="drill-kpi">
              <span className="eyebrow">ปีก่อน (ทั้งเดือน) · {label}<InfoTip title="ปีก่อน (ทั้งเดือน)">{TIP.base}</InfoTip></span>
              <b>{hasPrev && drill.prev ? fmtInt(drill.prev) : '–'}</b>
              <span className="muted">
                {!(hasPrev && drill.prev) ? 'ไม่มีข้อมูล'
                  : !baseOk ? 'บางเดือนในช่วงไม่มียอดปีก่อน จึงไม่คิด %'
                  : <>ทำได้ <b style={{ color: paceColor(pctNum(drill.sum, drill.prev), timeGonePct) }}>{pctOf(drill.sum, drill.prev)}</b> ของปีก่อน · {baseLabel}</>}
              </span>
            </div>
            <div className="drill-kpi">
              <span className="eyebrow">เฉลี่ยต่อเซลล์ต่อเดือน<InfoTip title="เฉลี่ยต่อเซลล์ต่อเดือน" align="end">{TIP.perSeller}</InfoTip></span>
              <b>{drill.sellers.length ? fmtInt(drill.sum / Math.max(nMonths, 1) / drill.sellers.length) : '–'}</b>
              <span className="muted">{label} ÷ {nMonths} เดือน ÷ {drill.sellers.length} เซลล์</span>
            </div>
          </div>

          {/* ── แยกตามสาขา: 1 ตารางต่อสาขา · แถวแรก = รวมสาขา · ถัดไป = เซลล์ในสาขานั้น ── */}
          <span className="eyebrow">
            ยอดตามสาขา · เซลล์ในแต่ละสาขา
            <InfoTip title="วิธีคำนวณ">
              <span><b>Target</b> {TIP.target}</span>
              <span><b>ปีก่อน (ทั้งเดือน)</b> {TIP.base}</span>
              <span><b>ยอด</b> = {label} ของช่วง {periodLabel}</span>
              <span><b>% ทำได้</b> {TIP.vsTarget}</span>
              <span><b>สัดส่วนในสาขา</b> {TIP.contrib}</span>
            </InfoTip>
          </span>
          <PaceLegend tgPct={timeGonePct} />
          <p className="drill-note">
            ยอด = {label} ของช่วง {periodLabel} · % ทำได้ คิดจาก GIV ÷ Target เสมอ (Target ตั้งเป็นยอด GIV) · ปีก่อน = {baseLabel}
            {companies.includes('SDO') ? ' · Target ของเซลล์ SDO ในชีตตั้งเป็นรหัสเขต จึงจับคู่รายคนไม่ได้ (แสดง –)' : ''}
          </p>
          {notes.map((n) => <p key={n} className="note ov-note">{n}</p>)}
          <div className="drill-branches drill-tables">
            {drill.branches.map((b, i) => {
              const open = openBranches.has(b.key);
              const shown = open ? b.sellers : b.sellers.slice(0, BRANCH_SELLERS);
              const pc = (cur: number, base: number, ok: boolean) => {
                if (!base || !ok) return <span className="muted">–</span>;
                const p = (cur / base) * 100;
                return <b style={{ color: paceColor(p, timeGonePct) }}>{p.toFixed(1)}%</b>;
              };
              return (
                <div key={b.key} className={`drill-branch${i === 0 ? ' top' : ''}`}>
                  <table className="rtable drill-table">
                    <thead>
                      <tr>
                        <th>เซลล์</th>
                        <th className="r"><span className="ov-th">Target<InfoTip title="Target">{TIP.target}</InfoTip></span></th>
                        <th className="r"><span className="ov-th">ปีก่อน (ทั้งเดือน)<InfoTip title="ปีก่อน (ทั้งเดือน)">{TIP.base}</InfoTip></span></th>
                        <th className="r"><span className="ov-th">ยอด {label}<InfoTip title={`ยอด ${label}`} align="end">{metric === 'giv' ? TIP.giv : TIP.niv} · ช่วง {periodLabel}</InfoTip></span></th>
                        <th className="r"><span className="ov-th">% ทำได้ (GIV ÷ Target)<InfoTip title="% ทำได้" align="end">{TIP.vsTarget}</InfoTip></span></th>
                        <th className="r"><span className="ov-th">% เทียบปีก่อน<InfoTip title="% เทียบปีก่อน" align="end">{TIP.base}</InfoTip></span></th>
                        <th className="r"><span className="ov-th">สัดส่วนในสาขา<InfoTip title="สัดส่วนในสาขา" align="end">{TIP.contrib}</InfoTip></span></th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="drill-branch-row">
                        <td>
                          <span className="drill-bname">
                            <span className={`drill-rank${i === 0 ? ' gold' : ''}`}>{i + 1}</span>
                            <b>{b.key}</b><span className="muted"> · {b.sellers.length} เซลล์</span>
                          </span>
                        </td>
                        <td className="r" data-label="Target">{b.target ? fmtInt(b.target) : '–'}</td>
                        <td className="r" data-label="ปีก่อน (ทั้งเดือน)">{hasPrev && b.base ? fmtInt(b.base) : '–'}</td>
                        <td className="r strong" data-label={`ยอด ${label}`}>{fmtInt(b.value)}</td>
                        <td className="r" data-label="% ทำได้ (GIV ÷ Target)">{pc(b.giv, b.target, targetOk)}</td>
                        <td className="r" data-label="% เทียบปีก่อน">{hasPrev ? pc(b.value, b.base, baseOk) : '–'}</td>
                        <td className="r" data-label="สัดส่วนในสาขา" title="สัดส่วนของสาขาจากยอดรวม Principal">{pctOf(b.value, drill.sum)}</td>
                      </tr>
                      {shown.map((s) => (
                        <tr key={s.key}>
                          <td>
                            <span className="drill-seller">
                              <b>
                                {s.name || withType(s.seller)}
                                {s.key === topSellerKey && <span className="drill-top">🏆 Top</span>}
                              </b>
                              <span className="muted"><span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{withType(s.seller)}</span>
                            </span>
                          </td>
                          <td className="r" data-label="Target">{s.target ? fmtInt(s.target) : '–'}</td>
                          <td className="r" data-label="ปีก่อน (ทั้งเดือน)">{hasPrev && s.base ? fmtInt(s.base) : '–'}</td>
                          <td className="r strong" data-label={`ยอด ${label}`}>{fmtInt(s.value)}</td>
                          <td className="r" data-label="% ทำได้ (GIV ÷ Target)">{pc(s.giv, s.target, targetOk)}</td>
                          <td className="r" data-label="% เทียบปีก่อน">{hasPrev ? pc(s.value, s.base, baseOk) : '–'}</td>
                          <td className="r" data-label="สัดส่วนในสาขา">
                            <span className="drill-contrib"><span className="princ-bar"><span style={{ width: clampW(b.value ? (s.value / b.value) * 100 : 0), background: barColor }} /></span><b>{pctOf(s.value, b.value)}</b></span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {b.sellers.length > BRANCH_SELLERS && (
                    <button type="button" className="clear-btn drill-more" onClick={() => toggleBranch(b.key)}>
                      {open ? 'ย่อ' : `ดูทั้งหมด ${b.sellers.length} คน`}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
