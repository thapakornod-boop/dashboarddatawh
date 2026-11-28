'use client';

import { Fragment, useMemo, useState } from 'react';
import { COMPANY_COLORS, fmtInt, fmtPct, paceColor, pctOf } from '@/app/lib/format';
import { PaceBar } from '@/app/components/ui';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';
import { buildWorkbook, downloadBuffer, exportedAt, type XCell, type XCol } from '@/app/lib/xlsx';

// ยอดขายตามทีม: ตัวกรอง บริษัท (เลือก "ทั้งหมด" ได้) / หัวหน้า (SM) / Sup / Princ → ตารางเต็มทุกคน จัดกลุ่ม SM → Sup พร้อมยอดรวมกลุ่ม
// คอลัมน์: Target | BE | GIV MTD | NIV | % GIV เทียบ Target | % GIV เทียบ BE | Time gone
// ทุกค่ามาจากชีต BEST - Estimate รวม GIV / NIV (SDO ในชีตรวมยอดเป็นรหัสเขต จับคู่รายรหัสกับระบบไม่ได้)
export type BranchSellerRow = {
  company: string;
  sm: string;
  sup: string;
  princ: string;
  branch: string;
  channel: string;
  seller: string;
  name: string;
  target: number;
  be: number;
  giv: number;
  niv: number;
  order: number;
  // แถวที่ยอดดึงจากรหัสร้าน (เช่น SS ตั้งงี่สุน = Dum-R006261B1) — แสดงยอดอย่างเดียว
  // ยอดนี้อยู่ในยอดของเซลล์เจ้าของร้านแล้ว จึงไม่บวกเข้ายอดรวมทีม / บริษัท (กันนับซ้ำ)
  storeRef?: string;
};

const ALL = '';
const COMPANY_ORDER = ['SDO', 'PDC', 'DC'];
const NONE = '(ไม่ระบุ)';
const smOf = (r: BranchSellerRow) => r.sm || NONE;
const supOf = (r: BranchSellerRow) => r.sup || NONE;
const princOf = (r: BranchSellerRow) => r.princ || NONE;

type Agg = { target: number; be: number; giv: number; niv: number };
function sum(rows: BranchSellerRow[]): Agg {
  return rows.reduce(
    (s, r) => ({
      target: s.target + r.target, be: s.be + r.be,
      giv: s.giv + (r.storeRef ? 0 : r.giv), niv: s.niv + (r.storeRef ? 0 : r.niv),
    }),
    { target: 0, be: 0, giv: 0, niv: 0 }
  );
}

