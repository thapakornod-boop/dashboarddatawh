'use client';

// ช่องค้นหาร้าน: พิมพ์รหัสร้าน / RSM code / ชื่อร้าน → ขึ้นรายการร้านที่ใกล้เคียงทันที (สูงสุด 10 ร้าน)
// เลือกจากรายการ = เปิดร้านนั้นเลย · กด Enter / ปุ่มค้นหา = ค้นแบบเต็ม (สูงสุด 60 ร้าน)
//   รายการแนะนำผูกกับคำค้นที่ใช้ดึง → พิมพ์คำใหม่แล้วรายการเก่าหายทันที (ไม่กด Enter ไปเลือกร้านของคำเก่า)
//   % และ _ ค้นเป็นตัวอักษรธรรมดา (server ใส่ \ ให้ก่อนส่งเข้า ILIKE)
import { useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { StoreHit } from '@/app/lib/api';
import { COMPANY_COLORS } from '@/app/lib/format';
import { closeLoading, showLoading } from '@/app/components/Loading';

const SUGGEST_MAX = 10; // store_suggest คืนสูงสุด 10 ร้าน

type Got = { term: string; hits: StoreHit[]; failed: boolean };

export default function StoreSearch({ defaultQ, keep }: { defaultQ: string; keep: Record<string, string> }) {
  const router = useRouter();
  const [q, setQ] = useState(defaultQ);
  const [got, setGot] = useState<Got>({ term: '', hits: [], failed: false });
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [isPending, startTransition] = useTransition();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isPending) closeLoading();
  }, [isPending]);

  // พิมพ์หยุด 250ms แล้วค่อยถาม (ยกเลิกคำขอเก่าถ้าพิมพ์ต่อ)
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/dashboard/stores/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (!res.ok) throw new Error(String(res.status));
        const hits = (await res.json()) as StoreHit[];
        if (!ctrl.signal.aborted) { setGot({ term, hits, failed: false }); setActive(-1); }
      } catch {
        // ยกเลิกเพราะพิมพ์ต่อ = ไม่ต้องทำอะไร · เน็ตหลุด / server error = ล้างรายการเก่า แล้วบอกว่าค้นไม่สำเร็จ
        if (!ctrl.signal.aborted) { setGot({ term, hits: [], failed: true }); setActive(-1); }
      }
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  // คลิกนอกกล่อง = ปิดรายการ
  useEffect(() => {
    const onDown = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, []);

  const term = q.trim();
  const fresh = got.term === term; // รายการตรงกับคำที่พิมพ์อยู่ตอนนี้
  const hits = fresh ? got.hits : [];

  const go = (params: Record<string, string>) => {
    setOpen(false);
    showLoading('กำลังค้นหาร้าน', 'ดึงยอดขายล่าสุด');
    startTransition(() => router.push(`?${new URLSearchParams({ ...keep, ...params }).toString()}`));
  };
  const pick = (h: StoreHit) => {
    setQ(h.rsmcode ?? h.cardcode);
    go({ q: h.rsmcode ?? h.cardcode, store: h.rsmcode ?? `${h.company}|${h.cardcode}` });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (open && active >= 0 && hits[active]) return pick(hits[active]);
    if (term.length >= 2) go({ q: term });
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!open || !hits.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => (i + 1) % hits.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => (i <= 0 ? hits.length - 1 : i - 1)); }
    else if (e.key === 'Escape') setOpen(false);
  };

  const show = open && term.length >= 2;
  return (
    <form className="store-search" onSubmit={onSubmit} role="search">
      <div className="store-box" ref={box}>
        <input className="store-input" type="search" value={q} placeholder="เช่น 10100004 / M-131800 / ชื่อร้าน"
          onChange={(e) => { setQ(e.target.value); setOpen(true); setActive(-1); }}
          onFocus={() => setOpen(true)} onKeyDown={onKey}
          maxLength={60} autoComplete="off" aria-label="ค้นหาร้านค้า" role="combobox" aria-controls="store-suggest" aria-autocomplete="list" aria-expanded={show} />
        {show && (
          <ul id="store-suggest" className="store-suggest" role="listbox">
            {hits.length === 0 && (
              <li className="store-suggest-empty">
                {!fresh ? 'กำลังค้นหา…' : got.failed ? 'ค้นหาไม่สำเร็จ ลองพิมพ์ใหม่ หรือกด ค้นหา' : 'ไม่พบร้านที่ใกล้เคียง'}
              </li>
            )}
            {hits.map((h, i) => (
              <li key={`${h.company}|${h.cardcode}`} role="option" aria-selected={i === active}>
                <button type="button" className={`store-suggest-item${i === active ? ' active' : ''}`}
                  onMouseEnter={() => setActive(i)} onClick={() => pick(h)}>
                  <span className="store-hit-name">{h.name || '(ไม่มีชื่อร้าน)'}</span>
                  <span className="store-hit-codes">
                    <span className="store-tag"><span className="dot" style={{ background: COMPANY_COLORS[h.company] }} />{h.company} {h.cardcode}</span>
                    {h.rsmcode && <span className="code">{h.rsmcode}</span>}
                  </span>
                </button>
              </li>
            ))}
            {hits.length >= SUGGEST_MAX && (
              <li className="store-suggest-more">แสดง {SUGGEST_MAX} รายการแรก — พิมพ์ให้เจาะจงขึ้น หรือกด ค้นหา เพื่อดูมากกว่านี้</li>
            )}
          </ul>
        )}
      </div>
      <button type="submit" className="btn btn-primary">ค้นหา</button>
    </form>
  );
}
