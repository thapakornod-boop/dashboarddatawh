import { NextResponse, type NextRequest } from 'next/server';
import { readToken, SESSION_COOKIE, sessionCookie, shouldRenew } from '@/app/lib/sessionToken';

// ด่านแรก: ไม่มี cookie เข้าสู่ระบบ → ไปหน้า login ทันที (ไม่ต้องรอโหลดข้อมูล)
// ใช้งานอยู่และ cookie เหลืออายุไม่ถึงครึ่ง → ออก cookie ใหม่ให้ (ไม่เด้งออกกลางการใช้งาน · หมดอายุเฉพาะตอนไม่ได้ใช้)
// การตรวจจริง (ลายเซ็น / หมดอายุ / พนักงานยังอยู่และ is_active) ทำใน requireEmployee() ของแต่ละหน้า
export function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  const res = NextResponse.next();
  try {
    const t = readToken(token);
    if (t && shouldRenew(t)) res.cookies.set(sessionCookie(t.code, t.remember));
  } catch {
    // ยังไม่ได้ตั้ง SESSION_SECRET → ปล่อยให้หน้าเว็บแจ้งเอง
  }
  return res;
}

export const config = {
  matcher: ['/dashboard/:path*'],
};
