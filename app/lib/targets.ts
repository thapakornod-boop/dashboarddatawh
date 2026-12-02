// Target / BE รายเซลล์รายเดือน อ่านจาก Google Sheet (BEST - Estimate)
// (port มาจากโปรเจ็ค dashboardsale: lib/targets.ts)
//   - tab "Estimate" = เดือนปัจจุบัน
//   - tab "YYYY-MM"  = เดือนก่อน ๆ เช่น 2026-03
// เดือนของแต่ละ tab ดูจากหัวคอลัมน์ "Target Oct ‘26" / "Target Dec 2026" เสมอ
// (ถ้าขอ tab ที่ไม่มี Google จะส่ง tab แรกมาแทน จึงต้องเช็คเดือนจากหัวคอลัมน์)
// อ่านแบบทนชีตเปลี่ยนรูปแบบ: หาหัวคอลัมน์แบบไม่สนตัวพิมพ์ / ช่องว่าง · ค่า #N/A #REF! ไม่กลายเป็น 0 เงียบ ๆ
// tab ใดอ่านไม่สำเร็จ → ใช้ข้อมูลที่อ่านได้ครั้งก่อนของ tab นั้น + คำเตือน (หน้าไม่ล้มทั้งหน้า)
import { rpc, selectTable } from '@/app/lib/api';
import { normalizeChannel } from '@/app/lib/sellerType';
import { formatThaiMonth, isStoreRowOf, STORE_ROWS } from '@/app/lib/period';

export type TargetRow = {
  ym: string;
  company: string;
  seller: string;
  principal: string;
  target: number;
  be: number;
  // แถวร้าน (เช่น ตั้งงี่สุน): เป้าอยู่ในเป้าของเซลล์ที่ดูแลร้านแล้ว (ฝ่ายขายยืนยัน) → target / be = 0 กันนับซ้ำทุกหน้า
  //   ค่าจริงในชีตเก็บไว้ที่ storeTarget / storeBe สำหรับแสดงในแถวร้าน
  storeTarget?: number;
  storeBe?: number;
  // ข้อมูลโครงสร้างทีมจากชีต (ใช้หน้า "ยอดขายรายทีม")
  sm: string;
  sup: string;
  branch: string;
  channel: string; // ชื่อเดียวกันทั้งชีตแล้ว (PS → Presale) ดู normalizeChannel
  name: string;
  order: number; // ลำดับแถวในชีต — แสดงเรียงแบบเดียวกับชีต
  // ยอด GIV / NIV ตามชีต (ยอด SDO ในชีตรวมเป็นรหัสเขต เช่น 501AD01 จึงจับคู่รหัสกับระบบไม่ได้ — ใช้กับหน้ารายทีมเท่านั้น)
  sheetGiv: number;
  sheetNiv: number;
  sheetGivBlank?: boolean; // ช่อง GIV ในชีตว่าง (ไม่ใช่ 0) — ไว้เตือนในหน้ารายทีม
};

// เรื่องที่ตรวจเจอตอนอ่านชีต — แสดงบนหน้ายอดขายรายทีม (ym = เดือนที่เกี่ยว ไม่ระบุ = ทุกเดือน)
export type SheetWarning = { level: 'warn' | 'bad'; tab: string; ym?: string; text: string };

// อ่านใหม่ทุก 5 นาที แก้ในชีตแล้วไม่เกิน 5 นาทีหน้าเว็บจะเห็น
const CACHE_MS = 5 * 60 * 1000;
const RETRY_MS = 30 * 1000;
const TAB_TIMEOUT_MS = 20 * 1000;

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

type MonthMeta = { tab: string; updatedAt: string };
type SheetData = {
  byMonth: Map<string, TargetRow[]>;
  meta: Map<string, MonthMeta>;
  warnings: SheetWarning[];
  estimateUpdatedAt: string;
};

let cache: { at: number; data: SheetData } | null = null;
// ชุดล่าสุดที่อ่านได้ปกติ — ถ้ารอบไหนอ่านชีตได้ไม่ครบ (ชีตกำลังคำนวณสูตร / Google ตอบผิด) ใช้ชุดนี้แทน
let lastGood: SheetData | null = null;
// ผลอ่านล่าสุดที่ใช้ได้ของแต่ละ tab — tab ไหนอ่านพลาดรอบนี้ใช้ของเดิม
const lastGoodTabs = new Map<string, ParsedTab>();
const sumTarget = (rows: TargetRow[] | undefined) => (rows ?? []).reduce((s, r) => s + r.target, 0);
let loading: Promise<SheetData> | null = null;

