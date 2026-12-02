'use client';

import { Fragment, useEffect, useMemo, useState } from 'react';
import { COMPANY_COLORS, PACE_LEGEND, fmtInt, fmtPct, paceColor, paceOf, pctOf, type Pace } from '@/app/lib/format';
import { normalizeChannel } from '@/app/lib/sellerType';
import { TEAM_PARAMS, type GivSource, type TeamFilters } from '@/app/lib/teamData';
import { PaceBar } from '@/app/components/ui';
import InfoTip from '@/app/components/InfoTip';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';
import { buildWorkbook, downloadBuffer, exportedAt, type XCell, type XCol } from '@/app/lib/xlsx';

// ยอดขายรายทีม: ตัวกรอง บริษัท / หัวหน้า (SM) / Sup / Princ / เฉพาะคนที่ยังไม่ทันเวลา / GIV จาก ชีต | ระบบ
//   ตัวกรองเก็บใน URL (?tco=&sm=&sup=&princ=&behind=1&giv=system) → ส่งลิงก์ให้ผู้บริหารเปิดตรงจุดได้
//   ตารางเต็มทุกคนทันที (ไม่มีปุ่ม "ดูทีม") จัดกลุ่ม SM → คน พร้อมแถวรวมช่องทาง / Total ทีม
// คอลัมน์: Target | BE | GIV | NIV | % GIV ÷ Target | % GIV ÷ BE | Time gone
// ค่าเริ่มต้นทุกค่ามาจากชีต BEST - Estimate รวม GIV / NIV (SDO ในชีตรวมยอดเป็นรหัสเขต จับคู่รายรหัสกับระบบไม่ได้)
// เลือก "GIV จาก: ระบบ" → แถว PDC / DC ใช้ยอดบิลในระบบของเซลล์ × Princ (ช่วงเดียวกับตาราง Princ) แถว SDO ยังใช้ชีต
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
  // แถวที่ยอดดึงจากรหัสร้าน (เช่น ร้านตั้งงี่สุน = Dum-R006261B1) — แสดงยอดอย่างเดียว
  // GIV / NIV อยู่ในยอดของเซลล์เจ้าของร้านแล้ว จึงไม่บวกเข้ายอดรวมทีม / บริษัท (กันนับซ้ำ) · Target / BE ก็ไม่บวก (เป้าอยู่ใน RC2 แล้ว) · ไม่นับเป็น "คน"
  storeRef?: string;
  storeLabel?: string;
  givBlank?: boolean; // ช่อง GIV ในชีตว่าง
  sysGiv?: number; // ยอดจากบิลในระบบ (เฉพาะ PDC / DC) — ใช้ตอนเลือก "GIV จาก: ระบบ"
  sysNiv?: number;
};
type ViewRow = BranchSellerRow & { fromSys: boolean };

const ALL = '';
const COMPANY_ORDER = ['SDO', 'PDC', 'DC'];
const NONE = '(ไม่ระบุ)';
const smOf = (r: BranchSellerRow) => r.sm || NONE;
const supOf = (r: BranchSellerRow) => r.sup || NONE;
const princOf = (r: BranchSellerRow) => r.princ || NONE;
const chanOf = (r: BranchSellerRow) => r.channel || NONE;

type Agg = { target: number; be: number; giv: number; niv: number };
function sum(rows: BranchSellerRow[]): Agg {
  return rows.reduce(
    (s, r) => ({
      // แถวร้าน (ตั้งงี่สุน): ไม่บวกทั้ง Target / BE / GIV / NIV — ฝ่ายขายยืนยันว่าเป้าและยอดรวมอยู่ใน RC2 แล้ว
      target: s.target + (r.storeRef ? 0 : r.target), be: s.be + (r.storeRef ? 0 : r.be),
      giv: s.giv + (r.storeRef ? 0 : r.giv), niv: s.niv + (r.storeRef ? 0 : r.niv),
    }),
    { target: 0, be: 0, giv: 0, niv: 0 }
  );
}

// จัดกลุ่มตามลำดับที่เจอในชีต (คงรูปแบบเดียวกับชีต)
function groupInOrder<T extends BranchSellerRow>(rows: T[], key: (r: T) => string) {
  const map = new Map<string, T[]>();
  for (const r of rows) map.set(key(r), [...(map.get(key(r)) ?? []), r]);
  return Array.from(map, ([name, list]) => ({ name, list }));
}

