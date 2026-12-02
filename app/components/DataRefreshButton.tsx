'use client';

// ปุ่ม "อัปเดตยอดขายตอนนี้" (หน้าสถานะระบบ): สั่งคำนวณใหม่ → เช็คสถานะทุก 10 วินาที → เสร็จแล้วรีเฟรชหน้า
//   งานรันเป็นก้อนเดียวในฐานข้อมูล สถานะ "กำลังคำนวณ" จึงไม่โผล่ระหว่างทำ → รอ / กำลังทำ แสดงเป็น "กำลังอัปเดต (1–4 นาที)" เหมือนกัน
//   สั่งไว้เกิน 30 นาทียังไม่เสร็จ = งานค้าง (อาจไม่ได้เริ่ม) → ให้กดสั่งใหม่ได้ (ฐานข้อมูลก็ยอมให้สั่งใหม่หลัง 30 นาทีเช่นกัน)
import { useEffect, useRef, useState } from 'react';
import { dataRefreshStatus, finishDataRefresh, startDataRefresh } from '@/app/dashboard/status/actions';
import { showError, showToast } from '@/app/components/Loading';
import { fmtDateTime, plainDates } from '@/app/lib/clock';
import type { ManualRefresh } from '@/app/lib/api';

const STALE_MS = 30 * 60 * 1000;
const busy = (s?: ManualRefresh | null) => s?.status === 'queued' || s?.status === 'running';
// checkedAt = เวลาที่อ่านสถานะ (ไม่ใช้ Date.now() ตอนวาดหน้า)
const staleOf = (s: ManualRefresh | null, checkedAt: number) =>
  busy(s) && !!s?.requested_at && checkedAt - Date.parse(s.requested_at) > STALE_MS;

export default function DataRefreshButton({ initial, checkedAt }: { initial: ManualRefresh | null; checkedAt: number }) {
  const [view, setView] = useState({ st: initial, stale: staleOf(initial, checkedAt) });
  const [sending, setSending] = useState(false);
  const wasBusy = useRef(busy(initial));
  const { st, stale } = view;
  const working = busy(st) && !stale;

  // ระหว่างทำงาน: ถามสถานะทุก 10 วินาที · เสร็จ → ล้าง cache แล้ววาดหน้าใหม่
  useEffect(() => {
    if (!working) return;
    const id = setInterval(async () => {
      try {
        const r = await dataRefreshStatus();
        if (!r.ok) return;
        const s = r.status;
        setView({ st: s, stale: staleOf(s, Date.now()) });
        if (!busy(s) && wasBusy.current) {
          wasBusy.current = false;
          if (s?.status === 'done') { await finishDataRefresh(); showToast('อัปเดตยอดขายเรียบร้อย'); }
          if (s?.status === 'failed') showError('อัปเดตไม่สำเร็จ', s.message ?? '');
        }
      } catch { /* ลองใหม่รอบหน้า */ }
    }, 10_000);
    return () => clearInterval(id);
  }, [working]);

  const start = async () => {
    setSending(true);
    try {
      const r = await startDataRefresh();
      if (!r.ok) { showError('สั่งอัปเดตไม่สำเร็จ', r.message); return; }
      if (r.state === 'busy') showToast('กำลังอัปเดตอยู่แล้ว รอสักครู่');
      wasBusy.current = true;
      setView({ st: r.status, stale: staleOf(r.status, Date.now()) });
    } catch (err) {
      showError('สั่งอัปเดตไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    } finally { setSending(false); }
  };

  const label = !st ? null
    : stale ? <span className="sc-chip down">สั่งไว้เมื่อ {fmtDateTime(st.requested_at)} แต่เกิน 30 นาทียังไม่เสร็จ (งานอาจไม่ได้เริ่ม) — กดสั่งใหม่ได้</span>
    : busy(st) ? <span className="sc-chip mid">กำลังอัปเดต (1–4 นาที) · สั่งเมื่อ {fmtDateTime(st.requested_at)} · หน้านี้จะอัปเดตเองเมื่อเสร็จ</span>
    : st.status === 'done' ? <span className="sc-chip up">อัปเดตล่าสุด {fmtDateTime(st.finished_at)}{st.message ? ` · ${plainDates(st.message)}` : ''}</span>
    : st.status === 'failed' ? <span className="sc-chip down">ไม่สำเร็จ {fmtDateTime(st.finished_at)} · {st.message}</span>
    : <span className="muted">ยังไม่เคยกด</span>;

  return (
    <div className="data-refresh">
      <button type="button" className="btn btn-primary" onClick={start} disabled={sending || working || !st}>
        {working ? 'กำลังอัปเดต…' : stale ? '⟳ สั่งอัปเดตใหม่' : '⟳ อัปเดตยอดขายตอนนี้'}
      </button>
      {st ? label : <span className="muted">ปุ่มนี้ยังใช้ไม่ได้ — ต้องรัน supabase/manual_refresh.sql ในฐานข้อมูลก่อน</span>}
    </div>
  );
}
