// ข้อมูลยอดขายมาจาก Supabase โดยตรง (ไม่ต้องต่อ VPN)
// ใช้ตารางสรุป sales_summary_daily ผ่าน RPC dashboard_sales_by_seller
// ซึ่งคิด GIV / NIV ตามกฎเดียวกับรายงาน Excel แล้ว:
//   - ตัด series ที่ลงท้าย CMP / DMP / -VAT
//   - SDO นับทุกเซลล์ยกเว้นรหัสที่มี GSM, PDC / DC นับเฉพาะเซลล์ใน seller_principal
// อัปเดตวันละ 3 รอบ 06:30 / 12:30 / 17:30 (pg_cron) — ใช้ฝั่ง server เท่านั้น ห้ามใช้ key นี้ใน client
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SECRET_KEY = process.env.SUPABASE_SECRET_KEY;

// ── Summary types ─────────────────────────────────────────────────
export type LG014SellerRow = {
  Company: string;
  Princ: string;
  Seller: string;
  GIV: number;
  NIV: number;
  totalDocs: number;
  totalRows: number;
};

export type LG014CompanyRow = {
  Company: string;
  GIV: number;
  NIV: number;
  totalDocs: number;
  totalRows: number;
};

export type LG014PrincRow = {
  Princ: string;
  GIV: number;
  NIV: number;
  totalDocs: number;
  totalRows: number;
};

export type LG014SummaryBlock = {
  summary: {
    totalGIV: number;
    totalNIV: number;
    totalDocs: number;
    totalRows: number;
  };
  bySeller: LG014SellerRow[];
  byCompany: LG014CompanyRow[];
  byPrinc: LG014PrincRow[];
  period: { startDate: string; endDate: string };
};

export type LG014SummaryResponse = LG014SummaryBlock;

export type LG014SummaryBaseResponse = {
  current: LG014SummaryBlock;
  previous: LG014SummaryBlock;
  growth: {
    nivDiff: number;
    nivGrowthPct: number | null;
  };
};

// ── Month / date helpers ──────────────────────────────────────────
export function monthToRange(ym: string): { startDate: string; endDate: string } {
  const [y, m] = ym.split('-').map(Number);
  const pad = (n: number) => String(n).padStart(2, '0');
  const lastDayNum = new Date(y, m, 0).getDate();
  return {
    startDate: `${y}-${pad(m)}-01`,
    endDate:   `${y}-${pad(m)}-${pad(lastDayNum)}`,
  };
}

function getCurrentYM(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

// "2026-08-31" + 1 วัน → "2026-09-01" (RPC ใช้ช่วง [from, to) )
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// ย้อนปี โดย 29 ก.พ. → 28 ก.พ.
export function shiftYears(date: string, years: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y - years, m, 0)).getUTCDate();
  return new Date(Date.UTC(y - years, m - 1, Math.min(d, lastDay))).toISOString().slice(0, 10);
}

// ── Supabase RPC ──────────────────────────────────────────────────
type SellerRpcRow = {
  company_code: string;
  seller: string;
  principal: string | null;
  counted: boolean;
  giv: number | string;
  niv: number | string;
};

function supabaseHeaders() {
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error('ยังไม่ได้ตั้งค่า SUPABASE_URL / SUPABASE_SECRET_KEY ใน .env.local');
  }
  return {
    apikey: SUPABASE_SECRET_KEY,
    Authorization: `Bearer ${SUPABASE_SECRET_KEY}`,
    'Content-Type': 'application/json',
  };
}

