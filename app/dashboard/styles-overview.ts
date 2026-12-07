// CSS เพิ่มเติมของหน้า overview (แยกไฟล์เพื่อไม่ให้ชนกับหน้าอื่น) — โหลดที่ dashboard/layout.tsx
export const OVERVIEW_CSS = `
        /* ── คำอธิบายสีชุดเดียว (PaceLegend) วางครั้งเดียวต่อหัวข้อ ── */
        .ov-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; font-size: 12.5px; color: var(--text-2); line-height: 1.5; margin: 0; }
        .ov-legend b { color: var(--text); font-weight: 600; }
        .ov-legend span { display: inline-flex; align-items: center; gap: 6px; }
        .ov-legend i { width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }
        .ov-legends { display: grid; gap: 4px; margin: -4px 0 14px; padding: 8px 12px; background: var(--alt); border-radius: 8px; }
        .ov-stack { display: grid; gap: 10px; }
        .card > .ov-legend { margin: -6px 0 12px; }
        .drill .ov-legend { margin: 2px 0 6px; }

        /* หัวคอลัมน์ / ป้ายที่มีปุ่ม ⓘ */
        .ov-th { display: inline-flex; align-items: center; gap: 2px; }
        .rtable th .ov-th, .sc3-th .ov-th { justify-content: flex-end; }
        .card-title .infotip, .eyebrow .infotip, .card-sub .infotip { margin-left: 6px; }
        .eyebrow .infotip { text-transform: none; letter-spacing: 0; }
        .scc-row { cursor: default; }
        .scc-stats .ov-th small { margin-left: 4px; }
        .scc-types th small.ov-sub { display: block; font-size: 10.5px; font-weight: 400; }
        .sc3-head > b { display: inline-flex; align-items: center; flex-wrap: wrap; }

        /* คำเตือนข้าง % (Target / ปีก่อนไม่ครบทุกเดือน) */
        .ov-warn { color: #874D00; }
        .kpi-cap.ov-warn { font-size: 12.5px; }
        .ov-note { margin: 0; }
        .card .ov-note + .ov-note { margin-top: 6px; }
        .metric .ov-note { margin-top: 10px; }
        .drill .ov-note { margin-bottom: 10px; }

        /* สีกลางของ % ที่ยังไม่มีตัวเทียบ / ช้ากว่าเล็กน้อย */
        .sc-chip.none { background: var(--alt); color: #8C8C8C; }
        .idx-chip.mid { background: #FFFBE6; color: #AD6800; }
        .idx-chip.none { background: var(--alt); color: #8C8C8C; }

        /* เทียบปีก่อนช่วงเดียวกัน: +5.3% และบรรทัดรอง "= 105.3% ของปีก่อน" */
        .ov-yoy { display: inline-grid; justify-items: end; gap: 1px; }
        .ov-yoy small { font-size: 11px; color: var(--text-2); font-weight: 400; white-space: nowrap; }

        /* ── ตัวเลขผู้บริหาร: ยังขาดเป้า / ต้องขายวันละ / คาดการณ์ปิดเดือน ── */
        .ov-exec { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); padding: 0; }
        .ov-exec-item { display: grid; gap: 4px; align-content: start; padding: 16px 24px; border-left: 1px solid var(--border); min-width: 0; }
        .ov-exec-item:first-child { border-left: none; }
        .ov-exec-item > b { font: 600 24px/1.2 var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
        .ov-exec-item > b small { font: 400 13px var(--font-body); color: var(--text-2); letter-spacing: 0; }
        .ov-exec-item > .muted { font-size: 13px; line-height: 1.5; }
        @media (max-width: 900px) {
          .ov-exec { grid-template-columns: 1fr; }
          .ov-exec-item { border-left: none; padding: 14px 16px; }
          .ov-exec-item + .ov-exec-item { border-top: 1px solid var(--border); }
        }

        /* ── ส่วนที่โหลดไม่ได้ (พังเฉพาะส่วน) ── */
        .ov-fail { display: grid; gap: 6px; justify-items: start; padding: 16px 18px; border: 1px dashed var(--border); border-radius: 12px; background: var(--surface); color: var(--text-2); font-size: 14px; }
        .ov-fail b { color: var(--text); font-size: 15px; }
        .ov-fail code, .ov-code { display: block; margin-top: 4px; font: 12px/1.5 var(--font-mono); color: #A8071A; overflow-wrap: anywhere; white-space: pre-wrap; }
        .ov-export { margin: 0; }

        /* ── กราฟแนวโน้ม ── */
        .ov-trend { margin: 0; }
        .ov-trend-plot { position: relative; touch-action: pan-y; border-radius: 8px; }
        .ov-trend-plot:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
        .ov-trend-plot svg { display: block; width: 100%; height: auto; user-select: none; -webkit-user-select: none; }
        .ov-trend .axis { font: 400 12px var(--font-body); fill: var(--text-2); }
        .ov-trend .axis.on { fill: var(--text); font-weight: 600; }
        .ov-trend .direct { font: 600 12px var(--font-body); fill: var(--primary); }
        .ov-trend .direct.muted { fill: var(--text-2); }
        .ov-trend .direct.ly { fill: #5B7FC4; font-weight: 400; }
        .ov-trend .partial { font: 600 12px var(--font-body); fill: var(--brand-700); }
        .ov-trend-tip {
          position: absolute; top: 6px; z-index: 5; display: grid; gap: 3px; padding: 10px 12px; pointer-events: none;
          background: var(--surface); border: 1px solid var(--border); border-radius: 10px; box-shadow: 0 10px 28px rgba(15,27,51,0.16);
          font-size: 12.5px; color: var(--text-2);
        }
        .ov-trend-tip b { color: var(--text); font-size: 13px; }
        .ov-trend-tip span { display: flex; align-items: center; gap: 6px; }
        .ov-trend-tip span i { width: 10px; height: 3px; border-radius: 2px; flex-shrink: 0; }
        .ov-trend-tip em { margin-left: auto; font-style: normal; color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
        .ov-trend-tip small { font-size: 12px; color: var(--text); }
        .ov-trend-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 12.5px; margin-top: 8px; }
        .ov-trend-legend span { display: inline-flex; align-items: center; gap: 6px; }
        .ov-ln { display: inline-block; width: 20px; height: 0; border-top: 3px solid #1F66E5; }
        .ov-ln.dashed { border-top: 2px dashed #94A0B4; }
        .ov-ln.dotted { border-top: 3px dotted #8DB4F8; }
        .ov-hollow { display: inline-block; width: 10px; height: 10px; border-radius: 9999px; border: 2px solid #1F66E5; background: #FFFFFF; }
        .ov-trend-table { margin-top: 10px; font-size: 13px; }
        .ov-trend-table summary { cursor: pointer; color: var(--primary); font-weight: 600; width: fit-content; border-radius: 6px; }
        .ov-trend-table table { margin-top: 8px; }

        /* ── Scorecard มุมมอง "ภาพรวม": แถว = ตัวชี้วัด · คอลัมน์ = บริษัท · ตัวเลขใหญ่ พื้นสีตามผล ── */
        .bd-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .bd { width: 100%; min-width: 640px; border-collapse: separate; border-spacing: 6px; table-layout: fixed; font-variant-numeric: tabular-nums; }
        .bd thead th { font-size: 20px; font-weight: 700; text-align: center; padding: 10px 6px; border-top: 5px solid var(--primary); border-radius: 10px 10px 0 0; background: var(--surface); color: var(--text); }
        .bd thead th.bd-group { background: #F6F9FF; }
        .bd thead th.bd-corner { border-top-color: transparent; text-align: left; font-size: 13px; font-weight: 600; color: var(--text-2); width: 23%; }
        .bd tbody th { text-align: left; vertical-align: middle; padding: 8px 6px 8px 0; font-size: 15px; font-weight: 600; color: var(--text); }
        .bd tbody th small { display: block; font-size: 12px; font-weight: 400; color: var(--text-2); margin-top: 2px; }
        .bd-cell { text-align: center; vertical-align: middle; padding: 12px 8px; border-radius: 10px; background: var(--alt); }
        .bd-cell.ok { background: #F6FFED; } .bd-cell.warn { background: #FFFBE6; } .bd-cell.bad { background: #FFF1F0; } .bd-cell.none { background: var(--alt); }
        .bd-cell.bd-na { color: #BFBFBF; font-size: 20px; }
        .bd-cell.bd-plain { background: var(--alt); }
        .bd-num { display: block; font-size: 28px; font-weight: 700; line-height: 1.15; white-space: nowrap; }
        .bd-main .bd-num { font-size: 36px; }
        .bd-count .bd-num { font-size: 24px; color: var(--text); }
        .bd-cell small { display: block; margin-top: 4px; font-size: 12.5px; color: var(--text-2); white-space: nowrap; }
        .bd-cell .scc-bar { display: block; margin: 8px 4px 2px; }
        .bd-amt { display: block; margin-top: 8px; }
        .bd-amt > span { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; padding: 1px 4px; }
        .bd-amt i { font-style: normal; font-size: 12.5px; color: var(--text-2); white-space: nowrap; }
        .bd-amt b { font-size: 17px; font-weight: 700; color: #0F2A6B; white-space: nowrap; }
        .bd-amt > span + span b { font-weight: 600; color: var(--text-2); }
        .bd-foot { margin: 6px 6px 0; font-size: 12.5px; color: var(--text-2); }
        /* ── Scorecard มุมมอง "รายสาขา": ตารางแบบ Excel ต่อบริษัท ── */
        .br-wrap { max-width: 1100px; margin: 0 auto; overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .br { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
        .br th, .br td { padding: 10px 12px; border-bottom: 1px solid var(--border); text-align: right; white-space: nowrap; font-size: 16px; color: var(--text); }
        .br thead th { font-size: 14px; font-weight: 700; color: var(--text-2); background: var(--alt); position: sticky; top: 0; z-index: 2; }
        .br thead th.br-co { text-align: left; font-size: 16px; color: var(--text); }
        .br tbody th { text-align: left; font-weight: 700; }
        .br td b { font-weight: 700; color: #0F2A6B; }
        .br-idx { font-weight: 700; font-size: 17px; text-align: center !important; }
        .br td.br-idx.ok { background: #D9F7BE; } .br td.br-idx.warn { background: #FFF1B8; } .br td.br-idx.bad { background: #FFD6D6; }
        .br tr.br-head th { text-align: left; font-size: 17px; font-weight: 800; padding: 18px 12px 8px; border-bottom: 2px solid var(--border); border-left: 0; background: var(--surface); }
        .br tbody:first-of-type tr.br-head th { padding-top: 10px; }
        .br tr.br-total th, .br tr.br-total td { font-weight: 700; background: #F6F9FF; border-top: 2px solid var(--text-2); }
        .br tr.br-grand th, .br tr.br-grand td { font-weight: 800; font-size: 17px; background: #E8EFFD; border-top: 3px double var(--text-2); }
        @media (max-width: 640px) { .br th, .br td { padding: 8px; font-size: 13.5px; } .br-idx { font-size: 14.5px; } }
        /* หัวบริษัทค้างด้านบนตอนเลื่อน: จอใหญ่ค้างกับหน้า · จอ ≤ 900px ตารางเลื่อนในกรอบของตัวเอง (หัว + คอลัมน์ซ้ายค้าง) */
        .bd thead th { position: sticky; top: 0; z-index: 3; box-shadow: 0 -6px 0 var(--surface), 0 6px 10px -8px rgba(15,27,51,.25); }
        @media (min-width: 901px) { .bd-wrap, .br-wrap { overflow: visible; } }
        @media (max-width: 900px) {
          .bd-wrap, .br-wrap { max-height: calc(100dvh - 140px); overflow: auto; overscroll-behavior: contain; }
          .bd-wrap .bd thead th.bd-corner { left: 0; z-index: 4; }
        }
        @media (max-width: 640px) {
          .bd { min-width: 680px; border-spacing: 4px; }
          .bd thead th { font-size: 16px; }
          .bd thead th.bd-corner, .bd tbody th { position: sticky; left: 0; z-index: 1; background: var(--surface); }
          .bd tbody th { font-size: 13.5px; }
          .bd-num { font-size: 22px; } .bd-main .bd-num { font-size: 26px; } .bd-count .bd-num { font-size: 19px; }
          .bd-cell { padding: 10px 4px; }
          .bd-cell small { white-space: normal; font-size: 11.5px; line-height: 1.35; }
          .bd-amt > span { flex-direction: column; align-items: center; gap: 0; }
          .bd-amt b { font-size: 13.5px; }
        }

        /* ── Scorecard ตารางละเอียด: 7 ข้อในตารางเดียว (หัวข้อ = กลุ่มแถว · คอลัมน์ = บริษัท) ── */
        .sm-wrap { overflow-x: auto; -webkit-overflow-scrolling: touch; }
        .sm { width: 100%; min-width: 760px; border-collapse: collapse; table-layout: fixed; font-size: 14px; font-variant-numeric: tabular-nums; }
        .sm col.sm-c1 { width: 19%; } .sm col.sm-c2 { width: 19%; }
        .sm thead th { font-size: 16px; font-weight: 700; text-align: right; padding: 8px 10px; border-top: 4px solid var(--primary); border-bottom: 1px solid var(--border); background: var(--surface); }
        .sm thead th.sm-group { background: #F6F9FF; }
        .sm thead th.sm-corner { text-align: left; border-top-color: transparent; font-size: 13px; font-weight: 600; color: var(--text-2); }
        .sm tbody { border-top: 2px solid var(--border); }
        .sm tbody.sm-alt { background: #FAFBFD; }
        .sm td, .sm th { padding: 4px 10px; vertical-align: middle; }
        .sm td.r { text-align: right; white-space: nowrap; }
        .sm td.sm-group { background: rgba(31, 102, 229, .04); }
        .sm .sm-title { text-align: left; font-size: 14px; font-weight: 700; color: var(--text); vertical-align: top; padding-top: 7px; }
        .sm .sm-title small { display: block; font-size: 11.5px; font-weight: 400; color: var(--text-2); margin-top: 2px; line-height: 1.35; }
        .sm .sm-label { font-size: 13px; color: var(--text-2); }
        .sm .sm-label small { font-size: 11px; margin-left: 4px; }
        .sm td b { color: var(--text); }
        .sm .sc-chip { font-size: 13.5px; padding: 1px 8px; }
        .sm-types { display: inline-flex; flex-wrap: wrap; justify-content: flex-end; gap: 2px 10px; }
        .sm-types small { color: var(--text-2); font-size: 11px; }
        @media (max-width: 640px) {
          .sm { min-width: 0; width: 640px; font-size: 13px; }
          .sm col.sm-c1 { width: 96px; } .sm col.sm-c2 { width: 112px; }
          .sm td, .sm th { padding: 4px 6px; }
          .sm thead th { font-size: 14px; }
          .sm .sm-title { font-size: 12.5px; }
          .sm .sm-title small, .sm .sm-label small { display: none; }
          .sm .sm-label { position: sticky; left: 0; z-index: 1; background: var(--surface); font-size: 12px; box-shadow: 1px 0 0 var(--border); }
          .sm tbody.sm-alt .sm-label { background: #FAFBFD; }
          .sm .sc-chip { font-size: 12.5px; padding: 1px 6px; }
        }
`;
