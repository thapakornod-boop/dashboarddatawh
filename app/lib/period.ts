// ตัวช่วยร่วมของหน้า dashboard ทุกหน้า: ชื่อเดือนไทย / ช่วงเดือนจาก URL / แถวทีมจากชีต BE
import { shiftYears } from '@/app/lib/api';
import type { TargetRow } from '@/app/lib/targets';
import type { BranchSellerRow } from '@/app/components/BranchView';

export const COMPANY_ORDER = ['SDO', 'PDC', 'DC'];
const THAI_MONTH_ABBR = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const YM_RE = /^\d{4}-\d{2}$/;

// "2026-10" → "2025-10"
export function shiftYM(ym: string, years: number): string {
  return shiftYears(`${ym}-01`, years).slice(0, 7);
}

export function monthAbbr(ym: string): string {
  const [, m] = ym.split('-').map(Number);
  return THAI_MONTH_ABBR[m - 1];
}

export function formatThaiMonth(ym: string): string {
  const [y] = ym.split('-').map(Number);
  return `${monthAbbr(ym)} ${y}`;
}

// "ต.ค. 2026" · "ก.ย. – พ.ย. 2026" (ปีเดียวกัน) · "ธ.ค. 2025 – ม.ค. 2026" (ข้ามปี)
// ใช้ขีด ไม่ใช้ลูกศร (ลูกศรอ่านเป็น "เทียบ" หรือ "เปลี่ยนเป็น" ได้)
export function formatRange(from: string, to: string): string {
  if (from === to) return formatThaiMonth(from);
  if (from.slice(0, 4) === to.slice(0, 4)) return `${monthAbbr(from)} – ${formatThaiMonth(to)}`;
  return `${formatThaiMonth(from)} – ${formatThaiMonth(to)}`;
}

// วันนี้ / เดือนนี้ ตามเวลาไทย
export function todayBangkok(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}
export function currentYMBangkok(): string {
  return todayBangkok().slice(0, 7);
}
export function prevYM(ym: string): string {
  const [y, m] = ym.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

// เดือนที่ "ยังไม่จบ" = เดือนของวันที่ข้อมูลล่าสุด และวันนั้นยังไม่ใช่วันสิ้นเดือน
export function isPartialMonth(ym: string, latestDate: string): boolean {
  if (ym !== latestDate.slice(0, 7)) return ym > latestDate.slice(0, 7);
  const [y, m, d] = latestDate.split('-').map(Number);
  return d < new Date(Date.UTC(y, m, 0)).getUTCDate();
}

// เดือนในช่วงที่จบแล้ว (ใช้เป็นตัวหารค่าเฉลี่ยต่อเดือน) — ถ้าทุกเดือนยังไม่จบ (เลือกเดือนปัจจุบันเดือนเดียว) คืนทั้งหมด
export function completeMonths(months: string[], latestDate: string): string[] {
  const done = months.filter((m) => !isPartialMonth(m, latestDate));
  return done.length ? done : months;
}

// ป้ายช่วงของยอด (แทนคำว่า MTD ที่ใช้ไม่ได้กับเดือนที่ปิดแล้ว / หลายเดือน)
//   เดือนปัจจุบัน → "1–2 ธ.ค. 2026" · เดือนที่จบแล้ว → "ทั้งเดือน พ.ย. 2026" · หลายเดือน → "ก.ย. – พ.ย. 2026" (+ " · ธ.ค. ถึงวันที่ 2")
export function periodLabel(fromYM: string, toYM: string, latestDate: string): string {
  const partial = isPartialMonth(toYM, latestDate) && toYM === latestDate.slice(0, 7);
  const day = Number(latestDate.slice(8, 10));
  if (fromYM === toYM) return partial ? `1–${day} ${formatThaiMonth(toYM)}` : `ทั้งเดือน ${formatThaiMonth(toYM)}`;
  return partial ? `${formatRange(fromYM, toYM)} · ${monthAbbr(toYM)} ถึงวันที่ ${day}` : formatRange(fromYM, toYM);
}

// ป้าย "พ.ย. ยังไม่ปิดยอด" ช่วงวันที่ 1–5 ของเดือน (ยอดเดือนก่อนยังขยับได้จนปิด month end ราววันที่ 4–5)
export const MONTH_CLOSE_DAY = 5;
export function openPrevMonth(): string | null {
  const t = todayBangkok();
  return Number(t.slice(8, 10)) <= MONTH_CLOSE_DAY ? prevYM(t.slice(0, 7)) : null;
}
export function monthCloseNote(): string | null {
  const ym = openPrevMonth();
  return ym ? `${monthAbbr(ym)} ยังไม่ปิดยอด (PDC / DC ปิดราววันที่ 4–5)` : null;
}

// "2026-10-29" → "29/10/2026"
export function formatDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  return `${d}/${m}/${y}`;
}

