// STANGS KPI & Compliance: วินัยการทำงานของเซลล์ (แผนเยี่ยม / การเข้าพบจริงจากแอป STANGS) + ยอดขายจากบิลในระบบ
// ตัวกรองทั้งหมดอยู่ในหน้า (วันที่ภายในทริป / บริษัท / สาขา / ทีม / เซลล์) คำนวณใหม่ทันทีที่หน้าเว็บ
import { getLastRefresh, getLatestDate } from '@/app/lib/api';
import { requireEmployee } from '@/app/lib/session';
import { getStangs } from '@/app/lib/stangs';
import type { StangsData } from '@/app/lib/stangsCalc';
import { formatDate } from '@/app/lib/period';
import { fmtWhen } from '@/app/lib/clock';
import { LoadingDone } from '@/app/components/Loading';
import StangsBoard from '@/app/components/StangsBoard';
import StangsSyncButton from '@/app/components/StangsSyncButton';
import { freshChips, Hero } from '../parts';

const nowMs = () => Date.now();

export default async function StangsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const me = await requireEmployee();
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (typeof v === 'string' ? v : undefined);

  let errorMessage: string | null = null;
  let data: StangsData | null = null;
  let latestSales = '';
  let lastRefresh: string | null = null;
  try {
    [latestSales, lastRefresh] = await Promise.all([getLatestDate(), getLastRefresh()]);
    data = await getStangs(latestSales, { from: one(params.from), to: one(params.to) });
  } catch (err) {
    errorMessage = err instanceof Error ? err.message : 'เกิดข้อผิดพลาด';
  }

  return (
    <>
      <LoadingDone error={errorMessage} />
      <Hero
        crumb="แดชบอร์ด / STANGS KPI & Compliance"
        title="STANGS KPI & Compliance"
        subtitle={data && data.rangeFrom ? `${formatDate(data.rangeFrom)} – ${formatDate(data.rangeTo)} · ${data.sellers.length} เซลล์` : ''}
        chips={[
          ...(data?.latest ? [`เข้าพบล่าสุด ${formatDate(data.latest)}`] : []),
          ...(data?.syncedAt ? [`บันทึกจากชีตล่าสุด ${fmtWhen(data.syncedAt, nowMs())}`] : []),
          ...(latestSales ? freshChips(latestSales, lastRefresh) : []),
        ]}
      />
      <main className="container">
        {errorMessage && <p className="empty">โหลดข้อมูลไม่สำเร็จ — {errorMessage}</p>}
        {data && !data.sellers.length && (
          <div className="empty stg-empty">
            <p>ไม่พบข้อมูล STANGS ในช่วงนี้ — ตรวจแท็บ Seller ในชีต STANGS แล้วกดอัปเดต</p>
            {data.syncError && <p className="stg-red">{data.syncError.message}</p>}
            <StangsSyncButton where="stangs" className="btn btn-primary" />
          </div>
        )}
        {data && data.sellers.length > 0 && <StangsBoard data={data} isAdmin={me.role === 'admin'} />}
      </main>
    </>
  );
}
