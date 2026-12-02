// CSS เพิ่มเติมของหน้า team (แยกไฟล์เพื่อไม่ให้ชนกับหน้าอื่น) — โหลดที่ dashboard/layout.tsx
export const TEAM_CSS = `
        /* ── สี % 3 ระดับ (เขียว / ส้ม / แดง / เทา) ตาราง Princ + รูป ── */
        .pr-pct.p-ok { background: #C6EFCE; color: #006100; }
        .pr-pct.p-warn { background: #FFEB9C; color: #9C5700; }
        .pr-pct.p-bad { background: #FFC7CE; color: #9C0006; }
        .pr-pct.p-none { background: var(--alt); color: var(--text-2); }
        .pr-warn { color: #9C5700; font-size: 11px; margin-left: 2px; }
        .xl-sheet td.p-ok { background: #C6EFCE; color: #006100; }
        .xl-sheet td.p-warn { background: #FFEB9C; color: #9C5700; }
        .xl-sheet td.p-bad { background: #FFC7CE; color: #9C0006; }
        .xl-sheet .xl-warn { color: #9C5700; font-weight: 600; }
        .princ-table th { white-space: normal; vertical-align: bottom; }
        .cover-warn { margin-top: 6px; font-size: 13px; color: #874D00; background: #FFFBE6; border: 1px solid #FFE58F; border-radius: 8px; padding: 6px 10px; width: fit-content; max-width: 100%; }

        /* ── หัวคอลัมน์: บรรทัดเล็กใต้ชื่อ (ช่วงของยอด / แหล่ง) ── */
        .th-sub { display: block; font-size: 11px; font-weight: 400; color: var(--text-2); white-space: normal; }
        .team-table th .infotip, .princ-table th .infotip, .recon-table th .infotip { margin-left: 3px; }
        .eyebrow .infotip { margin-left: 4px; vertical-align: -3px; }

        /* ── ตารางทีม ── */
        .giv-note { display: block; font-size: 11px; font-weight: 600; color: #AD6800; }
        .src-tag { display: inline-block; margin-left: 6px; padding: 0 6px; border-radius: 999px; font-size: 10.5px; font-weight: 600; color: var(--text-2); background: var(--alt); white-space: nowrap; }
        .store-ref .infotip { margin-left: 4px; vertical-align: -4px; }
        .ts-filtered { color: #CF1322; font-weight: 600; }
        .giv-src { height: 38px; align-items: center; }
        .giv-src button:disabled { color: var(--neutral); cursor: not-allowed; }
        .behind-btn:disabled { opacity: .6; }
        .team-filter-note { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; justify-content: space-between;
          margin-bottom: 12px; padding: 8px 14px; border-radius: 10px; font-size: 14px; color: #A8071A; background: #FFF1F0; border: 1px solid #FFCCC7; }
        .link-btn { border: none; background: none; padding: 0; font: 600 14px var(--font-body); color: var(--primary); cursor: pointer; }
        .link-btn:hover { text-decoration: underline; }
        .empty-link { color: var(--primary); font-weight: 600; text-decoration: none; }
        .empty-link:hover { text-decoration: underline; }
        @container card (max-width: 800px) {
          .team-table td[data-label="% GIV ÷ Target"] { grid-column: 1 / -1; }
        }

        /* ── แถบชีตไม่มีเดือนที่เลือก / อ่านชีตไม่ได้ ── */
        .sheet-note { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; justify-content: space-between;
          border: 1px solid #FFE58F; background: #FFFBE6; color: #874D00; border-radius: 12px; padding: 10px 16px; font-size: 14px; }
        .sheet-note.bad { border-color: #FFCCC7; background: #FFF1F0; color: #A8071A; }
        .sheet-note a { color: var(--primary); font-weight: 600; text-decoration: none; white-space: nowrap; }
        .sheet-note a:hover { text-decoration: underline; }
        .admin-detail { display: block; margin-top: 6px; font-size: 12px; color: var(--text-2); font-family: var(--font-mono); overflow-wrap: anywhere; }

        /* ── กล่อง ชีต เทียบ ระบบ + ตรวจชีต BEST ── */
        .recon-table { margin-bottom: 14px; }
        .recon-table th { white-space: normal; vertical-align: bottom; }
        .sheet-check { border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; font-size: 13.5px; }
        .sheet-check.bad { border-color: #FFCCC7; background: #FFFAFA; }
        .sheet-check.warn { border-color: #FFE58F; background: #FFFDF5; }
        .sheet-check summary { cursor: pointer; display: flex; align-items: center; gap: 10px; flex-wrap: wrap; list-style: none; }
        .sheet-check summary::-webkit-details-marker { display: none; }
        .sheet-check summary::before { content: '▸'; color: var(--primary); font-size: 13px; width: 12px; }
        .sheet-check[open] summary::before { content: '▾'; }
        .sheet-check summary:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); border-radius: 6px; }
        .sc-count { font-size: 12px; font-weight: 600; padding: 1px 10px; border-radius: 999px; background: #FFF1F0; color: #CF1322; }
        .sheet-check.warn .sc-count { background: #FFF7E6; color: #AD6800; }
        .sc-count.ok { background: #F6FFED; color: #389E0D; }
        .sheet-check ul { margin: 10px 0 2px; padding-left: 20px; display: grid; gap: 8px; }
        .sheet-check li.bad { color: #A8071A; }
        .sheet-check li.warn { color: #874D00; }
        .sheet-check > p { margin-top: 8px; }
        .sc-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
        .sc-chip { display: inline-block; padding: 2px 10px; border-radius: 999px; font-size: 12px; color: var(--text); background: var(--surface); border: 1px solid var(--border); font-variant-numeric: tabular-nums; }
        .sc-chip b { font-family: var(--font-mono); font-weight: 600; }
`;
