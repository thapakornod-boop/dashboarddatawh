// Excel ของหน้า STANGS KPI & Compliance — 4 ชีตตามแบบรายงานของฝ่ายขาย
//   Summary (Seller Monitoring) · Compliance Daily · Visit & Sales Details · Read Me
// ใช้กับทั้งปุ่ม "Excel ตาม filter" และ "Excel ทั้งหมด" (ต่างกันแค่ชุดเซลล์ที่ส่งมา)
import {
  dayStats, hhmm, tripCalendarDates, isFar, isVisitOk, NEXT_ACTION, PLAN_TYPE_LABEL, RULES, VISIT_OK_STATUS,
  type RangeInfo, type SellerRow, type StangsData,
} from '@/app/lib/stangsCalc';
import type { XCell, XCol, XSheet } from '@/app/lib/xlsx';

const RED_FILL = 'FFF8CBCB';
const RED_FONT = 'FFB42318';
const dThai = (d: string) => (d ? `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : '–');
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;
const pctN = (a: number, b: number) => (b ? r1((a / b) * 100) : null);

// คำอธิบายบนหัวคอลัมน์ (วางเมาส์ที่มุมแดงใน Excel)
const NOTE = {
  workingDay: 'วันที่ขายแล้ว (มีเช็คอิน) / วันที่ต้องขายทั้งหมดในช่วงที่เลือก (วันที่มีแผนเยี่ยมของเซลล์คนนี้ รวมวันที่ยังไม่ถึง · ไม่มีแผนของตัวเอง → วันตามปฏิทินทริป)',
  planned: 'ร้าน × วัน ในแผนเยี่ยม (แท็บ Visit) ทุกวันในช่วงที่เลือก รวมวันที่ยังไม่ถึง',
  visits: `ไปถึงร้าน = เช็คอินในแอป STANGS ทุกครั้ง ทุกสถานะ (${VISIT_OK_STATUS} / ร้านปิด / เจ้าของไม่สะดวก ฯลฯ) รวมร้านนอกแผน · ร้านเดียวเช็คอิน 2 ครั้งนับ 2`,
  compliance: 'ร้านในแผนของวันนั้นที่ไปเช็คอินวันเดียวกัน (ทุกสถานะ) ÷ ร้านตามแผน นับถึงวันที่จบแล้วล่าสุด',
  missed: 'ร้านตามแผนถึงวันที่จบแล้วล่าสุด − ร้านในแผนที่ไปเช็คอินวันเดียวกัน',
  adhoc: 'เช็คอินร้านที่ไม่อยู่ในแผนของวันนั้น = สลับวัน (ร้านอยู่ในแผนวันอื่น) + ไม่อยู่ในแผนเลย',
  buying: 'ร้านที่มีบิลขายกับเซลล์คนนี้ในช่วงที่เลือก (นับ 1 ต่อร้าน)',
  visitPerDay: 'ไปถึงร้าน ÷ วันที่มีเช็คอิน',
  buyPerDay: 'ร้านที่มีบิลแต่ละวันรวมกัน ÷ จำนวนวันที่มีบิล',
  sku: 'บรรทัดสินค้าในบิลขาย (รวมของแถม) ÷ จำนวนบิล',
  buyingRate: 'ร้านที่ซื้อ (ราย วัน × ร้าน) ÷ ไปถึงร้าน',
  split: 'ร้านเดียวกัน วันเดียวกัน เซลล์คนเดียวกัน มีบิลขายตั้งแต่ 2 ใบ (นับ 1 ต่อร้านต่อวัน) — ควรตรวจว่าแยกบิลจำเป็นไหม',
  issues: 'เริ่มงานสาย + เลิกงานก่อนเวลา + ชม.ทำงานน้อย + เยี่ยมสั้น + เช็คอินไกลร้าน (ไม่รวม Missed / Split Bills)',
  sales: 'GIV จากบิลในระบบ หักใบลดหนี้แล้ว',
};
const ACTION: Record<string, string> = {
  ...NEXT_ACTION,
  missed: 'ติดตามร้านในแผนที่ไม่ได้ไป / นัดเยี่ยมชดเชย',
  split: 'ตรวจว่าทำไมร้านเดียวกันออกหลายบิลในวันเดียว',
  noVisit: 'ตรวจสอบการใช้แอป STANGS',
};
const ISSUE_TEXT = {
  missed: 'ไม่ได้เยี่ยมตามแผน', lateStart: 'เริ่มงานสาย', earlyFinish: 'เลิกงานก่อนเวลา', shortHours: 'ชม.ทำงานน้อย',
  shortVisits: 'เยี่ยมสั้น', farCheckin: 'เช็คอินไกลร้าน', split: 'อาจแยกบิล',
} as const;
type IssueCount = { key: keyof typeof ISSUE_TEXT; n: number };
const problemOf = (xs: IssueCount[], none = 'ไม่พบปัญหา') => {
  const hit = xs.filter((x) => x.n > 0).sort((a, b) => b.n - a.n);
  return {
    problem: hit.length ? hit.map((x) => `${ISSUE_TEXT[x.key]} ${x.n}`).join('; ') : none,
    action: hit.length ? hit.slice(0, 3).map((x) => ACTION[x.key]).join('; ') : 'ติดตามผลตามปกติ',
  };
};

export type StangsExportInput = {
  data: StangsData;
  rows: SellerRow[];          // เซลล์ที่จะ export (เรียง Total Issues มากไปน้อยแล้ว)
  from: string; to: string;
  info: RangeInfo;
  filterText: string;
  exportedAt: string;
  invoices: Map<string, string>; // "เซลล์|วันที่|ร้าน" → เลขที่เอกสาร (มีเฉพาะตอนเลือกเซลล์คนเดียว)
};

export function stangsSheets({ data, rows, from, to, info: ri, filterText, exportedAt, invoices }: StangsExportInput): XSheet[] {
  const { asOf, doneTo, todayOpen, far } = ri;
  const sellerSet = new Set(rows.map((r) => r.seller));
  const nm = new Map(data.sellers.map((s) => [s.seller, s]));
  const farOn = !far.broken; // พิกัดร้านน่าจะผิด → ไม่นับเช็คอินไกลเป็นปัญหา
  const rangeText = `${dThai(from)} – ${dThai(to)}`;
  const info: [string, string][] = [
    ['ข้อมูลถึงวันที่', `${dThai(asOf)} | Seller ${rows.length} คน | ช่วงที่เลือก ${rangeText}${todayOpen ? ` | วันนี้ยังไม่จบ: แผน % / Missed / เริ่มสาย / เลิกก่อน / ชม.น้อย นับถึง ${dThai(doneTo)}` : ''}`],
    ['ตัวกรอง', filterText],
    ['Export เมื่อ', exportedAt],
  ];

  // ยอดขายราย เซลล์ × วัน × ร้าน (ช่วงที่เลือก)
  const sale = new Map<string, { b: number; l: number; g: number }>();
  for (const s of data.sales) {
    if (!sellerSet.has(s.s) || s.d < from || s.d > to) continue;
    const k = `${s.s}|${s.d}|${s.c}`;
    const x = sale.get(k) ?? { b: 0, l: 0, g: 0 };
    x.b += s.b; x.l += s.l; x.g += s.g;
    sale.set(k, x);
  }
  // ต่อ เซลล์ × วัน: บรรทัดในบิลขาย + ร้านที่มีบิล ≥ 2 ใบ (อาจแยกบิล)
  const dayExtra = new Map<string, { lines: number; split: number }>();
  const splitBy = new Map<string, number>();
  for (const [k, x] of sale) {
    const [s, d] = k.split('|');
    const e = dayExtra.get(`${s}|${d}`) ?? { lines: 0, split: 0 };
    if (x.b > 0) e.lines += x.l;
    if (x.b >= 2) { e.split++; splitBy.set(s, (splitBy.get(s) ?? 0) + 1); }
    dayExtra.set(`${s}|${d}`, e);
  }

  // วันที่ต้องขายทั้งหมด = วันที่มีแผนของเซลล์ในช่วงที่เลือก (รวมวันที่ยังไม่ถึง) · ไม่มีแผน → วันตามปฏิทินทริปทั้งช่วง
  const planDates = new Map<string, Set<string>>();
  for (const p of data.plan) {
    if (!sellerSet.has(p.s) || p.d < from || p.d > to || p.planned <= 0) continue;
    const x = planDates.get(p.s) ?? new Set<string>();
    x.add(p.d); planDates.set(p.s, x);
  }
  const tripDays = tripCalendarDates(data, from, to).length;
  const mustDays = (s: string) => planDates.get(s)?.size || tripDays;

  const flagged = new Map<XCell[], Set<number>>();
  const flag = (row: XCell[], cols: (number | false)[]) => {
    const set = new Set(cols.filter((c): c is number => c !== false));
    if (set.size) flagged.set(row, set);
    return row;
  };
  const cellStyle = (row: XCell[], col: number) => (flagged.get(row)?.has(col) ? { fill: RED_FILL, font: RED_FONT } : undefined);

  const who: XCol[] = [
    { header: 'Company', width: 9 }, { header: 'Branch', width: 8 }, { header: 'Principal', width: 9 },
    { header: 'Supervisor Manager', width: 20 }, { header: 'Supervisor', width: 20 }, { header: 'Seller', width: 10 }, { header: 'Seller Name', width: 22 },
  ];

  // ── 1) Summary · SELLER MONITORING ──
  const sumCols: XCol[] = [
    { header: 'Rank', width: 6, fmt: 'int' }, ...who,
    { header: 'Working Day', width: 9, note: NOTE.workingDay },
    { header: 'Avg. Start', width: 9 }, { header: 'Avg. Finish', width: 9 }, { header: 'Avg. Work Hours', width: 10 }, { header: 'Avg. Store Hours', width: 10 },
    { header: 'Planned Stores', width: 10, fmt: 'int', note: NOTE.planned }, { header: 'Actual Visits', width: 9, fmt: 'int', note: NOTE.visits },
    { header: 'Buying Stores', width: 9, fmt: 'int', note: NOTE.buying },
    { header: 'ร้านเยี่ยมต่อวัน', width: 9, fmt: 'dec1', note: NOTE.visitPerDay }, { header: 'ร้านซื้อต่อวัน', width: 9, fmt: 'dec1', note: NOTE.buyPerDay },
    { header: 'Total Bills', width: 9, fmt: 'int' }, { header: 'Total Sales', width: 15, fmt: 'dec2', bar: true, note: NOTE.sales },
    { header: 'SKU per Bill', width: 8, fmt: 'dec1', note: NOTE.sku }, { header: 'Baht per Bill', width: 10, fmt: 'int' },
    { header: 'Plan Compliance %', width: 11, fmt: 'pct', note: NOTE.compliance }, { header: 'Missed Visits', width: 9, fmt: 'int', note: NOTE.missed },
    { header: 'Adhoc Visits', width: 9, fmt: 'int', note: NOTE.adhoc }, { header: 'Buying Rate', width: 9, fmt: 'pct', note: NOTE.buyingRate },
    { header: 'Late Start', width: 8, fmt: 'int', note: `วันที่เข้าร้านแรกหลัง ${hhmm(RULES.lateStart)}` },
    { header: 'Early Finish', width: 8, fmt: 'int', note: `วันที่ออกร้านสุดท้ายก่อน ${hhmm(RULES.earlyFinish)}` },
    { header: 'Short Hours', width: 8, fmt: 'int', note: `วันที่ร้านแรก → ร้านสุดท้าย < ${RULES.shortHours / 60} ชม.` },
    { header: 'Short Visits', width: 8, fmt: 'int', note: `ครั้งที่อยู่ร้าน < ${RULES.shortVisit} นาที` },
    { header: 'Far Check-in', width: 8, fmt: 'int', note: `ครั้งที่เช็คอินห่างพิกัดร้าน > ${RULES.farCheckinM} ม.${farOn ? '' : ' · ช่วงนี้พิกัดร้านน่าจะผิด ไม่นับใน Total Issues'}` },
    { header: 'Possible Split Bills', width: 9, fmt: 'int', note: NOTE.split },
    { header: 'Total Issues', width: 9, fmt: 'int', bar: true, note: NOTE.issues },
    { header: 'Main Problem', width: 46 }, { header: 'Next Action', width: 52 },
  ];
  const C = Object.fromEntries(sumCols.map((c, i) => [c.header, i])) as Record<string, number>;
  const sumRows = rows.map((r, i) => {
    const split = splitBy.get(r.seller) ?? 0;
    const p = r.workDays === 0
      ? { problem: r.plannedTrip ? 'ไม่มีเช็คอินในช่วงนี้' : 'ไม่มีแผนและไม่มีเช็คอิน', action: ACTION.noVisit }
      : problemOf([
        { key: 'missed', n: r.missed }, ...r.problems.map((x) => ({ key: x.key as IssueCount['key'], n: x.n })), { key: 'split', n: split },
      ]);
    const comp = pctN(r.planVisited, r.plannedToDate);
    const row: XCell[] = [
      i + 1, r.company, r.branch, r.principal, r.manager, r.supervisor, r.seller, r.name || null,
      `${r.workDays}/${mustDays(r.seller)}`,
      r.avgStart == null ? null : hhmm(r.avgStart), r.avgFinish == null ? null : hhmm(r.avgFinish),
      r.avgWork == null ? null : hhmm(r.avgWork), r.avgStore == null ? null : hhmm(r.avgStore),
      r.plannedTrip, r.visits, r.buyingStores,
      r.workDays ? r1(r.visits / r.workDays) : null, r.billDays ? r1(r.buyStoreDays / r.billDays) : null,
      r.bills, r2(r.sales), r.bills ? r1(r.lines / r.bills) : null, r.bills ? Math.round(r.sales / r.bills) : null,
      comp, r.plannedToDate ? r.missed : null, r.moved + r.offPlan, pctN(r.buyStoreDays, r.visits),
      r.lateStart, r.earlyFinish, r.shortHours, r.shortVisits, r.farCheckin, split, r.totalIssues, p.problem, p.action,
    ];
    return flag(row, [
      r.avgStart != null && r.avgStart > RULES.lateStart && C['Avg. Start'],
      r.avgFinish != null && r.avgFinish < RULES.earlyFinish && C['Avg. Finish'],
      r.avgWork != null && r.avgWork < RULES.shortHours && C['Avg. Work Hours'],
      comp != null && comp < RULES.complianceLow && C['Plan Compliance %'],
      r.missed > 0 && r.plannedToDate > 0 && C['Missed Visits'],
      r.lateStart > 0 && C['Late Start'], r.earlyFinish > 0 && C['Early Finish'], r.shortHours > 0 && C['Short Hours'],
      r.shortVisits > 0 && C['Short Visits'], farOn && r.farCheckin > 0 && C['Far Check-in'], split > 0 && C['Possible Split Bills'],
      r.totalIssues > 0 && C['Total Issues'],
    ]);
  });
  const sum = (k: keyof SellerRow) => rows.reduce((t, r) => t + (Number(r[k]) || 0), 0);
  const tBills = sum('bills'), tSales = sum('sales'), tVisits = sum('visits'), tWork = sum('workDays'), tBillDays = sum('billDays');
  const total: XCell[] = [
    null, 'รวม', null, null, null, null, null, `${rows.length} คน`, `${tWork}/${rows.reduce((t, r) => t + mustDays(r.seller), 0)}`, null, null, null, null,
    sum('plannedTrip'), tVisits, sum('buyingStores'),
    tWork ? r1(tVisits / tWork) : null, tBillDays ? r1(sum('buyStoreDays') / tBillDays) : null,
    tBills, r2(tSales), tBills ? r1(sum('lines') / tBills) : null, tBills ? Math.round(tSales / tBills) : null,
    pctN(sum('planVisited'), sum('plannedToDate')), sum('missed'), sum('moved') + sum('offPlan'), pctN(sum('buyStoreDays'), tVisits),
    sum('lateStart'), sum('earlyFinish'), sum('shortHours'), sum('shortVisits'), sum('farCheckin'),
    [...splitBy.values()].reduce((a, b) => a + b, 0), sum('totalIssues'), null, null,
  ];

  // ── 2) Compliance Daily · เซลล์ × วัน ──
  const dayCols: XCol[] = [
    { header: 'Date', width: 11 }, ...who,
    { header: 'Start', width: 7 }, { header: 'Finish', width: 7 }, { header: 'Work Hours', width: 8 }, { header: 'Store Hours', width: 8 },
    { header: 'Planned Stores', width: 9, fmt: 'int', note: 'ร้านในแผนของวันนั้น' }, { header: 'Actual Visits', width: 8, fmt: 'int', note: NOTE.visits },
    { header: 'Plan Compliance %', width: 10, fmt: 'pct', note: `${NOTE.compliance} · วันที่ยังไม่จบเว้นว่าง` },
    { header: 'Missed Visits', width: 8, fmt: 'int', note: NOTE.missed }, { header: 'Adhoc Visits', width: 8, fmt: 'int', note: NOTE.adhoc },
    { header: 'Buying Stores', width: 8, fmt: 'int', note: 'ร้านที่มีบิลขายวันนั้น' }, { header: 'Total Bills', width: 8, fmt: 'int' },
    { header: 'Total Sales', width: 13, fmt: 'dec2', note: NOTE.sales }, { header: 'SKU per Bill', width: 8, fmt: 'dec1', note: NOTE.sku },
    { header: 'Baht per Bill', width: 9, fmt: 'int' }, { header: 'Buying Rate', width: 8, fmt: 'pct', note: 'ร้านที่ซื้อวันนั้น ÷ ไปถึงร้าน' },
    { header: 'Late Start', width: 7, fmt: 'int', note: `1 = เข้าร้านแรกหลัง ${hhmm(RULES.lateStart)}` },
    { header: 'Early Finish', width: 7, fmt: 'int', note: `1 = ออกร้านสุดท้ายก่อน ${hhmm(RULES.earlyFinish)}` },
    { header: 'Short Hours', width: 7, fmt: 'int', note: `1 = ร้านแรก → ร้านสุดท้าย < ${RULES.shortHours / 60} ชม.` },
    { header: 'Short Visits', width: 7, fmt: 'int' }, { header: 'Far Check-in', width: 7, fmt: 'int' },
    { header: 'Possible Split Bills', width: 8, fmt: 'int', note: NOTE.split },
    { header: 'Total Issues', width: 8, fmt: 'int', note: NOTE.issues }, { header: 'Main Problem', width: 44 }, { header: 'Next Action', width: 50 },
  ];
  const D = Object.fromEntries(dayCols.map((c, i) => [c.header, i])) as Record<string, number>;
  const dayRows: XCell[][] = [];
  for (const r of rows) {
    for (const x of dayStats(data, r.seller, from, to)) {
      const ex = dayExtra.get(`${r.seller}|${x.d}`) ?? { lines: 0, split: 0 };
      const done = x.d <= doneTo;
      const missed = done && x.planned ? Math.max(x.planned - x.planVisited, 0) : null;
      const comp = done ? pctN(x.planVisited, x.planned) : null;
      const issues = +x.late + +x.early + +x.shortHrs + x.shortVisits + (farOn ? x.farCheckin : 0);
      const p = x.visits === 0 && x.planned > 0 && done
        ? { problem: `ไม่มีเช็คอินทั้งวัน (แผน ${x.planned} ร้าน)`, action: ACTION.noVisit }
        : x.open && x.visits ? { problem: 'วันนี้ยังไม่จบ', action: '' }
        : problemOf([
          { key: 'missed', n: missed ?? 0 }, { key: 'lateStart', n: +x.late }, { key: 'earlyFinish', n: +x.early }, { key: 'shortHours', n: +x.shortHrs },
          { key: 'shortVisits', n: x.shortVisits }, { key: 'farCheckin', n: farOn ? x.farCheckin : 0 }, { key: 'split', n: ex.split },
        ]);
      const row: XCell[] = [
        x.d, r.company, r.branch, r.principal, r.manager, r.supervisor, r.seller, r.name || null,
        x.start == null ? null : hhmm(x.start), x.end == null ? null : hhmm(x.end), x.work == null ? null : hhmm(x.work), x.start == null ? null : hhmm(x.store),
        x.planned, x.visits, comp, missed, x.moved + x.offPlan, x.storeDays, x.bills, r2(x.giv),
        x.bills ? r1(ex.lines / x.bills) : null, x.bills ? Math.round(x.giv / x.bills) : null, pctN(x.storeDays, x.visits),
        +x.late, +x.early, +x.shortHrs, x.shortVisits, x.farCheckin, ex.split, issues, p.problem, p.action || null,
      ];
      dayRows.push(flag(row, [
        x.late && D.Start, x.early && D.Finish, x.shortHrs && D['Work Hours'],
        comp != null && comp < RULES.complianceLow && D['Plan Compliance %'], !!missed && D['Missed Visits'],
        x.late && D['Late Start'], x.early && D['Early Finish'], x.shortHrs && D['Short Hours'],
        x.shortVisits > 0 && D['Short Visits'], farOn && x.farCheckin > 0 && D['Far Check-in'], ex.split > 0 && D['Possible Split Bills'],
        issues > 0 && D['Total Issues'],
      ]));
    }
  }
  dayRows.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[6]).localeCompare(String(b[6])));

  // ── 3) Visit & Sales Details · ทุกเช็คอิน + ร้านที่มีบิลแต่ไม่มีเช็คอิน ──
  const withInv = invoices.size > 0;
  const visCols: XCol[] = [
    { header: 'Date', width: 11 }, ...who,
    { header: 'Visit Order', width: 7, fmt: 'int', note: 'ลำดับร้านตามเวลาเช็คอินของวันนั้น' }, { header: 'Store Code', width: 16 }, { header: 'Store Name', width: 28 },
    { header: 'Visit Type', width: 13, note: 'ตามแผน = ร้านในแผนวันนั้น · สลับวัน = ร้านในแผนของเซลล์คนนี้แต่เป็นวันอื่น · ไม่อยู่ในแผน = ไม่อยู่ในแผนของเซลล์คนนี้เลย · มีบิล ไม่มีเช็คอิน = ขายได้แต่ไม่มีเช็คอินร้านนี้วันนั้น' },
    { header: 'Visit Status', width: 16, note: `สถานะในแอป STANGS · "${VISIT_OK_STATUS}" = เข้าเยี่ยมสำเร็จ` },
    { header: 'Check-in', width: 8 }, { header: 'Check-out', width: 8 }, { header: 'Visit Duration', width: 8, note: 'เวลาในร้าน (ชม.:นาที)' },
    { header: 'Check-in Distance', width: 9, fmt: 'int', note: 'ระยะจุดเช็คอินห่างจากพิกัดร้านใน Master (เมตร) จากแอป STANGS' },
    { header: 'GPS Review', width: 14 },
    { header: 'Invoice No.', width: withInv ? 30 : 12, note: 'เลขที่บิลของร้านนี้วันนั้น — มีเฉพาะตอนเลือกเซลล์คนเดียวแล้ว Export' },
    { header: 'Total Bills', width: 7, fmt: 'int' }, { header: 'Total Sales', width: 12, fmt: 'dec2', note: NOTE.sales },
    { header: 'SKU per Bill', width: 8, fmt: 'dec1', note: NOTE.sku }, { header: 'Baht per Bill', width: 9, fmt: 'int' },
    { header: 'Short Visits', width: 7, fmt: 'int', note: `1 = อยู่ร้าน < ${RULES.shortVisit} นาที` },
    { header: 'Far Check-in', width: 7, fmt: 'int', note: `1 = เช็คอินห่างพิกัดร้าน > ${RULES.farCheckinM} ม.` },
    { header: 'Possible Split Bills', width: 8, fmt: 'int', note: NOTE.split },
    { header: 'Main Problem', width: 36 }, { header: 'Next Action', width: 44 },
    { header: 'Adhoc Route', width: 8, note: 'ช่อง Adhoc Route ในแอป STANGS (แอประบุเอง) — คนละตัวกับ Adhoc Visits' },
  ];
  const V = Object.fromEntries(visCols.map((c, i) => [c.header, i])) as Record<string, number>;
  const visits = data.visits.filter((v) => sellerSet.has(v.s) && v.d >= from && v.d <= to)
    .sort((a, b) => a.d.localeCompare(b.d) || a.s.localeCompare(b.s) || (a.start ?? 9999) - (b.start ?? 9999));
  const order = new Map<string, number>();
  const salesUsed = new Set<string>(); // ร้านเดียวเช็คอิน 2 ครั้ง → ยอดขายใส่แถวแรกแถวเดียว ไม่นับซ้ำ
  const whoOf = (s: string): XCell[] => {
    const x = nm.get(s);
    return [x?.company ?? null, x?.branch ?? null, x?.principal ?? null, x?.manager ?? null, x?.supervisor ?? null, s, x?.name || null];
  };
  const visRows: XCell[][] = visits.map((v) => {
    const dk = `${v.s}|${v.d}`;
    const no = (order.get(dk) ?? 0) + 1;
    order.set(dk, no);
    const k = `${v.s}|${v.d}|${v.store}`;
    const sl = salesUsed.has(k) ? undefined : sale.get(k);
    salesUsed.add(k);
    const short = v.dur != null && v.dur < RULES.shortVisit;
    const farV = isFar(v);
    const split = !!sl && sl.b >= 2;
    const okV = isVisitOk(v);
    const probs: [string, string][] = [];
    if (!okV) probs.push([`ไปถึงแต่ไม่ได้เยี่ยม (${v.status.trim() || 'ไม่ระบุสถานะ'})`, 'ติดตามเหตุผล / นัดเยี่ยมใหม่']);
    if (short) probs.push([`เยี่ยมสั้น ${v.dur} นาที`, ACTION.shortVisits]);
    if (farV && farOn) probs.push([`เช็คอินห่างร้าน${v.diff == null ? '' : ` ${Math.round(v.diff).toLocaleString('en-US')} ม.`}`, ACTION.farCheckin]);
    if (split) probs.push([`ร้านนี้มี ${sl!.b} บิลในวันเดียว`, ACTION.split]);
    const row: XCell[] = [
      v.d, ...whoOf(v.s), no, v.store, v.storeName || null, PLAN_TYPE_LABEL[v.pt], v.status.trim() || null,
      v.start == null ? null : hhmm(v.start), v.end == null ? null : hhmm(v.end), v.dur == null ? null : hhmm(v.dur),
      v.diff == null ? null : Math.round(v.diff),
      v.diff == null && v.comp == null ? 'ไม่มีข้อมูล' : farV ? `ไกลเกิน ${RULES.farCheckinM} ม.` : 'OK',
      invoices.get(k) ?? null,
      sl ? sl.b : null, sl ? r2(sl.g) : null, sl && sl.b ? r1(sl.l / sl.b) : null, sl && sl.b ? Math.round(sl.g / sl.b) : null,
      +short, +farV, +split,
      probs.length ? probs.map((x) => x[0]).join('; ') : null, probs.length ? probs.map((x) => x[1]).join('; ') : null,
      v.adhoc ? 'yes' : null,
    ];
    return flag(row, [
      !okV && V['Visit Status'], short && V['Visit Duration'], short && V['Short Visits'],
      farV && farOn && V['Check-in Distance'], farV && farOn && V['Far Check-in'], split && V['Possible Split Bills'],
    ]);
  });
  // ร้านที่มีบิลขาย แต่วันนั้นไม่มีเช็คอินร้านนี้
  for (const [k, sl] of sale) {
    if (salesUsed.has(k) || sl.b <= 0) continue;
    const [s, d, store] = k.split('|');
    const split = sl.b >= 2;
    const row: XCell[] = [
      d, ...whoOf(s), null, store, null, 'มีบิล ไม่มีเช็คอิน', null, null, null, null, null, null,
      invoices.get(k) ?? null, sl.b, r2(sl.g), r1(sl.l / sl.b), Math.round(sl.g / sl.b), 0, 0, +split,
      `ขายได้แต่ไม่มีเช็คอินร้านนี้${split ? `; ร้านนี้มี ${sl.b} บิลในวันเดียว` : ''}`, `เช็คอินในแอปทุกร้านที่เข้าไปขาย${split ? `; ${ACTION.split}` : ''}`, null,
    ];
    visRows.push(flag(row, [V['Visit Type'], split && V['Possible Split Bills']]));
  }
  visRows.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[6]).localeCompare(String(b[6]))
    || (a[8] == null ? 1 : 0) - (b[8] == null ? 1 : 0) || Number(a[8] ?? 0) - Number(b[8] ?? 0));

  // ── 4) Read Me ──
  const syncText = data.syncedAt ? new Date(new Date(data.syncedAt).getTime() + 7 * 3600_000).toISOString().slice(0, 16).replace('T', ' ') : '–';
  const readMe: [string, string][] = [
    ['Report Date', exportedAt],
    ['ช่วงที่เลือก', rangeText],
    ['ข้อมูลถึงวันที่', `${dThai(asOf)} (วันที่มีเช็คอินล่าสุดในช่วง) · วันที่จบแล้วล่าสุด ${dThai(doneTo)}`],
    ['ตัวกรอง', filterText],
    ['Seller', `${rows.length} คน`],
    ['Source', `แผน / เช็คอิน: ชีต STANGS แท็บ Seller · Visit · Compliance (บันทึกล่าสุด ${syncText} น.) · ยอดขาย: บิลในระบบ (GIV หักใบลดหนี้แล้ว)`],
    ['Working Day', NOTE.workingDay],
    ['Avg. Start / Finish', 'เวลาเข้าร้านแรก / ออกร้านสุดท้าย เฉลี่ยต่อวัน (เฉพาะวันที่จบแล้ว)'],
    ['Avg. Work / Store Hours', 'Work = ร้านแรก → ร้านสุดท้าย · Store = เวลาอยู่ในร้านรวมต่อวัน'],
    ['Planned Stores', NOTE.planned],
    ['Actual Visits', NOTE.visits],
    ['Plan Compliance %', NOTE.compliance],
    ['Missed Visits', NOTE.missed],
    ['Adhoc Visits', NOTE.adhoc],
    ['Adhoc Route', 'ช่อง Adhoc Route ในแอป STANGS (แอประบุเอง) แสดงไว้ในชีต Visit & Sales Details — ไม่ใช้แทน Adhoc Visits'],
    ['Buying Stores', NOTE.buying],
    ['ร้านเยี่ยม / ร้านซื้อ ต่อวัน', `${NOTE.visitPerDay} · ${NOTE.buyPerDay}`],
    ['Total Bills / Total Sales', 'จำนวนใบกำกับขาย (ไม่นับใบลดหนี้) · GIV หักใบลดหนี้แล้ว รวมวันที่ร้านมีแต่ใบลดหนี้'],
    ['SKU per Bill / Baht per Bill', `${NOTE.sku} · GIV ÷ จำนวนบิล`],
    ['Buying Rate', NOTE.buyingRate],
    ['Possible Split Bills', NOTE.split],
    ['Daily Issues', `Late > ${hhmm(RULES.lateStart)} · Early < ${hhmm(RULES.earlyFinish)} · Work < ${RULES.shortHours / 60} ชม. · Short Visit < ${RULES.shortVisit} นาที · Check-in > ${RULES.farCheckinM} ม. · วันนี้ที่ยังไม่จบไม่ตัดสินเริ่มสาย / เลิกก่อน / ชม.น้อย`],
    ['Total Issues', NOTE.issues],
    ...(farOn ? [] : [['Far Check-in', `เช็คอินไกลเกิน ${RULES.farBrokenShare * 100}% ของการเข้าพบในช่วงนี้ → พิกัดร้านใน Master น่าจะผิด จึงไม่นับใน Total Issues จนกว่าจะแก้พิกัด`] as [string, string]]),
    ['Visit & Sales Details', 'ทุกเช็คอิน 1 แถว + ร้านที่มีบิลแต่ไม่มีเช็คอินวันนั้น · ร้านเดียวเช็คอิน 2 ครั้ง ยอดขายใส่แถวแรกแถวเดียว · ร้านในแผนที่ไม่ได้ไป ดูจำนวนใน Missed Visits ของ Compliance Daily'],
    ['Invoice No.', withInv ? 'เลขที่บิลจากระบบ (ลดหนี้ = ใบลดหนี้)' : 'ว่าง — เลือกเซลล์คนเดียวแล้ว Export อีกครั้ง จะได้เลขที่บิลรายร้าน'],
    ['สีแดง', 'ช่องที่ผิดเกณฑ์ (เริ่มสาย / เลิกก่อน / ชม.น้อย / Plan Compliance < 80% / มีปัญหา)'],
  ];

  return [
    {
      name: 'Summary', title: 'SALES KPI & COMPLIANCE | STANGS', info,
      groups: [{ label: 'SELLER MONITORING | Total Issues มากไปน้อย', span: sumCols.length }],
      cols: sumCols, rows: sumRows, total, coColor: 1, cellStyle,
    },
    { name: 'Compliance Daily', title: 'COMPLIANCE DAILY | STANGS', info, cols: dayCols, rows: dayRows, coColor: 1, cellStyle },
    { name: 'Visit & Sales Details', title: 'VISIT & SALES DETAILS | STANGS', info, cols: visCols, rows: visRows, coColor: 1, cellStyle },
    {
      name: 'Read Me', title: 'READ ME | STANGS', info: [],
      cols: [{ header: 'หัวข้อ', width: 28 }, { header: 'คำอธิบาย', width: 130 }],
      rows: readMe, cellStyle: (_r, col) => (col === 0 ? { font: 'FF0D2B6B' } : undefined),
    },
  ];
}
