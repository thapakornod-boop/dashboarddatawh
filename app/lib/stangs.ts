// STANGS KPI & Compliance — อ่านข้อมูลจาก Google Sheet (แชร์แบบลิงก์) แล้วจัดเป็นราย เซลล์ × วัน ส่งให้หน้าเว็บคำนวณ
//   Seller     : บริษัท / สาขา / Princ / Supervisor Manager / Supervisor / รหัสเซลล์ (ทีมปัจจุบัน)
//   Visit      : แผนเยี่ยมร้าน (รหัสเซลล์ × ร้าน × วันที่ × รูท) — ทั้งทริป
//   Compliance : การเข้าพบจริง (เวลาเข้า-ออกร้าน / ระยะเช็คอินจากพิกัดร้าน / Compliance yes-no / สถานะ)
// หน้า STANGS อ่านจากข้อมูลที่บันทึกไว้ในฐานข้อมูล (supabase/stangs.sql) · บันทึกจากชีตใหม่เมื่อมีคนเปิดหน้าแล้วครั้งล่าสุดเกิน 1 ชม. หรือยังไม่ได้บันทึกหลังรอบ 06:30 / 07:00 ของวันนี้
//   หรือกดปุ่ม "อัปเดตข้อมูล STANGS จากชีต" (หน้า STANGS ทุกคน · หน้าสถานะระบบ admin)
// ยอดขายราย เซลล์ × วัน จาก sales_store_daily (บิลในระบบ)
import 'server-only';
import { parseCsv } from '@/app/lib/targets';
import { addDays, deleteRows, insertRows, selectAll, selectTable } from '@/app/lib/api';
import { formatDate, formatThaiMonth, todayBangkok } from '@/app/lib/period';
import type { PlanType, SPlanDay, SSale, SSeller, SVisit, StangsData } from '@/app/lib/stangsCalc';

const SHEET_ID = process.env.STANGS_SHEET_ID || '1cbBj3KA5-1NGs8vyXk9ovhh7ocF_nRFhP2qZrWiX1h4';
const TABS = { seller: '0', visit: '1222415386', compliance: '268169504' };
const CACHE_MS = 5 * 60 * 1000;
export const SYNC_EVERY_MS = 60 * 60 * 1000;   // เปิดหน้า STANGS แล้วบันทึกสำเร็จล่าสุดเกิน 1 ชม. → บันทึกใหม่ก่อน
const RETRY_FAILED_MS = 10 * 60 * 1000;        // ครั้งล่าสุดไม่สำเร็จ → รอ 10 นาทีค่อยลองเองอีกรอบ (ไม่ให้หน้าเว็บช้าทุกครั้ง)
export const PAGE_SYNC_COOLDOWN_MS = 5 * 60 * 1000; // ปุ่มบนหน้า STANGS กดได้ทุก 5 นาที
export const DAILY_SYNC_AT = ['06:30', '07:00']; // เวลาไทย: หลังแต่ละรอบ บันทึกที่ทำก่อนรอบนั้นถือว่าเก่า → เปิดหน้าแล้วบันทึกใหม่ทันที (ไม่รอครบ 1 ชม.)

// รอบประจำวัน (เวลาไทย) ล่าสุดที่ผ่านมาแล้ว: ยังไม่ถึงรอบแรกของวันนี้ → รอบสุดท้ายของเมื่อวาน
function lastDailyCheckpoint(now: number) {
  const day = new Date(now + 7 * 3600_000).toISOString().slice(0, 10);
  const today = DAILY_SYNC_AT.map((t) => Date.parse(`${day}T${t}:00+07:00`));
  const passed = today.filter((at) => now >= at);
  return passed.length ? Math.max(...passed) : Math.max(...today) - 86_400_000;
}
const MAX_DAYS_FROM_TODAY = 60;                // วันที่ในชีตต้องอยู่ภายใน ±60 วันจากวันนี้

