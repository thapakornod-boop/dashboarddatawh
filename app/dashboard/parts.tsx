// ชิ้นส่วนที่ทุกหน้าใน /dashboard ใช้ร่วมกัน: หัวเพจสีแบรนด์ + ฟอร์มเลือกช่วงเดือน / บริษัท
import Image from 'next/image';
import { FilterForm } from '@/app/components/Loading';
import { RangePresets } from '@/app/components/RangePresets';
import { COMPANY_ORDER, formatDate, formatRange, formatThaiMonth, monthCloseNote, prevYM } from '@/app/lib/period';

export function IconLogout() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3" />
    </svg>
  );
}

export function Hero({ crumb, title, subtitle, chips }: { crumb: string; title: string; subtitle: string; chips: string[] }) {
  return (
    <header className="hero">
      <div className="hero-inner">
        <div>
          {/* มือถือ: sidebar ย้ายไปแถบล่าง → โลโก้บริษัทมาอยู่บนหัวเพจแทน */}
          <div className="hero-brand">
            <Image src="/logo.png" alt="RSM Group" width={36} height={36} />
            <span><b>RSM GROUP</b><span>Sales Dashboard</span></span>
          </div>
          <div className="crumb">{crumb}</div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="hero-side">
          <div className="hero-chips">
            {chips.map((c) => <span key={c} className="hero-chip">{c}</span>)}
          </div>
        </div>
      </div>
    </header>
  );
}

// แถบเตือนข้อมูลไม่อัปเดต / เข้าไม่ครบ (จาก lib/health) — ไม่มีปัญหาไม่แสดงอะไร
//   showLink = admin เท่านั้น (คนอื่นเข้าหน้าสถานะระบบไม่ได้ → บอกให้แจ้งผู้ดูแลแทน)
export function HealthBanner({ issues, showLink }: { issues: { level: 'warn' | 'bad'; text: string }[]; showLink?: boolean }) {
  if (!issues.length) return null;
  const bad = issues.some((i) => i.level === 'bad');
  return (
    <div className={`health ${bad ? 'bad' : 'warn'}`} role="status">
      <b>{bad ? 'ตัวเลขอาจยังไม่อัปเดตล่าสุด' : 'ตรวจพบความผิดปกติของข้อมูล'}</b>
      <ul>{issues.map((i) => <li key={i.text}>{i.text}</li>)}</ul>
      {showLink ? <a href="/dashboard/status">ดูสถานะระบบ →</a> : <span>ถ้ายังเป็นอยู่นาน แจ้งผู้ดูแลระบบ</span>}
    </div>
  );
}

// ชิปบนหัวเพจที่ทุกหน้าใช้: วันที่ของยอดขาย + "พ.ย. ยังไม่ปิดยอด" (วันที่ 1–5) + เวลารอบอัปเดตล่าสุด
//   ยอดขายถึง = ไม่เกินเมื่อวาน (บิลของวันนี้ยังออกไม่ครบ — SDO มีบิลลงวันที่วันนี้มาก่อน)
//   lastRefresh ขึ้นต้นด้วย ⚠ = รอบล่าสุดไม่สำเร็จ · ไม่งั้น = สำเร็จ (✓)
export function freshChips(latestDate: string, lastRefresh?: string | null): string[] {
  const yesterday = new Date(Date.now() + 7 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
  const chips = [`ยอดขายถึง ${formatDate(latestDate < yesterday ? latestDate : yesterday)}`];
  if (lastRefresh) chips.push(lastRefresh.startsWith('⚠') ? lastRefresh : `✓ อัปเดตสำเร็จ ${lastRefresh}`);
  const close = monthCloseNote();
  if (close) chips.push(close);
  return chips;
}

// แถบ "เดือนนี้เพิ่งเริ่ม" — ช่วงที่ Time gone ยังเป็น 0% (วันที่ 1–3) และช่วงที่เลือกเป็นเดือนปัจจุบัน
//   % ทุกตัวเป็นสีเทาในช่วงนี้ (ดู paceOf) · มีลิงก์ไปดูเดือนที่แล้ว
export function EarlyMonthNote({ show, toYM, company, path }: { show: boolean; toYM: string; company: string; path: string }) {
  if (!show) return null;
  const prev = prevYM(toYM);
  const q = new URLSearchParams({ from: prev, to: prev, ...(company !== 'all' ? { company } : {}) });
  return (
    <div className="early-note" role="status">
      <span><b>เดือนนี้เพิ่งเริ่ม</b> · Time gone ยังเป็น 0% (เริ่มนับวันทำงานวันที่ 3) สีของ % จึงยังเป็นสีเทา</span>
      <a href={`${path}?${q}`}>ดู {formatThaiMonth(prev)} →</a>
    </div>
  );
}

// ฟอร์มช่วงเดือน + บริษัท (ชื่อพารามิเตอร์ from / to / company เหมือนกันทุกหน้า)
export function RangeFilter({ months, fromYM, toYM, company }: { months: string[]; fromYM: string; toYM: string; company: string }) {
  return (
    <div className="filters-wrap">
      {/* key ผูกกับค่าใน URL → กด Back / Forward หรือระบบสลับเดือนให้ แล้ว dropdown แสดงค่าตรงกับข้อมูลเสมอ */}
      <FilterForm key={`${fromYM}|${toYM}|${company}`} id="filter-form" className="card filters">
        <label className="field">
          <span className="field-label">ตั้งแต่เดือน</span>
          <select name="from" defaultValue={fromYM}>
            {months.map((m) => <option key={m} value={m}>{formatThaiMonth(m)}</option>)}
          </select>
        </label>
        <span className="arrow" aria-hidden="true">–</span>
        <label className="field">
          <span className="field-label">ถึงเดือน</span>
          <select name="to" defaultValue={toYM}>
            {months.map((m) => <option key={m} value={m}>{formatThaiMonth(m)}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">บริษัท</span>
          <select name="company" defaultValue={company}>
            <option value="all">ทั้งหมด</option>
            {COMPANY_ORDER.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <button type="submit" className="btn btn-primary">แสดงผล</button>
        {months.length > 0 && <span className="filters-hint">มียอดขายในระบบ {formatRange(months[0], months[months.length - 1])}</span>}
        <RangePresets formId="filter-form" months={months} fromYM={fromYM} toYM={toYM} />
      </FilterForm>
    </div>
  );
}
