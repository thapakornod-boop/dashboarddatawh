'use client';

// Export Excel หน้ายอดขายรายร้าน — "ไฟล์ร้านนี้" = ร้านที่เลือกอยู่ · "ไฟล์ทุกร้าน" = ทุกร้านในช่วงเดือน / บริษัทที่เลือก (ไม่เกิน 12 เดือน)
import ExportBar from '@/app/components/ExportBar';
import { storeOneSheets, type StoreOneX } from '@/app/lib/exportSheets';
import { exportedAt } from '@/app/lib/xlsx';

export default function StoreExport({ store, company, rangeText, overviewHref, overviewBlocked, fileTag }: {
  store: StoreOneX | null; company: string; rangeText: string; overviewHref: string; overviewBlocked: string | null; fileTag: string;
}) {
  const filterSheets = () => {
    if (!store) return [];
    const info: [string, string][] = [
      ['ร้าน', store.name],
      ['RSM code', store.rsmcode ?? '–'],
      ['รหัสร้าน', store.codes.map((c) => `${c.company} ${c.cardcode}`).join(' · ')],
      ['ช่วงเดือน', rangeText],
      ['บริษัท', company],
      ['Export เมื่อ', exportedAt()],
    ];
    return storeOneSheets(store, info);
  };
  return (
    <section className="card export-card">
      <ExportBar
        filterLabel="ไฟล์ร้านนี้"
        overviewLabel="ไฟล์ทุกร้าน"
        filterSheets={filterSheets}
        filterName={`ยอดขายรายร้าน-${(store?.name ?? 'ร้าน').replace(/[\\/:*?"<>|]/g, '').slice(0, 40)}-${fileTag}.xlsx`}
        filterHint={store ? `ร้านที่เลือก (${store.name}) · สรุป / รายเดือน / ราย Princ / รายละเอียด` : 'เลือกร้านก่อน'}
        overviewHref={overviewHref}
        overviewHint="ทุกร้านในช่วงเดือน / บริษัทที่เลือก (ไม่เกิน 12 เดือน)"
        overviewBlocked={overviewBlocked}
        disabled={!store}
      />
    </section>
  );
}