// RPC ที่คืนค่าเดียว (ไม่ใช่ตาราง) เช่น dashboard_latest_date / dashboard_sales
export async function rpcScalar<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: supabaseHeaders(),
    body: JSON.stringify(args),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Supabase ${fn}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T[]> {
  const headers = supabaseHeaders();
  // PostgREST ส่งได้ครั้งละ 1000 แถว จึงไล่หน้าจนหมด
  const out: T[] = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/rpc/${fn}?limit=1000&offset=${offset}`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify(args),
        // ไม่ cache — ไม่งั้นค่าว่าง/ค่าเก่าจะค้าง (ตารางสรุปอัปเดตตามรอบอยู่แล้ว)
        cache: 'no-store',
      }
    );
    if (!res.ok) throw new Error(`Supabase ${fn}: ${res.status} ${await res.text()}`);
    const page = (await res.json()) as T[];
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

// อ่านตารางตรง ๆ เช่น "seller_principal?select=seller,principal"
export async function selectTable<T>(query: string): Promise<T[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${query}`, {
    headers: supabaseHeaders(),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Supabase ${query}: ${res.status} ${await res.text()}`);
  return (await res.json()) as T[];
}

// เขียนตาราง (ฝั่ง server เท่านั้น — service_role): insert ทีละชุด / delete ตามเงื่อนไข
export async function insertRows(table: string, rows: object[], chunk = 1000) {
  for (let i = 0; i < rows.length; i += chunk) {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
      method: 'POST',
      headers: { ...supabaseHeaders(), Prefer: 'return=minimal' },
      body: JSON.stringify(rows.slice(i, i + chunk)),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(`Supabase insert ${table}: ${res.status} ${await res.text()}`);
  }
}
export async function deleteRows(tableAndFilter: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${tableAndFilter}`, {
    method: 'DELETE',
    headers: { ...supabaseHeaders(), Prefer: 'return=minimal' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Supabase delete ${tableAndFilter.split('?')[0]}: ${res.status} ${await res.text()}`);
}
// อ่านตารางทีละ 1000 แถวจนหมด (query ต้องมี order เพื่อให้แบ่งหน้าได้ถูก)
export async function selectAll<T>(query: string): Promise<T[]> {
  const out: T[] = [];
  for (let o = 0; ; o += 1000) {
    const page = await selectTable<T>(`${query}&limit=1000&offset=${o}`);
    out.push(...page);
    if (page.length < 1000) return out;
  }
}

// cache ในหน่วยความจำ 5 นาที — ตารางสรุปอัปเดตตามรอบอยู่แล้ว
// เปิดซ้ำ / เปลี่ยน filter ไปมาจะไม่ต้องยิง Supabase ใหม่ทุกครั้ง (เก็บ Promise กันยิงซ้ำตอนโหลดพร้อมกัน)
const CACHE_MS = 5 * 60 * 1000;
const memo = new Map<string, { at: number; value: Promise<unknown> }>();

export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value as Promise<T>;
  const value = load();
  memo.set(key, { at: Date.now(), value });
  value.catch(() => memo.delete(key)); // error ไม่ต้องจำ
  return value;
}

// ปุ่มรีเฟรช: ลืม cache ทั้งหมด → โหลดจาก Supabase ใหม่
export function clearDataCache() {
  memo.clear();
}

// วันที่เอกสารล่าสุดในตารางสรุป เช่น "2026-10-29"
export function getLatestDate(): Promise<string> {
  return cached('latest', async () => {
    const latest = await rpcScalar<string | null>('dashboard_latest_date', {});
    if (!latest) throw new Error('ไม่พบข้อมูลใน sales_summary_daily');
    return latest;
  });
}

// ── ยอดรวมรายบริษัท (Scorecard) ──────────────────────────────────
// ช่วง [from, to) (to ไม่รวม) เฉพาะเซลล์ที่นับยอด — มาจาก RPC dashboard_sales ที่มีอยู่แล้ว
export type CompanyTotal = { giv: number; niv: number; lines: number; bills: number };

export function getCompanyTotals(from: string, to: string): Promise<Record<string, CompanyTotal>> {
  return cached(`co|${from}|${to}`, async () => {
    const res = await rpcScalar<{ byCompany: { company: string; giv: number; niv: number; lines: number; bills: number }[] }>(
      'dashboard_sales', { p_from: from, p_to: to }
    );
    return Object.fromEntries(res.byCompany.map((c) => [c.company, {
      giv: Number(c.giv), niv: Number(c.niv), lines: Number(c.lines), bills: Number(c.bills),
    }]));
  });
}

// ตัวชี้วัดระดับร้านค้า (Active Stores / วันทำงานจริง / Line ที่ยอด > 1 บาท) จาก RPC dashboard_kpi
// ต้องรัน supabase/kpi_store.sql ก่อน — ยังไม่ได้รันจะคืน null (หน้าเว็บแสดง "รอข้อมูล")
export type CompanyKpi = { active_stores: number; work_days: number; bills: number; lines: number; lines_gt1: number };

export function getCompanyKpi(from: string, to: string): Promise<Record<string, CompanyKpi> | null> {
  return cached(`kpi|${from}|${to}`, async () => {
    try {
      const rows = await rpc<CompanyKpi & { company_code: string }>('dashboard_kpi', { p_from: from, p_to: to });
      return Object.fromEntries(rows.map((r) => [r.company_code, {
        active_stores: Number(r.active_stores), work_days: Number(r.work_days),
        bills: Number(r.bills), lines: Number(r.lines), lines_gt1: Number(r.lines_gt1),
      }]));
    } catch (err) {
      // ยังไม่ได้สร้างฟังก์ชันในฐานข้อมูล → ไม่ถือเป็น error ของหน้า
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      // ช่วงยาว / ฐานข้อมูลช้าจนเกิน statement timeout → ช่องนั้นแสดง "–" แต่หน้าอื่นยังใช้ได้ (ไม่ cache ไว้)
      if (err instanceof Error && /57014|statement timeout/.test(err.message)) {
        memo.delete(`kpi|${from}|${to}`);
        return {};
      }
      throw err;
    }
  });
}

// ยอดรายสาขา × principal จาก RPC dashboard_branch (supabase/branch_sales.sql)
// ยังไม่ได้รัน SQL → null (หน้าเว็บแสดง "รอข้อมูล")
export type BranchRow = { company: string; branch: string; principal: string; giv: number; niv: number };

export function getBranchSales(from: string, to: string): Promise<BranchRow[] | null> {
  return cached(`branch|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ company_code: string; branch: string; principal: string; giv: number; niv: number }>(
        'dashboard_branch', { p_from: from, p_to: to }
      );
      return rows.map((r) => ({
        company: r.company_code, branch: r.branch, principal: r.principal, giv: Number(r.giv), niv: Number(r.niv),
      }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      throw err;
    }
  });
}

// ยอดราย บริษัท × สาขา × เซลล์ × princ จาก RPC dashboard_branch_princ (supabase/princ_store.sql)
// princ ของ PDC / DC ดูจากหัวรหัสสินค้า — ยังไม่ได้รัน SQL → null
export type BranchPrincRow = { company: string; branch: string; seller: string; principal: string; giv: number; niv: number };

export function getBranchPrinc(from: string, to: string): Promise<BranchPrincRow[] | null> {
  return cached(`bprinc|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ company_code: string; branch: string; seller: string; principal: string | null; giv: number; niv: number }>(
        'dashboard_branch_princ', { p_from: from, p_to: to }
      );
      return rows.map((r) => ({
        company: r.company_code, branch: r.branch, seller: r.seller, principal: r.principal ?? '-',
        giv: Number(r.giv), niv: Number(r.niv),
      }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      throw err;
    }
  });
}

// ── ยอดขายรายร้าน (supabase/princ_store.sql) ─────────────────────────
export type StoreHit = { rsmcode: string | null; company: string; cardcode: string; name: string };

// ค้นด้วย รหัสร้าน / RSM code / ชื่อร้าน — ร้านที่ RSM code เดียวกันในบริษัทอื่นมาด้วย (ไม่ cache: ค้นสด)
export async function searchStores(q: string): Promise<StoreHit[]> {
  const rows = await rpc<{ rsmcode: string | null; company_code: string; cardcode: string; card_name: string | null }>(
    'store_search', { p_q: q }
  );
  return rows.map((r) => ({ rsmcode: r.rsmcode, company: r.company_code, cardcode: r.cardcode, name: r.card_name ?? '' }));
}

// ยอดรายเดือนของร้าน (กราฟแนวโน้ม) — supabase/store_monthly.sql · ยังไม่ได้รัน → null
export type StoreMonthRow = { ym: string; company: string; giv: number; niv: number; bills: number; lastD: string | null };

export function getStoreMonthly(keys: string[], from: string, to: string): Promise<StoreMonthRow[] | null> {
  return cached(`storem|${keys.join(',')}|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ ym: string; company_code: string; giv: number; niv: number; bills: number; last_d: string | null }>(
        'store_monthly', { p_keys: keys, p_from: from, p_to: to }
      );
      return rows.map((r) => ({
        ym: r.ym, company: r.company_code, giv: Number(r.giv), niv: Number(r.niv), bills: Number(r.bills), lastD: r.last_d,
      }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      throw err;
    }
  });
}

