// ชีต Excel ของหน้า ร้านค้าของเซลล์เครดิต / ยอดขายรายร้าน — ใช้ทั้งปุ่มไฟล์ตามที่เห็น (browser) และไฟล์ทั้งหมด (server)
//   ค่าเฉลี่ยต่อเดือน: นับเฉพาะเดือนที่จบแล้ว (avgMonths) — เดือนที่ยังไม่จบไม่นับทั้งยอดและตัวหาร · ยอดรวมยังรวมทุกเดือน
import type { XCell, XCol, XSheet } from '@/app/lib/xlsx';
import { formatThaiMonth, monthAbbr } from '@/app/lib/period';

const COS = ['SDO', 'PDC', 'DC'];
const mLabel = (ym: string) => formatThaiMonth(ym); // "ต.ค. 2026"
const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;
const per = (a: number, b: number) => (b ? r1((a / b) * 100) : null);

// เดือนที่ใช้เฉลี่ย: avgMonths (ถ้าไม่ส่งมา = ทุกเดือน) → index ในช่วง + จำนวน + หมายเหตุเดือนที่ไม่นับ
function avgOf(months: string[], avgMonths?: string[]) {
  const use = avgMonths?.length ? months.filter((m) => avgMonths.includes(m)) : months;
  const idx = months.map((m, i) => (use.includes(m) ? i : -1)).filter((i) => i >= 0);
  const left = months.filter((m) => !use.includes(m));
  return {
    idx, set: new Set(use), n: Math.max(use.length, 1),
    note: left.length
      ? `เฉลี่ย / เดือน = ยอดของ ${use.length} เดือนที่จบแล้ว ÷ ${use.length} · ${left.map(monthAbbr).join(', ')} ยังไม่จบ ไม่นับในค่าเฉลี่ย (แต่ยอดรวมนับ)`
      : `เฉลี่ย / เดือน = ยอดรวม ÷ ${use.length} เดือน`,
  };
}

// ── ร้านค้าของเซลล์เครดิต ─────────────────────────────────────
export type CreditSellerX = {
  company: string; seller: string; name: string; branch: string; princ: string;
  stores: number; giv: number; bills: number;
  months: Record<string, { stores: number; bills: number; giv: number; repeat: number }>;
};

const creditNotes = (avgNote: string) => [
  'Active Store = จำนวนร้านที่ซื้อกับเซลล์คนนั้นในเดือนนั้น (GIV สุทธิ > 0 · ร้านเดียวซื้อกี่บิลก็นับ 1)',
  'แถวรวม / สรุปรายบริษัท = รวมร้านของแต่ละเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)',
  'บิล = จำนวนใบกำกับขาย ไม่นับใบลดหนี้ (ร้านเดียวขาย 10 ครั้ง = 10 บิล)',
  `${avgNote} · บิลต่อร้าน = บิลรวม ÷ Active Store รวมทุกเดือน · GIV ต่อร้านต่อเดือน = GIV รวม ÷ Active Store รวมทุกเดือน`,
  '% ร้านซื้อต่อเนื่องจากเดือนก่อน = ร้านที่ซื้อเดือนนั้น และเดือนก่อนหน้าก็ซื้อกับเซลล์คนเดียวกัน ÷ Active Store ของเดือนนั้น (รวมทุกเดือน)',
  'เซลล์เครดิต = Channel ในชีต BEST - Estimate เป็น Credit / MAS / MS · ไม่มีในชีต ดูจากรหัส: SDO มี MS / ASM / DSM / MAS · PDC / DC มี CR+ตัวเลข หรือลงท้าย C+ตัวเลข',
];