const uniq = (values: string[]) => Array.from(new Set(values));
// "คน" = รหัสเซลล์ไม่ซ้ำ (เซลล์หลาย Princ นับ 1 คน · แถวร้านไม่นับ)
const people = (list: BranchSellerRow[]) => new Set(list.filter((r) => !r.storeRef).map((r) => `${r.company}|${r.seller.toUpperCase()}`)).size;
const supCount = (list: BranchSellerRow[]) => uniq(list.filter((r) => !r.storeRef).map(supOf)).length;
// ชื่อระดับหัวหน้ากลุ่ม: SDO เรียก IMR · PDC / DC เรียก Sup
const supWord = (list: BranchSellerRow[]) => (list[0]?.company === 'SDO' ? 'IMR' : 'Sup');
const paceOfAgg = (a: Agg, tg: number): Pace => paceOf(pctOf(a.giv, a.target), tg);
// ยังไม่ทันเวลา = % GIV ÷ Target ต่ำกว่า Time gone (ส้ม / แดง) · Time gone 0% = ยังไม่มีใครช้า · แถวร้านไม่ใช่คน ไม่นับ
const isBehind = (r: BranchSellerRow, tg: number) => !r.storeRef && r.target > 0 && ['warn', 'bad'].includes(paceOfAgg(r, tg));
const BEHIND_TEXT = 'เฉพาะคนที่ยังไม่ทันเวลา';

// ── คำอธิบายวิธีคำนวณ (ⓘ) ──
const TIP = {
  target: 'เป้าขายจากชีต BEST คอลัมน์ Target ของเดือนนั้น · เลือกหลายเดือน = บวกทุกเดือนที่ชีตมี · แถวรวม = ผลรวมของทุกแถวในกลุ่ม',
  be: 'Best Estimate = ยอดที่ทีมขายคาดว่าจะปิดเดือนได้ จากชีต BEST · แสดงเฉพาะตอนดูเดือนปัจจุบันเดือนเดียว',
  niv: 'ยอดหลังหักส่วนลด มาจากแหล่งเดียวกับ GIV ของแถวนั้น',
  pctTarget: `GIV ÷ Target × 100 · ${PACE_LEGEND}`,
  pctBe: `GIV ÷ BE × 100 · สีเทียบกับ Time gone แบบเดียวกัน`,
  timeGone: 'วันทำงานที่ผ่านไป ÷ วันทำงานทั้งเดือน · วันทำงาน = จันทร์–เสาร์ นับวันที่ 3–28 (วันที่ 28 = วันปิดยอด) นับถึงเมื่อวาน (ยังไม่หักวันหยุดนักขัตฤกษ์) · เดือนที่จบแล้ว = 100% · เลือกหลายเดือน = รวมวันทำงานทุกเดือน',
};
function givTip(src: GivSource, sheetUpdatedAt: string, sysPeriod: string) {
  return src === 'system'
    ? `PDC / DC: ยอดขายก่อนหักส่วนลด จากบิลในระบบ ${sysPeriod} ของรหัสเซลล์นั้น แยก Princ ตามหัวรหัสสินค้า (Princ ที่ไม่ตรงกับแถวในชีต รวมไว้ที่แถวแรกของเซลล์) · SDO: ยังใช้ยอดจากชีต เพราะชีตรวม SDO เป็นรหัสเขต จับคู่กับรหัสในระบบไม่ได้`
    : `ยอดขายก่อนหักส่วนลด ตามที่ฝ่ายขายใส่ในชีต BEST (คอลัมน์ ยอดขาย GIV MTD) เป็นยอดสะสม ณ เวลาที่ชีตอัปเดต${sheetUpdatedAt ? ` (${sheetUpdatedAt})` : ''} · SDO ในชีตเป็นรหัสเขต ไม่ใช่รายคน`;
}
const WHY_DIFF = (
  <>
    <span><b>คนละแหล่ง:</b> ตารางทีม (ค่าเริ่มต้น) ใช้ยอดที่ฝ่ายขายใส่ในชีต BEST ส่วนตาราง Princ คิดจากบิลในระบบโดยตรง</span>
    <span><b>คนละเวลา:</b> ชีตเป็นยอด ณ เวลาที่อัปเดตชีต ระบบอัปเดตวันละ 3 รอบ · เดือนที่ปิดแล้ว แท็บในชีตถูกแช่ค่าไว้ตอนคัดลอก แต่ระบบยังขยับจนปิดยอด</span>
    <span><b>คนไม่ครบ:</b> ตารางทีมมีเฉพาะรหัสที่อยู่ในชีต เซลล์ที่มียอดแต่ไม่มีแถวในชีตจะไม่อยู่ในตารางทีม (ดูกล่อง &quot;ชีต เทียบ ระบบ&quot;)</span>
    <span><b>SDO:</b> ชีตรวมเป็นรหัสเขต ระบบแยกรายคน เทียบได้แค่ระดับบริษัท / สาขา</span>
    <span>เลือก <b>GIV จาก: ระบบ</b> ด้านบน แถว PDC / DC จะใช้ยอดเดียวกับตาราง Princ</span>
  </>
);

