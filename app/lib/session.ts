// Session การเข้าสู่ระบบ: cookie เก็บ "code.หมดอายุ.ชนิด" ที่เซ็นด้วย HMAC (SESSION_SECRET) — ใช้ฝั่ง server เท่านั้น
// ตัว token อยู่ที่ lib/sessionToken.ts (proxy.ts ใช้ต่ออายุอัตโนมัติระหว่างใช้งาน)
// ทุกครั้งที่เปิดหน้า dashboard จะอ่านพนักงานจากฐานข้อมูลใหม่
// ถ้าถูกลบ / ปิดสิทธิ์ (is_active = false) จะถือว่าออกจากระบบทันที
import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { selectTable } from '@/app/lib/api';
import { readToken, SESSION_COOKIE } from '@/app/lib/sessionToken';

export { createToken, REMEMBER_DAYS, SESSION_COOKIE, SESSION_HOURS, sessionCookie } from '@/app/lib/sessionToken';

export type Employee = {
  code: string;
  full_name: string;
  position: string | null;
  branch: string | null;
  role: 'employee' | 'admin';
};

// คืนรหัสพนักงานถ้า token ถูกต้องและยังไม่หมดอายุ
export function verifyToken(token: string | undefined): string | null {
  return readToken(token)?.code ?? null;
}

// พนักงานที่เข้าสู่ระบบอยู่ (ไม่มีหรือถูกปิดสิทธิ์ = null) — ไม่ดึงเลขบัตรออกมา
export async function currentEmployee(): Promise<Employee | null> {
  const code = verifyToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!code) return null;
  const [emp] = await selectTable<Employee>(
    `employees?select=code,full_name,position,branch,role&code=eq.${encodeURIComponent(code)}&is_active=is.true&limit=1`
  );
  return emp ?? null;
}

// ใช้บนหน้าที่ต้องเข้าสู่ระบบก่อน
export async function requireEmployee(): Promise<Employee> {
  const emp = await currentEmployee();
  if (!emp) redirect('/login');
  return emp;
}
