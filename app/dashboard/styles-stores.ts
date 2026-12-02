// CSS เพิ่มเติมของหน้า stores / ร้านค้าของเซลล์เครดิต (แยกไฟล์เพื่อไม่ให้ชนกับหน้าอื่น) — โหลดที่ dashboard/layout.tsx
export const STORES_CSS = `
        /* ปุ่ม ⓘ ในหัวการ์ดที่ตั้ง uppercase (eyebrow) ไม่ให้ตัว i กลายเป็น I */
        .infotip-btn { text-transform: none; letter-spacing: 0; }
        .st-kpi-main .infotip-btn { background: rgba(255,255,255,.18); border-color: rgba(255,255,255,.5); color: #fff; }
        .st-kpi-main .infotip-btn:hover, .st-kpi-main .infotip-btn[aria-expanded=true] { background: #fff; color: var(--primary); border-color: #fff; }

        /* ── หน้ายอดขายรายร้าน ── */
        .st-kpi-val.st-kpi-val-sm { font-size: clamp(18px, 2vw, 24px); }
        .st-trunc { color: #AD6800; font-weight: 600; }
        .store-suggest-more { padding: 8px 12px 4px; margin-top: 4px; border-top: 1px solid #F0F2F6; color: #AD6800; font-size: 13px; }
        .st-last { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; }
        .tc-partial .tc-stack { opacity: .45; background-image: repeating-linear-gradient(45deg, rgba(255,255,255,.55) 0 4px, transparent 4px 8px); }
        .tc-tip-note { font-size: 11.5px; color: #FFD591; }
        .tc-foot { margin: 6px 0 0; font-size: 12px; color: var(--text-2); }
        .export-blocked { color: #AD6800; font-weight: 600; }

        /* ── หน้าร้านค้าของเซลล์เครดิต ── */
        .credit-filter-card { display: grid; gap: 10px; }
        .credit-filter-card .export-bar { margin: 0; }
        .credit-scope { margin: 0; font-size: 13.5px; color: var(--text-2); }
        .credit-scope.on { color: #874D00; background: #FFFBE6; border: 1px solid #FFE58F; border-radius: 8px; padding: 6px 10px; }
        .st-kpis.credit-kpis { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        @media (max-width: 1024px) { .st-kpis.credit-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        .credit-kpis .st-kpi-val .sc-chip { font-size: 22px; padding: 2px 12px; }
        .credit-life { font-size: 14px; margin-bottom: 6px; }
        .credit-mobile-hint { display: none; }
        /* จอแคบ: ตารางเซลล์เหลือค่าเฉลี่ย + ยอดรวม (รายเดือนดูในกล่องรายละเอียดของเซลล์) */
        @container card (max-width: 800px) {
          .credit-table .credit-m { display: none; }
          .credit-mobile-hint { display: block; margin-top: 4px; }
        }

        /* รายร้านของเซลล์: คอลัมน์ "เดือนที่ซื้อ" กว้างพอสำหรับหัวคอลัมน์ */
        .cg-row { grid-template-columns: minmax(150px, 1.1fr) minmax(0, 2fr) 84px 110px; }
        .cg-note { margin: 0; font-size: 12.5px; color: var(--text-2); }
        .cg-cell.cg-open { outline: 1px dashed #C9D3E3; outline-offset: -1px; }
        @container cg (max-width: 640px) {
          .cg-row { grid-template-columns: minmax(0, 1fr) 56px 92px; }
        }
`;
