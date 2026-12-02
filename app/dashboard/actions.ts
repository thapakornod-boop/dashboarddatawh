'use server';

// ปุ่ม "รีเฟรชข้อมูล": อ่าน Google Sheet (Target / BE / ทีม) + ยอดจาก Supabase ใหม่ แล้ววาดหน้าใหม่
// คืน { ok, message } (ไม่ throw) — ข้อความจริงไม่ถูกซ่อนใน production
import { refresh } from 'next/cache';
import { clearDataCache } from '@/app/lib/api';
import { currentEmployee } from '@/app/lib/session';
import { clearTargetsCache } from '@/app/lib/targets';
import { clearStangsCache } from '@/app/lib/stangs';

export async function refreshData(): Promise<{ ok: boolean; message: string }> {
  try {
    if (!(await currentEmployee())) return { ok: false, message: 'หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่' };
    clearTargetsCache();
    clearStangsCache();
    clearDataCache();
    refresh();
    return { ok: true, message: 'อัปเดตข้อมูลล่าสุดแล้ว' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) };
  }
}