export function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (ch !== '\r') field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// ตัวเลขจากชีต: "1,234,567" · "(1,234)" · "1,234-" · "−1,234" (ลบแบบ unicode) · "-" (= 0) · "" (ว่าง)
// "#N/A" / "#REF!" / ข้อความอื่น → 0 แต่บอกว่าผิดพลาด (ไว้เตือน ไม่ให้เป็น 0 เงียบ ๆ)
type Num = { n: number; blank: boolean; error: string | null };
export function parseSheetNumber(s: string | undefined): Num {
  const raw = (s ?? '').trim();
  let t = raw.replace(/[\s ฿,]/g, '').replace(/[−‒–—﹣－]/g, '-');
  if (!t) return { n: 0, blank: true, error: null };
  if (t.startsWith('#')) return { n: 0, blank: false, error: t.toUpperCase() };
  if (/^-+$/.test(t)) return { n: 0, blank: false, error: null };
  let neg = false;
  if (/^\(.*\)$/.test(t)) { neg = true; t = t.slice(1, -1); }
  if (t.endsWith('-')) { neg = !neg; t = t.slice(0, -1); }
  if (t.startsWith('-')) { neg = !neg; t = t.slice(1); }
  const n = Number(t);
  if (!t || !Number.isFinite(n)) return { n: 0, blank: false, error: raw };
  return { n: neg ? -n : n, blank: false, error: null };
}

// เวลาอัปเดตในชีต → "D/M/YYYY HH:MM" แบบเดียวกับส่วนอื่นของเว็บ
//   ชีตเก็บแบบอเมริกัน เดือน/วัน/ปี เช่น "11/7/2026 8:29:00" = 7 พ.ย. · ถ้าตัวแรกเกิน 12 แปลว่าเป็น วัน/เดือน อยู่แล้ว
//   รับ "2026-11-07 08:29" ได้ด้วย · ปี พ.ศ. → ค.ศ.
export function formatSheetTime(raw: string): string {
  const t = (raw ?? '').trim();
  if (!t) return '';
  let y: number; let mo: number; let d: number; let hh: number | null = null; let mm = '';
  const iso = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  const us = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?)?/);
  if (iso) {
    [y, mo, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (iso[4]) { hh = Number(iso[4]); mm = iso[5]; }
  } else if (us) {
    const a = Number(us[1]);
    const b = Number(us[2]);
    y = Number(us[3]);
    if (a > 12) { d = a; mo = b; } else { mo = a; d = b; }
    if (us[4]) {
      hh = Number(us[4]);
      mm = us[5];
      const ap = us[6]?.toUpperCase();
      if (ap === 'PM' && hh < 12) hh += 12;
      if (ap === 'AM' && hh === 12) hh = 0;
    }
  } else return t;
  if (y > 2400) y -= 543;
  return `${d}/${mo}/${y}${hh !== null ? ` ${String(hh).padStart(2, '0')}:${mm}` : ''}`;
}

type SheetRow = {
  seller: string; principal: string; branch: string; target: number; be: number;
  sm: string; sup: string; channel: string; name: string; sheetGiv: number; sheetNiv: number; givBlank: boolean;
};
type ParsedTab = { tab: string; ym: string; rows: SheetRow[]; updatedAt: string; warnings: SheetWarning[] };
type TabFetch = { tab: string; parsed: ParsedTab | null; problem: string | null };

