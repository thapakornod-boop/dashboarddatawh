// หน้ายอดขายรายทีม: ยอดระบบรายแถว (สลับ "GIV จาก: ระบบ") · กระทบยอดชีต กับ ระบบ · ตรวจสุขภาพชีต BEST
// ใช้ได้ทั้งฝั่ง server และ client (ไม่มีการเรียกข้อมูลในไฟล์นี้)
import type { BranchPrincRow } from '@/app/lib/api';
import type { TargetRow } from '@/app/lib/targets';
import type { BranchSellerRow } from '@/app/components/BranchView';

// ── ตัวกรองตารางทีมใน URL (ส่งลิงก์ให้คนอื่นเปิดเห็นตัวกรองเดียวกันได้) ──
export type GivSource = 'sheet' | 'system';
export type TeamFilters = { co: string; sm: string; sup: string; princ: string; behind: boolean; src: GivSource };
export const TEAM_PARAMS = { co: 'tco', sm: 'sm', sup: 'sup', princ: 'princ', behind: 'behind', src: 'giv' } as const;

type SearchParams = { [key: string]: string | string[] | undefined };
export function teamFiltersFromParams(params: SearchParams): TeamFilters {
  const s = (k: string) => (typeof params[k] === 'string' ? (params[k] as string).trim() : '');
  return {
    co: s(TEAM_PARAMS.co).toUpperCase(),
    sm: s(TEAM_PARAMS.sm),
    sup: s(TEAM_PARAMS.sup),
    princ: s(TEAM_PARAMS.princ),
    behind: s(TEAM_PARAMS.behind) === '1',
    src: s(TEAM_PARAMS.src) === 'system' ? 'system' : 'sheet',
  };
}

const up = (s: string) => (s ?? '').trim().toUpperCase();
export const MISSING_MIN_GIV = 1000;
// รหัสที่ตั้งใจไม่มีแถวในชีต (ไม่มีเป้า แต่ยอดนับรวมตามปกติ) → ไม่ต้องเตือนในตรวจชีต BEST
export const IGNORE_MISSING = new Set(['700MS04', 'CCR002']);

// ── ยอดระบบรายแถว (PDC / DC) ──
// ยอดบิลของเซลล์ × Princ (Princ จากหัวรหัสสินค้า) ลงแถวในชีตที่ Princ ตรงกัน · Princ ไม่ตรงแถวไหน → แถวแรกของเซลล์
// SDO ไม่ใส่ (ชีตรวมเป็นรหัสเขต จับคู่รายรหัสไม่ได้ → ใช้ยอดชีตต่อ) · แถวร้านไม่ใส่ (ยอดมาจากรหัสร้านอยู่แล้ว)
export function attachSystemGiv(rows: BranchSellerRow[], sales: BranchPrincRow[]) {
  const bySeller = new Map<string, BranchSellerRow[]>();
  const bySellerAny = new Map<string, BranchSellerRow[]>();
  const push = (m: Map<string, BranchSellerRow[]>, k: string, r: BranchSellerRow) => m.set(k, [...(m.get(k) ?? []), r]);
  for (const r of [...rows].sort((a, b) => a.order - b.order)) {
    if (r.company === 'SDO' || r.storeRef) continue;
    r.sysGiv = 0;
    r.sysNiv = 0;
    push(bySeller, `${r.company}|${up(r.seller)}`, r);
    push(bySellerAny, up(r.seller), r);
  }
  for (const s of sales) {
    if (s.company === 'SDO') continue;
    // บริษัทในชีตเป็นค่าที่ระบบเดาให้ — ไม่เจอในบริษัทเดียวกันก็ลองรหัสเดียวกันบริษัทอื่น
    const list = bySeller.get(`${s.company}|${up(s.seller)}`) ?? bySellerAny.get(up(s.seller));
    if (!list) continue;
    const r = list.find((x) => up(x.princ) === up(s.principal)) ?? list[0];
    r.sysGiv = (r.sysGiv ?? 0) + s.giv;
    r.sysNiv = (r.sysNiv ?? 0) + s.niv;
  }
}

// ── เซลล์ที่มียอดในระบบ ≥ 1,000 บาท แต่ไม่มีแถวในชีต ──
//   PDC / DC: ทุกรหัสที่นับยอด
//   SDO: ชีตรวม Presale เป็นรหัสเขต → เช็คเฉพาะ "ตระกูลรหัส" ที่ชีตใส่รายคน (เช่น 700MS03 อยู่ในชีตและในระบบ → ตระกูล MS ใส่รายคน)
export type MissingSeller = { company: string; seller: string; princ: string; giv: number };
const family = (code: string) => /^\d*([A-Z]+)\d*$/.exec(up(code))?.[1] ?? '';