export function creditSheets(sellers: CreditSellerX[], months: string[], info: [string, string][], avgMonths?: string[]): XSheet[] {
  const a = avgOf(months, avgMonths);
  const sumM = (s: CreditSellerX, k: 'stores' | 'bills' | 'giv' | 'repeat', only?: Set<string>) =>
    months.reduce((t, ym) => t + (only && !only.has(ym) ? 0 : s.months[ym]?.[k] ?? 0), 0);

  // 1) สรุปรายบริษัท
  const byCo = COS.map((co) => {
    const list = sellers.filter((s) => s.company === co);
    const ms = list.reduce((t, s) => t + sumM(s, 'stores'), 0);
    const mr = list.reduce((t, s) => t + sumM(s, 'repeat'), 0);
    const msAvg = list.reduce((t, s) => t + sumM(s, 'stores', a.set), 0);
    const billsAvg = list.reduce((t, s) => t + sumM(s, 'bills', a.set), 0);
    const bills = list.reduce((t, s) => t + s.bills, 0);
    const giv = list.reduce((t, s) => t + s.giv, 0);
    return { co, list, ms, mr, msAvg, billsAvg, bills, giv };
  }).filter((x) => x.list.length);
  const all = byCo.reduce((t, x) => ({
    n: t.n + x.list.length, ms: t.ms + x.ms, mr: t.mr + x.mr, msAvg: t.msAvg + x.msAvg, billsAvg: t.billsAvg + x.billsAvg, bills: t.bills + x.bills, giv: t.giv + x.giv,
  }), { n: 0, ms: 0, mr: 0, msAvg: 0, billsAvg: 0, bills: 0, giv: 0 });
  const summary: XSheet = {
    name: 'สรุป', title: 'ร้านค้าของเซลล์เครดิต · สรุปรายบริษัท', info,
    cols: [
      { header: 'บริษัท', width: 12 }, { header: 'เซลล์เครดิต (คน)', fmt: 'int', width: 16 },
      { header: 'Active Store เฉลี่ย / เดือน (รวมร้านของแต่ละเซลล์)', fmt: 'int', width: 26 }, { header: 'บิลเฉลี่ย / เดือน', fmt: 'int', width: 18 },
      { header: 'บิลต่อร้าน', fmt: 'dec1', width: 12 }, { header: '% ร้านซื้อต่อเนื่องจากเดือนก่อน', fmt: 'pct', width: 24 },
      { header: 'GIV รวม', fmt: 'int', width: 18, bar: true }, { header: 'GIV / เซลล์ (ทั้งช่วง)', fmt: 'int', width: 20 },
    ],
    coColor: 0,
    rows: byCo.map((x) => [x.co, x.list.length, r0(x.msAvg / a.n), r0(x.billsAvg / a.n), x.ms ? r1(x.bills / x.ms) : null, per(x.mr, x.ms), r0(x.giv), r0(x.giv / x.list.length)]),
    total: ['รวม', all.n, r0(all.msAvg / a.n), r0(all.billsAvg / a.n), all.ms ? r1(all.bills / all.ms) : null, per(all.mr, all.ms), r0(all.giv), all.n ? r0(all.giv / all.n) : null],
    notes: creditNotes(a.note),
  };

  // 2) รายเซลล์ × เดือน: Active / บิล
  const idCols: XCol[] = [
    { header: 'บริษัท', width: 9 }, { header: 'รหัสเซลล์', width: 12 }, { header: 'ชื่อเซลล์', width: 24 },
    { header: 'สาขา', width: 8 }, { header: 'Princ', width: 16 },
  ];
  const id = (s: CreditSellerX): XCell[] => [s.company, s.seller, s.name || null, s.branch || null, s.princ || null];
  const monthly: XSheet = {
    name: 'Active Store บิล GIV', title: 'เซลล์เครดิต · Active Store / จำนวนบิล / GIV รายเดือน', info,
    groups: [{ label: '', span: idCols.length }, ...months.map((ym) => ({ label: formatThaiMonth(ym), span: 3 })), { label: 'เฉลี่ย / เดือน', span: 3 }, { label: 'ทั้งช่วง', span: 4 }],
    cols: [
      ...idCols,
      ...months.flatMap((ym): XCol[] => [{ header: `Active ${mLabel(ym)}`, fmt: 'int', width: 13 }, { header: `บิล ${mLabel(ym)}`, fmt: 'int', width: 12 }, { header: `GIV ${mLabel(ym)}`, fmt: 'int', width: 15 }]),
      { header: 'Active เฉลี่ย', fmt: 'dec1', width: 11 }, { header: 'บิลเฉลี่ย', fmt: 'dec1', width: 10 }, { header: 'GIV เฉลี่ย', fmt: 'int', width: 14 },
      { header: 'Active Store ทั้งช่วง (ร้านไม่ซ้ำของเซลล์)', fmt: 'int', width: 18 }, { header: 'บิลต่อร้าน', fmt: 'dec1', width: 11 },
      { header: '% ซื้อต่อเนื่อง', fmt: 'pct', width: 13 }, { header: 'GIV รวม', fmt: 'int', width: 16, bar: true },
    ],
    coColor: 0,
    rows: sellers.map((s) => [
      ...id(s),
      ...months.flatMap((ym) => [s.months[ym]?.stores ?? null, s.months[ym]?.bills ?? null, s.months[ym] ? r0(s.months[ym].giv) : null]),
      r1(sumM(s, 'stores', a.set) / a.n), r1(sumM(s, 'bills', a.set) / a.n), r0(sumM(s, 'giv', a.set) / a.n),
      s.stores, sumM(s, 'stores') ? r1(s.bills / sumM(s, 'stores')) : null, per(sumM(s, 'repeat'), sumM(s, 'stores')), r0(s.giv),
    ]),
    total: [
      `รวม ${sellers.length} คน (รวมร้านของแต่ละเซลล์)`, null, null, null, null,
      ...months.flatMap((ym) => [sellers.reduce((t, s) => t + (s.months[ym]?.stores ?? 0), 0), sellers.reduce((t, s) => t + (s.months[ym]?.bills ?? 0), 0), r0(sellers.reduce((t, s) => t + (s.months[ym]?.giv ?? 0), 0))]),
      r1(all.msAvg / a.n), r1(all.billsAvg / a.n), r0(sellers.reduce((t, s) => t + sumM(s, 'giv', a.set), 0) / a.n),
      sellers.reduce((t, s) => t + s.stores, 0), all.ms ? r1(all.bills / all.ms) : null, per(all.mr, all.ms), r0(all.giv),
    ],
    notes: creditNotes(a.note),
  };

  // 3) GIV รายเดือน
  const giv: XSheet = {
    name: 'GIV รายเดือน', title: 'เซลล์เครดิต · GIV รายเดือน', info,
    cols: [
      ...idCols,
      ...months.map((ym): XCol => ({ header: mLabel(ym), fmt: 'int', width: 14 })),
      { header: 'GIV รวม', fmt: 'int', width: 16, bar: true }, { header: 'เฉลี่ย / เดือน', fmt: 'int', width: 14 },
      { header: 'GIV ต่อร้านต่อเดือน', fmt: 'int', width: 18 },
    ],
    coColor: 0,
    rows: sellers.map((s) => [...id(s), ...months.map((ym) => (s.months[ym] ? r0(s.months[ym].giv) : null)), r0(s.giv), r0(sumM(s, 'giv', a.set) / a.n), sumM(s, 'stores') ? r0(s.giv / sumM(s, 'stores')) : null]),
    total: [`รวม ${sellers.length} คน`, null, null, null, null, ...months.map((ym) => r0(sellers.reduce((t, s) => t + (s.months[ym]?.giv ?? 0), 0))), r0(all.giv), r0(sellers.reduce((t, s) => t + sumM(s, 'giv', a.set), 0) / a.n), all.ms ? r0(all.giv / all.ms) : null],
    notes: [a.note, 'GIV ต่อร้านต่อเดือน = GIV รวม ÷ Active Store รวมทุกเดือน'],
  };

  return [summary, monthly, giv];
}