type BadRow = { tab: string; row: number; value: string; why: string };
type Sheet = {
  sellers: SSeller[]; plan: SPlanDay[]; visits: SVisit[];
  firstDate: string; lastDate: string; latest: string;
  bad: BadRow[];      // แถวที่วันที่ผิด (ไม่ใช่วันที่จริง) → หยุดบันทึก
  skipped: BadRow[];  // แถววันที่เก่า / ล่วงหน้าเกิน 60 วัน → ข้ามแถวนั้น ไม่หยุดบันทึก (ชีตเก็บเดือนเก่าไว้ได้)
  missing: string[];  // คอลัมน์ที่หาไม่เจอ
};
let cache: { at: number; data: Sheet } | null = null;

// export CSV = ได้ทุกแถวของ tab แม้มีคนเปิด filter ค้างไว้ในชีต (gviz จะซ่อนแถวที่ถูก filter)
async function tab(gid: string, name: string) {
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${gid}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`อ่านชีต STANGS แท็บ ${name} ไม่ได้ (HTTP ${res.status})`);
  const [header, ...rows] = parseCsv(await res.text());
  const idx = (col: string) => (header ?? []).findIndex((h) => h.trim() === col);
  // line = เลขแถวในชีต (แถว 1 = หัวตาราง)
  return { rows: rows.map((r, i) => ({ r, line: i + 2 })).filter(({ r }) => r.some((c) => c.trim())), idx };
}