export function missingSellers(allSheetRows: TargetRow[], sales: BranchPrincRow[]): MissingSeller[] {
  if (!allSheetRows.length) return [];
  const inSheet = new Set(allSheetRows.map((t) => up(t.seller)));
  const sdoSystem = new Set(sales.filter((s) => s.company === 'SDO').map((s) => up(s.seller)));
  const sdoFamilies = new Set(
    allSheetRows.filter((t) => t.company === 'SDO' && sdoSystem.has(up(t.seller))).map((t) => family(t.seller)).filter(Boolean)
  );
  const agg = new Map<string, MissingSeller & { princs: Map<string, number> }>();
  for (const s of sales) {
    if (inSheet.has(up(s.seller))) continue;
    if (s.company === 'SDO' && !sdoFamilies.has(family(s.seller))) continue;
    const k = `${s.company}|${up(s.seller)}`;
    const cur = agg.get(k) ?? { company: s.company, seller: s.seller, princ: '', giv: 0, princs: new Map<string, number>() };
    cur.giv += s.giv;
    cur.princs.set(s.principal, (cur.princs.get(s.principal) ?? 0) + s.giv);
    agg.set(k, cur);
  }
  return [...agg.values()]
    .filter((m) => m.giv >= MISSING_MIN_GIV && !IGNORE_MISSING.has(m.seller.toUpperCase()))
    .map(({ princs, ...m }) => ({ ...m, princ: [...princs.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p).join(' / ') }))
    .sort((a, b) => b.giv - a.giv);
}

// ── แถวที่มีรหัสแต่ช่อง GIV ในชีตว่าง ──
// ไม่นับเดือนที่ GIV ว่างทั้งแท็บ (มีคำเตือนแยกแล้ว) · แสดงเฉพาะรหัสที่มียอดในระบบ ≥ 1,000 (ไม่มียอด = ช่องว่างถูกแล้ว ไม่ต้องเตือน)
export type BlankGivRow = { company: string; seller: string; princ: string; months: string[]; target: number; sysGiv: number | null };
export function blankGivRows(rangeRows: TargetRow[], sales: BranchPrincRow[]): BlankGivRow[] {
  const byMonth = new Map<string, TargetRow[]>();
  for (const t of rangeRows) byMonth.set(t.ym, [...(byMonth.get(t.ym) ?? []), t]);
  const allBlank = new Set([...byMonth].filter(([, list]) => list.every((t) => t.sheetGivBlank)).map(([ym]) => ym));
  const sys = new Map<string, number>();
  for (const s of sales) sys.set(`${s.company}|${up(s.seller)}`, (sys.get(`${s.company}|${up(s.seller)}`) ?? 0) + s.giv);
  const out = new Map<string, BlankGivRow>();
  for (const t of rangeRows) {
    if (!t.sheetGivBlank || allBlank.has(t.ym)) continue;
    const k = `${t.company}|${up(t.seller)}|${up(t.principal)}`;
    const cur = out.get(k) ?? {
      company: t.company, seller: t.seller, princ: t.principal, months: [], target: 0,
      sysGiv: sys.get(`${t.company}|${up(t.seller)}`) ?? null,
    };
    cur.months.push(t.ym);
    cur.target += t.target;
    out.set(k, cur);
  }
  return [...out.values()]
    .filter((b) => (b.sysGiv ?? 0) >= MISSING_MIN_GIV)
    .sort((a, b) => (b.sysGiv ?? 0) - (a.sysGiv ?? 0) || b.target - a.target);
}

// ── กระทบยอด GIV ชีต กับ ระบบ รายบริษัท ──
export type ReconRow = { company: string; sheetGiv: number; sysGiv: number; missingGiv: number; missingCount: number };
export function reconcile(rows: BranchSellerRow[], sales: BranchPrincRow[], companies: string[], missing: MissingSeller[]): ReconRow[] {
  return companies.map((company) => {
    const miss = missing.filter((m) => m.company === company);
    return {
      company,
      // ยอดชีต = ช่อง GIV ทุกแถวของบริษัท (ไม่รวมแถวร้าน เพราะอยู่ในยอดเซลล์แล้ว) — ก่อนสลับเป็นยอดระบบ
      sheetGiv: rows.filter((r) => r.company === company && !r.storeRef).reduce((s, r) => s + r.giv, 0),
      sysGiv: sales.filter((s) => s.company === company).reduce((s, r) => s + r.giv, 0),
      missingGiv: miss.reduce((s, m) => s + m.giv, 0),
      missingCount: miss.length,
    };
  });
}