// ร้านของเซลล์: 1 แถว = เซลล์ × ร้าน · ยอด GIV รายเดือน
export type CreditStoreX = { company: string; seller: string; sellerName: string; cardcode: string; name: string; giv: number[]; billsM?: number[]; bills: number };

export function creditStoreSheet(stores: CreditStoreX[], months: string[], info: [string, string][], title: string, avgMonths?: string[]): XSheet {
  const a = avgOf(months, avgMonths);
  const avgSum = (giv: number[]) => a.idx.reduce((t, i) => t + (giv[i] ?? 0), 0);
  return {
    name: 'รายร้าน', title, info,
    groups: [{ label: '', span: 5 }, ...months.map((ym) => ({ label: formatThaiMonth(ym), span: 2 })), { label: 'ทั้งช่วง', span: 4 }],
    cols: [
      { header: 'บริษัท', width: 9 }, { header: 'รหัสเซลล์', width: 12 }, { header: 'ชื่อเซลล์', width: 22 },
      { header: 'รหัสร้าน', width: 14 }, { header: 'ชื่อร้าน', width: 34 },
      ...months.flatMap((ym): XCol[] => [{ header: `GIV ${mLabel(ym)}`, fmt: 'int', width: 14 }, { header: `บิล ${mLabel(ym)}`, fmt: 'int', width: 12 }]),
      { header: 'GIV รวม', fmt: 'int', width: 15, bar: true }, { header: 'เฉลี่ย / เดือน', fmt: 'int', width: 13 },
      { header: 'บิล', fmt: 'int', width: 9 }, { header: 'เดือนที่ซื้อ', fmt: 'int', width: 11 },
    ],
    coColor: 0,
    rows: stores.map((s) => {
      const total = s.giv.reduce((x, y) => x + y, 0);
      return [s.company, s.seller, s.sellerName || null, s.cardcode, s.name || null, ...s.giv.flatMap((v, i) => [v ? r0(v) : null, s.billsM?.[i] || null]), r0(total), r0(avgSum(s.giv) / a.n), s.bills, s.giv.filter((v) => v > 0).length];
    }),
    total: [`รวม ${stores.length} ร้าน`, null, null, null, null,
      ...months.flatMap((_, i) => [r0(stores.reduce((t, s) => t + s.giv[i], 0)), stores.reduce((t, s) => t + (s.billsM?.[i] ?? 0), 0)]),
      r0(stores.reduce((t, s) => t + s.giv.reduce((x, y) => x + y, 0), 0)), r0(stores.reduce((t, s) => t + avgSum(s.giv), 0) / a.n),
      stores.reduce((t, s) => t + s.bills, 0), null],
    notes: [
      'ช่องว่าง = เดือนนั้นร้านไม่ได้ซื้อจากเซลล์คนนี้ · บิล = จำนวนใบกำกับขายในเดือนนั้น (ไม่นับใบลดหนี้)',
      'เดือนที่ซื้อ = จำนวนเดือนที่มียอด GIV > 0 จากทุกเดือนในช่วงที่เลือก',
      a.note,
    ],
  };
}