// showBe = false → ช่วงที่เลือกเป็นเดือนย้อนหลัง (BE เป็นค่าคาดการณ์ของเดือนปัจจุบันเท่านั้น) ซ่อน BE ทั้งหมด
function Summary({ label, agg, timeGonePct, showBe, givName, givInfo, filtered }: {
  label: string; agg: Agg; timeGonePct: number; showBe: boolean; givName: string; givInfo: string; filtered: string;
}) {
  const tPct = pctOf(agg.giv, agg.target);
  const bPct = pctOf(agg.giv, agg.be);
  const bt = pctOf(agg.be, agg.target);
  return (
    <div className={`team-summary team-summary-5${showBe ? '' : ' no-be'}`}>
      <div className="ts-item">
        <span className="eyebrow">Target<InfoTip title="Target">{TIP.target}</InfoTip></span>
        <span className="ts-val">{agg.target ? fmtInt(agg.target) : '–'}</span>
        <span className="ts-cap">{label}{filtered && <b className="ts-filtered"> · {filtered}</b>}</span>
      </div>
      {showBe && (
        <div className="ts-item">
          <span className="eyebrow">BE<InfoTip title="BE">{TIP.be}</InfoTip></span>
          <span className="ts-val">{agg.be ? fmtInt(agg.be) : '–'}</span>
          <span className="ts-cap">{bt == null ? 'ยังไม่มี Target' : `ทีมขายคาดว่าจะปิดได้ ${fmtPct(bt)} ของ Target`}</span>
        </div>
      )}
      <div className="ts-item ts-main">
        <span className="eyebrow">{givName}<InfoTip title={givName}>{givInfo}</InfoTip></span>
        <span className="ts-big">{fmtInt(agg.giv)}</span>
        <span className="ts-pace"><PaceBar pct={tPct} timeGonePct={timeGonePct} size="sm" /></span>
        <span className="ts-cap">
          ทำได้ <b style={{ color: paceColor(tPct, timeGonePct) }}>{fmtPct(tPct)}</b> ของ Target
          {showBe && <> · <b style={{ color: paceColor(bPct, timeGonePct) }}>{fmtPct(bPct)}</b> ของ BE</>}
        </span>
      </div>
      <div className="ts-item">
        <span className="eyebrow">NIV<InfoTip title="NIV">{TIP.niv}</InfoTip></span>
        <span className="ts-val">{fmtInt(agg.niv)}</span>
      </div>
      <div className="ts-item">
        <span className="eyebrow">Time gone<InfoTip title="Time gone" align="end">{TIP.timeGone}</InfoTip></span>
        <span className="ts-val">{timeGonePct.toFixed(1)}%</span>
        <span className="ts-cap">% ที่ทำได้ควรถึงค่านี้</span>
      </div>
    </div>
  );
}

// แถวตัวเลข ใช้ร่วมกันทั้งแถวคนและแถวรวม
function NumberCells({ agg, timeGonePct, strong, showBe, givNote }: { agg: Agg; timeGonePct: number; strong?: boolean; showBe: boolean; givNote?: string }) {
  const tPct = pctOf(agg.giv, agg.target);
  const bPct = pctOf(agg.giv, agg.be);
  return (
    <>
      <td data-label="Target" className="r">{agg.target ? fmtInt(agg.target) : '–'}</td>
      {showBe && <td data-label="BE" className="r">{agg.be ? fmtInt(agg.be) : '–'}</td>}
      <td data-label="GIV" className="r strong">
        {fmtInt(agg.giv)}
        {givNote && <span className="giv-note">{givNote}</span>}
      </td>
      <td data-label="NIV" className={strong ? 'r' : 'r muted'}>{fmtInt(agg.niv)}</td>
      <td data-label="% GIV ÷ Target" className="r">
        <span className="pct-cell"><PaceBar pct={tPct} timeGonePct={timeGonePct} size="sm" /><b style={{ color: paceColor(tPct, timeGonePct) }}>{fmtPct(tPct)}</b></span>
      </td>
      {showBe && <td data-label="% GIV ÷ BE" className="r"><b style={{ color: paceColor(bPct, timeGonePct) }}>{fmtPct(bPct)}</b></td>}
      <td data-label="Time gone" className="r muted">{timeGonePct.toFixed(1)}%</td>
    </>
  );
}

// สี % ใน Excel: เกณฑ์เดียวกับหน้าจอ (เขียว / ส้ม / แดง / เทา)
const XL_PACE: Record<Pace, { font: string; fill: string } | undefined> = {
  ok: { font: 'FF237804', fill: 'FFF0FAEB' },
  warn: { font: 'FFAD6800', fill: 'FFFFF7E6' },
  bad: { font: 'FFCF1322', fill: 'FFFFF1F0' },
  none: undefined,
};

