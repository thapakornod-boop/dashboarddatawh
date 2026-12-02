// ตัวช่วยจัดรูปแบบตัวเลข + สี ใช้ได้ทั้งฝั่ง server และ client component
// สีตาม design.md (Genesis): indigo ใช้กับสิ่งที่กดได้เท่านั้น, เขียว/เหลือง/แดง = สถานะ

// สีประจำบริษัท (categorical) — ผ่าน validator ของ dataviz แล้ว และไม่ชนกับ indigo / สีสถานะ
export const COMPANY_COLORS: Record<string, string> = {
  SDO: '#0891B2',
  PDC: '#DB2777',
  DC:  '#7C3AED',
};

export function fmtNum(n: number | null | undefined) {
  if (n == null) return '-';
  return Number(n).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ตัวเลขเต็มไม่มีทศนิยม ใช้ในตารางที่คอลัมน์แน่น
export function fmtInt(n: number | null | undefined) {
  if (n == null) return '-';
  return Math.round(Number(n)).toLocaleString('th-TH');
}

// 381,607,715 → "381.61M"
export function fmtShort(n: number): string {
  // มีคอมมาคั่นหลักพันด้วย เช่น 2,330.44M
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'M';
  if (Math.abs(n) >= 1_000)     return (n / 1_000).toFixed(1) + 'K';
  return n.toFixed(0);
}

export function fmtPct(n: number | null) {
  return n == null ? '–' : `${n.toFixed(1)}%`;
}

export function pctOf(value: number, base: number): number | null {
  return base ? (value / base) * 100 : null;
}

export function pctGrowth(cur: number, prev: number): number | null {
  if (!prev) return null;
  return ((cur - prev) / Math.abs(prev)) * 100;
}

// สถานะเทียบ Time gone: ถึง/เกิน = ok, ขาดไม่เกิน 10% ของ time gone = warn, มากกว่านั้น = bad
//   - Time gone = 0% (วันที่ 1–3 ของเดือน ยังไม่เริ่มนับวันทำงาน) → 'none' สีเทา ไม่ใช่เขียวทั้งหน้า
//   - เทียบจากค่าที่ปัดทศนิยม 1 ตำแหน่ง (เท่ากับที่แสดง) → ตัวเลขที่เห็นกับสีตรงกันเสมอ
//   - decimals = จำนวนทศนิยมที่แสดงจริง (เช่นตาราง Princ แสดงจำนวนเต็ม → 0)
export type Pace = 'ok' | 'warn' | 'bad' | 'none';
const roundTo = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
export function paceOf(pct: number | null, timeGonePct: number, decimals = 1): Pace {
  if (pct == null || !(timeGonePct > 0)) return 'none';
  const p = roundTo(pct, decimals);
  const tg = roundTo(timeGonePct, decimals);
  if (p >= tg) return 'ok';
  if (p >= roundTo(timeGonePct * 0.9, decimals)) return 'warn';
  return 'bad';
}

// สถานะของตัวที่เทียบ "ช่วงเดียวกัน" (ปีก่อนถึงวันเดียวกัน / Index) → เกณฑ์ 100% ไม่ใช่ Time gone
export function paceOfIndex(pct: number | null, decimals = 1): Pace {
  return paceOf(pct, 100, decimals);
}

// คำอธิบายสีชุดเดียว ใช้ทุกหน้า
export const PACE_LEGEND = 'เขียว = ทำได้ ≥ Time gone · ส้ม = ช้ากว่าเล็กน้อย (ขาดไม่เกิน 10%) · แดง = ช้ากว่านั้น · เทา = ยังไม่มีตัวเทียบ / ยังไม่เริ่มนับ';
export const INDEX_LEGEND = 'เขียว = ≥ ปีก่อน · ส้ม = ต่ำกว่าเล็กน้อย (ไม่เกิน 10%) · แดง = ต่ำกว่านั้น';

// เทียบปีก่อนแบบที่ผู้บริหารคุ้น: 105.3% → "+5.3%", 92% → "−8.0%"
export function fmtYoY(indexPct: number | null): string {
  if (indexPct == null) return '–';
  const g = Math.round((indexPct - 100) * 10) / 10; // ปัดก่อนเลือกเครื่องหมาย (99.96 → "0.0%" ไม่ใช่ "−0.0%")
  return g === 0 ? '0.0%' : `${g > 0 ? '+' : '−'}${Math.abs(g).toFixed(1)}%`;
}

// สีตามมาตรฐาน Ant Design: success / warning / error (ตัวอักษรใช้เฉดเข้มให้อ่านบนพื้นขาวได้ชัด)
const PACE_TEXT: Record<Pace, string> = { ok: '#389E0D', warn: '#AD6800', bad: '#CF1322', none: '#8C8C8C' };
const PACE_FILL: Record<Pace, string> = { ok: '#52C41A', warn: '#FAAD14', bad: '#FF4D4F', none: '#D9D9D9' };
export const PACE_LABEL: Record<Pace, string> = { ok: 'ทันเวลา', warn: 'ช้ากว่าเล็กน้อย', bad: 'ช้ากว่าเวลา', none: 'ยังไม่มีตัวเทียบ' };

export function paceColor(pct: number | null, timeGonePct: number, decimals = 1) {
  return PACE_TEXT[paceOf(pct, timeGonePct, decimals)];
}
export function paceFill(pct: number | null, timeGonePct: number, decimals = 1) {
  return PACE_FILL[paceOf(pct, timeGonePct, decimals)];
}
export const paceText = (p: Pace) => PACE_TEXT[p];
export const paceFillOf = (p: Pace) => PACE_FILL[p];
