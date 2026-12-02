// CSS เพิ่มเติมของหน้า stangs / สถานะระบบ / เมนู (แยกไฟล์เพื่อไม่ให้ชนกับหน้าอื่น) — โหลดที่ dashboard/layout.tsx หลัง styles.ts
export const STANGS_CSS = `
        /* ── เมนู: ชื่อเต็มบนคอม · ชื่อสั้นบนแถบล่างมือถือ (ไม่ตัดกลางคำ) ── */
        .sb-short { display: none; }
        @media (max-width: 640px) {
          .sb-label { overflow-wrap: normal; word-break: keep-all; white-space: nowrap; }
          .sb-long { display: none; }
          .sb-short { display: inline; }
          .sb-item { font-size: 11px; }
          /* แถบล่างพื้นขาว: วง focus สีแบรนด์ (วงขาวของ sidebar สีน้ำเงินมองไม่เห็น) */
          .sb-item:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
        }

        /* ── STANGS: แถบสรุป — ให้กล่อง ⓘ ไม่ถูกตัดขอบ ── */
        .stg-band { overflow: visible; }
        .stg-band-head { border-radius: 11px 11px 0 0; }
        .stg-tiles.stg-tiles-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
        .stg-tile { position: relative; }
        .stg-tile .infotip { position: static; }
        .stg-tile .infotip-pop { top: calc(100% - 8px); left: 6px; right: auto; width: min(320px, calc(100vw - 48px)); }
        .stg-tiles > .stg-tile:nth-child(n+4) .infotip-pop { left: auto; right: 6px; }
        .stg-tile-label { display: inline-flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 2px; }
        /* ตัวเลขที่ยังใช้ไม่ได้ (เช็คอินไกล เมื่อพิกัดร้านน่าจะผิด) = เทา */
        .stg-tile.stg-off .stg-tile-val, .stg-tile.stg-off .stg-tile-sub { color: var(--neutral); }
        .stg-tile.stg-off .stg-tile-val { text-decoration: line-through; text-decoration-thickness: 1px; }
        .stg-tile-offnote { font-size: 11.5px; line-height: 1.45; color: #874D00; background: #FFFBE6; border: 1px solid #FFE58F; border-radius: 8px; padding: 4px 8px; }
        .stg-chip.off { background: var(--alt); color: var(--neutral); }
        .stg-chip.off b { color: var(--neutral); font-weight: 600; }
        .stg-off-cell { color: var(--neutral); }
        .stg-chip-rule { display: none; }
        .stg-status-line { margin: -4px 0 12px; font-size: 13px; color: var(--text-2); }
        .stg-status-other { color: #AD4E00; font-weight: 600; }
        .stg-pt-app { background: #E6F1FF; color: #1D4ED8; margin-left: 4px; }
        .stg-open { font-size: 11px; font-weight: 600; color: #AD6800; background: #FFFBE6; border-radius: 9999px; padding: 1px 8px; }
        .stg-filter-note { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px 12px; }
        .stg-empty { display: grid; gap: 12px; justify-items: center; }
        .stg-empty p { margin: 0; }
        .stg-sheet th.off, .stg-sheet td.off { background: #EDEDED; color: #8C8C8C; }
        .stg-table th, .stg-days th { white-space: normal; }
        .health > span { font-size: 13.5px; }
        @media (max-width: 1100px) {
          .stg-tiles.stg-tiles-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
          .stg-tiles > .stg-tile:nth-child(n+4) .infotip-pop { left: 6px; right: auto; }
          .stg-tiles > .stg-tile:nth-child(3n) .infotip-pop { left: auto; right: 6px; }
        }
        @media (max-width: 640px) {
          .stg-tiles.stg-tiles-6 { grid-template-columns: 1fr 1fr; }
          .stg-tiles > .stg-tile:nth-child(n) .infotip-pop { left: 6px; right: auto; }
          .stg-tiles > .stg-tile:nth-child(2n) .infotip-pop { left: auto; right: 6px; }
          /* เกณฑ์ของแต่ละปัญหาแสดงใต้ชื่อ (มือถือไม่มี hover) */
          .stg-chip { white-space: normal; border-radius: 10px; align-items: flex-start; }
          .stg-chip > span:first-child { overflow: visible; }
          .stg-chip-rule { display: block; font-size: 11px; color: inherit; opacity: .8; }
        }
`;