// ชื่อ tab → รหัส tab (gid) จากหน้า htmlview ของชีต (ไว้ใช้ export CSV ซึ่งต้องใช้ gid)
export async function sheetTabGids(sheetId: string): Promise<Map<string, string>> {
  const res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`, { cache: 'no-store' });
  if (!res.ok) return new Map();
  const html = await res.text();
  return new Map([...html.matchAll(/\{name:\s*"([^"]+)"[^}]*gid:\s*"?(\d+)/g)].map((m) => [m[1], m[2]]));
}

// URL อ่าน tab เป็น CSV — ใช้ export (ได้ทุกแถว แม้มีคนเปิด filter ค้างไว้ในชีต)
// ไม่รู้ gid → ถอยไปใช้ gviz ตามชื่อ tab (gviz ซ่อนแถวที่ถูก filter)
export function sheetCsvUrl(sheetId: string, tab: string, gids: Map<string, string>) {
  const gid = gids.get(tab);
  return gid
    ? `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`
    : `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`;
}

// หัวคอลัมน์: ไม่สนตัวพิมพ์ / ช่องว่างซ้ำ / ช่องว่างหัวท้าย
const norm = (h: string) => (h ?? '').replace(/[\s ]+/g, ' ').trim().toLowerCase();
const COLS = {
  target: (h: string) => /^target\b/.test(h),
  seller: (h: string) => /^รหัส ?(พนักงาน|เซลล์)/.test(h) || /^(seller|sales) ?(code|id)$/.test(h),
  princ: (h: string) => /^princ(ipal)?\.?$/.test(h),
  branch: (h: string) => /^(branch|สาขา)$/.test(h),
  be: (h: string) => (/^be\b/.test(h) || /^best ?estimate/.test(h)) && !/%|vs|เทียบ/.test(h), // "BE" / "BE Dec" / "BE Dec '26" แต่ไม่ใช่ "% BE vs Target"
  sup: (h: string) => /^sup(ervisor)?\.?$/.test(h),
  channel: (h: string) => /^(channel|ช่องทาง)/.test(h),
  name: (h: string) => /^ชื่อ ?(พนักงาน|เซลล์)/.test(h) || /^(seller |sales )?name$/.test(h),
  giv: (h: string) => /^(ยอดขาย ?)?giv\b/.test(h),
  niv: (h: string) => /^(ยอดขาย ?)?niv\b/.test(h),
  updated: (h: string) => /^เวลา ?(อัพเดท|อัปเดต|อัพเดต|อัปเดท)/.test(h) || /^(last )?updated?\b/.test(h),
  sm: (h: string) => h === 'sm',
};

// "Target Oct ‘26" / "Target Dec 2026" / "Target December '26" / "Target 2026-12" → "2026-12"
function monthFromHeader(h: string): string | null {
  const num = h.match(/target\W*(\d{4})[-/.](\d{1,2})\b/i);
  if (num) {
    const mo = Number(num[2]);
    return mo >= 1 && mo <= 12 ? `${num[1]}-${String(mo).padStart(2, '0')}` : null;
  }
  const m = h.match(/target\W*([a-z]{3})[a-z]*\.?\D*?(\d{4}|\d{2})(?!\d)/i);
  const mi = m ? MONTHS.indexOf(m[1].toLowerCase()) : -1;
  if (!m || mi < 0) return null;
  let y = Number(m[2]);
  if (m[2].length === 2) y += 2000;
  if (y > 2400) y -= 543;
  if (y < 2000 || y > 2100) return null;
  return `${y}-${String(mi + 1).padStart(2, '0')}`;
}

const tabLabel = (tab: string, ym?: string) => `แท็บ ${tab}${ym ? ` (${formatThaiMonth(ym)})` : ''}`;

function parseTab(tab: string, text: string): TabFetch {
  if (/^\s*</.test(text)) return { tab, parsed: null, problem: 'Google ส่งหน้าเว็บมาแทนข้อมูล (สิทธิ์แชร์ชีตอาจถูกเปลี่ยน)' };
  const all = parseCsv(text);
  // หัวตารางปกติอยู่แถวแรก — เผื่อมีคนแทรกแถวหัวเรื่องด้านบน หาใน 5 แถวแรก
  const hi = all.slice(0, 5).findIndex((r) => r.some((h) => COLS.target(norm(h))) && r.some((h) => COLS.seller(norm(h))));
  if (hi < 0) {
    const hasTarget = all.slice(0, 5).some((r) => r.some((h) => COLS.target(norm(h))));
    return { tab, parsed: null, problem: hasTarget ? 'หาคอลัมน์ รหัสพนักงานขาย ไม่เจอ' : 'หาคอลัมน์ Target ไม่เจอ' };
  }
  const header = all[hi].map(norm);
  const body = all.slice(hi + 1);
  const col = (test: (h: string) => boolean) => header.findIndex(test);
  const iTarget = col(COLS.target);
  const iSeller = col(COLS.seller);
  const iPrinc = col(COLS.princ);
  const iBranch = col(COLS.branch);
  const iBe = col(COLS.be);
  const iSup = col(COLS.sup);
  const iChannel = col(COLS.channel);
  const iName = col(COLS.name);
  const iGiv = col(COLS.giv);
  const iNiv = col(COLS.niv);
  const iUpdated = col(COLS.updated);
  // หัวคอลัมน์ SM ในชีตบางครั้งเพี้ยน (เช่นเหลือ "ำ") — ไม่เจอก็ใช้คอลัมน์แรก
  const iSm = Math.max(col(COLS.sm), 0);
  if (iPrinc < 0) return { tab, parsed: null, problem: 'หาคอลัมน์ Princ ไม่เจอ' };

  const ym = monthFromHeader(all[hi][iTarget]);
  if (!ym) return { tab, parsed: null, problem: `อ่านเดือนจากหัวคอลัมน์ "${all[hi][iTarget].trim()}" ไม่ได้` };

  const at = (r: string[], i: number) => (i >= 0 ? (r[i] ?? '').replace(/\s+/g, ' ').trim() : '');
  const errors: Record<'Target' | 'BE' | 'GIV' | 'NIV', string[]> = { Target: [], BE: [], GIV: [], NIV: [] };
  const num = (r: string[], i: number, key: keyof typeof errors, seller: string) => {
    if (i < 0) return { n: 0, blank: true };
    const v = parseSheetNumber(r[i]);
    if (v.error) errors[key].push(`${seller} (${v.error})`);
    return v;
  };

  // เอาเฉพาะแถวที่มีรหัสเซลล์ (แถว total ไม่มีรหัส)
  const rows: SheetRow[] = body
    .filter((r) => at(r, iSeller) && at(r, iPrinc) && !/^(grand ?total|total|รวม)/i.test(at(r, iSeller)))
    .map((r) => {
      const seller = at(r, iSeller);
      const giv = num(r, iGiv, 'GIV', seller);
      return {
        seller,
        principal: at(r, iPrinc),
        branch: at(r, iBranch),
        target: num(r, iTarget, 'Target', seller).n,
        be: num(r, iBe, 'BE', seller).n,
        sm: at(r, iSm),
        sup: at(r, iSup),
        channel: normalizeChannel(at(r, iChannel)),
        name: at(r, iName),
        sheetGiv: giv.n,
        sheetNiv: num(r, iNiv, 'NIV', seller).n,
        givBlank: giv.blank,
      };
    });

  const warnings: SheetWarning[] = [];
  const where = tabLabel(tab, ym);
  if (iBe < 0) warnings.push({ level: 'warn', tab, ym, text: `${where}: หาคอลัมน์ BE ไม่เจอ — BE เป็น "–"` });
  if (iGiv < 0) warnings.push({ level: 'bad', tab, ym, text: `${where}: หาคอลัมน์ ยอดขาย GIV ไม่เจอ — ตารางทีม (GIV จากชีต) จะเป็น 0 ทุกคน` });
  else if (rows.length && rows.every((r) => r.givBlank)) {
    warnings.push({ level: 'bad', tab, ym, text: `${where}: ช่อง GIV ว่างทั้งแท็บ — ตารางทีม (GIV จากชีต) จะเป็น 0 ทุกคน` });
  }
  if (iNiv < 0) warnings.push({ level: 'warn', tab, ym, text: `${where}: หาคอลัมน์ ยอดขาย NIV ไม่เจอ — NIV เป็น 0` });
  for (const [k, list] of Object.entries(errors)) {
    if (!list.length) continue;
    warnings.push({
      level: k === 'Target' || k === 'GIV' ? 'bad' : 'warn', tab, ym,
      text: `${where}: ช่อง ${k} มีค่าที่ไม่ใช่ตัวเลข ${list.length} แถว นับเป็น 0 — ${list.slice(0, 6).join(', ')}${list.length > 6 ? ' …' : ''}`,
    });
  }
  // เวลาอัปเดตข้อมูลของชีต อยู่แถวแรก ๆ ของคอลัมน์ "เวลาอัพเดท" เช่น "10/30/2026 8:20:00"
  const rawTime = iUpdated >= 0 ? body.slice(0, 5).map((r) => at(r, iUpdated)).find(Boolean) ?? '' : '';
  return { tab, parsed: { tab, ym, rows, updatedAt: formatSheetTime(rawTime), warnings }, problem: null };
}

async function fetchTab(sheetId: string, tab: string, gids: Map<string, string>): Promise<TabFetch> {
  // รู้รายชื่อ tab แล้วแต่ไม่มี tab นี้ → ข้าม (ไม่ต้องยิง Google)
  if (gids.size && !gids.has(tab)) return { tab, parsed: null, problem: null };
  try {
    const res = await fetch(sheetCsvUrl(sheetId, tab, gids), { cache: 'no-store', signal: AbortSignal.timeout(TAB_TIMEOUT_MS) });
    if (!res.ok) return { tab, parsed: null, problem: `Google ตอบ HTTP ${res.status}` };
    return parseTab(tab, await res.text());
  } catch (err) {
    const slow = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
    return { tab, parsed: null, problem: slow ? 'Google ตอบช้าเกินไป' : 'ติดต่อ Google ไม่ได้' };
  }
}

// บริษัทของเซลล์ (ชีตไม่มีคอลัมน์บริษัท)
//   1. P&G → SDO
//   2. seller_principal ระบุบริษัทไว้ (เช่น RCR001 / KCR001)
//   3. บริษัทที่เซลล์คนนั้นมียอดขายมากที่สุดใน 12 เดือนล่าสุด
//   4. ยังไม่มียอดเลย → บริษัทส่วนใหญ่ของ Branch + Principal เดียวกัน
async function companyResolver() {
  const to = new Date();
  const from = new Date(Date.UTC(to.getUTCFullYear() - 1, to.getUTCMonth(), 1));
  const [sales, mapping] = await Promise.all([
    rpc<{ company_code: string; seller: string; giv: number | string }>('dashboard_sales_by_seller', {
      p_from: from.toISOString().slice(0, 10),
      p_to: new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 1)).toISOString().slice(0, 10),
    }),
    selectTable<{ seller: string; principal: string; company_code: string }>(
      'seller_principal?select=seller,principal,company_code&company_code=not.is.null'
    ),
  ]);

  const fixed = new Map(mapping.map((r) => [`${r.seller}|${r.principal}`, r.company_code]));
  const bySales = new Map<string, { company: string; giv: number }>();
  for (const r of sales) {
    if (r.company_code === 'SDO') continue;
    const giv = Math.abs(Number(r.giv));
    const cur = bySales.get(r.seller);
    if (!cur || cur.giv < giv) bySales.set(r.seller, { company: r.company_code, giv });
  }

  return (rows: SheetRow[]) => {
    const known = rows.map((r) =>
      r.principal.toUpperCase() === 'P&G'
        ? 'SDO'
        : fixed.get(`${r.seller}|${r.principal}`) ?? bySales.get(r.seller)?.company ?? null
    );
    const votes = new Map<string, Map<string, number>>();
    rows.forEach((r, i) => {
      if (!known[i]) return;
      const k = `${r.branch}|${r.principal}`;
      const v = votes.get(k) ?? new Map<string, number>();
      v.set(known[i]!, (v.get(known[i]!) ?? 0) + 1);
      votes.set(k, v);
    });
    const majority = (k: string) =>
      [...(votes.get(k)?.entries() ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0];
    return rows.map((r, i) => known[i] ?? majority(`${r.branch}|${r.principal}`) ?? 'PDC');
  };
}

async function loadAll(): Promise<{ data: SheetData; degraded: boolean }> {
  const sheetId = process.env.TARGET_SHEET_ID;
  if (!sheetId) throw new Error('ยังไม่ได้ตั้งค่า TARGET_SHEET_ID ใน .env.local');

  // Estimate = เดือนปัจจุบัน แล้วไล่ tab ย้อนหลัง 24 เดือน
  const now = new Date();
  const tabs = ['Estimate'];
  for (let i = 0; i < 24; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    tabs.push(d.toISOString().slice(0, 7));
  }
  const gids = await sheetTabGids(sheetId).catch(() => new Map<string, string>());
  const [resolve, ...fetched] = await Promise.all([
    companyResolver(),
    ...tabs.map((t) => fetchTab(sheetId, t, gids)),
  ]);

  const warnings: SheetWarning[] = [];
  let degraded = false;
  if (!gids.size) {
    warnings.push({ level: 'warn', tab: '', text: 'อ่านรายชื่อแท็บของชีตไม่ได้ — ใช้วิธีอ่านสำรอง ถ้ามีคนกรองแถวค้างไว้ในชีต แถวที่ถูกซ่อนจะไม่ถูกนับ' });
  }
  const byMonth = new Map<string, TargetRow[]>();
  const meta = new Map<string, MonthMeta>();
  let estimateUpdatedAt = '';
  fetched.forEach((f) => {
    const tab = f.tab;
    let parsed = f.parsed;
    // tab YYYY-MM ต้องเป็นเดือนเดียวกับหัวคอลัมน์ (กัน Google ส่ง tab แรกมาแทน)
    if (parsed && tab !== 'Estimate' && tab !== parsed.ym) return;
    // เก็บไว้ใช้ตอนรอบหน้าอ่านพลาด — เฉพาะผลที่มี Target จริง (ไม่เก็บตอนชีตกำลังคำนวณสูตร Target เป็น 0 ทั้งแท็บ)
    if (parsed?.rows.some((r) => r.target)) lastGoodTabs.set(tab, parsed);
    else if (f.problem) {
      // tab นี้อ่านพลาด: เคยอ่านได้ → ใช้ของเดิม · tab ที่รู้ว่ามีอยู่จริง → เตือน · ไม่รู้ว่ามี tab นี้ไหม (อ่านรายชื่อ tab ไม่ได้) → ข้าม
      const prev = lastGoodTabs.get(tab);
      const ymOfTab = /^\d{4}-\d{2}$/.test(tab) ? tab : prev?.ym;
      if (prev) {
        degraded = true;
        parsed = prev;
        warnings.push({
          level: 'warn', tab, ym: prev.ym,
          text: `${tabLabel(tab, prev.ym)}: อ่านรอบนี้ไม่สำเร็จ (${f.problem}) — ใช้ข้อมูลที่อ่านได้ครั้งก่อน${prev.updatedAt ? ` (ชีตอัปเดต ${prev.updatedAt})` : ''}`,
        });
      } else if (tab === 'Estimate' || gids.has(tab)) {
        degraded = true;
        warnings.push({
          level: 'bad', tab, ym: ymOfTab,
          text: `${tabLabel(tab, ymOfTab)}: อ่านไม่สำเร็จ (${f.problem}) — ${tab === 'Estimate' ? 'เดือนปัจจุบัน' : 'เดือนนี้'}ยังไม่มี Target / BE`,
        });
      }
    }
    if (!parsed) return;
    // Estimate มาก่อนเสมอ ถ้ามี tab เดือนเดียวกันอีกให้ใช้ Estimate
    if (byMonth.has(parsed.ym)) return;
    const companies = resolve(parsed.rows);
    const ym = parsed.ym;
    byMonth.set(
      ym,
      parsed.rows.map((r, j) => ({
        ym,
        company: companies[j],
        seller: r.seller,
        principal: r.principal,
        target: r.target,
        be: r.be,
        sm: r.sm,
        sup: r.sup,
        branch: r.branch,
        channel: r.channel,
        name: r.name,
        order: j,
        sheetGiv: r.sheetGiv,
        sheetNiv: r.sheetNiv,
        sheetGivBlank: r.givBlank,
      }))
    );
    meta.set(ym, { tab, updatedAt: parsed.updatedAt });
    warnings.push(...parsed.warnings);
    if (tab === 'Estimate') estimateUpdatedAt = parsed.updatedAt;
  });

  // เดือนที่เคยมี Target แต่รอบนี้หายไป หรือ Target รวมเป็น 0 → ใช้ข้อมูลชุดก่อน แล้วลองอ่านใหม่ใน 30 วินาที
  for (const [ym, rows] of lastGood?.byMonth ?? []) {
    if (sumTarget(rows) > 0 && sumTarget(byMonth.get(ym)) === 0) {
      byMonth.set(ym, rows);
      const m = lastGood?.meta.get(ym);
      if (m) meta.set(ym, m);
      degraded = true;
      warnings.push({
        level: 'warn', tab: m?.tab ?? ym, ym,
        text: `${formatThaiMonth(ym)}: ชีตรอบนี้ไม่มี Target ของเดือนนี้ (แท็บหาย หรือ Target เป็น 0) — ใช้ข้อมูลที่อ่านได้ครั้งก่อน${m?.updatedAt ? ` (ชีตอัปเดต ${m.updatedAt})` : ''} · ถ้าย้ายแท็บ Estimate ไปเดือนใหม่แล้ว ให้สร้างแท็บ ${ym} เก็บเดือนนี้ไว้`,
      });
    }
  }
  return { data: { byMonth, meta, warnings, estimateUpdatedAt }, degraded };
}

async function allTargets(): Promise<SheetData> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.data;
  loading ??= loadAll()
    .then(({ data, degraded }) => {
      if (!degraded) lastGood = data;
      cache = { at: degraded ? Date.now() - CACHE_MS + RETRY_MS : Date.now(), data };
      return data;
    })
    .finally(() => {
      loading = null;
    });
  return loading;
}

// หน้าสถานะระบบ: อ่านชีตล่าสุดเมื่อไร / มีเดือนไหนบ้าง / เวลาอัปเดตใน tab Estimate
export async function targetsInfo() {
  const data = await allTargets();
  return {
    loadedAt: cache?.at ?? Date.now(),
    months: [...data.byMonth.keys()].sort(),
    rows: [...data.byMonth.values()].reduce((n, r) => n + r.length, 0),
    updatedAt: data.estimateUpdatedAt,
    warnings: data.warnings,
  };
}

// เดือนที่ชีตมี Target (เก่า → ใหม่) — หน้ารายทีมใช้เลือกเดือนเริ่มต้น
export async function sheetMonths(): Promise<string[]> {
  return [...(await allTargets()).byMonth.keys()].sort();
}

// ปุ่ม "ดึงข้อมูลล่าสุด": ลืม cache → ครั้งถัดไปอ่านชีตใหม่ทันที
export function clearTargetsCache() {
  cache = null;
}

// เริ่มโหลดชีตล่วงหน้า (ชีต ~1 วินาที) ระหว่างรอข้อมูลอื่น — getTargets จะใช้ Promise เดียวกัน
export function preloadTargets() {
  allTargets().catch(() => {}); // error จะไปโผล่ตอนเรียก getTargets
}

// Target / BE รายเซลล์ ของเดือนในช่วง fromYm ถึง toYm (รวมทั้งสองเดือน)
// พร้อมรายชื่อเดือนในช่วงที่มี Target ในชีต (ไว้บอกผู้ใช้ว่าเดือนไหนไม่มี)
//   updatedAt      = เวลาอัปเดตของ tab เดือนล่าสุดในช่วง (เดือนย้อนหลังใช้เวลาของ tab นั้นเอง ไม่ใช่เวลาของ Estimate)
//   updatedByMonth = เวลาอัปเดตแยกรายเดือน · warnings = เรื่องที่ตรวจเจอในชีตของเดือนในช่วง · sheetMonths = ทุกเดือนที่ชีตมี
export async function getTargets(
  fromYm: string,
  toYm: string
): Promise<{
  rows: TargetRow[]; months: string[]; updatedAt: string;
  updatedByMonth: Record<string, string>; warnings: SheetWarning[]; sheetMonths: string[];
}> {
  const data = await allTargets();
  const inRange = [...data.byMonth.entries()].filter(([ym]) => ym >= fromYm && ym <= toYm);
  const months = inRange.map(([ym]) => ym).sort();
  const updatedByMonth = Object.fromEntries(months.map((ym) => [ym, data.meta.get(ym)?.updatedAt ?? '']));
  return {
    rows: inRange.flatMap(([, rows]) => rows).map((r) => (
      STORE_ROWS.some((s) => isStoreRowOf(s, { princ: r.principal, seller: r.seller }))
        ? { ...r, target: 0, be: 0, storeTarget: r.target, storeBe: r.be }
        : r
    )),
    months,
    updatedAt: months.length ? updatedByMonth[months[months.length - 1]] : '',
    updatedByMonth,
    warnings: data.warnings.filter((w) => !w.ym || (w.ym >= fromYm && w.ym <= toYm)),
    sheetMonths: [...data.byMonth.keys()].sort(),
  };
}
