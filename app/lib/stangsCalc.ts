// STANGS KPI & Compliance — สูตรคำนวณ (ใช้ได้ทั้ง server และหน้าเว็บ: เปลี่ยนตัวกรองแล้วคำนวณใหม่ทันที)
// ข้อมูลรายวันจาก lib/stangs.ts (แผน / การเข้าพบ / ยอดขาย ราย เซลล์ × วัน)

// เกณฑ์ (ปรับได้ที่นี่ที่เดียว — หน้าเว็บและหมายเหตุใช้ค่าเหล่านี้)
export const RULES = {
  lateStart: 8 * 60 + 45,    // เข้าร้านแรกหลัง 08:45 = เริ่มงานสาย
  earlyFinish: 15 * 60 + 30, // ออกร้านสุดท้ายก่อน 15:30 = เลิกงานก่อนเวลา
  shortHours: 6 * 60,     // ร้านแรก → ร้านสุดท้าย น้อยกว่า 6 ชม. = ชั่วโมงทำงานน้อย
  shortVisit: 3,          // อยู่ร้านน้อยกว่า 3 นาที = เยี่ยมสั้น
  farCheckinM: 100,       // Diff (m) เกิน 100 ม. = เช็คอินไกล (ไม่มีค่า Diff ใช้ช่อง Compliance = no แทน)
  farBrokenShare: 0.5,    // เช็คอินไกลเกินครึ่งของการเข้าพบในช่วง → พิกัดร้านใน Master น่าจะผิด ตัวเลขนี้ยังใช้ไม่ได้
  farMinVisits: 20,       // ต้องมีการเข้าพบอย่างน้อยเท่านี้ถึงจะตัดสินว่าพิกัดผิด
  complianceLow: 80,      // Plan Compliance ต่ำกว่า 80% = ต่ำ (เทียบกับค่าที่ปัดแล้วตามที่แสดง)
};

// สถานะการเข้าพบในแอป STANGS: "เยี่ยม" = เข้าเยี่ยมสำเร็จ · สถานะอื่น (เจ้าของไม่สะดวก / ร้านปิด / ...) = ไปถึงร้านแต่ไม่ได้เยี่ยม
export const VISIT_OK_STATUS = 'เยี่ยม';
export const isVisitOk = (v: { status: string }) => v.status.trim() === VISIT_OK_STATUS;

/** เช็คอินไกลร้าน: ระยะจากพิกัดร้าน > RULES.farCheckinM */
export const isFar = (v: { diff: number | null; comp: boolean | null }) =>
  v.diff != null ? v.diff > RULES.farCheckinM : v.comp === false;

