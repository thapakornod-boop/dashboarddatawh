'use server';

// ปุ่มในหน้าสถานะระบบ (admin): สั่งคำนวณตารางสรุปจาก vw_lg014 ใหม่ + ถามสถานะ / บันทึก STANGS จากชีต
// ทุก action คืน { ok, message } (ไม่ throw) — production ซ่อนข้อความของ error ที่ throw ไว้ admin จะได้เห็นสาเหตุจริง
import { refresh } from 'next/cache';
import { clearDataCache, getManualRefresh, requestManualRefresh, type ManualRefresh } from '@/app/lib/api';
import { currentEmployee } from '@/app/lib/session';

type Fail = { ok: false; message: string };
const msg = (err: unknown) => (err instanceof Error ? err.message : String(err));

async function adminCheck(): Promise<Fail | null> {
  const me = await currentEmployee();
  if (!me) return { ok: false, message: 'หมดเวลาการเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่' };
  if (me.role !== 'admin') return { ok: false, message: 'เฉพาะผู้ดูแลระบบ' };
  return null;
}

export async function startDataRefresh(): Promise<{ ok: true; state: 'queued' | 'busy'; status: ManualRefresh | null } | Fail> {
  const denied = await adminCheck();
  if (denied) return denied;
  try {
    const state = await requestManualRefresh();
    return { ok: true, state, status: await getManualRefresh() };
  } catch (err) {
    return { ok: false, message: msg(err) };
  }
}

export async function dataRefreshStatus(): Promise<{ ok: true; status: ManualRefresh | null } | Fail> {
  const denied = await adminCheck();
  if (denied) return denied;
  try {
    return { ok: true, status: await getManualRefresh() };
  } catch (err) {
    return { ok: false, message: msg(err) };
  }
}

// เสร็จแล้ว: ลืม cache 5 นาทีของหน้าเว็บ → ทุกหน้าเห็นยอดใหม่ทันที
export async function finishDataRefresh(): Promise<{ ok: boolean; message: string }> {
  const denied = await adminCheck();
  if (denied) return denied;
  clearDataCache();
  refresh();
  return { ok: true, message: 'ล้างข้อมูลที่จำไว้แล้ว' };
}

// ปุ่ม "อัปเดตข้อมูล STANGS จากชีต" (admin ไม่มีรอ 5 นาที): ตรวจชีตแล้วแทนที่วันที่ที่มีในชีต (lib/stangs.ts)
export async function syncStangsNow(): Promise<{ ok: boolean; message: string }> {
  const denied = await adminCheck();
  if (denied) return denied;
  try {
    const { syncStangs } = await import('@/app/lib/stangs');
    const r = await syncStangs();
    refresh();
    return { ok: true, message: `อัปเดตแล้ว · เข้าพบ ${(r.visits ?? 0).toLocaleString('en-US')} ครั้ง · ${r.message ?? ''}` };
  } catch (err) {
    return { ok: false, message: msg(err) };
  }
}