export function normalizeCompany(c: string) { return (c ?? '').trim().toUpperCase(); }

type SearchParams = { [key: string]: string | string[] | undefined };

// บริษัทจาก ?company= (ไม่ถูกต้อง = ทั้งหมด)
export function companyFromParams(params: SearchParams): string {
  const v = typeof params.company === 'string' ? params.company.toUpperCase() : 'all';
  return COMPANY_ORDER.includes(v) ? v : 'all';
}

// BE (Best Estimate) เป็นค่าคาดการณ์ของ "เดือนปัจจุบัน" เท่านั้น → แสดงเฉพาะตอนเลือกเดือนปัจจุบันเดือนเดียว
// เลือกเดือนย้อนหลัง (กี่เดือนก็ตาม) หรือช่วงหลายเดือน → ซ่อน BE ทุกหน้า
export function showBeFor(fromYM: string, toYM: string, latestDate: string) {
  return !!fromYM && fromYM === toYM && toYM === latestDate.slice(0, 7);
}

// ช่วงเดือนจาก ?from=&to= (ค่าเริ่มต้น = เดือนล่าสุดที่มีข้อมูล ถ้าเลือกกลับด้านก็สลับให้)
// ทุกหน้าใช้ชื่อพารามิเตอร์เดียวกัน → เปลี่ยนหน้าผ่านเมนูแล้วช่วงเดือนตามไปด้วย
//   รับทั้ง YYYY-MM และ YYYY-MM-DD (ลิงก์จากหน้า STANGS) และบีบให้อยู่ในเดือนที่มีข้อมูล
export function rangeFromParams(params: SearchParams, months: string[], latestDate: string) {
  const latestMonth = months[months.length - 1] ?? latestDate.slice(0, 7);
  const first = months[0] ?? latestMonth;
  const pick = (k: string) => {
    const raw = typeof params[k] === 'string' ? (params[k] as string).slice(0, 7) : '';
    if (!YM_RE.test(raw)) return latestMonth;
    return raw > latestMonth ? latestMonth : raw < first ? first : raw;
  };
  let fromYM = pick('from');
  let toYM = pick('to');
  if (fromYM > toYM) [fromYM, toYM] = [toYM, fromYM];
  return { fromYM, toYM };
}

