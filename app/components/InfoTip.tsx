'use client';

// ปุ่ม ⓘ "วิธีคำนวณ" — กดแล้วเปิดกล่องคำอธิบาย (แตะได้บนมือถือ ไม่ต้อง hover)
// ปิดด้วยการกดที่อื่น หรือกด Esc · ใช้วางข้างหัวการ์ด / หัวคอลัมน์
import { useEffect, useId, useRef, useState } from 'react';

export default function InfoTip({ title, children, align = 'start' }: {
  title?: string;
  children: React.ReactNode;
  align?: 'start' | 'end';
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLSpanElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <span className="infotip" ref={ref}>
      <button
        type="button" className="infotip-btn" aria-expanded={open} aria-controls={id}
        aria-label={title ? `วิธีคำนวณ: ${title}` : 'วิธีคำนวณ'}
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
      >i</button>
      {open && (
        <span id={id} role="dialog" className={`infotip-pop infotip-${align}`}>
          {title && <b className="infotip-title">{title}</b>}
          <span className="infotip-body">{children}</span>
        </span>
      )}
    </span>
  );
}