// "8:47" → 527 นาที
const hm = (s: string) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(s.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
// ตัวเลขที่อาจมีคอมมา เช่น "32,325" / "1,234.5" → number · ว่าง / อ่านไม่ได้ → null
const num = (s: string) => {
  const t = s.replace(/[,\s]/g, '');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
// "20261104" / "4/11/2026" / "04/11/2026" / "2026-11-04" → "2026-11-04" · ไม่ใช่วันที่จริง (เช่น 31/11/2026) → null
function parseDate(s: string): string | null {
  const t = s.trim();
  let x: RegExpExecArray | null;
  let y: number, m: number, d: number;
  if ((x = /^(\d{4})(\d{2})(\d{2})$/.exec(t))) [y, m, d] = [Number(x[1]), Number(x[2]), Number(x[3])];
  else if ((x = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t))) [d, m, y] = [Number(x[1]), Number(x[2]), Number(x[3])];
  else if ((x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t))) [y, m, d] = [Number(x[1]), Number(x[2]), Number(x[3])];
  else return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

async function loadSheet(): Promise<Sheet> {
  const [s, v, c] = await Promise.all([tab(TABS.seller, 'Seller'), tab(TABS.visit, 'Visit'), tab(TABS.compliance, 'Compliance')]);
  const at = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').trim() : '');
  const today = todayBangkok();
  const lo = addDays(today, -MAX_DAYS_FROM_TODAY), hi = addDays(today, MAX_DAYS_FROM_TODAY);
  const bad: BadRow[] = [];
  const skipped: BadRow[] = [];
  const missing: string[] = [];
  const need = (tabName: string, cols: Record<string, number>) => {
    for (const [col, i] of Object.entries(cols)) if (i < 0) missing.push(`แท็บ ${tabName}: "${col}"`);
  };
  // วันที่ต้องเป็นวันที่จริง (ผิด → หยุดบันทึก) · ห่างจากวันนี้เกิน 60 วัน → ข้ามแถวนั้น (ไม่หยุด)
  //   บันทึกแทนที่ทีละวันที่ที่มีในชีต → แถวที่ปีพิมพ์ผิดไม่ทำให้ช่วงที่ลบขยายอยู่แล้ว
  const dateOf = (tabName: string, line: number, raw: string) => {
    const d = parseDate(raw);
    if (!d) { bad.push({ tab: tabName, row: line, value: raw, why: raw ? 'ไม่ใช่วันที่จริง' : 'ไม่มีวันที่' }); return ''; }
    if (d < lo || d > hi) { skipped.push({ tab: tabName, row: line, value: raw, why: `ห่างจากวันนี้เกิน ${MAX_DAYS_FROM_TODAY} วัน` }); return ''; }
    return d;
  };

  const cI = {
    code: c.idx('Seller Code'), name: c.idx('Seller Name'), date: c.idx('Date'), adhoc: c.idx('Adhoc Route'), store: c.idx('Store Code'),
    storeName: c.idx('Store Name'), diff: c.idx('Diff (m)'), comp: c.idx('Compliance'), start: c.idx('Start (HH:MM)'), end: c.idx('End (HH:MM)'),
    dur: c.idx('Dur (HH:MM)'), status: c.idx('Status'),
  };
  need('Compliance', { 'Seller Code': cI.code, Date: cI.date, 'Store Code': cI.store });
  const names = new Map<string, string>();
  const visits: SVisit[] = [];
  for (const { r, line } of c.rows) {
    const sCode = at(r, cI.code);
    if (!sCode) continue;
    if (at(r, cI.name)) names.set(sCode, at(r, cI.name));
    const d = dateOf('Compliance', line, at(r, cI.date));
    if (!d) continue;
    const comp = at(r, cI.comp).toLowerCase();
    visits.push({
      s: sCode, d, store: at(r, cI.store), storeName: at(r, cI.storeName),
      start: hm(at(r, cI.start)), end: hm(at(r, cI.end)), dur: hm(at(r, cI.dur)),
      diff: num(at(r, cI.diff)),
      comp: comp === 'yes' ? true : comp === 'no' ? false : null,
      adhoc: at(r, cI.adhoc).toLowerCase() === 'yes', status: at(r, cI.status), pt: 'adhoc' as PlanType,
    });
  }

  const sI = { co: s.idx('Company'), br: s.idx('Branch'), p: s.idx('Principal'), m: s.idx('Supervisor Manager'), sup: s.idx('Supervisor'), code: s.idx('Sales Code') };
  need('Seller', { Company: sI.co, 'Sales Code': sI.code });
  const seen = new Set<string>();
  const sellers: SSeller[] = s.rows.map(({ r }) => ({
    company: at(r, sI.co).toUpperCase(), branch: at(r, sI.br), principal: at(r, sI.p),
    manager: at(r, sI.m), supervisor: at(r, sI.sup), seller: at(r, sI.code), name: names.get(at(r, sI.code)) ?? '',
  })).filter((x) => x.seller && !seen.has(x.seller) && seen.add(x.seller));

  // แผนราย เซลล์ × วัน + ร้านในแผนที่เข้าพบจริงในวันเดียวกัน
  const visited = new Set(visits.map((x) => `${x.s}|${x.d}|${x.store}`));
  const vI = { code: v.idx('Sales Code'), store: v.idx('Customer Code'), date: v.idx('Date') };
  need('Visit', { 'Sales Code': vI.code, 'Customer Code': vI.store, Date: vI.date });
  const planMap = new Map<string, SPlanDay>();
  // ประเภทการเข้าพบ: ร้านในแผนวันเดียวกัน = ตามแผน · ร้านในแผนวันอื่นของเซลล์คนเดียวกัน = สลับวัน · ไม่อยู่ในแผนเลย = ไม่อยู่ในแผน
  const planDay = new Set<string>();
  const planAny = new Set<string>();
  for (const { r, line } of v.rows) {
    const sCode = at(r, vI.code), store = at(r, vI.store);
    if (!sCode) continue;
    const d = dateOf('Visit', line, at(r, vI.date));
    if (!d) continue;
    const k = `${sCode}|${d}`;
    const p = planMap.get(k) ?? { s: sCode, d, planned: 0, planVisited: 0 };
    p.planned++;
    if (visited.has(`${sCode}|${d}|${store}`)) p.planVisited++;
    planMap.set(k, p);
    planDay.add(`${sCode}|${d}|${store}`);
    planAny.add(`${sCode}|${store}`);
  }
  const plan = [...planMap.values()];
  for (const x of visits) x.pt = planDay.has(`${x.s}|${x.d}|${x.store}`) ? 'plan' : planAny.has(`${x.s}|${x.store}`) ? 'moved' : 'adhoc';

  const dates = [...plan.map((p) => p.d), ...visits.map((x) => x.d)].sort();
  return {
    sellers, plan, visits, bad, skipped, missing,
    firstDate: dates[0] ?? '', lastDate: dates[dates.length - 1] ?? '',
    latest: visits.reduce((m, x) => (x.d > m ? x.d : m), ''),
  };
}

async function getSheet() {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  const data = await loadSheet();
  cache = { at: Date.now(), data };
  return data;
}

export function clearStangsCache() {
  cache = null;
}

const badText = (b: BadRow) => `แท็บ ${b.tab} แถว ${b.row}${b.value ? ` "${b.value}"` : ''} (${b.why})`;

// หน้าสถานะระบบ: อ่านชีต STANGS ล่าสุดเมื่อไร + จำนวนข้อมูลแต่ละ tab + แถวที่วันที่ผิด
export async function stangsInfo() {
  const d = await getSheet();
  return {
    loadedAt: cache?.at ?? Date.now(),
    sellers: d.sellers.length,
    planRows: d.plan.reduce((n, p) => n + p.planned, 0),
    planSellers: new Set(d.plan.map((p) => p.s)).size,
    visits: d.visits.length,
    firstDate: d.firstDate, lastDate: d.lastDate, latest: d.latest,
    bad: d.bad.length, badSample: d.bad.slice(0, 3).map(badText),
    missing: d.missing,
  };
}

// ยอดขายราย เซลล์ × ร้าน × วัน จาก sales_store_daily (หน้าเว็บนับ Active Store ไม่ซ้ำ / ร้านซื้อต่อวันเอง)
//   รวมแถวที่ไม่มีบิล (วันที่ร้านมีแต่ใบลดหนี้) → GIV / NIV ตรงกับหน้าอื่น
async function salesRows(sellers: SSeller[], from: string, toExcl: string): Promise<SSale[]> {
  if (!sellers.length || !from) return [];
  const coOf = new Map(sellers.map((s) => [s.seller, s.company]));
  const list = encodeURIComponent(sellers.map((s) => `"${s.seller.replace(/"/g, '')}"`).join(','));
  const out: SSale[] = [];
  for (let o = 0; ; o += 1000) {
    const rows = await selectTable<{ company_code: string; seller: string; cardcode: string; d: string; giv: number; niv: number; bills: number; lines: number }>(
      `sales_store_daily?select=company_code,seller,cardcode,d,giv,niv,bills,lines&seller=in.(${list})&d=gte.${from}&d=lt.${toExcl}&cardcode=neq.-&order=d,seller,cardcode&limit=1000&offset=${o}`
    );
    for (const r of rows) {
      if (coOf.get(r.seller) !== r.company_code) continue; // รหัสเดียวกันคนละบริษัท ไม่นับ
      out.push({ s: r.seller, d: r.d, c: r.cardcode, b: Number(r.bills), l: Number(r.lines), g: Math.round(Number(r.giv) * 100) / 100, n: Math.round(Number(r.niv) * 100) / 100 });
    }
    if (rows.length < 1000) break;
  }
  return out;
}

// ── บันทึกชีต → ฐานข้อมูล (supabase/stangs.sql) ─────────────────────────────────────
// 1) ตรวจชีตก่อน: หาคอลัมน์ครบ · ทุกวันที่เป็นวันที่จริงและอยู่ภายใน ±60 วัน · มีเซลล์และการเข้าพบ
//    ไม่ผ่าน → หยุด ไม่ลบอะไรเลย (ข้อมูลเดิมอยู่ครบ) และบันทึกข้อความไว้ให้เห็นในหน้า STANGS / สถานะระบบ
// 2) แผน / การเข้าพบ: แทนที่เฉพาะ "วันที่ที่มีอยู่ในชีต" ทีละวัน — วันที่ไม่มีในชีตไม่ถูกแตะ
//    สำรองข้อมูลเดิมของวันเหล่านั้นไว้ก่อน ถ้าเขียนไม่สำเร็จจะคืนข้อมูลเดิมให้
// 3) รายชื่อทีม (tab Seller = ทีมปัจจุบัน): เขียนทับเฉพาะเดือนล่าสุดในชีต
//    เดือนก่อนหน้าไม่เขียนทับ (คนที่ลาออกยังอยู่ในรายงานย้อนหลัง) — เติมให้เฉพาะเดือนที่ยังไม่มีรายชื่อเลย
export type StangsSync = { at: string; ok: boolean; date_from: string | null; date_to: string | null; sellers: number | null; plan_rows: number | null; visits: number | null; message: string | null };

const monthsBetween = (from: string, to: string) => {
  const out: string[] = [];
  for (let d = new Date(`${from.slice(0, 7)}-01T00:00:00Z`); d.toISOString().slice(0, 7) <= to.slice(0, 7); d.setUTCMonth(d.getUTCMonth() + 1)) out.push(d.toISOString().slice(0, 7));
  return out;
};
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

// ชีตพร้อมบันทึกไหม (ไม่พร้อม = ข้อความบอกว่าต้องแก้อะไร)
function sheetProblem(sheet: Sheet): string | null {
  const keep = 'ยังไม่ได้อัปเดต ข้อมูลเดิมอยู่ครบ';
  if (sheet.missing.length) return `${keep} — หาคอลัมน์ในชีต STANGS ไม่เจอ: ${sheet.missing.join(', ')} · ตรวจชื่อหัวคอลัมน์ในชีต`;
  if (sheet.bad.length) {
    return `${keep} — ชีต STANGS มีวันที่ไม่ถูกต้อง ${sheet.bad.length.toLocaleString('en-US')} แถว เช่น ${sheet.bad.slice(0, 3).map(badText).join(' · ')}`
      + ' · แก้ในชีตแล้วกดอัปเดตอีกครั้ง';
  }
  if (!sheet.sellers.length) return `${keep} — แท็บ Seller ไม่มีรายชื่อเซลล์`;
  if (!sheet.visits.length) return `${keep} — แท็บ Compliance ไม่มีการเข้าพบเลย`;
  return null;
}

const PLAN_COLS = 'seller,d,planned,plan_visited';
const VISIT_COLS = 'seller,d,store,store_name,start_min,end_min,dur_min,diff_m,compliant,adhoc,status,plan_type';
const SELLER_COLS = 'ym,seller,company,branch,principal,manager,supervisor,name';

// อ่านข้อมูลเดิมของวันที่ที่จะเขียนทับ (ไว้คืนถ้าเขียนไม่สำเร็จ)
async function backupDays<T>(table: string, cols: string, dates: string[], order: string): Promise<T[]> {
  const out: T[] = [];
  for (const part of chunks(dates, 40)) out.push(...await selectAll<T>(`${table}?select=${cols}&d=in.(${part.join(',')})&order=${order}`));
  return out;
}

// ลบแล้วเขียนใหม่ · ล้มกลางทาง → ลบส่วนที่เขียนไปแล้ว แล้วคืนข้อมูลเดิม
async function replaceWithBackup(filters: string[], table: string, rows: object[], backup: object[]) {
  try {
    for (const f of filters) await deleteRows(`${table}?${f}`);
    await insertRows(table, rows);
  } catch (err) {
    for (const f of filters) await deleteRows(`${table}?${f}`).catch(() => {});
    await insertRows(table, backup).catch(() => {});
    throw err;
  }
}

let syncing: Promise<StangsSync> | null = null;

export function syncStangs(): Promise<StangsSync> {
  syncing ??= (async () => {
    try {
      const sheet = await loadSheet();
      cache = { at: Date.now(), data: sheet };
      const problem = sheetProblem(sheet);
      if (problem) throw new Error(problem);

      const dates = [...new Set([...sheet.plan.map((p) => p.d), ...sheet.visits.map((v) => v.d)])].sort();
      const dayFilters = chunks(dates, 40).map((part) => `d=in.(${part.join(',')})`);
      const [oldPlan, oldVisits] = await Promise.all([
        backupDays<object>('stangs_plan_day', PLAN_COLS, dates, 'seller,d'),
        backupDays<object>('stangs_visit', VISIT_COLS, dates, 'd,id'),
      ]);
      // กันชีตถูกลบแถวไปจำนวนมาก: การเข้าพบในชีตน้อยกว่าครึ่งของที่บันทึกไว้ในวันเดียวกัน → ไม่เขียนทับ
      if (oldVisits.length >= 100 && sheet.visits.length < oldVisits.length / 2) {
        throw new Error(`ยังไม่ได้อัปเดต ข้อมูลเดิมอยู่ครบ — ชีตมีการเข้าพบ ${sheet.visits.length.toLocaleString('en-US')} แถว `
          + `น้อยกว่าครึ่งของที่บันทึกไว้ในวันเดียวกัน (${oldVisits.length.toLocaleString('en-US')} แถว) · ตรวจว่าแท็บ Compliance ถูกลบแถวไปหรือไม่`);
      }

      await replaceWithBackup(dayFilters, 'stangs_plan_day',
        sheet.plan.map((p) => ({ seller: p.s, d: p.d, planned: p.planned, plan_visited: p.planVisited })), oldPlan);
      await replaceWithBackup(dayFilters, 'stangs_visit', sheet.visits.map((v) => ({
        seller: v.s, d: v.d, store: v.store || null, store_name: v.storeName || null, start_min: v.start, end_min: v.end, dur_min: v.dur,
        diff_m: v.diff, compliant: v.comp, adhoc: v.adhoc, status: v.status || null, plan_type: v.pt,
      })), oldVisits);

      // ทีม: เดือนล่าสุดในชีต = ทีมปัจจุบัน (เขียนทับ) · เดือนก่อนหน้าเติมเฉพาะเดือนที่ยังไม่มีรายชื่อ
      const latestYm = sheet.lastDate.slice(0, 7);
      const teamRows = (ym: string) => sheet.sellers.map((s) => ({
        ym, seller: s.seller, company: s.company, branch: s.branch, principal: s.principal, manager: s.manager, supervisor: s.supervisor, name: s.name,
      }));
      const oldTeam = await selectAll<object>(`stangs_seller?select=${SELLER_COLS}&ym=eq.${latestYm}&order=seller`);
      await replaceWithBackup([`ym=eq.${latestYm}`], 'stangs_seller', teamRows(latestYm), oldTeam);
      const filled: string[] = [];
      for (const ym of monthsBetween(sheet.firstDate, sheet.lastDate).filter((m) => m !== latestYm)) {
        const [any] = await selectTable<{ ym: string }>(`stangs_seller?select=ym&ym=eq.${ym}&limit=1`);
        if (!any) { await insertRows('stangs_seller', teamRows(ym)); filled.push(ym); }
      }

      const log = {
        ok: true, date_from: sheet.firstDate, date_to: sheet.lastDate, sellers: sheet.sellers.length,
        plan_rows: sheet.plan.reduce((n, p) => n + p.planned, 0), visits: sheet.visits.length,
        message: `บันทึก ${formatDate(sheet.firstDate)} – ${formatDate(sheet.lastDate)} (${dates.length} วันที่มีในชีต) · ทีมเดือน ${formatThaiMonth(latestYm)}`
          + (filled.length ? ` · เติมรายชื่อทีม ${filled.map(formatThaiMonth).join(', ')}` : '')
          + (sheet.skipped.length ? ` · ข้ามแถววันที่เก่า / ล่วงหน้าเกิน ${MAX_DAYS_FROM_TODAY} วัน ${sheet.skipped.length.toLocaleString('en-US')} แถว` : ''),
      };
      await insertRows('stangs_sync', [log]);
      return { at: new Date().toISOString(), ...log };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await insertRows('stangs_sync', [{ ok: false, message: message.slice(0, 500) }]).catch(() => {});
      throw err;
    }
  })().finally(() => { syncing = null; });
  return syncing;
}

const SYNC_COLS = 'at,ok,date_from,date_to,sellers,plan_rows,visits,message';
// การบันทึกครั้งล่าสุด (สำเร็จหรือไม่ก็ได้)
export async function lastStangsSync(): Promise<StangsSync | null> {
  const [row] = await selectTable<StangsSync>(`stangs_sync?select=${SYNC_COLS}&order=id.desc&limit=1`);
  return row ?? null;
}
async function lastOkSync(): Promise<StangsSync | null> {
  const [row] = await selectTable<StangsSync>(`stangs_sync?select=${SYNC_COLS}&ok=is.true&order=id.desc&limit=1`);
  return row ?? null;
}

// ── อ่านจากฐานข้อมูลตามช่วงวันที่ ─────────────────────────────────────────────────────
const lastDayOf = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10);

