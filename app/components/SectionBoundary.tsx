'use client';

// กันไม่ให้ส่วนเดียวพังทั้งหน้า: ถ้าส่วนนี้ error จะแสดงกล่องแจ้งเฉพาะส่วนนั้น ส่วนอื่นยังใช้ได้
//   ข้อความสำหรับทุกคนไม่มีศัพท์เทคนิค · รายละเอียด error เห็นเฉพาะ admin
import { catchError, type ErrorInfo } from 'next/error';

export const SECTION_FAIL_TEXT = 'ส่วนนี้ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';

export function SectionFail({ title, detail, isAdmin, onRetry }: {
  title?: string; detail?: string | null; isAdmin?: boolean; onRetry?: () => void;
}) {
  return (
    <div className="ov-fail" role="status">
      {title && <b>{title}</b>}
      <span>{SECTION_FAIL_TEXT}</span>
      {isAdmin && detail && <code>{detail}</code>}
      {onRetry && <button type="button" className="clear-btn" onClick={onRetry}>ลองอีกครั้ง</button>}
    </div>
  );
}

function Fallback(props: { title?: string; isAdmin?: boolean }, { error, retry }: ErrorInfo) {
  const detail = error instanceof Error ? error.message : String(error);
  return <SectionFail title={props.title} detail={detail} isAdmin={props.isAdmin} onRetry={() => retry()} />;
}

export default catchError(Fallback);
