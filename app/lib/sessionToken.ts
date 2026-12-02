// Token ของ cookie เข้าสู่ระบบ (ใช้ร่วมกันระหว่าง lib/session.ts และ proxy.ts) — ฝั่ง server เท่านั้น
//   รูปแบบ: "รหัสพนักงาน.หมดอายุ(วินาที).ชนิด.ลายเซ็น" เซ็นด้วย HMAC-SHA256 (SESSION_SECRET) เหมือนเดิม
//   ชนิด r = ติ๊ก "บันทึกรหัสผ่าน" (อยู่ได้ 30 วัน) · s = ไม่ติ๊ก (8 ชม. และหายเมื่อปิดเบราว์เซอร์)
//   token แบบเก่า "รหัส.หมดอายุ.ลายเซ็น" ยังใช้ได้ (ต่ออายุแล้วจะเปลี่ยนเป็นแบบใหม่เอง)
// ไม่มีเลขบัตรประชาชนใน token หรือ cookie
import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'rsm_session';
// ไม่ติ๊ก "บันทึกรหัสผ่าน" = cookie หายเมื่อปิดเบราว์เซอร์ และหมดอายุใน 8 ชั่วโมง (ถ้าไม่ได้ใช้งาน)
export const SESSION_HOURS = 8;
// ติ๊ก "บันทึกรหัสผ่าน" = อยู่ในระบบต่อได้ 30 วันบนเครื่องนี้ (นับจากครั้งล่าสุดที่ใช้งาน)
export const REMEMBER_DAYS = 30;

export type SessionToken = { code: string; exp: number; remember: boolean };

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s) throw new Error('ยังไม่ได้ตั้งค่า SESSION_SECRET ใน .env.local');
  return s;
}

const sign = (payload: string) => createHmac('sha256', secret()).update(payload).digest('base64url');
const nowSec = () => Math.floor(Date.now() / 1000);

/** อายุเต็มของ token แต่ละชนิด (วินาที) */
export const lifetimeSec = (remember: boolean) => (remember ? REMEMBER_DAYS * 24 * 3600 : SESSION_HOURS * 3600);

export function createToken(code: string, remember: boolean) {
  const payload = `${code}.${nowSec() + lifetimeSec(remember)}.${remember ? 'r' : 's'}`;
  return `${payload}.${sign(payload)}`;
}

/** token ถูกต้องและยังไม่หมดอายุ → รหัสพนักงาน + เวลาหมดอายุ + ชนิด · ไม่ถูกต้อง → null */
export function readToken(token: string | undefined): SessionToken | null {
  if (!token) return null;
  const parts = token.split('.');
  let code: string, exp: string, sig: string, payload: string, kind: string | null = null;
  if (parts.length === 4) {
    [code, exp, kind, sig] = parts;
    if (kind !== 'r' && kind !== 's') return null;
    payload = `${code}.${exp}.${kind}`;
  } else if (parts.length === 3) {
    [code, exp, sig] = parts; // แบบเก่า
    payload = `${code}.${exp}`;
  } else return null;
  if (!code || !exp || !sig) return null;
  const expected = Buffer.from(sign(payload));
  const got = Buffer.from(sig);
  if (got.length !== expected.length || !timingSafeEqual(got, expected)) return null;
  const e = Number(exp);
  if (!Number.isFinite(e) || e < nowSec()) return null;
  // แบบเก่าไม่ได้บอกชนิด: เหลืออายุเกิน 8 ชม. = แบบจดจำ 30 วัน
  const remember = kind ? kind === 'r' : e - nowSec() > SESSION_HOURS * 3600;
  return { code, exp: e, remember };
}

/** ใช้งานอยู่และเหลืออายุไม่ถึงครึ่ง → ควรต่ออายุ */
export function shouldRenew(t: SessionToken) {
  return t.exp - nowSec() < lifetimeSec(t.remember) / 2;
}

/** ค่า cookie สำหรับตั้งใหม่ (login / ต่ออายุ) — แบบไม่จดจำไม่ใส่ maxAge = หายเมื่อปิดเบราว์เซอร์ */
export function sessionCookie(code: string, remember: boolean) {
  return {
    name: SESSION_COOKIE,
    value: createToken(code, remember),
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    ...(remember ? { maxAge: lifetimeSec(true) } : {}),
  };
}
