// วันที่ / เวลาสำหรับแสดงผล: ปี ค.ศ. + เวลาไทยเสมอ (ไม่ใช้ toLocaleString('th-TH') ที่ได้ปี พ.ศ.)
// ใช้ได้ทั้งฝั่ง server และหน้าเว็บ
import { formatThaiMonth } from '@/app/lib/period';

const BKK_MS = 7 * 3600_000;
const pad = (n: number) => String(n).padStart(2, '0');
const bkk = (iso: string | null | undefined) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? new Date(t + BKK_MS) : null;
};

/** "2026-12-01T23:30:00Z" → "2/12/2026 06:30" */
export function fmtDateTime(iso: string | null | undefined): string {
  const d = bkk(iso);
  if (!d) return '–';
  return `${d.getUTCDate()}/${d.getUTCMonth() + 1}/${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** เวลาไทย "06:30" */
export function fmtClock(iso: string | null | undefined): string {
  const d = bkk(iso);
  return d ? `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}` : '–';
}

/** วันนี้ → "06:30 น." · วันอื่น → "1/12 17:30 น." (nowMs = เวลาปัจจุบัน ใช้เทียบว่าเป็นวันนี้ไหม) */
export function fmtWhen(iso: string | null | undefined, nowMs: number): string {
  const d = bkk(iso);
  if (!d) return '–';
  const today = new Date(nowMs + BKK_MS).toISOString().slice(0, 10);
  const hm = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())} น.`;
  return d.toISOString().slice(0, 10) === today ? hm : `${d.getUTCDate()}/${d.getUTCMonth() + 1} ${hm}`;
}

/** ข้อความที่มีวันที่แบบ "2026-11-01" / เดือน "2026-11" → "1/11/2026" / "พ.ย. 2026" */
export function plainDates(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/\b(\d{4})-(\d{2})-(\d{2})\b/g, (_, y: string, m: string, d: string) => `${Number(d)}/${Number(m)}/${y}`)
    .replace(/\b(\d{4})-(\d{2})\b/g, (_, y: string, m: string) => formatThaiMonth(`${y}-${m}`));
}
