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
`;