// คำแนะนำตอนพิมพ์ (สูงสุด 10 ร้าน) — supabase/store_suggest.sql
export async function suggestStores(q: string): Promise<StoreHit[]> {
  const rows = await rpc<{ rsmcode: string | null; company_code: string; cardcode: string; card_name: string | null }>(
    'store_suggest', { p_q: q }
  );
  return rows.map((r) => ({ rsmcode: r.rsmcode, company: r.company_code, cardcode: r.cardcode, name: r.card_name ?? '' }));
}

// ร้านตัวอย่าง: ยอด GIV สูงสุดในช่วง [from, to) — ยังไม่ได้รัน SQL → []
export function getTopStores(from: string, to: string): Promise<(StoreHit & { giv: number })[]> {
  return cached(`top|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ rsmcode: string | null; company_code: string; cardcode: string; card_name: string | null; giv: number }>(
        'store_top', { p_from: from, p_to: to, p_limit: 14 }
      );
      // ตัดบัญชีเคลม (เช่น "FNT-CLAIM FNT") — ไม่ใช่ร้านค้าจริง
      return rows.filter((r) => !/CLAIM/i.test(r.cardcode)).slice(0, 8).map((r) => ({ rsmcode: r.rsmcode, company: r.company_code, cardcode: r.cardcode, name: r.card_name ?? '', giv: Number(r.giv) }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return [];
      throw err;
    }
  });
}

export type StoreSalesRow = { company: string; cardcode: string; principal: string; giv: number; niv: number; bills: number };

// ยอดของร้าน (keys = "SDO|10100004") ช่วง [from, to)
export function getStoreSales(keys: string[], from: string, to: string): Promise<StoreSalesRow[]> {
  return cached(`store|${keys.join(',')}|${from}|${to}`, async () => {
    const rows = await rpc<{ company_code: string; cardcode: string; principal: string | null; giv: number; niv: number; bills: number }>(
      'store_sales', { p_keys: keys, p_from: from, p_to: to }
    );
    return rows.map((r) => ({
      company: r.company_code, cardcode: r.cardcode, principal: r.principal ?? '-',
      giv: Number(r.giv), niv: Number(r.niv), bills: Number(r.bills),
    }));
  });
}

// ── ตัวชี้วัดรายเซลล์ + ร้านเครดิต (supabase/seller_kpi.sql) · ยังไม่ได้รัน SQL → null ──
export type SellerKpi = {
  company: string; seller: string; workDays: number; bills: number; lines: number; linesGt1: number;
  stores: number; giv: number; niv: number;
};
export function getSellerKpi(from: string, to: string): Promise<SellerKpi[] | null> {
  return cached(`skpi|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ company_code: string; seller: string; work_days: number; bills: number; lines: number; lines_gt1: number; stores: number; giv: number; niv: number }>(
        'dashboard_kpi_seller', { p_from: from, p_to: to }
      );
      return rows.map((r) => ({
        company: r.company_code, seller: r.seller, workDays: Number(r.work_days), bills: Number(r.bills), lines: Number(r.lines),
        linesGt1: Number(r.lines_gt1), stores: Number(r.stores), giv: Number(r.giv), niv: Number(r.niv),
      }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      if (err instanceof Error && /57014|statement timeout/.test(err.message)) { memo.delete(`skpi|${from}|${to}`); return null; }
      throw err;
    }
  });
}