export type SSeller = { company: string; branch: string; principal: string; manager: string; supervisor: string; seller: string; name: string };
export type SPlanDay = { s: string; d: string; planned: number; planVisited: number }; // แผนของวัน + ร้านในแผนที่ไปจริงวันนั้น
export type SVisit = {
  s: string; d: string; store: string; storeName: string; start: number | null; end: number | null; dur: number | null;
  diff: number | null; comp: boolean | null; adhoc: boolean; status: string;
  pt: PlanType; // ประเภทการเข้าพบเทียบแผน
};
// plan = ตามแผน (ร้านอยู่ในแผนวันนั้น) · moved = สลับวัน (ร้านอยู่ในแผนของเซลล์คนนี้ แต่เป็นแผนวันอื่น)
// adhoc = ไม่อยู่ในแผน (ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย) — ดูจากแผนในชีต
//   คนละเรื่องกับ "Adhoc (แอประบุ)" = ช่อง Adhoc Route = yes ที่แอป STANGS ระบุมาเอง (SVisit.adhoc)
export type PlanType = 'plan' | 'moved' | 'adhoc';
export const PLAN_TYPE_LABEL: Record<PlanType, string> = { plan: 'ตามแผน', moved: 'สลับวัน', adhoc: 'ไม่อยู่ในแผน' };
export const ADHOC_LABEL = 'Adhoc (แอประบุ)';
// ยอดขายราย เซลล์ × ร้าน × วัน (c = รหัสร้าน · b = บิล · l = บรรทัด · g = GIV · n = NIV) — b = 0 คือวันที่ร้านมีแต่ใบลดหนี้
export type SSale = { s: string; d: string; c: string; b: number; l: number; g: number; n: number };
export type StangsData = {
  sellers: SSeller[]; plan: SPlanDay[]; visits: SVisit[]; sales: SSale[];
  firstDate: string; lastDate: string; latest: string; // วันแรก / วันสุดท้ายของช่วงที่โหลด · วันที่มีการเข้าพบล่าสุด
  rangeFrom: string; rangeTo: string;   // ช่วงวันที่ที่เลือก (โหลดมาแค่ช่วงนี้)
  minDate: string; maxDate: string;     // ข้อมูลที่บันทึกไว้ทั้งหมด (ไว้จำกัดตัวเลือกวันที่)
  fromDb: boolean;                      // true = อ่านจากข้อมูลที่บันทึกไว้ · false = ยังไม่ได้รัน stangs.sql อ่านชีตสด
  latestAll: string;                    // วันที่มีการเข้าพบล่าสุดในข้อมูลทั้งหมด (ปุ่มลัด เดือนล่าสุด / 7 วันล่าสุด)
  tripEnd: Record<string, string>;      // วันสุดท้ายที่มีแผนของแต่ละเดือน (ทั้งเดือน ไม่ใช่แค่ช่วงที่เลือก) — คิดมาตรฐานแผน 600 / ทริป
  today: string;                        // วันนี้ (เวลาไทย) — วันนี้ยังไม่จบ ไม่นับในแผน % และปัญหารายวัน
  syncedAt: string | null;              // บันทึกจากชีตสำเร็จล่าสุด (ISO)
  syncError: { at: string; message: string } | null; // บันทึกจากชีตครั้งล่าสุดไม่สำเร็จ (หลังครั้งที่สำเร็จ)
};

export type Metrics = {
  plannedTrip: number; plannedToDate: number; visits: number; visitOk: number; planVisited: number; missed: number;
  adhoc: number; moved: number; offPlan: number;
  buyingStores: number; buyStoreDays: number; billDays: number; bills: number; sales: number; niv: number; lines: number; workDays: number;
  lateStart: number; earlyFinish: number; shortHours: number; shortVisits: number; farCheckin: number;
};
export type DayStat = {
  d: string; start: number | null; end: number | null; work: number | null; store: number;
  planned: number; planVisited: number; visits: number; visitOk: number; adhoc: number; moved: number; offPlan: number;
  shortVisits: number; farCheckin: number;
  bills: number; giv: number; storeDays: number;
  late: boolean; early: boolean; shortHrs: boolean;
  open: boolean; // วันนี้ (ยังไม่จบ) — ไม่ตัดสินเริ่มสาย / เลิกเร็ว / ชม.น้อย
};
export type SellerRow = SSeller & Metrics & {
  planDays: number; missedDays: number;
  avgStart: number | null; avgFinish: number | null; avgWork: number | null; avgStore: number | null;
  totalIssues: number; problems: { key: string; label: string; n: number; unit: string }[];
};

const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const addDay = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

// ปัญหา 5 ข้อ: ชื่อไทย + หน่วยนับ (ครั้ง / วัน) + เกณฑ์
export const ISSUES = [
  { key: 'farCheckin', label: 'เช็คอินไกลร้าน', unit: 'ครั้ง', rule: `เช็คอินห่างพิกัดร้าน > ${RULES.farCheckinM} ม.` },
  { key: 'shortVisits', label: `เยี่ยมสั้น (< ${RULES.shortVisit} นาที)`, unit: 'ครั้ง', rule: `อยู่ในร้านน้อยกว่า ${RULES.shortVisit} นาที` },
  { key: 'lateStart', label: 'เริ่มงานสาย', unit: 'วัน', rule: `เข้าร้านแรกหลัง ${clock(RULES.lateStart)}` },
  { key: 'shortHours', label: 'ชั่วโมงทำงานน้อย', unit: 'วัน', rule: `ร้านแรก → ร้านสุดท้าย < ${RULES.shortHours / 60} ชม.` },
  { key: 'earlyFinish', label: 'เลิกงานก่อนเวลา', unit: 'วัน', rule: `ออกร้านสุดท้ายก่อน ${clock(RULES.earlyFinish)}` },
] as const;
export type IssueKey = (typeof ISSUES)[number]['key'];

