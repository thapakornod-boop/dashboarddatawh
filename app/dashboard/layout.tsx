// โครงหน้าร่วมของทุกหน้าใน /dashboard: CSS + sidebar (เมนู / ผู้ใช้ / ออกจากระบบ)
// sidebar อยู่ที่ layout → เปลี่ยนหน้าหรือรอข้อมูล เมนูยังแสดงค้างไว้ ไม่ต้องโหลดใหม่
import { Suspense } from 'react';
import Image from 'next/image';
import { requireEmployee } from '@/app/lib/session';
import { logout } from '@/app/login/actions';
import { LogoutButton } from '@/app/components/Loading';
import SidebarNav from './SidebarNav';
import { IconLogout } from './parts';
import { DASHBOARD_CSS } from './styles';
import { OVERVIEW_CSS } from './styles-overview';
import { TEAM_CSS } from './styles-team';
import { STORES_CSS } from './styles-stores';
import { STANGS_CSS } from './styles-stangs';

// ตัวอักษรแรกของชื่อ (ไม่เอาคำนำหน้า และข้ามสระหน้า เ แ โ ใ ไ เช่น "เกศินี" → "ก")
function initialOf(fullName: string) {
  const name = fullName.replace(/^(นาย|นางสาว|นาง|น\.ส\.)\s*/, '').replace(/^[เแโใไ]+/, '').trim();
  return name.slice(0, 1) || fullName.slice(0, 1);
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const me = await requireEmployee();
  return (
    <>
      <style>{DASHBOARD_CSS + OVERVIEW_CSS + TEAM_CSS + STORES_CSS + STANGS_CSS}</style>
      <div className="shell">
        <aside className="sidebar">
          <div className="sb-brand">
            <Image src="/logo.png" alt="RSM Group" width={44} height={44} className="sb-logo" priority />
            <div className="sb-brand-text"><b>RSM GROUP</b><span>Sales Dashboard</span></div>
          </div>
          {/* useSearchParams ต้องอยู่ใน Suspense */}
          <Suspense fallback={<nav className="sb-group" aria-label="เมนูหลัก" />}>
            <SidebarNav isAdmin={me.role === 'admin'} end={
              // มือถือ: ปุ่มออกจากระบบอยู่ท้ายแถบเมนูล่าง (คอมใช้ปุ่มในการ์ดผู้ใช้ด้านล่าง sidebar)
              <LogoutButton action={logout} className="sb-item sb-out"><IconLogout /><span className="sb-label"><span className="sb-long">ออกจากระบบ</span><span className="sb-short">ออก</span></span></LogoutButton>
            } />
          </Suspense>
          <div className="sb-spacer" />
          {/* การ์ดผู้ใช้ + ปุ่มออกจากระบบอยู่ข้างชื่อ (ถามยืนยันก่อนออก) */}
          <div className="sb-user" title={`${me.full_name} (${me.code})`}>
            <span className="sb-avatar">{initialOf(me.full_name)}</span>
            <span className="sb-user-text">
              <b>{me.full_name}</b>
              <span>{me.code}{me.position ? ` · ${me.position}` : ''}</span>
            </span>
            <LogoutButton action={logout} className="sb-logout"><IconLogout /></LogoutButton>
          </div>
        </aside>
        <div className="main">{children}</div>
      </div>
    </>
  );
}
