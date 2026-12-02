'use client';

// เมนูด้านข้าง: ไฮไลต์หน้าปัจจุบัน และพาช่วงเดือน / บริษัท (?from=&to=&company=) ไปหน้าอื่นด้วย
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';

const KEEP = ['from', 'to', 'company'];

function IconChart() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}
function IconTeam() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5" />
      <circle cx="17.5" cy="9" r="2.4" />
      <path d="M16 14.6c2.9.3 5 2.2 5 5.4" />
    </svg>
  );
}

function IconStore() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9l1.5-5h15L21 9M3 9h18M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3" />
      <path d="M5 12v8h14v-8M10 20v-5h4v5" />
    </svg>
  );
}

function IconCredit() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="M3 10h18M7 15h4" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4V3h6v1M9 12l2 2 4-4M9 17h6" />
    </svg>
  );
}
function IconPulse() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 12h4l3-7 4 14 3-7h4" />
    </svg>
  );
}

// เพิ่มเมนูใหม่ในอนาคต = เพิ่มรายการตรงนี้ (admin = เห็นเฉพาะ role admin)
//   short = ชื่อสั้นสำหรับแถบเมนูล่างบนมือถือ (ช่องแคบ ห้ามตัดกลางคำ)
const ITEMS = [
  { href: '/dashboard', label: 'ภาพรวมยอดขาย', short: 'ภาพรวม', icon: <IconChart /> },
  { href: '/dashboard/team', label: 'ยอดขายรายทีม', short: 'ทีม', icon: <IconTeam /> },
  { href: '/dashboard/stores', label: 'ยอดขายรายร้าน', short: 'ร้าน', icon: <IconStore /> },
  { href: '/dashboard/credit', label: 'ร้านเครดิต', short: 'เครดิต', icon: <IconCredit /> },
  { href: '/dashboard/stangs', label: 'STANGS KPI', short: 'STANGS', icon: <IconCheck /> },
  { href: '/dashboard/status', label: 'สถานะระบบ', short: 'สถานะ', icon: <IconPulse />, admin: true },
];

// end = ต่อท้ายเมนู (เช่นปุ่มออกจากระบบที่แสดงเฉพาะแถบล่างบนมือถือ)
export default function SidebarNav({ isAdmin = false, end }: { isAdmin?: boolean; end?: React.ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const qs = new URLSearchParams();
  for (const k of KEEP) {
    const v = params.get(k);
    if (v) qs.set(k, v);
  }
  const suffix = qs.size ? `?${qs.toString()}` : '';

  return (
    <nav className="sb-group" aria-label="เมนูหลัก">
      <span className="sb-group-title">แดชบอร์ด</span>
      {ITEMS.filter((item) => !item.admin || isAdmin).map((item) => {
        const active = pathname === item.href;
        return (
          <Link key={item.href} href={item.href + suffix} className={`sb-item${active ? ' active' : ''}`}
            aria-current={active ? 'page' : undefined} title={item.label}>
            {item.icon}
            <span className="sb-label"><span className="sb-long">{item.label}</span><span className="sb-short">{item.short}</span></span>
          </Link>
        );
      })}
      {end}
    </nav>
  );
}