export default function BranchView({
  rows, companies, timeGonePct, rangeLabel, sysPeriod, sheetUpdatedAt, showBe = true, initial, hasSystem, emptyNote,
}: {
  rows: BranchSellerRow[]; companies: string[]; timeGonePct: number;
  rangeLabel: string; // ช่วงเดือน เช่น "พ.ย. 2026"
  sysPeriod: string; // ช่วงของยอดระบบ เช่น "1–2 ธ.ค. 2026" / "ทั้งเดือน พ.ย. 2026"
  sheetUpdatedAt: string; // "D/M/YYYY HH:MM"
  showBe?: boolean;
  initial: TeamFilters; // ตัวกรองจาก URL
  hasSystem: boolean; // โหลดยอดระบบได้ → สลับ "GIV จาก: ระบบ" ได้
  emptyNote?: { text: string; href?: string; linkText?: string } | null; // ตารางว่างเพราะชีตไม่มีเดือนนี้ (ไม่ใช่เพราะตัวกรอง)
}) {
  const tg = timeGonePct;
  const [company, setCompany] = useState(initial.co);
  const [sm, setSm] = useState(initial.sm);
  const [sup, setSup] = useState(initial.sup);
  const [princ, setPrinc] = useState(initial.princ);
  const [onlyBehind, setOnlyBehind] = useState(initial.behind);
  const [srcPick, setSrc] = useState<GivSource>(initial.src);
  const src: GivSource = hasSystem ? srcPick : 'sheet';
  const co = company && companies.includes(company) ? company : ALL;

  // ยอดที่แสดงตามแหล่งที่เลือก · Channel ชื่อเดียวกันก่อนจัดกลุ่ม (PS → Presale)
  const view: ViewRow[] = useMemo(() => rows.map((r) => {
    const sys = src === 'system' && r.sysGiv !== undefined;
    return { ...r, channel: normalizeChannel(r.channel), giv: sys ? r.sysGiv! : r.giv, niv: sys ? r.sysNiv ?? 0 : r.niv, fromSys: sys };
  }), [rows, src]);

  // ตัวเลือกของแต่ละตัวกรองขึ้นกับตัวกรองก่อนหน้า (บริษัท → หัวหน้า → Sup) ส่วน Princ กรองได้อิสระ
  // ค่าจากลิงก์ที่ไม่มีในข้อมูลชุดนี้ (เช่นหัวหน้าของเดือนอื่น) → ถือว่า "ทั้งหมด"
  const coRows = useMemo(() => view.filter((r) => companies.includes(r.company) && (!co || r.company === co)), [view, co, companies]);
  const princAll = useMemo(() => uniq(coRows.map(princOf)), [coRows]);
  const princEff = princ && princAll.includes(princ) ? princ : ALL;
  const smOptions = useMemo(() => uniq(coRows.filter((r) => !princEff || princOf(r) === princEff).map(smOf)), [coRows, princEff]);
  const smEff = sm && smOptions.includes(sm) ? sm : ALL;
  const supOptions = useMemo(
    () => uniq(coRows.filter((r) => (!smEff || smOf(r) === smEff) && (!princEff || princOf(r) === princEff)).map(supOf)),
    [coRows, smEff, princEff]
  );
  const supEff = sup && supOptions.includes(sup) ? sup : ALL;
  const princOptions = useMemo(
    () => uniq(coRows.filter((r) => (!smEff || smOf(r) === smEff) && (!supEff || supOf(r) === supEff)).map(princOf)).sort(),
    [coRows, smEff, supEff]
  );

  const base = useMemo(
    () => coRows
      .filter((r) => (!smEff || smOf(r) === smEff) && (!supEff || supOf(r) === supEff) && (!princEff || princOf(r) === princEff))
      .sort((a, b) => COMPANY_ORDER.indexOf(a.company) - COMPANY_ORDER.indexOf(b.company) || a.order - b.order),
    [coRows, smEff, supEff, princEff]
  );
  const behindRows = useMemo(() => base.filter((r) => isBehind(r, tg)), [base, tg]);
  const behindPeople = people(behindRows);
  const filtered = onlyBehind ? behindRows : base;
  const groups = useMemo(
    () => groupInOrder(filtered, smOf).map((g) => ({ ...g, chans: groupInOrder(g.list, chanOf) })),
    [filtered]
  );

  // ตัวกรองทั้งหมดเก็บใน URL (แทนที่ประวัติเดิม ไม่เพิ่มหน้าใน Back) → คัดลอกลิงก์ส่งต่อได้
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const put = (k: string, v: string) => (v ? q.set(k, v) : q.delete(k));
    put(TEAM_PARAMS.co, co);
    put(TEAM_PARAMS.sm, smEff);
    put(TEAM_PARAMS.sup, supEff);
    put(TEAM_PARAMS.princ, princEff);
    put(TEAM_PARAMS.behind, onlyBehind ? '1' : '');
    put(TEAM_PARAMS.src, src === 'system' ? 'system' : '');
    const next = q.toString();
    if (next !== new URLSearchParams(window.location.search).toString()) {
      window.history.replaceState(null, '', `${window.location.pathname}${next ? `?${next}` : ''}${window.location.hash}`);
    }
  }, [co, smEff, supEff, princEff, onlyBehind, src, rows]);

  const label = [co || (companies.length > 1 ? 'ทุกบริษัท' : companies[0]), smEff && `หัวหน้า ${smEff}`, supEff && `Sup ${supEff}`, princEff && princEff]
    .filter(Boolean).join(' · ');
  const filteredText = onlyBehind ? `${BEHIND_TEXT} ${behindPeople} คน` : '';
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

  const givName = src === 'system' ? 'GIV (ระบบ)' : 'GIV (ชีต)';
  const givPeriod = src === 'system' ? sysPeriod : rangeLabel;
  const givInfo = givTip(src, sheetUpdatedAt, sysPeriod);
  const sourceLine = src === 'system'
    ? `GIV / NIV: PDC / DC จากบิลในระบบ ${sysPeriod} · SDO จากชีต (ชีตรวมเป็นรหัสเขต) · Target / BE จากชีต BEST${sheetUpdatedAt ? ` อัปเดต ${sheetUpdatedAt}` : ''}`
    : `Target / BE / GIV / NIV จากชีต BEST - Estimate${sheetUpdatedAt ? ` · ชีตอัปเดต ${sheetUpdatedAt}` : ''}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('คัดลอกลิงก์แล้ว — คนที่เปิดจะเห็นตัวกรองเดียวกัน');
    } catch {
      showError('คัดลอกไม่ได้', window.location.href);
    }
  };

  // Excel ตามตัวกรองที่เลือก: เรียงแบบชีต SM → คน · แถวรวมช่องทาง / Total ทีม / รวมทั้งหมด
  //   คอลัมน์ "ประเภทแถว" แยกแถวคนกับแถวรวม · แถวรวมเว้นช่องบริษัท / SM / Channel ว่าง → กรองแล้วกด SUM ไม่นับแถวรวมซ้ำ
  const exportExcel = async () => {
    if (busy) return;
    setBusy(true);
    showLoading('กำลังทำไฟล์ Excel', 'รอสักครู่');
    try {
      const cols: XCol[] = [
        { header: 'ประเภทแถว', width: 13 },
        { header: 'บริษัท', width: 9 },
        { header: 'SM', width: 20 },
        { header: 'Sup', width: 24 },
        { header: 'Princ', width: 10 },
        { header: 'Branch', width: 10 },
        { header: 'Channel', width: 10 },
        { header: 'รหัสพนักงานขาย', width: 16 },
        { header: 'ชื่อพนักงานขาย', width: 34 },
        { header: 'Target', width: 15, fmt: 'int' },
        ...(showBe ? [{ header: 'BE', width: 15, fmt: 'int' } as XCol] : []),
        { header: `${givName} ${givPeriod}`, width: 18, fmt: 'int', bar: true },
        { header: `NIV ${givPeriod}`, width: 18, fmt: 'int' },
        { header: '% GIV ÷ Target', width: 13, fmt: 'pct' },
        ...(showBe ? [{ header: '% GIV ÷ BE', width: 13, fmt: 'pct' } as XCol] : []),
        ...(showBe ? [{ header: 'BE ÷ Target', width: 13, fmt: 'pct' } as XCol] : []),
      ];
      const nums = (a: Agg): XCell[] => [
        a.target || null, ...(showBe ? [a.be || null] : []), Math.round(a.giv), Math.round(a.niv),
        pctOf(a.giv, a.target), ...(showBe ? [pctOf(a.giv, a.be), pctOf(a.be, a.target)] : []),
      ];
      const suffix = onlyBehind ? ` (${BEHIND_TEXT})` : '';
      const rowsX: XCell[][] = [];
      const kind: ('chan' | 'team' | 'store' | '')[] = [];
      for (const g of groups) {
        for (const s of g.chans) {
          for (const r of s.list) {
            const name = r.storeRef
              ? `${r.name || r.storeLabel || r.seller} (ยอดร้าน · GIV / NIV ไม่รวมในยอดรวม)`
              : `${r.name}${src === 'system' && !r.fromSys ? ' (GIV จากชีต)' : ''}${r.givBlank && !r.fromSys ? ' (ช่อง GIV ในชีตว่าง)' : ''}`;
            rowsX.push([r.storeRef ? 'ยอดร้าน' : 'รายคน', r.company, smOf(r), supOf(r), r.princ, r.branch, r.channel, r.seller, name, ...nums(r)]);
            kind.push(r.storeRef ? 'store' : '');
          }
        }
        // ทีมที่มีหลายช่องทาง (SDO: Presale / MAS · PDC, DC: Credit / Van) → แถวรวมรายช่องทางติดกันใต้คนสุดท้าย ก่อน Total
        if (g.chans.length > 1) {
          for (const s of g.chans) {
            rowsX.push(['รวมช่องทาง', '', '', '', '', '', '', '', `รวม ${s.name} · ทีม ${g.name} (${people(s.list)} คน)${suffix}`, ...nums(sum(s.list))]);
            kind.push('chan');
          }
        }
        rowsX.push(['รวมทีม', '', '', '', '', '', '', '', `Total ทีม ${g.name} (${supCount(g.list)} ${supWord(g.list)} · ${people(g.list)} คน)${suffix}`, ...nums(sum(g.list))]);
        kind.push('team');
      }
      // คอลัมน์ % GIV ÷ Target / % GIV ÷ BE → สีตาม Time gone (เขียว / ส้ม / แดง)
      const pctStart = 9 + (showBe ? 4 : 3);
      const pctCols = new Set(showBe ? [pctStart, pctStart + 1] : [pctStart]);
      const kindOf = new Map(rowsX.map((r, i) => [r, kind[i]]));
      const total = ['รวมทั้งหมด', '', '', '', '', '', '', '', `รวม ${label} (${people(filtered)} คน)${suffix}`, ...nums(sum(filtered))];
      const title = `ยอดขายรายทีม · ${rangeLabel}${suffix}`;

      const buf = await buildWorkbook([{
        name: 'ยอดขายรายทีม',
        title,
        info: [
          ['ตัวกรอง', `${label}${onlyBehind ? ` · ${BEHIND_TEXT} ${behindPeople} คน — ยอดรวมทุกแถวนับเฉพาะคนกลุ่มนี้ ไม่ใช่ยอดทั้งทีม` : ''}`],
          ['Time gone', `${tg.toFixed(1)}% · ${PACE_LEGEND}`],
          ['ที่มา', sourceLine],
          ['Export เมื่อ', exportedAt()],
        ],
        cols, rows: rowsX, total, coColor: 1,
        band: (r) => kindOf.get(r) === 'chan',
        band2: (r) => kindOf.get(r) === 'team',
        cellStyle: (r, c) => {
          if (kindOf.get(r) === 'store') return { font: 'FF8C5A00', fill: 'FFFFF8E6' };
          if (!pctCols.has(c) || typeof r[c] !== 'number') return undefined;
          return XL_PACE[paceOf(r[c] as number, tg)];
        },
        notes: [
          src === 'system'
            ? `GIV / NIV ของ PDC / DC จากบิลในระบบ ${sysPeriod} (Princ ตามหัวรหัสสินค้า) · SDO และ Target / BE จากชีต BEST · ยอดรวมทีม = ผลรวมของแถวในทีม`
            : 'Target / BE / GIV / NIV ตามชีต BEST - Estimate · ยอดรวมทีม = ผลรวมของแถวในทีม',
          'รวมยอดเองใน Excel: กรองคอลัมน์ "ประเภทแถว" = รายคน ก่อน ไม่งั้นแถวรวมช่องทาง / รวมทีม จะถูกนับซ้ำ',
          'แถว "ยอดร้าน" (สีเหลือง เช่น ร้านตั้งงี่สุน) GIV / NIV แสดงให้ดูอย่างเดียว ไม่รวมในยอดรวม เพราะอยู่ในยอดของเซลล์ที่ดูแลร้านแล้ว · Target / BE ของแถวนี้ก็ไม่รวม (เป้าอยู่ใน RC2 แล้ว)',
          ...(onlyBehind ? [`ไฟล์นี้กรอง${BEHIND_TEXT}: Total ทีม / รวมช่องทาง / รวมทั้งหมด นับเฉพาะ ${behindPeople} คนนี้`] : []),
        ],
      }]);
      const tag = [smEff, supEff, princEff].filter(Boolean).join('-');
      downloadBuffer(buf, `ยอดขายรายทีม-${rangeLabel.replace(/\s+/g, '')}${tag ? `-${tag.replace(/[\\/:*?"<>|\s]+/g, '')}` : ''}${src === 'system' ? '-GIVระบบ' : ''}${onlyBehind ? `-${BEHIND_TEXT}` : ''}.xlsx`);
      closeLoading();
      showToast('ดาวน์โหลดไฟล์ Excel แล้ว');
    } catch (err) {
      closeLoading();
      showError('ทำไฟล์ไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  const noRows = rows.length === 0;

  return (
    <section className="card teams">
      <header className="card-head">
        <div>
          <h3 className="card-title">
            ยอดขายรายทีม · {rangeLabel}
            <InfoTip title="ทำไม GIV ตารางนี้ไม่เท่ากับตาราง Princ">{WHY_DIFF}</InfoTip>
          </h3>
          <p className="card-sub">{sourceLine}</p>
          <p className="card-sub">Time gone {tg.toFixed(1)}% (ขีดบนแท่ง) · {PACE_LEGEND}</p>
        </div>
        <div className="team-actions">
          <button type="button" className="clear-btn" onClick={copyLink} title="คัดลอกลิงก์หน้านี้พร้อมตัวกรองที่เลือก">คัดลอกลิงก์</button>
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
          <select value={smEff} onChange={(e) => { setSm(e.target.value); setSup(ALL); }}>
            <option value={ALL}>ทั้งหมด ({smOptions.length})</option>
            {smOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Sup</span>
          <select value={supEff} onChange={(e) => {
            // เลือก Sup ตอนยังไม่ได้เลือกหัวหน้า → เลือกหัวหน้าของ Sup คนนั้นให้ด้วย จะได้เห็นตารางเต็ม
            const v = e.target.value;
            const owner = coRows.find((r) => supOf(r) === v);
            if (v && !smEff && owner) setSm(smOf(owner));
            setSup(v);
          }}>
            <option value={ALL}>ทั้งหมด ({supOptions.length})</option>
            {supOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">Princ</span>
          <select value={princEff} onChange={(e) => setPrinc(e.target.value)}>
            <option value={ALL}>ทั้งหมด ({princOptions.length})</option>
            {princOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <div className="field">
          <span className="field-label">
            GIV จาก
            <InfoTip title="GIV จาก ชีต หรือ ระบบ">
              <span><b>ชีต</b> (ค่าเริ่มต้น): ยอดที่ฝ่ายขายใส่ในชีต BEST ทุกบริษัท</span>
              <span><b>ระบบ</b>: แถว PDC / DC ใช้ยอดบิลในระบบ {sysPeriod} ของเซลล์ × Princ (ช่วงเดียวกับตาราง Princ) · แถว SDO ยังใช้ชีต เพราะชีตรวม SDO เป็นรหัสเขต</span>
              {!hasSystem && <span>ตอนนี้โหลดยอดระบบไม่ได้ จึงเลือกได้แค่ชีต</span>}
            </InfoTip>
          </span>
          <div className="seg giv-src" role="group" aria-label="แหล่งยอด GIV">
            <button type="button" className={src === 'sheet' ? 'on' : ''} aria-pressed={src === 'sheet'} onClick={() => setSrc('sheet')}>ชีต</button>
            <button type="button" className={src === 'system' ? 'on' : ''} aria-pressed={src === 'system'} onClick={() => setSrc('system')} disabled={!hasSystem}>ระบบ</button>
          </div>
        </div>
        <button type="button" className={`clear-btn behind-btn${onlyBehind ? ' on' : ''}`} onClick={() => setOnlyBehind((v) => !v)} aria-pressed={onlyBehind}
          disabled={!onlyBehind && behindPeople === 0} title="คนที่ % GIV ÷ Target ยังต่ำกว่า Time gone (สีส้ม / แดง)">
          {onlyBehind ? '✓ ' : ''}{BEHIND_TEXT} ({behindPeople})
        </button>
        <button type="button" className="clear-btn" onClick={reset} disabled={!smEff && !supEff && !princEff && !onlyBehind}>ล้างตัวกรอง</button>
      </div>

      {onlyBehind && (
        <div className="team-filter-note" role="status">
          <span><b>กรองอยู่: {BEHIND_TEXT}</b> · ยอดรวมด้านล่างนับเฉพาะ {behindPeople} คนนี้ ไม่ใช่ยอดทั้งทีม</span>
          <button type="button" className="link-btn" onClick={() => setOnlyBehind(false)}>แสดงทุกคน</button>
        </div>
      )}

      <Summary label={label} agg={sum(filtered)} timeGonePct={tg} showBe={showBe} givName={givName} givInfo={givInfo} filtered={filteredText} />

      {noRows && emptyNote ? (
        <p className="empty">
          {emptyNote.text}
          {emptyNote.href && <> · <a className="empty-link" href={emptyNote.href}>{emptyNote.linkText}</a></>}
        </p>
      ) : filtered.length === 0 ? (
        <p className="empty">ไม่มีพนักงานตามตัวกรองที่เลือก</p>
      ) : (
        <table className={`rtable team-table team-table-7${showBe ? '' : ' no-be'}`}>
          <thead>
            <tr>
              <th>พนักงานขาย</th>
              <th>Princ · สาขา · ช่องทาง</th>
              <th className="r">Target<InfoTip title="Target" align="end">{TIP.target}</InfoTip></th>
              {showBe && <th className="r">BE<InfoTip title="BE" align="end">{TIP.be}</InfoTip></th>}
              <th className="r">{givName}<InfoTip title={givName} align="end">{givInfo}</InfoTip><span className="th-sub">{givPeriod}</span></th>
              <th className="r">NIV<InfoTip title="NIV" align="end">{TIP.niv}</InfoTip></th>
              <th className="r">% GIV ÷ Target<InfoTip title="% GIV ÷ Target" align="end">{TIP.pctTarget}</InfoTip></th>
              {showBe && <th className="r">% GIV ÷ BE<InfoTip title="% GIV ÷ BE" align="end">{TIP.pctBe}</InfoTip></th>}
              <th className="r">Time gone<InfoTip title="Time gone" align="end">{TIP.timeGone}</InfoTip></th>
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
                      <span className="grp-count">{supCount(g.list)} {supWord(g.list)} · {people(g.list)} คน{onlyBehind ? ` (${BEHIND_TEXT})` : ''}</span>
                    </span>
                  </td>
                  {/* ย่ออยู่ = แถวเดียวพร้อมยอดรวม · ขยายอยู่ = หัวชื่อทีมเฉยๆ ยอดรวมไปอยู่แถวล่างสุดของทีม (แบบชีต) */}
                  {isClosed ? <NumberCells agg={sum(g.list)} timeGonePct={tg} strong showBe={showBe} /> : <td colSpan={numCols} className="grp-fill" />}
                </tr>
              );
              return (
                <Fragment key={g.name}>
                  {smRow}
                  {!isClosed && g.chans.map((s) => (
                    <Fragment key={`${g.name}|${s.name}`}>
                      {s.list.map((r) => (
                        <tr key={`${r.company}|${r.seller}|${r.princ}`} className={isBehind(r, tg) ? 'row-behind' : ''}>
                          <td data-label="พนักงานขาย" className="seller-cell">
                            <span className="who"><span className="code">{r.seller}</span><span>{r.name || r.storeLabel}</span></span>
                            {r.storeRef && (
                              <span className="store-ref">
                                ยอดร้าน{r.storeRef.toLowerCase() === r.seller.toLowerCase() ? '' : ` ${r.storeRef}`} · ไม่รวมใน total
                                <InfoTip title={r.storeLabel ?? 'แถวยอดร้าน'}>
                                  <span>GIV / NIV ของแถวนี้มาจากบิลของรหัสร้าน {r.storeRef} ในระบบ ({sysPeriod}) แสดงให้ดูอย่างเดียว <b>ไม่บวกเข้ายอดรวม</b> เพราะอยู่ในยอดของเซลล์ที่ดูแลร้านแล้ว</span>
                                  <span><b>Target / BE ของแถวนี้ก็ไม่บวกเข้ายอดรวม</b> เพราะเป้าของร้านนี้รวมอยู่ในเป้า RC2 แล้ว</span>
                                  <span>แถวนี้ไม่นับเป็น &quot;คน&quot;</span>
                                </InfoTip>
                              </span>
                            )}
                          </td>
                          <td data-label="Princ · สาขา · ช่องทาง" className="muted">
                            <span className="dot" style={{ background: COMPANY_COLORS[r.company] }} />{r.princ} · {r.branch || '–'} · {r.channel || '–'}
                            {src === 'system' && !r.fromSys && !r.storeRef && <span className="src-tag">GIV ชีต</span>}
                          </td>
                          <NumberCells agg={r} timeGonePct={tg} showBe={showBe}
                            givNote={r.givBlank && !r.fromSys && !r.storeRef ? 'ชีตว่าง' : undefined} />
                        </tr>
                      ))}
                    </Fragment>
                  ))}
                  {/* ทีมที่มีหลายช่องทาง → แถวรวมรายช่องทาง (Presale / MAS · Credit / Van) อยู่ติดกันใต้คนสุดท้าย ก่อน Total */}
                  {!isClosed && g.chans.length > 1 && g.chans.map((s, i) => (
                    <tr key={`${g.name}|sum|${s.name}`} className={`grp grp-sup grp-total${i ? ' grp-chan-next' : ''}`}>
                      <td colSpan={2}>
                        <span className="grp-name"><span className="grp-tag">รวม {s.name}</span>{g.name}<span className="grp-count">{people(s.list)} คน{onlyBehind ? ` (${BEHIND_TEXT})` : ''}</span></span>
                      </td>
                      <NumberCells agg={sum(s.list)} timeGonePct={tg} strong showBe={showBe} />
                    </tr>
                  ))}
                  {!isClosed && (
                    <tr className="grp grp-sm grp-total grp-sm-total">
                      <td colSpan={2}>
                        <span className="grp-name">
                          <span className="grp-tag">{onlyBehind ? 'Total เฉพาะที่กรอง' : 'Total'}</span>{g.name}
                          <span className="grp-count">{supCount(g.list)} {supWord(g.list)} · {people(g.list)} คน{onlyBehind ? ` (${BEHIND_TEXT})` : ''}</span>
                        </span>
                      </td>
                      <NumberCells agg={sum(g.list)} timeGonePct={tg} strong showBe={showBe} />
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}><b>รวม {label}</b>{onlyBehind && <span className="ts-filtered"> · {filteredText}</span>}</td>
              <NumberCells agg={sum(filtered)} timeGonePct={tg} strong showBe={showBe} />
            </tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