async function bounds() {
  const one = async (t: string, dir: 'asc' | 'desc') => (await selectTable<{ d: string }>(`${t}?select=d&order=d.${dir}&limit=1`))[0]?.d ?? '';
  const [p0, p1, v0, v1] = await Promise.all([one('stangs_plan_day', 'asc'), one('stangs_plan_day', 'desc'), one('stangs_visit', 'asc'), one('stangs_visit', 'desc')]);
  const all = [p0, p1, v0, v1].filter(Boolean).sort();
  return { min: all[0] ?? '', max: all[all.length - 1] ?? '', latest: v1 };
}

// from / to (YYYY-MM-DD) ไม่ส่งมา → เดือนล่าสุดที่มีข้อมูล (ต้นเดือน → วันสุดท้ายที่มีแผน / เข้าพบในเดือนนั้น)
export async function getStangs(latestSalesDate: string, req: { from?: string; to?: string } = {}): Promise<StangsData> {
  const today = todayBangkok();
  let fromDb = true;
  let syncedAt: string | null = null;
  let syncError: StangsData['syncError'] = null;
  try {
    const [last, lastOk] = await Promise.all([lastStangsSync(), lastOkSync()]);
    syncedAt = lastOk?.at ?? null;
    const okAt = lastOk ? Date.parse(lastOk.at) : 0;
    const triedAt = last ? Date.parse(last.at) : 0;
    const now = Date.now();
    // บันทึกใหม่เมื่อ: สำเร็จล่าสุดเกิน 1 ชม. หรือ สำเร็จล่าสุดก่อนรอบ 06:30 / 07:00 ที่เพิ่งผ่านมา (ชีตมีข้อมูลประจำวันใหม่แล้ว)
    const stale = now - okAt > SYNC_EVERY_MS || okAt < lastDailyCheckpoint(now);
    if (stale && (last?.ok || now - triedAt > RETRY_FAILED_MS)) {
      try {
        syncedAt = (await syncStangs()).at;
      } catch (err) {
        syncError = { at: new Date().toISOString(), message: err instanceof Error ? err.message : String(err) };
      }
    } else if (last && !last.ok && triedAt > okAt) {
      syncError = { at: last.at, message: last.message ?? '' };
    }
  } catch {
    fromDb = false; // ยังไม่ได้รัน supabase/stangs.sql → อ่านจากชีตสด ๆ แบบเดิม
  }

  if (!fromDb) {
    const sheet = await getSheet();
    const end = sheet.lastDate && sheet.lastDate < latestSalesDate ? sheet.lastDate : latestSalesDate;
    const sales = await salesRows(sheet.sellers, sheet.firstDate, addDays(end, 1)).catch(() => []);
    return {
      sellers: sheet.sellers, plan: sheet.plan, visits: sheet.visits, firstDate: sheet.firstDate, lastDate: sheet.lastDate, latest: sheet.latest,
      sales, rangeFrom: sheet.firstDate, rangeTo: sheet.lastDate, minDate: sheet.firstDate, maxDate: sheet.lastDate, fromDb: false, latestAll: sheet.latest,
      tripEnd: Object.fromEntries([...sheet.plan.reduce((m, p) => { const ym = p.d.slice(0, 7); if (!m.has(ym) || p.d > m.get(ym)!) m.set(ym, p.d); return m; }, new Map<string, string>())]),
      today, syncedAt: null, syncError: null,
    };
  }

  const b = await bounds();
  if (!b.max) {
    return { sellers: [], plan: [], visits: [], sales: [], firstDate: '', lastDate: '', latest: '', rangeFrom: '', rangeTo: '', minDate: '', maxDate: '', fromDb: true, latestAll: '', tripEnd: {}, today, syncedAt, syncError };
  }
  const valid = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) ? d : '');
  const latestYm = (b.latest || b.max).slice(0, 7);
  let from = valid(req.from) || `${latestYm}-01`;
  let to = valid(req.to) || (lastDayOf(latestYm) < b.max ? lastDayOf(latestYm) : b.max);
  if (from < b.min) from = b.min;
  if (to > b.max) to = b.max;
  if (to < from) to = from;

  const yms = monthsBetween(from, to);
  const [sellerRows, planRows, visitRows] = await Promise.all([
    selectAll<{ ym: string; seller: string; company: string; branch: string | null; principal: string | null; manager: string | null; supervisor: string | null; name: string | null }>(
      `stangs_seller?select=*&ym=in.(${yms.map((m) => `"${m}"`).join(',')})&order=ym,seller`),
    selectAll<{ seller: string; d: string; planned: number; plan_visited: number }>(`stangs_plan_day?select=seller,d,planned,plan_visited&d=gte.${from}&d=lte.${to}&order=d,seller`),
    selectAll<{ seller: string; d: string; store: string | null; store_name: string | null; start_min: number | null; end_min: number | null; dur_min: number | null; diff_m: number | null; compliant: boolean | null; adhoc: boolean; status: string | null; plan_type: string | null }>(
      `stangs_visit?select=seller,d,store,store_name,start_min,end_min,dur_min,diff_m,compliant,adhoc,status,plan_type&d=gte.${from}&d=lte.${to}&order=d,seller,id`),
  ]);
  // ทีมของเซลล์: เดือนล่าสุดในช่วงชนะ
  const bySeller = new Map<string, SSeller>();
  for (const r of sellerRows) {
    bySeller.set(r.seller, {
      company: r.company, branch: r.branch ?? '', principal: r.principal ?? '', manager: r.manager ?? '', supervisor: r.supervisor ?? '', seller: r.seller, name: r.name ?? '',
    });
  }
  const sellers = [...bySeller.values()];
  const plan: SPlanDay[] = planRows.map((p) => ({ s: p.seller, d: p.d, planned: p.planned, planVisited: p.plan_visited }));
  const visits: SVisit[] = visitRows.map((v) => ({
    s: v.seller, d: v.d, store: v.store ?? '', storeName: v.store_name ?? '', start: v.start_min, end: v.end_min, dur: v.dur_min,
    diff: v.diff_m == null ? null : Number(v.diff_m), comp: v.compliant, adhoc: v.adhoc, status: v.status ?? '',
    pt: (v.plan_type === 'plan' || v.plan_type === 'moved' ? v.plan_type : 'adhoc') as PlanType,
  }));
  const end = to < latestSalesDate ? to : latestSalesDate;
  const [sales, tripEndList] = await Promise.all([
    salesRows(sellers, from, addDays(end, 1)).catch(() => []),
    // วันสุดท้ายที่มีแผนของแต่ละเดือนในช่วง (ดูทั้งเดือน)
    Promise.all(yms.map(async (ym) => {
      const [r] = await selectTable<{ d: string }>(`stangs_plan_day?select=d&d=gte.${ym}-01&d=lte.${lastDayOf(ym)}&order=d.desc&limit=1`);
      return [ym, r?.d ?? ''] as const;
    })),
  ]);
  return {
    sellers, plan, visits, sales,
    firstDate: from, lastDate: to, latest: b.latest && b.latest < to ? b.latest : visits.reduce((m, x) => (x.d > m ? x.d : m), ''),
    rangeFrom: from, rangeTo: to, minDate: b.min, maxDate: b.max, fromDb: true, latestAll: b.latest,
    tripEnd: Object.fromEntries(tripEndList.filter(([, d]) => d)),
    today, syncedAt, syncError,
  };
}