// ── ยอดขายรายร้าน ─────────────────────────────────────────
// ทุกร้าน: 1 แถว = บริษัท × รหัสร้าน
export type StoreAllX = {
  company: string; cardcode: string; rsmcode: string | null; name: string | null;
  giv: number[]; niv: number; bills: number; lastD: string | null;
};

export function storeOverviewSheets(stores: StoreAllX[], months: string[], info: [string, string][], avgMonths?: string[]): XSheet[] {
  const a = avgOf(months, avgMonths);
  const tot = (s: StoreAllX) => s.giv.reduce((x, y) => x + y, 0);
  const avgSum = (s: StoreAllX) => a.idx.reduce((t, i) => t + (s.giv[i] ?? 0), 0);
  // ร้านที่ซื้อ = มีบิลขาย หรือ GIV > 0 อย่างน้อย 1 เดือน (ร้านที่มีแต่ใบลดหนี้ไม่นับ) — นิยามเดียวกับ Active Store
  const bought = (s: StoreAllX) => s.bills > 0 || s.giv.some((v) => v > 0);

  const byCo = COS.map((co) => {
    const list = stores.filter((s) => s.company === co);
    const buyers = list.filter(bought).length;
    const giv = list.reduce((t, s) => t + tot(s), 0);
    const active = months.map((_, i) => list.filter((s) => s.giv[i] > 0).length);
    return { co, list, buyers, giv, niv: list.reduce((t, s) => t + s.niv, 0), bills: list.reduce((t, s) => t + s.bills, 0), active };
  }).filter((x) => x.list.length);
  const sumAll = (k: 'giv' | 'niv' | 'bills' | 'buyers') => byCo.reduce((t, x) => t + x[k], 0);
  const allActive = months.map((_, i) => byCo.reduce((t, x) => t + x.active[i], 0));
  const avgActive = (act: number[]) => r0(a.idx.reduce((t, i) => t + act[i], 0) / a.n);

  const summary: XSheet = {
    name: 'สรุป', title: 'ยอดขายรายร้าน · สรุปรายบริษัท', info,
    groups: [{ label: '', span: 7 }, { label: 'Active Store รายเดือน (ร้านที่ซื้อ)', span: months.length }],
    cols: [
      { header: 'บริษัท', width: 12 }, { header: 'ร้านที่ซื้อทั้งช่วง', fmt: 'int', width: 16 },
      { header: 'Active Store เฉลี่ย / เดือน', fmt: 'int', width: 20 },
      { header: 'GIV รวม', fmt: 'int', width: 18, bar: true }, { header: 'NIV รวม', fmt: 'int', width: 18 },
      { header: 'บิล', fmt: 'int', width: 12 }, { header: 'GIV เฉลี่ย / ร้านที่ซื้อ', fmt: 'int', width: 18 },
      ...months.map((ym): XCol => ({ header: mLabel(ym), fmt: 'int', width: 12 })),
    ],
    coColor: 0,
    rows: byCo.map((x) => [x.co, x.buyers, avgActive(x.active), r0(x.giv), r0(x.niv), x.bills, x.buyers ? r0(x.giv / x.buyers) : null, ...x.active]),
    total: ['รวม', sumAll('buyers'), avgActive(allActive), r0(sumAll('giv')), r0(sumAll('niv')), sumAll('bills'), sumAll('buyers') ? r0(sumAll('giv') / sumAll('buyers')) : null, ...allActive],
    notes: [
      'ยอดจากทุกเซลล์ ยกเว้น GSM (เหมือนหน้า ยอดขายรายร้าน)',
      'ร้านที่ซื้อทั้งช่วง = ร้านที่มีบิลขาย หรือ GIV > 0 อย่างน้อย 1 เดือน (ร้านที่มีแต่ใบลดหนี้ไม่นับ แต่ยอดยังรวมใน GIV / NIV)',
      'Active Store รายเดือน = ร้านที่ GIV ของเดือนนั้น > 0 (ซื้อกี่บิลก็นับ 1) · ร้านเดียวกันคนละบริษัทนับแยกกัน',
      a.note,
    ],
  };

  const list: XSheet = {
    name: 'ร้านทั้งหมด', title: 'ยอดขายรายร้าน · ทุกร้านในช่วง (เรียงตาม GIV)', info,
    cols: [
      { header: 'บริษัท', width: 9 }, { header: 'รหัสร้าน', width: 14 }, { header: 'RSM code', width: 12 }, { header: 'ชื่อร้าน', width: 36 },
      ...months.map((ym): XCol => ({ header: mLabel(ym), fmt: 'int', width: 13 })),
      { header: 'GIV รวม', fmt: 'int', width: 15, bar: true }, { header: 'NIV รวม', fmt: 'int', width: 15 },
      { header: 'บิล', fmt: 'int', width: 9 }, { header: 'เดือนที่ซื้อ', fmt: 'int', width: 11 },
      { header: 'เฉลี่ย / เดือน', fmt: 'int', width: 13 }, { header: 'ซื้อล่าสุด (ในช่วง)', width: 14 },
    ],
    coColor: 0,
    rows: [...stores].sort((x, y) => tot(y) - tot(x)).map((s) => [
      s.company, s.cardcode, s.rsmcode, s.name, ...s.giv.map((v) => (v ? r0(v) : null)),
      r0(tot(s)), r0(s.niv), s.bills, s.giv.filter((v) => v > 0).length, r0(avgSum(s) / a.n), s.lastD ? thaiDate(s.lastD) : null,
    ]),
    total: [`รวม ${stores.length} ร้าน`, null, null, null, ...months.map((_, i) => r0(stores.reduce((t, s) => t + s.giv[i], 0))),
      r0(sumAll('giv')), r0(sumAll('niv')), sumAll('bills'), null, r0(stores.reduce((t, s) => t + avgSum(s), 0) / a.n), null],
    notes: [
      'ช่องว่าง = เดือนนั้นร้านไม่ได้ซื้อ · เดือนที่ซื้อ = จำนวนเดือนที่มียอด GIV > 0',
      'รายการนี้รวมร้านที่มีแต่ใบลดหนี้ในช่วงด้วย (ยอดติดลบ) เพื่อให้ยอดรวมตรงกับหน้าเว็บ',
      a.note,
      'กดปุ่มลูกศรที่หัวตารางเพื่อกรอง / เรียงข้อมูลได้',
    ],
  };
  return [summary, list];
}