// จัดกลุ่มตามลำดับที่เจอในชีต (คงรูปแบบเดียวกับชีต)
function groupInOrder(rows: BranchSellerRow[], key: (r: BranchSellerRow) => string) {
  const map = new Map<string, BranchSellerRow[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  return Array.from(map, ([name, list]) => ({ name, list }));
}

const uniq = (values: string[]) => Array.from(new Set(values));
// ต่ำกว่า Time gone = % GIV เทียบ Target ยังไม่ถึง % เวลาที่ผ่านไป (คนที่ "ขาด")
// ชื่อระดับหัวหน้ากลุ่ม: SDO เรียก IMR · PDC / DC เรียก Sup
const supWord = (list: BranchSellerRow[]) => (list[0]?.company === 'SDO' ? 'IMR' : 'Sup');
const chanOf = (r: BranchSellerRow) => r.channel || NONE;
const behind = (r: Agg, tg: number) => r.target > 0 && (r.giv / r.target) * 100 < tg;

// showBe = false → ช่วงที่เลือกเป็นเดือนย้อนหลัง (BE เป็นค่าคาดการณ์ของเดือนปัจจุบันเท่านั้น) ซ่อน BE ทั้งหมด
function Summary({ label, agg, timeGonePct, showBe }: { label: string; agg: Agg; timeGonePct: number; showBe: boolean }) {
  const tPct = pctOf(agg.giv, agg.target);
  const bPct = pctOf(agg.giv, agg.be);
  return (
    <div className={`team-summary team-summary-5${showBe ? '' : ' no-be'}`}>
      <div className="ts-item">
        <span className="eyebrow">Target</span>
        <span className="ts-val">{agg.target ? fmtInt(agg.target) : '–'}</span>
        <span className="ts-cap">{label}</span>
      </div>
      {showBe && (
        <div className="ts-item">
          <span className="eyebrow">BE</span>
          <span className="ts-val">{agg.be ? fmtInt(agg.be) : '–'}</span>
          <span className="ts-cap">BE เทียบ Target {fmtPct(pctOf(agg.be, agg.target))}</span>
        </div>
      )}
      <div className="ts-item ts-main">
        <span className="eyebrow">GIV MTD</span>
        <span className="ts-big">{fmtInt(agg.giv)}</span>
        <span className="ts-pace"><PaceBar pct={tPct} timeGonePct={timeGonePct} size="sm" /></span>
        <span className="ts-cap">
          เทียบ Target <b style={{ color: paceColor(tPct, timeGonePct) }}>{fmtPct(tPct)}</b>
          {showBe && <> · เทียบ BE <b style={{ color: paceColor(bPct, timeGonePct) }}>{fmtPct(bPct)}</b></>}
        </span>
      </div>
      <div className="ts-item">
        <span className="eyebrow">NIV</span>
        <span className="ts-val">{fmtInt(agg.niv)}</span>
      </div>
      <div className="ts-item">
        <span className="eyebrow">Time gone</span>
        <span className="ts-val">{timeGonePct.toFixed(1)}%</span>
        <span className="ts-cap">% GIV ควรถึงค่านี้</span>
      </div>
    </div>
  );
}

// แถวตัวเลข ใช้ร่วมกันทั้งแถวคนและแถวหัวกลุ่ม
function NumberCells({ agg, timeGonePct, strong, showBe }: { agg: Agg; timeGonePct: number; strong?: boolean; showBe: boolean }) {
  const tPct = pctOf(agg.giv, agg.target);
  const bPct = pctOf(agg.giv, agg.be);
  return (
    <>
      <td data-label="Target" className="r">{agg.target ? fmtInt(agg.target) : '–'}</td>
      {showBe && <td data-label="BE" className="r">{agg.be ? fmtInt(agg.be) : '–'}</td>}
      <td data-label="GIV MTD" className="r strong">{fmtInt(agg.giv)}</td>
      <td data-label="NIV" className={strong ? 'r' : 'r muted'}>{fmtInt(agg.niv)}</td>
      <td data-label="% เทียบ Target" className="r">
        <span className="pct-cell"><PaceBar pct={tPct} timeGonePct={timeGonePct} size="sm" /><b style={{ color: paceColor(tPct, timeGonePct) }}>{fmtPct(tPct)}</b></span>
      </td>
      {showBe && <td data-label="% เทียบ BE" className="r"><b style={{ color: paceColor(bPct, timeGonePct) }}>{fmtPct(bPct)}</b></td>}
      <td data-label="Time gone" className="r muted">{timeGonePct.toFixed(1)}%</td>
    </>
  );
}

export default function BranchView({
  rows, companies, timeGonePct, periodLabel, sheetUpdatedAt, showBe = true,
}: {
  rows: BranchSellerRow[]; companies: string[]; timeGonePct: number; periodLabel: string; sheetUpdatedAt: string; showBe?: boolean;
}) {
  // เริ่มที่ "ทั้งหมด" (ถ้า filter ด้านบนเลือกบริษัทเดียว ก็มีแค่บริษัทนั้น)
  const [company, setCompany] = useState(ALL);
  const [sm, setSm] = useState(ALL);
  const [sup, setSup] = useState(ALL);
  const [princ, setPrinc] = useState(ALL);
  const [onlyBehind, setOnlyBehind] = useState(false);
  const co = company && companies.includes(company) ? company : ALL;

  // ตัวเลือกของแต่ละตัวกรองขึ้นกับตัวกรองก่อนหน้า (บริษัท → หัวหน้า → Sup) ส่วน Princ กรองได้อิสระ
  const coRows = useMemo(() => rows.filter((r) => companies.includes(r.company) && (!co || r.company === co)), [rows, co, companies]);
  const smOptions = useMemo(() => uniq(coRows.filter((r) => !princ || princOf(r) === princ).map(smOf)), [coRows, princ]);
  const supOptions = useMemo(
    () => uniq(coRows.filter((r) => (!sm || smOf(r) === sm) && (!princ || princOf(r) === princ)).map(supOf)),
    [coRows, sm, princ]
  );
  const princOptions = useMemo(
    () => uniq(coRows.filter((r) => (!sm || smOf(r) === sm) && (!sup || supOf(r) === sup)).map(princOf)).sort(),
    [coRows, sm, sup]
  );

  const base = useMemo(
    () => coRows
      .filter((r) => (!sm || smOf(r) === sm) && (!sup || supOf(r) === sup) && (!princ || princOf(r) === princ))
      .sort((a, b) => COMPANY_ORDER.indexOf(a.company) - COMPANY_ORDER.indexOf(b.company) || a.order - b.order),
    [coRows, sm, sup, princ]
  );
  const behindCount = useMemo(() => base.filter((r) => behind(r, timeGonePct)).length, [base, timeGonePct]);
  const filtered = useMemo(() => (onlyBehind ? base.filter((r) => behind(r, timeGonePct)) : base), [base, onlyBehind, timeGonePct]);
  const groups = useMemo(
    () => groupInOrder(filtered, smOf).map((g) => ({ ...g, sups: groupInOrder(g.list, supOf), chans: groupInOrder(g.list, chanOf) })),
    [filtered]
  );

  const label = [co || (companies.length > 1 ? 'ทุกบริษัท' : companies[0]), sm && `หัวหน้า ${sm}`, sup && `Sup ${sup}`, princ && princ].filter(Boolean).join(' · ');
  const reset = () => { setSm(ALL); setSup(ALL); setPrinc(ALL); setOnlyBehind(false); };
  // แสดงรายคนทันที (ไม่ต้องกด "ดูทีม") — กดแถวหัวหน้าเพื่อย่อ / ขยายทีมนั้น
  const [closed, setClosed] = useState<Set<string>>(() => new Set());
  const toggle = (name: string) => setClosed((s) => {
    const n = new Set(s);
    if (n.has(name)) n.delete(name); else n.add(name);
    return n;
  });
  const allClosed = groups.length > 0 && groups.every((g) => closed.has(g.name));
  const [busy, setBusy] = useState(false);
  const numCols = showBe ? 7 : 5; // จำนวนคอลัมน์ตัวเลข (Target … Time gone)

  // Excel ตามตัวกรองที่เลือก: เรียงแบบชีต SM → Sup → คน · แถวรวม Sup / รวมหัวหน้า / รวมทั้งหมด
  const exportExcel = async () => {
    if (busy) return;
    setBusy(true);
    showLoading('กำลังทำไฟล์ Excel', 'รอสักครู่');
    try {
      const STORE = ' (ยอดร้าน · ไม่รวมใน total)';
      const cols: XCol[] = [
        { header: 'บริษัท', width: 9 },
        { header: 'SM', width: 20 },
        { header: 'Sup', width: 24 },
        { header: 'Princ', width: 10 },
        { header: 'Branch', width: 10 },
        { header: 'Channel', width: 10 },
        { header: 'รหัสพนักงานขาย', width: 16 },
        { header: 'ชื่อพนักงานขาย', width: 30 },
        { header: 'Target', width: 15, fmt: 'int' },
        ...(showBe ? [{ header: 'BE', width: 15, fmt: 'int' } as XCol] : []),
        { header: 'ยอดขาย GIV MTD', width: 16, fmt: 'int', bar: true },
        { header: 'ยอดขาย NIV MTD', width: 16, fmt: 'int' },
        { header: '% GIV เทียบ Target', width: 13, fmt: 'pct' },
        ...(showBe ? [{ header: '% GIV เทียบ BE', width: 13, fmt: 'pct' } as XCol] : []),
        ...(showBe ? [{ header: '% BE เทียบ Target', width: 13, fmt: 'pct' } as XCol] : []),
      ];
      const nums = (a: Agg): XCell[] => [
        a.target || null, ...(showBe ? [a.be || null] : []), Math.round(a.giv), Math.round(a.niv),
        pctOf(a.giv, a.target), ...(showBe ? [pctOf(a.giv, a.be), pctOf(a.be, a.target)] : []),
      ];
      const rowsX: XCell[][] = [];
      const kind: ('sup' | 'sm' | 'store' | '')[] = [];
      for (const g of groups) {
        for (const s of g.chans) {
          for (const r of s.list) {
            rowsX.push([r.company, smOf(r), supOf(r), r.princ, r.branch, r.channel, r.seller, r.name + (r.storeRef ? STORE : ''), ...nums(r)]);
            kind.push(r.storeRef ? 'store' : '');
          }
        }
        // ทีมที่มีหลายช่องทาง (SDO: Presale / MAS · PDC, DC: Credit / Van) → แถวรวมรายช่องทางติดกันใต้คนสุดท้าย ก่อน Total
        if (g.chans.length > 1) {
          for (const s of g.chans) {
            rowsX.push(['', g.name, `รวม ${s.name}`, '', '', s.name, '', `${s.list.length} คน`, ...nums(sum(s.list))]);
            kind.push('sup');
          }
        }
        rowsX.push(['', `Total ${g.name}`, '', '', '', '', '', `${g.sups.length} ${supWord(g.list)} · ${g.list.length} คน`, ...nums(sum(g.list))]);
        kind.push('sm');
      }
      // คอลัมน์ % (ตำแหน่งเริ่ม) → ต่ำกว่า Time gone = แดง / ถึงแล้ว = เขียว
      const pctStart = 8 + (showBe ? 4 : 3);
      const pctCols = new Set(showBe ? [pctStart, pctStart + 1] : [pctStart]);
      const kindOf = new Map(rowsX.map((r, i) => [r, kind[i]]));
      const total = ['รวมทั้งหมด', '', '', '', '', '', '', `${filtered.length} คน`, ...nums(sum(filtered))];

      const buf = await buildWorkbook([{
        name: 'ยอดขายตามทีม',
        title: `ยอดขายตามทีม · ${periodLabel}`,
        info: [
          ['ตัวกรอง', label],
          ['Time gone', `${timeGonePct.toFixed(1)}% · % สีแดง = ต่ำกว่า Time gone · สีเขียว = ถึงแล้ว`],
          ['ที่มา', `Google Sheet (BEST - Estimate)${sheetUpdatedAt ? ` · อัปเดต ${sheetUpdatedAt}` : ''}`],
          ['Export เมื่อ', exportedAt()],
        ],
        cols, rows: rowsX, total, coColor: 0,
        band: (r) => kindOf.get(r) === 'sup',
        band2: (r) => kindOf.get(r) === 'sm',
        cellStyle: (r, c) => {
          if (kindOf.get(r) === 'store') return { font: 'FF8C5A00', fill: 'FFFFF8E6' };
          if (!pctCols.has(c) || typeof r[c] !== 'number') return undefined;
          return (r[c] as number) < timeGonePct ? { font: 'FFCF1322', fill: 'FFFFF1F0' } : { font: 'FF237804', fill: 'FFF0FAEB' };
        },
        notes: [
          'Target / BE / GIV / NIV ตามชีต BEST - Estimate · ยอดรวมทีม = ผลรวมของคนในทีม',
          'แถวสีเหลือง = ยอดจากรหัสร้าน (เช่น ตั้งงี่สุน) แสดงยอดอย่างเดียว ไม่รวมในยอดรวม เพราะอยู่ในยอดของเซลล์ที่ดูแลร้านแล้ว',
        ],
      }]);
      downloadBuffer(buf, `ยอดขายตามทีม-${periodLabel.replace(/\s+/g, '')}${sm ? `-${sm}` : ''}.xlsx`);
      closeLoading();
      showToast('ดาวน์โหลดไฟล์ Excel แล้ว');
    } catch (err) {
      closeLoading();
      showError('ทำไฟล์ไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  return (
    <section className="card teams">
      <header className="card-head">
        <div>
          <h3 className="card-title">ยอดขายตามทีม · {periodLabel}</h3>
          <p className="card-sub">
            จาก Google Sheet (BEST - Estimate){sheetUpdatedAt ? ` · อัปเดต ${sheetUpdatedAt}` : ''} · Time gone {timeGonePct.toFixed(1)}% (ขีดบนแท่ง) · % สีแดง = ต่ำกว่า Time gone
          </p>
        </div>
        <div className="team-actions">
          <button type="button" className="clear-btn" onClick={() => setClosed(allClosed ? new Set() : new Set(groups.map((g) => g.name)))} disabled={!groups.length}>
            {allClosed ? 'ขยายทุกทีม' : 'ย่อทุกทีม'}
          </button>
          <button type="button" className="btn btn-primary team-xlsx" onClick={exportExcel} disabled={busy || !filtered.length} title={`ดาวน์โหลดตามตัวกรอง: ${label}`}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12m0 0-5-5m5 5 5-5M5 21h14" />
            </svg>
            ดาวน์โหลด Excel
          </button>
        </div>
      </header>

      {/* ── ตัวกรอง: เลือก "ทั้งหมด" = ดูภาพรวม / เลือกเฉพาะ = ดูแค่ทีมนั้น ── */}
      <div className="team-filters">
        <label className="field">
          <span className="field-label">บริษัท</span>
          <select value={co} onChange={(e) => { setCompany(e.target.value); reset(); }} disabled={companies.length < 2}>
            {companies.length > 1 && <option value={ALL}>ทั้งหมด</option>}
            {companies.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">หัวหน้า (SM)</span>
          <select value={sm} onChange={(e) => { setSm(e.target.value); setSup(ALL); }}>
            <option value={ALL}>ทั้งหมด ({smOptions.length})</option>
            {smOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Sup</span>
          <select value={sup} onChange={(e) => {
            // เลือก Sup ตอนยังไม่ได้เลือกหัวหน้า → เลือกหัวหน้าของ Sup คนนั้นให้ด้วย จะได้เห็นตารางเต็ม
            const v = e.target.value;
            if (v && !sm) setSm(smOf(coRows.find((r) => supOf(r) === v)!));
            setSup(v);
          }}>
            <option value={ALL}>ทั้งหมด ({supOptions.length})</option>
            {supOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Princ</span>
          <select value={princ} onChange={(e) => setPrinc(e.target.value)}>
            <option value={ALL}>ทั้งหมด ({princOptions.length})</option>
            {princOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <button type="button" className={`clear-btn behind-btn${onlyBehind ? ' on' : ''}`} onClick={() => setOnlyBehind((v) => !v)} aria-pressed={onlyBehind}>
          {onlyBehind ? '✓ ' : ''}เฉพาะคนที่ต่ำกว่า Time gone ({behindCount})
        </button>
        <button type="button" className="clear-btn" onClick={reset} disabled={!sm && !sup && !princ && !onlyBehind}>ล้างตัวกรอง</button>
      </div>

      <Summary label={label} agg={sum(filtered)} timeGonePct={timeGonePct} showBe={showBe} />

      {filtered.length === 0 ? (
        <p className="empty">ไม่มีพนักงานตามตัวกรองที่เลือก</p>
      ) : (
        <table className={`rtable team-table team-table-7${showBe ? '' : ' no-be'}`}>
          <thead>
            <tr>
              <th>พนักงานขาย</th>
              <th>Princ · สาขา · ช่องทาง</th>
              <th className="r">Target</th>
              {showBe && <th className="r">BE</th>}
              <th className="r">GIV MTD</th>
              <th className="r">NIV</th>
              <th className="r">% เทียบ Target</th>
              {showBe && <th className="r">% เทียบ BE</th>}
              <th className="r">Time gone</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g) => {
              const isClosed = closed.has(g.name);
              const smRow = (
                <tr className={`grp grp-sm grp-click${isClosed ? ' is-closed' : ''}`} onClick={() => toggle(g.name)}>
                  <td colSpan={2}>
                    <span className="grp-name">
                      <button type="button" className="grp-caret" aria-expanded={!isClosed} aria-label={isClosed ? `ขยายทีม ${g.name}` : `ย่อทีม ${g.name}`}
                        onClick={(e) => { e.stopPropagation(); toggle(g.name); }}>▾</button>
                      <span className="grp-tag">SM</span>{g.name}
                      <span className="grp-count">{g.sups.length} {supWord(g.list)} · {g.list.length} คน</span>
                    </span>
                  </td>
                  {/* ย่ออยู่ = แถวเดียวพร้อมยอดรวม · ขยายอยู่ = หัวชื่อทีมเฉยๆ ยอดรวมไปอยู่แถวล่างสุดของทีม (แบบชีต) */}
                  {isClosed ? <NumberCells agg={sum(g.list)} timeGonePct={timeGonePct} strong showBe={showBe} /> : <td colSpan={numCols} className="grp-fill" />}
                </tr>
              );
              return (
                <Fragment key={g.name}>
                  {smRow}
                  {!isClosed && g.chans.map((s) => (
                    <Fragment key={`${g.name}|${s.name}`}>
                      {s.list.map((r) => (
                        <tr key={`${r.company}|${r.seller}|${r.princ}`} className={behind(r, timeGonePct) ? 'row-behind' : ''}>
                          <td data-label="พนักงานขาย" className="seller-cell">
                            <span className="who"><span className="code">{r.seller}</span><span>{r.name}</span></span>
                            {r.storeRef && (
                              <span className="store-ref" title="ยอดนี้อยู่ในยอดของเซลล์ที่ดูแลร้านแล้ว จึงไม่บวกเข้ายอดรวม">
                                ยอดร้าน{r.storeRef.toLowerCase() === r.seller.toLowerCase() ? '' : ` ${r.storeRef}`} · ไม่รวมใน total
                              </span>
                            )}
                          </td>
                          <td data-label="Princ · สาขา · ช่องทาง" className="muted">
                            <span className="dot" style={{ background: COMPANY_COLORS[r.company] }} />{r.princ} · {r.branch || '–'} · {r.channel || '–'}
                          </td>
                          <NumberCells agg={r} timeGonePct={timeGonePct} showBe={showBe} />
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                  {/* ทีมที่มีหลายช่องทาง → แถวรวมรายช่องทาง (Presale / MAS · Credit / Van) อยู่ติดกันใต้คนสุดท้าย ก่อน Total */}
                  {!isClosed && g.chans.length > 1 && g.chans.map((s, i) => (
                    <tr key={`${g.name}|sum|${s.name}`} className={`grp grp-sup grp-total${i ? ' grp-chan-next' : ''}`}>
                      <td colSpan={2}>
                        <span className="grp-name"><span className="grp-tag">รวม {s.name}</span>{g.name}<span className="grp-count">{s.list.length} คน</span></span>
                      </td>
                      <NumberCells agg={sum(s.list)} timeGonePct={timeGonePct} strong showBe={showBe} />
                    </tr>
                  ))}
                  {!isClosed && (
                    <tr className="grp grp-sm grp-total grp-sm-total">
                      <td colSpan={2}>
                        <span className="grp-name"><span className="grp-tag">Total</span>{g.name}<span className="grp-count">{g.sups.length} {supWord(g.list)} · {g.list.length} คน</span></span>
                      </td>
                      <NumberCells agg={sum(g.list)} timeGonePct={timeGonePct} strong showBe={showBe} />
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}><b>รวม {label}</b></td>
              <NumberCells agg={sum(filtered)} timeGonePct={timeGonePct} strong showBe={showBe} />
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