// ร้านเครดิต: สรุปรายเซลล์ × เดือน (ym = 'ALL' คือทั้งช่วง: stores = ร้านไม่ซ้ำ, repeatStores = ร้านที่ซื้อทุกเดือน)
export type CreditRow = { company: string; seller: string; ym: string; stores: number; repeatStores: number; giv: number; niv: number; bills: number };
export function getCreditSummary(keys: string[], from: string, to: string): Promise<CreditRow[] | null> {
  return cached(`credit|${keys.join(',')}|${from}|${to}`, async () => {
    try {
      const rows = await rpc<{ company_code: string; seller: string; ym: string; stores: number; repeat_stores: number; giv: number; niv: number; bills: number }>(
        'credit_summary', { p_keys: keys, p_from: from, p_to: to }
      );
      return rows.map((r) => ({
        company: r.company_code, seller: r.seller, ym: r.ym, stores: Number(r.stores), repeatStores: Number(r.repeat_stores),
        giv: Number(r.giv), niv: Number(r.niv), bills: Number(r.bills),
      }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
      throw err;
    }
  });
}

// ร้านของเซลล์คนหนึ่ง รายร้าน × เดือน
export type CreditStoreRow = { cardcode: string; name: string; ym: string; giv: number; niv: number; bills: number };
export function getCreditSellerStores(company: string, seller: string, from: string, to: string): Promise<CreditStoreRow[]> {
  return cached(`creditst|${company}|${seller}|${from}|${to}`, async () => {
    const rows = await rpc<{ cardcode: string; card_name: string | null; ym: string; giv: number; niv: number; bills: number }>(
      'credit_seller_stores', { p_company: company, p_seller: seller, p_from: from, p_to: to }
    );
    return rows.map((r) => ({ cardcode: r.cardcode, name: r.card_name ?? '', ym: r.ym, giv: Number(r.giv), niv: Number(r.niv), bills: Number(r.bills) }));
  });
}

// ── Export Excel ภาพรวม (supabase/export.sql) · ยังไม่ได้รัน SQL → null ──
// ทุกร้านในช่วง: rows = [บริษัท, รหัสร้าน, เดือน, GIV, NIV, บิล, ซื้อล่าสุด] · stores = [บริษัท, รหัสร้าน, RSM code, ชื่อร้าน]
export type StoreExport = {
  rows: [string, string, string, number, number, number, string][];
  stores: [string, string, string | null, string | null][];
};
export async function getStoreExport(companies: string[], from: string, to: string): Promise<StoreExport | null> {
  try {
    return await rpcScalar<StoreExport>('store_export', { p_from: from, p_to: to, p_companies: companies });
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}

// ร้านของเซลล์เครดิตทุกคน: rows = [บริษัท, เซลล์, รหัสร้าน, เดือน, GIV, บิล] · names = [บริษัท, รหัสร้าน, ชื่อร้าน]
export type CreditExport = {
  rows: [string, string, string, string, number, number][];
  names: [string, string, string | null][];
};
export async function getCreditExport(keys: string[], from: string, to: string): Promise<CreditExport | null> {
  try {
    return await rpcScalar<CreditExport>('credit_export', { p_keys: keys, p_from: from, p_to: to });
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}

// ── หน้าสถานะระบบ (supabase/security.sql) · ยังไม่ได้รัน SQL → null ──
export type CronJob = {
  jobname: string; schedule: string; active: boolean;
  last_status: string | null; last_start: string | null; last_end: string | null; last_message: string | null;
  last_ok: string | null; fails_24h: number;
};
// เวลารอบอัปเดตยอดขายล่าสุดที่สำเร็จ (job dashboard-refresh) เป็นเวลาไทย "HH:MM น." หรือ "2/12 06:30 น." ถ้าไม่ใช่วันนี้
export function getLastRefresh(): Promise<string | null> {
  return cached('last-refresh', async () => {
    const jobs = await getCronStatus();
    const job = jobs?.find((j) => j.jobname === 'dashboard-refresh');
    const ok = job?.last_ok;
    if (!ok) return null;
    const t = new Date(new Date(ok).getTime() + 7 * 3600_000).toISOString();
    const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    const hm = `${t.slice(11, 16)} น.`;
    const when = t.slice(0, 10) === today ? hm : `${Number(t.slice(8, 10))}/${Number(t.slice(5, 7))} ${hm}`;
    return job?.last_status === 'failed' ? `⚠ รอบอัปเดตล่าสุดไม่สำเร็จ (สำเร็จล่าสุด ${when})` : when;
  }).catch(() => null);
}

export async function getCronStatus(): Promise<CronJob[] | null> {
  try {
    return (await rpc<CronJob>('cron_status', {})).map((j) => ({ ...j, fails_24h: Number(j.fails_24h) }));
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}
// ── เซลล์ใหม่ที่เพิ่มเข้า seller_principal อัตโนมัติ (supabase/seller_auto.sql) · ยังไม่ได้รัน SQL → null ──
export type SellerAuto = { added_at: string; company_code: string; seller: string; principals: string; branch: string | null; giv: number; first_d: string | null; last_d: string | null };
export type SellerUnmapped = { company_code: string; seller: string; branch: string | null; giv: number; first_d: string; last_d: string; principals: string | null; can_add: boolean };
export async function getSellerAuto(): Promise<{ recent: SellerAuto[]; pending: SellerUnmapped[] } | null> {
  try {
    const [recent, pending] = await Promise.all([
      rpc<SellerAuto>('seller_auto_recent', { p_limit: 30 }),
      rpc<SellerUnmapped>('seller_unmapped', { p_days: 45 }),
    ]);
    return {
      recent: recent.map((r) => ({ ...r, giv: Number(r.giv) })),
      pending: pending.map((r) => ({ ...r, giv: Number(r.giv) })),
    };
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}

// ── ปุ่ม "อัปเดตยอดขายตอนนี้" (supabase/manual_refresh.sql) · ยังไม่ได้รัน SQL → null ──
export type ManualRefresh = { status: 'idle' | 'queued' | 'running' | 'done' | 'failed'; requested_at: string | null; started_at: string | null; finished_at: string | null; message: string | null };
export async function getManualRefresh(): Promise<ManualRefresh | null> {
  try {
    return (await rpc<ManualRefresh>('manual_refresh_status', {}))[0] ?? null;
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}
export async function requestManualRefresh(): Promise<'queued' | 'busy'> {
  return rpcScalar<'queued' | 'busy'>('request_refresh', {});
}

export async function getBackfillStatus(): Promise<{ name: string; next_month: string }[] | null> {
  try {
    return await rpc<{ name: string; next_month: string }>('backfill_status', {});
  } catch (err) {
    if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return null;
    throw err;
  }
}

// เดือนที่มีข้อมูลจริง (เก่า → ใหม่) ไว้ทำตัวเลือก filter
// ตัดเดือนที่มีแค่เอกสารหลงมาไม่กี่ใบ (ยอด < 1% ของเดือนที่สูงสุด) เช่น 2025-01 ที่มี 587 บาท
export function getAvailableMonths(): Promise<string[]> {
  return cached('months', loadAvailableMonths);
}

async function loadAvailableMonths(): Promise<string[]> {
  // p_to = ต้นเดือนหน้า ไม่ต้องรอ getLatestDate ก่อน
  const now = new Date();
  const res = await rpcScalar<{ byMonth: { ym: string; giv: number }[] }>('dashboard_sales', {
    p_from: '2024-01-01',
    p_to: new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10),
  });
  const max = Math.max(...res.byMonth.map((m) => Math.abs(Number(m.giv))), 0);
  // เดือนปัจจุบัน (เวลาไทย) ต้องเลือกได้เสมอ แม้ต้นเดือนยอดยังน้อยกว่า 1% ของเดือนที่มากที่สุด
  const nowYM = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 7);
  return res.byMonth
    .filter((m) => m.ym === nowYM ? Number(m.giv) !== 0 : Math.abs(Number(m.giv)) >= max * 0.01)
    .map((m) => m.ym)
    .sort();
}

function buildBlock(rows: SellerRpcRow[], startDate: string, endDate: string): LG014SummaryBlock {
  // เอาเฉพาะเซลล์ที่นับยอด → ยอดรวมตรงกับรายงาน
  const bySeller: LG014SellerRow[] = rows
    .filter((r) => r.counted)
    .map((r) => ({
      Company: r.company_code,
      Princ: r.principal ?? (r.company_code === 'SDO' ? 'P&G' : ''),
      Seller: r.seller,
      GIV: Number(r.giv),
      NIV: Number(r.niv),
      totalDocs: 0,
      totalRows: 0,
    }));

  const group = <K extends 'Company' | 'Princ'>(key: K) => {
    const map = new Map<string, { GIV: number; NIV: number }>();
    for (const r of bySeller) {
      const cur = map.get(r[key]) ?? { GIV: 0, NIV: 0 };
      cur.GIV += r.GIV;
      cur.NIV += r.NIV;
      map.set(r[key], cur);
    }
    return Array.from(map, ([k, v]) => ({ [key]: k, ...v, totalDocs: 0, totalRows: 0 })) as
      (Record<K, string> & { GIV: number; NIV: number; totalDocs: number; totalRows: number })[];
  };

  return {
    summary: {
      totalGIV: bySeller.reduce((s, r) => s + r.GIV, 0),
      totalNIV: bySeller.reduce((s, r) => s + r.NIV, 0),
      totalDocs: 0,
      totalRows: 0,
    },
    bySeller,
    byCompany: group('Company'),
    byPrinc: group('Princ'),
    period: { startDate, endDate },
  };
}

// startDate / endDate รวมทั้งสองวัน (เหมือน API เดิม)
async function fetchBlock(startDate?: string, endDate?: string): Promise<LG014SummaryBlock> {
  const range = monthToRange(getCurrentYM());
  const from = startDate ?? range.startDate;
  const to = endDate ?? range.endDate;
  const rows = await cached(`seller|${from}|${to}`, () =>
    rpc<SellerRpcRow>('dashboard_sales_by_seller', { p_from: from, p_to: addDays(to, 1) })
  );
  return buildBlock(rows, from, to);
}

// ── getLG014Summary (trend months) ───────────────────────────────
export async function getLG014Summary({
  startDate,
  endDate,
}: {
  startDate?: string;
  endDate?: string;
}): Promise<LG014SummaryResponse> {
  return fetchBlock(startDate, endDate);
}

// ── getLG014SummaryBase (ช่วงที่เลือก เทียบช่วงเดียวกันของปีก่อน) ──
export async function getLG014SummaryBase({
  startDate,
  endDate,
  yearsBack = 1,
}: {
  startDate?: string;
  endDate?: string;
  yearsBack?: number;
}): Promise<LG014SummaryBaseResponse> {
  const current = await fetchBlock(startDate, endDate);
  const previous = await fetchBlock(
    shiftYears(current.period.startDate, yearsBack),
    shiftYears(current.period.endDate, yearsBack)
  );
  const nivDiff = current.summary.totalNIV - previous.summary.totalNIV;
  return {
    current,
    previous,
    growth: {
      nivDiff,
      nivGrowthPct: previous.summary.totalNIV
        ? Number(((nivDiff / Math.abs(previous.summary.totalNIV)) * 100).toFixed(2))
        : null,
    },
  };
}
