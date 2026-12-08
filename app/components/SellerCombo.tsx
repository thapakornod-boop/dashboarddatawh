'use client';

// ช่องค้นหาเซลล์แบบ dropdown ค้นได้ (ตาราง Seller Monitoring หน้า STANGS)
//   พิมพ์ → กรองตารางทันที (รหัส / ชื่อ) · คลิกช่อง → รายชื่อเซลล์ตามตัวกรองปัจจุบัน · เลือกจากรายการ → เหลือคนนั้นคนเดียว
//   ลูกศรขึ้น-ลง + Enter เลือกได้ · Esc ปิด
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { COMPANY_COLORS } from '@/app/lib/format';
import type { SSeller } from '@/app/lib/stangsCalc';

const MAX = 80;

export default function SellerCombo({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: SSeller[] }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // คลิกนอกกล่อง → ปิดรายการ
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  // เลื่อนรายการให้เห็นตัวที่เลือกด้วยคีย์บอร์ด
  useEffect(() => { list.current?.querySelector('.active')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  const term = value.trim().toLowerCase();
  const all = options.filter((s) => !term || s.seller.toLowerCase().includes(term) || s.name.toLowerCase().includes(term));
  const hits = all.slice(0, MAX);
  const pick = (s: SSeller) => { onChange(s.seller); setOpen(false); setActive(-1); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((i) => (hits.length ? (i + 1) % hits.length : -1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setActive((i) => (i <= 0 ? hits.length - 1 : i - 1)); }
    else if (e.key === 'Enter' && open && hits[active]) { e.preventDefault(); pick(hits[active]); }
  };

  return (
    <div className="store-box seller-combo" ref={box}>
      <input className="input" type="search" value={value} placeholder="พิมพ์ หรือเลือก รหัส / ชื่อเซลล์" autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)} onKeyDown={onKey}
        role="combobox" aria-label="ค้นหาเซลล์" aria-controls="seller-combo-list" aria-autocomplete="list" aria-expanded={open} />
      <span className="seller-combo-caret" aria-hidden="true">▾</span>
      {open && (
        <ul id="seller-combo-list" className="store-suggest" role="listbox" ref={list}>
          {hits.length === 0 && <li className="store-suggest-empty">ไม่พบเซลล์ที่ตรงกับ &quot;{value.trim()}&quot;</li>}
          {hits.map((s, i) => (
            <li key={s.seller} role="option" aria-selected={i === active}>
              <button type="button" className={`store-suggest-item${i === active ? ' active' : ''}${s.seller === value ? ' on' : ''}`}
                onMouseEnter={() => setActive(i)} onClick={() => pick(s)}>
                <span className="seller-combo-main"><b>{s.seller}</b> {s.name && <span>{s.name}</span>}</span>
                <span className="seller-combo-sub"><span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company} · {s.branch} · {s.principal}</span>
              </button>
            </li>
          ))}
          {all.length > MAX && <li className="store-suggest-empty">แสดง {MAX} จาก {all.length} คน — พิมพ์ให้เจาะจงขึ้น</li>}
        </ul>
      )}
    </div>
  );
}
