'use client';

// ปุ่ม "อัปเดตข้อมูล STANGS จากชีต"
//   where="stangs" (หน้า STANGS): ทุกคนกดได้ ทุก 5 นาที · where="status" (หน้าสถานะระบบ): admin กดได้ทันที
//   ชีตมีวันที่ผิด / คอลัมน์หาย → ไม่ลบข้อมูลเดิม และแสดงข้อความบอกว่าต้องแก้อะไร
import { useTransition } from 'react';
import { syncStangsNow } from '@/app/dashboard/status/actions';
import { syncStangsFromPage } from '@/app/dashboard/stangs/actions';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';

export default function StangsSyncButton({ where = 'status', className = 'clear-btn' }: { where?: 'status' | 'stangs'; className?: string }) {
  const [pending, start] = useTransition();
  const onClick = () => {
    showLoading('กำลังอัปเดตข้อมูล STANGS จากชีต', 'อ่านแท็บ Seller / Visit / Compliance แล้วตรวจวันที่ก่อนบันทึก (ราว 10–30 วินาที)');
    start(async () => {
      try {
        const r = where === 'stangs' ? await syncStangsFromPage() : await syncStangsNow();
        closeLoading();
        if (r.ok) showToast(r.message);
        else showError('ยังไม่ได้อัปเดต', r.message);
      } catch (err) {
        closeLoading();
        showError('อัปเดตไม่สำเร็จ', err instanceof Error ? err.message : String(err));
      }
    });
  };
  return (
    <button type="button" className={className} onClick={onClick} disabled={pending}>
      ↻ อัปเดตข้อมูล STANGS จากชีต
    </button>
  );
}