// ร้านที่เลือก (ไฟล์ร้านนี้): สรุป / รายเดือน / ราย Princ / รายละเอียด
type SaleRow = { company: string; cardcode: string; principal: string; giv: number; niv: number; bills: number };
export type StoreOneX = {
  name: string; rsmcode: string | null; codes: { company: string; cardcode: string }[];
  rangeLabel: string; lastBuy: string | null; // ซื้อล่าสุด ทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด
  sales: SaleRow[];
  monthly: { ym: string; company: string; giv: number; niv: number; bills: number }[];
  months: string[]; prevGiv: number | null;
  avgMonths?: string[]; // เดือนที่จบแล้ว (ตัวหารค่าเฉลี่ย)
  salesAvg?: SaleRow[] | null; // ยอดราย Princ เฉพาะเดือนที่จบแล้ว (null = เท่ากับ sales)
  partialYM?: string | null;
};

export function storeOneSheets(x: StoreOneX, info: [string, string][]): XSheet[] {
  const a = avgOf(x.months, x.avgMonths);
  const giv = x.sales.reduce((t, r) => t + r.giv, 0);
  const niv = x.sales.reduce((t, r) => t + r.niv, 0);
  const bills = x.monthly.length ? x.monthly.reduce((t, r) => t + r.bills, 0) : x.sales.reduce((t, r) => t + r.bills, 0);
  const givAvg = x.monthly.length
    ? x.monthly.filter((r) => a.set.has(r.ym)).reduce((t, r) => t + r.giv, 0)
    : (x.salesAvg ?? x.sales).reduce((t, r) => t + r.giv, 0);
  const cos = COS.filter((c) => x.sales.some((r) => r.company === c));
  const activeMonths = x.months.filter((ym) => x.monthly.some((r) => r.ym === ym && r.bills > 0)).length;

  const summary: XSheet = {
    name: 'สรุปร้าน', title: `ยอดขายรายร้าน · ${x.name}`, info,
    cols: [{ header: 'หัวข้อ', width: 30 }, { header: 'ค่า', fmt: 'int', width: 22 }, { header: 'หมายเหตุ', width: 52 }],
    rows: [
      ['GIV รวม', r0(giv), x.rangeLabel],
      ['NIV รวม', r0(niv), null],
      ['จำนวนบิล', bills, 'ใบกำกับขาย ไม่นับใบลดหนี้ · บิลเดียวหลาย Princ นับครั้งเดียว'],
      ['GIV เฉลี่ย / เดือน', r0(givAvg / a.n), a.note],
      ['เดือนที่ซื้อ', activeMonths, `ซื้อ ${activeMonths} จาก ${x.months.length} เดือน`],
      ['ซื้อล่าสุด', x.lastBuy ? thaiDate(x.lastBuy) : null, 'ใบกำกับขายใบล่าสุด ทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด'],
      ['GIV ช่วงเดียวกันปีก่อน', x.prevGiv == null ? null : r0(x.prevGiv), x.prevGiv == null ? 'โหลดยอดปีก่อนไม่สำเร็จ' : null],
      ...cos.map((c): XCell[] => [`GIV ${c}`, r0(x.sales.filter((r) => r.company === c).reduce((t, r) => t + r.giv, 0)), null]),
    ],
  };

  const monthly: XSheet = {
    name: 'รายเดือน', title: `${x.name} · ยอดรายเดือน`, info,
    cols: [{ header: 'เดือน', width: 14 }, ...cos.map((c): XCol => ({ header: `GIV ${c}`, fmt: 'int', width: 15 })),
      { header: 'GIV รวม', fmt: 'int', width: 16, bar: true }, { header: 'NIV รวม', fmt: 'int', width: 16 }, { header: 'บิล', fmt: 'int', width: 10 }],
    rows: x.months.map((ym) => {
      const rows = x.monthly.filter((r) => r.ym === ym);
      return [`${formatThaiMonth(ym)}${ym === x.partialYM ? ' (ยังไม่จบ)' : ''}`, ...cos.map((c) => { const v = rows.filter((r) => r.company === c).reduce((t, r) => t + r.giv, 0); return v ? r0(v) : null; }),
        r0(rows.reduce((t, r) => t + r.giv, 0)), r0(rows.reduce((t, r) => t + r.niv, 0)), rows.reduce((t, r) => t + r.bills, 0)];
    }),
    total: ['รวม', ...cos.map((c) => r0(x.monthly.filter((r) => r.company === c).reduce((t, r) => t + r.giv, 0))),
      r0(x.monthly.reduce((t, r) => t + r.giv, 0)), r0(x.monthly.reduce((t, r) => t + r.niv, 0)), x.monthly.reduce((t, r) => t + r.bills, 0)],
  };

  const princMap = new Map<string, { companies: Set<string>; giv: number; niv: number; bills: number; givAvg: number }>();
  const princOf = (p: string) => princMap.get(p) ?? princMap.set(p, { companies: new Set<string>(), giv: 0, niv: 0, bills: 0, givAvg: 0 }).get(p)!;
  for (const r of x.sales) {
    const p = princOf(r.principal);
    p.companies.add(r.company); p.giv += r.giv; p.niv += r.niv; p.bills += r.bills;
  }
  for (const r of x.salesAvg ?? x.sales) princOf(r.principal).givAvg += r.giv;
  const princ: XSheet = {
    name: 'ราย Princ', title: `${x.name} · ซื้อ Princ อะไรบ้าง`, info,
    cols: [{ header: 'Princ', width: 20 }, { header: 'บริษัท', width: 14 }, { header: 'GIV', fmt: 'int', width: 16, bar: true },
      { header: 'NIV', fmt: 'int', width: 16 }, { header: 'บิล', fmt: 'int', width: 10 }, { header: 'สัดส่วน GIV', fmt: 'pct', width: 13 }, { header: 'เฉลี่ย / เดือน', fmt: 'int', width: 14 }],
    rows: [...princMap].sort((p, q) => q[1].giv - p[1].giv).map(([p, v]) => [p, [...v.companies].join(' / '), r0(v.giv), r0(v.niv), v.bills, per(v.giv, giv), r0(v.givAvg / a.n)]),
    total: ['รวม', null, r0(giv), r0(niv), x.sales.reduce((t, r) => t + r.bills, 0), giv ? 100 : null, r0((x.salesAvg ?? x.sales).reduce((t, r) => t + r.giv, 0) / a.n)],
    notes: ['บิลราย Princ: บิลเดียวที่มีหลาย Princ จะนับในทุก Princ ของบิลนั้น', a.note],
  };

  const detail: XSheet = {
    name: 'รายละเอียด', title: `${x.name} · บริษัท × รหัสร้าน × Princ`, info,
    cols: [{ header: 'บริษัท', width: 10 }, { header: 'รหัสร้าน', width: 14 }, { header: 'Princ', width: 20 },
      { header: 'GIV', fmt: 'int', width: 16, bar: true }, { header: 'NIV', fmt: 'int', width: 16 }, { header: 'บิล', fmt: 'int', width: 10 }, { header: 'สัดส่วน GIV', fmt: 'pct', width: 13 }],
    coColor: 0,
    rows: [...x.sales].sort((p, q) => COS.indexOf(p.company) - COS.indexOf(q.company) || q.giv - p.giv)
      .map((r) => [r.company, r.cardcode, r.principal, r0(r.giv), r0(r.niv), r.bills, per(r.giv, giv)]),
    total: ['รวม', null, null, r0(giv), r0(niv), x.sales.reduce((t, r) => t + r.bills, 0), giv ? 100 : null],
  };
  return [summary, monthly, princ, detail];
}

function thaiDate(d: string) {
  const [y, m, dd] = d.slice(0, 10).split('-');
  return `${dd}/${m}/${y}`;
}
