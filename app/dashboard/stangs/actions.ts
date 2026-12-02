'use server';

// ปุ่ม "อัปเดตข้อมูล STANGS จากชีต" บนหน้า STANGS — ทุกคนที่เข้าสู่ระบบกดได้ ทุก 5 นาที (admin กดได้ทันที)
// คืน { ok, message } เสมอ (ไม่ throw) เพื่อให้เห็นข้อความจริง เช่น "ชีตมีวันที่ผิด 3 แถว ..."
import { refresh } from 'next/cache';
import { currentEmployee } from '@/app/lib/session';
import { lastStangsSync, PAGE_SYNC_COOLDOWN_MS, syncStangs } from '@/app/lib/stangs';
import { fmtClock } from '@/app/lib/clock';

export type ActionResult = { ok: boolean; message: string };

export async function syncStangsFromPage(): Promise<ActionResult> {
  const me = await currentEmployee();
  if (!me) return { ok: false, message: 'หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่' };
  try {
    const last = await lastStangsSync();
    const since = last ? Date.now() - Date.parse(last.at) : Infinity;
    if (me.role !== 'admin' && since < PAGE_SYNC_COOLDOWN_MS) {
      const wait = Math.max(1, Math.ceil((PAGE_SYNC_COOLDOWN_MS - since) / 60_000));
      return { ok: false, message: `เพิ่งอัปเดตไปเมื่อ ${fmtClock(last!.at)} น. — กดได้อีกครั้งในอีก ${wait} นาที` };
    }
    const r = await syncStangs();
    refresh();
    return { ok: true, message: `อัปเดตแล้ว · เข้าพบ ${(r.visits ?? 0).toLocaleString('en-US')} ครั้ง · ${r.message ?? ''}` };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    // ข้อความเทคนิคจากฐานข้อมูล / เครือข่าย → admin เห็นเต็ม · คนอื่นเห็นข้อความทั่วไป
    const technical = /Supabase|fetch failed|ECONN|ETIMEDOUT|SESSION_SECRET/i.test(message);
    return { ok: false, message: technical && me.role !== 'admin' ? 'อัปเดตไม่สำเร็จ ลองใหม่อีกครั้ง หรือแจ้งผู้ดูแลระบบ' : message };
  }
}