export const NEXT_ACTION: Record<string, string> = {
  farCheckin: 'เช็คอินที่หน้าร้าน / ตรวจพิกัดร้านใน Master',
  shortVisits: `อยู่ร้านให้ครบ ≥ ${RULES.shortVisit} นาที (เช็คสต๊อก / เสนอสินค้า)`,
  lateStart: 'ออกรูทให้ทัน 08:45',
  shortHours: 'วางรูทให้ทำงานครบ 6 ชม.ขึ้นไป',
  earlyFinish: 'ทำรูทช่วงบ่ายให้ถึง 15:30',
};

export const hhmm = (m: number | null) => {
  if (m == null) return '—';
  const r = Math.round(m); // ปัดเป็นนาทีก่อน (กัน 08:59.6 → "08:60")
  return `${String(Math.floor(r / 60)).padStart(2, '0')}:${String(r % 60).padStart(2, '0')}`;
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

// ── ช่วงวันที่ที่นับ + คุณภาพพิกัดร้าน ─────────────────────────────────────────────
// asOf   = วันที่มีการเข้าพบล่าสุด (ไม่เกินวันสุดท้ายของช่วง)
// doneTo = วันที่จบแล้วล่าสุด: ถ้า asOf เป็นวันนี้ (ยังไม่จบ) → เมื่อวาน · ใช้กับแผน % / Missed
export type FarQuality = { far: number; total: number; share: number; medianM: number | null; broken: boolean };
export type RangeInfo = { asOf: string; doneTo: string; todayOpen: boolean; far: FarQuality };

// เช็คอินไกลเกินครึ่งของการเข้าพบทั้งหมดในช่วง (ทุกเซลล์) → พิกัดร้านใน Master น่าจะผิด ไม่ใช่เซลล์เช็คอินไกลจริง
export function farQuality(data: StangsData, from: string, to: string): FarQuality {
  const xs = data.visits.filter((v) => v.d >= from && v.d <= to);
  const far = xs.filter(isFar).length;
  const diffs = xs.map((v) => v.diff).filter((n): n is number => n != null).sort((a, b) => a - b);
  const mid = Math.floor(diffs.length / 2);
  const medianM = diffs.length ? (diffs.length % 2 ? diffs[mid] : (diffs[mid - 1] + diffs[mid]) / 2) : null;
  const share = xs.length ? far / xs.length : 0;
  return { far, total: xs.length, share, medianM, broken: xs.length >= RULES.farMinVisits && share > RULES.farBrokenShare };
}

export function rangeInfo(data: StangsData, from: string, to: string): RangeInfo {
  const asOf = data.latest && data.latest < to ? data.latest : to;
  const todayOpen = !!data.today && asOf >= data.today && data.today >= from;
  const doneTo = todayOpen ? addDay(data.today, -1) : asOf;
  return { asOf, doneTo, todayOpen, far: farQuality(data, from, to) };
}

// รายวันของเซลล์คนเดียว ในช่วง [from, to]
export function dayStats(data: StangsData, seller: string, from: string, to: string): DayStat[] {
  const days = new Map<string, DayStat>();
  const at = (d: string) => {
    let x = days.get(d);
    if (!x) days.set(d, (x = {
      d, start: null, end: null, work: null, store: 0, planned: 0, planVisited: 0, visits: 0, visitOk: 0, adhoc: 0, moved: 0, offPlan: 0,
      shortVisits: 0, farCheckin: 0, bills: 0, giv: 0, storeDays: 0, late: false, early: false, shortHrs: false, open: false,
    }));
    return x;
  };
  const inR = (d: string) => d >= from && d <= to;
  for (const p of data.plan) if (p.s === seller && inR(p.d)) { const x = at(p.d); x.planned += p.planned; x.planVisited += p.planVisited; }
  for (const v of data.visits) {
    if (v.s !== seller || !inR(v.d)) continue;
    const x = at(v.d);
    x.visits++;
    if (isVisitOk(v)) x.visitOk++;
    if (v.adhoc) x.adhoc++;
    if (v.pt === 'moved') x.moved++;
    else if (v.pt === 'adhoc') x.offPlan++;
    if (v.dur != null && v.dur < RULES.shortVisit) x.shortVisits++;
    if (isFar(v)) x.farCheckin++;
    if (v.start != null) {
      x.start = x.start == null ? v.start : Math.min(x.start, v.start);
      x.end = Math.max(x.end ?? v.start, v.end ?? v.start);
    }
    x.store += v.dur ?? 0;
  }
  // ยอดขาย: ทุกแถว รวมวันที่ร้านมีแต่ใบลดหนี้ (ให้ตรงกับยอดรวมของเซลล์และหน้าอื่น) · ร้านที่ซื้อ = ร้านที่มีบิลขาย
  for (const s of data.sales) {
    if (s.s !== seller || !inR(s.d)) continue;
    const x = at(s.d);
    x.bills += s.b; x.giv += s.g;
    if (s.b > 0) x.storeDays++;
  }
  for (const x of days.values()) {
    x.open = !!data.today && x.d >= data.today;
    if (x.start != null && x.end != null) {
      x.work = x.end - x.start;
      if (!x.open) {
        x.late = x.start > RULES.lateStart;
        x.early = x.end < RULES.earlyFinish;
        x.shortHrs = x.work < RULES.shortHours;
      }
    }
  }
  return [...days.values()].sort((a, b) => a.d.localeCompare(b.d));
}

export function sellerRows(data: StangsData, sellers: SSeller[], from: string, to: string): SellerRow[] {
  const { asOf, doneTo, far } = rangeInfo(data, from, to);
  const salesBy = new Map<string, SSale[]>();
  for (const s of data.sales) if (s.d >= from && s.d <= to) { const l = salesBy.get(s.s); if (l) l.push(s); else salesBy.set(s.s, [s]); }
  // วันตามปฏิทินทริป (มีแผนของเซลล์คนใดก็ได้) ถึงวันล่าสุด — ใช้กับเซลล์ที่ไม่มีแผนของตัวเอง
  const calendar = tripCalendarDates(data, from, asOf);

  return sellers.map((s) => {
    const ds = dayStats(data, s.seller, from, to);
    const worked = ds.filter((x) => x.start != null);
    const workedDone = worked.filter((x) => !x.open);
    const done = ds.filter((x) => x.d <= doneTo);
    const sum = (k: keyof DayStat, xs = ds) => xs.reduce((t, x) => t + (Number(x[k]) || 0), 0);
    const sl = salesBy.get(s.seller) ?? [];
    const billed = sl.filter((x) => x.b > 0);
    const plannedToDate = sum('planned', done);
    const planVisited = sum('planVisited', done);
    const m: Metrics = {
      plannedTrip: sum('planned'), plannedToDate, visits: sum('visits'), visitOk: sum('visitOk'), planVisited,
      missed: Math.max(plannedToDate - planVisited, 0), adhoc: sum('adhoc'), moved: sum('moved'), offPlan: sum('offPlan'),
      buyingStores: new Set(billed.map((x) => x.c)).size, buyStoreDays: billed.length, billDays: new Set(billed.map((x) => x.d)).size,
      bills: billed.reduce((t, x) => t + x.b, 0), lines: billed.reduce((t, x) => t + x.l, 0),
      // GIV / NIV รวมวันที่ร้านมีแต่ใบลดหนี้ (หักคืนแล้ว) = ตรงกับหน้าอื่นและผลรวมรายวัน
      sales: sl.reduce((t, x) => t + x.g, 0), niv: sl.reduce((t, x) => t + x.n, 0),
      workDays: worked.length,
      lateStart: worked.filter((x) => x.late).length, earlyFinish: worked.filter((x) => x.early).length,
      shortHours: worked.filter((x) => x.shortHrs).length, shortVisits: sum('shortVisits'), farCheckin: sum('farCheckin'),
    };
    // วันที่ควรเข้าพบ: วันที่มีแผนของเซลล์คนนี้ ถึงวันล่าสุด (ไม่นับวันที่ยังไม่ถึง) · ไม่มีแผนเลย → วันตามปฏิทินทริป
    const own = ds.filter((x) => x.planned > 0 && x.d <= asOf).map((x) => x.d);
    const planDates = own.length ? own : calendar;
    const visitedDays = new Set(ds.filter((x) => x.visits > 0).map((x) => x.d));
    // วันที่มีแผนแต่ไม่ได้เข้าพบเลย (เฉพาะวันที่จบแล้ว) → สีแดงเฉพาะกรณีนี้
    const missedDays = planDates.filter((d) => d <= doneTo && !visitedDays.has(d)).length;
    const base = workedDone.length ? workedDone : worked; // ค่าเฉลี่ยใช้วันที่จบแล้ว (วันนี้ยังไม่จบ)
    const counted = ISSUES.filter((i) => !(i.key === 'farCheckin' && far.broken));
    const problems = counted.map((i) => ({ key: i.key, label: i.label, n: m[i.key], unit: i.unit as string })).filter((p) => p.n > 0).sort((a, b) => b.n - a.n);
    return {
      ...s, ...m,
      planDays: planDates.length, missedDays,
      avgStart: avg(base.map((x) => x.start!)), avgFinish: avg(base.map((x) => x.end!)),
      avgWork: avg(base.map((x) => x.work!)), avgStore: avg(base.map((x) => x.store)),
      // พิกัดร้านน่าจะผิด → ไม่นับเช็คอินไกลใน Total Issues / การจัดอันดับ
      totalIssues: counted.reduce((t, i) => t + m[i.key], 0),
      problems,
    };
  }).sort((a, b) => b.totalIssues - a.totalIssues || a.seller.localeCompare(b.seller));
}

// รวมทุกเซลล์ที่กรอง (การ์ดสรุป 3 แถบ) — Active Store รวม = รวมร้านของแต่ละเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)
export function totals(rows: SellerRow[]): Metrics {
  const keys: (keyof Metrics)[] = ['plannedTrip', 'plannedToDate', 'visits', 'visitOk', 'planVisited', 'missed', 'adhoc', 'moved', 'offPlan',
    'buyingStores', 'buyStoreDays', 'billDays', 'bills', 'sales', 'niv', 'lines', 'workDays',
    'lateStart', 'earlyFinish', 'shortHours', 'shortVisits', 'farCheckin'];
  return Object.fromEntries(keys.map((k) => [k, rows.reduce((t, r) => t + r[k], 0)])) as Metrics;
}

// วันตามปฏิทินทริปในช่วง [from, to]: วันที่มีแผนเยี่ยม (tab Visit) ของเซลล์คนใดก็ได้ · ไม่มีแผนเลย → วันที่มีการเข้าพบ
export function tripCalendarDates(data: StangsData, from: string, to: string): string[] {
  const inR = (d: string) => d >= from && d <= to;
  const plan = new Set(data.plan.filter((p) => inR(p.d)).map((p) => p.d));
  return [...(plan.size ? plan : new Set(data.visits.filter((v) => inR(v.d)).map((v) => v.d)))].sort();
}
export function tripCalendarDays(data: StangsData, from: string, to: string): number {
  return tripCalendarDates(data, from, to).length;
}

// จำนวนการเข้าพบแยกตามสถานะในแอป (เรียงมากไปน้อย) — เซลล์ในชุดที่ส่งมา ช่วง [from, to]
export function statusBreakdown(visits: SVisit[], sellers: Set<string>, from: string, to: string): { status: string; n: number }[] {
  const m = new Map<string, number>();
  for (const v of visits) {
    if (!sellers.has(v.s) || v.d < from || v.d > to) continue;
    const k = v.status.trim() || 'ไม่ระบุสถานะ';
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([status, n]) => ({ status, n })).sort((a, b) => b.n - a.n);
}

// ── แผนเยี่ยมเทียบมาตรฐาน ─────────────────────────────────────────────────────────
export const PLAN_RULE = {
  perTrip: 600,   // มาตรฐานร้านในแผนต่อทริป (1 เดือน) ต่อเซลล์
  tolerance: 0.05, // ห่างจากมาตรฐานไม่เกิน ±5% = ตามมาตรฐาน
  high: 1.2,      // ≥ 120% ของมาตรฐาน = เกินมาก
  low: 0.8,       // ≤ 80% ของมาตรฐาน = ต่ำกว่ามาก
};
export type PlanLevel = 'overHigh' | 'over' | 'ok' | 'under' | 'underLow' | 'none';
export const PLAN_LEVEL_LABEL: Record<PlanLevel, string> = {
  overHigh: 'เกินมาตรฐานมาก', over: 'เกินมาตรฐาน', ok: 'ตามมาตรฐาน', under: 'ต่ำกว่ามาตรฐาน', underLow: 'ต่ำกว่ามาตรฐานมาก', none: 'ไม่มีแผน',
};

// มาตรฐานของช่วง [from, to] ทีละเดือน: ช่วงครอบคลุมทั้งทริปของเดือนนั้น (วันที่ 1 → วันสุดท้ายที่มีแผนของเดือน) = 600
//   ไม่เต็มทริป → ตามสัดส่วนวัน (600 × วันที่เลือก ÷ วันของทริป) เช่นเลือก 7 วันของทริป 27 วัน ≈ 156
export function planStandard(from: string, to: string, tripEnd: Map<string, string> = new Map()): number {
  if (!from || !to || to < from) return 0;
  const span = (x: string, y: string) => Math.round((Date.parse(y) - Date.parse(x)) / 86_400_000) + 1;
  let total = 0;
  for (let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`); d.toISOString().slice(0, 7) <= to.slice(0, 7); d.setUTCMonth(d.getUTCMonth() + 1)) {
    const ym = d.toISOString().slice(0, 7);
    const first = `${ym}-01`;
    const monthEnd = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).toISOString().slice(0, 10);
    const end = tripEnd.get(ym) ?? monthEnd; // วันสุดท้ายของทริปเดือนนี้
    const a = from > first ? from : first;
    const b = to < end ? to : end;
    if (b < a) continue;
    total += PLAN_RULE.perTrip * Math.min(1, span(a, b) / span(first, end));
  }
  return Math.round(total);
}

// ±5% = ตามมาตรฐาน · เกิน 5% = เกิน (≥ 120% = เกินมาก) · ต่ำกว่า 5% = ต่ำกว่า (≤ 80% = ต่ำกว่ามาก)
export function planLevel(planned: number, standard: number): { level: PlanLevel; diff: number; pct: number | null } {
  if (!planned || !standard) return { level: 'none', diff: 0, pct: null };
  const ratio = planned / standard;
  const level: PlanLevel = ratio >= PLAN_RULE.high ? 'overHigh'
    : ratio > 1 + PLAN_RULE.tolerance ? 'over'
    : ratio >= 1 - PLAN_RULE.tolerance ? 'ok'
    : ratio <= PLAN_RULE.low ? 'underLow' : 'under';
  return { level, diff: planned - standard, pct: ratio * 100 };
}