// ยอดขายรายทีม: ค่าเริ่มต้นใช้ทุกอย่างตามชีต รวม GIV / NIV ด้วย (สลับ GIV เป็น "ระบบ" ได้ในหน้า — ดู lib/teamData.ts)
// (SDO ในชีตรวมยอดเป็นรหัสเขต เช่น 501AD01 ส่วนในระบบแยกเป็นรหัส PS / MS ย่อย จึงจับคู่รายรหัสไม่ได้ — ยอดรวมบริษัทยังใกล้เคียงกัน)
// ข้อมูลทีมใช้แถวของเดือนล่าสุดในช่วง
// แถวในชีตที่ไม่ใช่เซลล์ แต่เป็นร้าน (Key account) → GIV / NIV ดึงจากยอดของรหัสร้านในระบบแทนยอดในชีต
// แสดงยอดอย่างเดียว GIV / NIV ไม่รวมใน total และไม่หักออกจากเซลล์ที่ดูแลร้าน (ตามที่ผู้ใช้ขอ)
// ส่วน Target / BE ของแถวร้านยังบวกเข้า total (รอฝ่ายขายยืนยันว่า Target ของเซลล์รวมร้านนี้แล้วหรือยัง) และไม่นับเป็น "คน"
// sellers = รหัสในคอลัมน์ "รหัสพนักงานขาย" ของชีตที่หมายถึงร้านนี้ (เดิม SS ตอนนี้ชีตใส่รหัสร้านเลย) · princ เทียบแบบไม่สนตัวพิมพ์
export const STORE_ROWS: { sellers: string[]; princ: string; key: string; label: string }[] = [
  { sellers: ['SS', 'Dum-R006261B1'], princ: 'DUM', key: 'DC|Dum-R006261B1', label: 'ร้านตั้งงี่สุน' }, // ยอดลงชื่อเซลล์ RC2
];

export function isStoreRowOf(s: (typeof STORE_ROWS)[number], r: { princ: string; seller: string }) {
  return r.princ.trim().toUpperCase() === s.princ.toUpperCase()
    && s.sellers.some((x) => x.toLowerCase() === r.seller.trim().toLowerCase());
}

// 1 แถว = บริษัท | รหัสเซลล์ | Princ (เซลล์ที่มีหลาย Princ เช่น KCR001 = KHA / AST / ULT / PRA ได้แถวละ Princ
// ยอดรวมเท่าเดิม แต่กรอง Princ แล้วยอดอยู่ใต้ Princ ที่ถูกต้อง)
// หลายเดือน → บวกทุกเดือน · โครงทีม (SM / Sup / ชื่อ) ใช้ของเดือนล่าสุดของเซลล์คนนั้น · Channel ถูกทำให้เป็นชื่อเดียวกันตอนอ่านชีตแล้ว (PS → Presale)
export function buildBranchRows(targets: TargetRow[]): BranchSellerRow[] {
  const map = new Map<string, BranchSellerRow & { ym: string }>();
  const latestOfSeller = new Map<string, TargetRow>();
  for (const t of targets) {
    const sk = `${t.company}|${t.seller.toUpperCase()}`;
    const cur = latestOfSeller.get(sk);
    if (!cur || t.ym > cur.ym || (t.ym === cur.ym && t.order < cur.order)) latestOfSeller.set(sk, t);

    const key = `${sk}|${t.principal.trim().toUpperCase()}`;
    const row = map.get(key);
    const blank = !!t.sheetGivBlank;
    if (!row) {
      map.set(key, {
        ym: t.ym, company: t.company, sm: t.sm, sup: t.sup, princ: t.principal, branch: t.branch,
        channel: t.channel, seller: t.seller, name: t.name, order: t.order,
        target: t.target, be: t.be, giv: t.sheetGiv, niv: t.sheetNiv, givBlank: blank,
      });
    } else {
      row.target += t.target;
      row.be += t.be;
      row.giv += t.sheetGiv;
      row.niv += t.sheetNiv;
      if (t.ym > row.ym) {
        Object.assign(row, { ym: t.ym, sm: t.sm, sup: t.sup, branch: t.branch, channel: t.channel, name: t.name, order: t.order, givBlank: blank });
      }
    }
  }
  // Princ ที่มีแค่เดือนเก่า → ย้ายไปอยู่ทีมเดียวกับเดือนล่าสุดของเซลล์ และเรียงต่อท้ายแถวของเซลล์คนนั้น
  for (const row of map.values()) {
    const latest = latestOfSeller.get(`${row.company}|${row.seller.toUpperCase()}`);
    if (latest && latest.ym > row.ym) {
      Object.assign(row, { sm: latest.sm, sup: latest.sup, name: latest.name || row.name, order: latest.order + 0.5 });
    }
  }
  return Array.from(map.values());
}
