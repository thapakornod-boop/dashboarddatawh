// คำอธิบายสีชุดเดียว (PACE_LEGEND / INDEX_LEGEND จาก lib/format) วางครั้งเดียวต่อหัวข้อ
// ไม่มี state → ใช้ได้ทั้ง server และ client component
import { INDEX_LEGEND, PACE_LEGEND, paceFillOf, type Pace } from '@/app/lib/format';

const ORDER: Pace[] = ['ok', 'warn', 'bad', 'none'];

export default function PaceLegend({ tgPct, index = false }: { tgPct?: number; index?: boolean }) {
  const parts = (index ? INDEX_LEGEND : PACE_LEGEND).split(' · ');
  return (
    <p className="ov-legend">
      {index ? <b>เทียบปีก่อน ช่วงเดียวกัน:</b> : tgPct != null ? <b>Time gone {tgPct.toFixed(1)}%:</b> : null}
      {parts.map((t, i) => (
        <span key={t}><i style={{ background: paceFillOf(ORDER[i] ?? 'none') }} aria-hidden="true" />{t}</span>
      ))}
    </p>
  );
}
