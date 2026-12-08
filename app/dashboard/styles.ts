// CSS ของทุกหน้าใน /dashboard (โหลดครั้งเดียวที่ layout)
// โครงตาม design.md · สีหลักตามโลโก้ RSM
export const DASHBOARD_CSS = `
        @import url('https://api.fontshare.com/v2/css?f[]=general-sans@600&display=swap');
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,600&family=IBM+Plex+Sans+Thai:wght@400;600&family=JetBrains+Mono&display=swap');

        /* ── tokens: โครงตาม design.md, สีหลักตามโลโก้ RSM (#3078F8) ── */
        :root {
          --brand: #3078F8; --brand-50: #EEF4FF; --brand-100: #DBE7FE; --brand-700: #1A55C2; --brand-900: #0D2B6B;
          --primary: #1F66E5; --primary-hover: #1A55C2; --ring: rgba(48,120,248,0.22);
          --neutral: #94A0B4; --bg: #F3F6FB; --surface: #FFFFFF;
          --text: #0F1B33; --text-2: #5B6478; --border: #E3E8F0; --track: #EDF1F7; --alt: #F1F5FB;
          --success: #10B981; --warning: #F59E0B; --error: #EF4444;
          --font-display: 'General Sans', 'IBM Plex Sans Thai', system-ui, sans-serif;
          --font-body: 'DM Sans', 'IBM Plex Sans Thai', system-ui, sans-serif;
          --font-mono: 'JetBrains Mono', ui-monospace, monospace;
        }
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: var(--bg); color: var(--text); font-family: var(--font-body); font-size: 15px; font-weight: 400; line-height: 1.5; }
        b, strong, th { font-weight: 600; }
        .muted { color: var(--text-2); }
        .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--text-2); }
        .dot { display: inline-block; width: 8px; height: 8px; border-radius: 9999px; margin-right: 6px; vertical-align: 1px; flex-shrink: 0; }

        /* ── โครงหน้า: sidebar ซ้าย + เนื้อหา ── */
        .shell { display: flex; min-height: 100vh; }
        .sidebar {
          position: sticky; top: 0; height: 100vh; width: 248px; flex-shrink: 0; z-index: 20;
          display: flex; flex-direction: column; gap: 24px; padding: 20px 16px;
          background: linear-gradient(180deg, var(--primary) 0%, var(--brand-900) 100%); color: #FFFFFF;
        }
        .sb-brand { display: flex; align-items: center; gap: 12px; padding: 4px 8px; }
        .sb-logo { width: 44px; height: 44px; border-radius: 9999px; box-shadow: 0 0 0 3px rgba(255,255,255,0.9); flex-shrink: 0; }
        .sb-brand-text { display: flex; flex-direction: column; min-width: 0; }
        .sb-brand-text b { font: 600 16px var(--font-display); letter-spacing: 0.02em; }
        .sb-brand-text span { font-size: 12px; color: rgba(255,255,255,0.72); }
        .sb-group { display: flex; flex-direction: column; gap: 4px; }
        .sb-group-title { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: rgba(255,255,255,0.6); padding: 0 12px 6px; }
        .sb-item {
          display: flex; align-items: center; gap: 12px; padding: 10px 12px; border-radius: 10px;
          color: rgba(255,255,255,0.85); text-decoration: none; font-size: 14px; transition: background .2s, color .2s;
        }
        .sb-item:hover { background: rgba(255,255,255,0.12); color: #FFFFFF; }
        .sb-item.active { background: #FFFFFF; color: var(--primary); font-weight: 600; box-shadow: 0 6px 16px rgba(13,43,107,0.25); }
        .sb-item svg { flex-shrink: 0; }
        .sb-spacer { flex: 1; }
        .sb-logout {
          margin-left: auto; width: 36px; height: 36px; flex-shrink: 0; display: grid; place-items: center;
          border: none; border-radius: 10px; background: rgba(255,255,255,0.14); color: #FFFFFF; cursor: pointer; transition: background .2s;
        }
        .sb-logout:hover { background: #EF4444; }
        .sb-logout:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(255,255,255,0.5); }
        .hero-side { display: flex; flex-direction: column; align-items: flex-end; gap: 12px; }
        .hero-logout {
          display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 16px; border-radius: 9999px; cursor: pointer;
          border: 1px solid rgba(255,255,255,0.45); background: rgba(255,255,255,0.14); color: #FFFFFF; font: 600 14px var(--font-body); transition: background .2s, color .2s;
        }
        .hero-logout:hover { background: #FFFFFF; color: var(--error); }
        .hero-logout:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(255,255,255,0.5); }
        @media (max-width: 640px) { .hero-side { align-items: flex-start; width: 100%; } }
        .sb-user { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 12px; background: rgba(255,255,255,0.1); min-width: 0; }
        .sb-avatar { width: 34px; height: 34px; border-radius: 9999px; background: #FFFFFF; color: var(--primary); display: grid; place-items: center; font: 600 15px var(--font-body); flex-shrink: 0; }
        .sb-user-text { display: flex; flex-direction: column; min-width: 0; }
        .sb-user-text b { font-size: 13px; color: #FFFFFF; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .sb-user-text span { font-size: 11px; color: rgba(255,255,255,0.72); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .main { flex: 1; min-width: 0; }
        @media (max-width: 960px) {
          .sidebar { width: 72px; padding: 16px 10px; align-items: center; }
          .sb-brand { padding: 0; }
          .sb-brand-text, .sb-group-title, .sb-label, .sb-user-text { display: none; }
          .sb-user { padding: 6px; background: transparent; flex-direction: column; }
          .sb-logout { margin-left: 0; }
          .sb-item { justify-content: center; padding: 12px; }
        }
        /* โลโก้ในหัวเพจ / ปุ่มออกจากระบบในแถบล่าง: แสดงเฉพาะมือถือ (sidebar ย้ายไปเป็นแถบเมนูล่าง) */
        .hero-brand, .sb-item.sb-out { display: none; }
        /* มือถือ: เมนูเป็นแถบล่างค้างไว้ตลอด (เนื้อหาเต็มจอ) · โลโก้ย้ายไปหัวเพจ · ออกจากระบบใช้ปุ่มในหัวเพจ */
        @media (max-width: 640px) {
          .shell { display: block; }
          .main { padding-bottom: calc(86px + env(safe-area-inset-bottom)); }
          .sidebar {
            position: fixed; top: auto; bottom: 0; left: 0; right: 0; height: auto; width: 100%; z-index: 50;
            flex-direction: row; gap: 0; padding: 6px 4px calc(6px + env(safe-area-inset-bottom));
            background: rgba(255,255,255,0.97); color: var(--text); border-top: 1px solid var(--border);
            box-shadow: 0 -6px 20px rgba(15,27,51,0.08); backdrop-filter: blur(8px);
          }
          .sb-brand, .sb-spacer, .sb-user, .sb-group-title { display: none; }
          .sb-group { flex-direction: row; justify-content: space-around; align-items: stretch; gap: 2px; width: 100%; }
          .sb-item {
            flex: 1 1 0; min-width: 0; flex-direction: column; justify-content: flex-start; align-items: center; gap: 4px;
            padding: 6px 2px; border-radius: 10px; color: var(--text-2); font-size: 11.5px; line-height: 1.25; text-align: center;
          }
          .sb-item:hover { background: var(--brand-50); color: var(--primary); }
          .sb-item.active { background: transparent; color: var(--primary); font-weight: 600; box-shadow: none; }
          .sb-item.active svg { filter: drop-shadow(0 2px 6px rgba(31,102,229,0.35)); }
          .sb-label { display: block; overflow-wrap: anywhere; }
          .sb-item.sb-out { display: flex; border: none; background: transparent; font-family: inherit; cursor: pointer; color: var(--error); }
          .sb-item.sb-out:hover { background: #FFF1F0; color: var(--error); }
          .hero-logout { display: none; }
          .hero-brand { display: flex; align-items: center; gap: 8px; margin-bottom: 10px; }
          .hero-brand img { width: 36px; height: 36px; border-radius: 9999px; box-shadow: 0 0 0 2px rgba(255,255,255,0.9); }
          .hero-brand b { font: 600 14px var(--font-display); letter-spacing: 0.02em; }
          .hero-brand span { display: block; font-size: 11px; color: rgba(255,255,255,0.75); }
        }

        /* ── segmented / tabs (สิ่งที่กดได้ = สีแบรนด์) ── */
        /* ── Scorecard แบบการ์ด ── */
        .scc-toggles { display: flex; gap: 8px; flex-wrap: wrap; }
        .scc-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px; align-items: start; }
        .scc { border: 1px solid var(--border); border-top: 4px solid var(--primary); border-radius: 12px; padding: 14px 16px; display: flex; flex-direction: column; gap: 12px; background: var(--surface); min-width: 0; }
        .scc-group { background: #F6F9FF; border-top-color: #0F2A6B; }
        .scc-head { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
        .scc-head b { font-size: 18px; display: inline-flex; align-items: center; gap: 6px; }
        .scc-head .muted { font-size: 12px; text-align: right; }
        .scc-hero { display: grid; gap: 6px; }
        .scc-big { font-size: 34px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
        .scc-big.good { color: #389E0D; } .scc-big.bad { color: #CF1322; }
        .scc-bar { position: relative; height: 10px; border-radius: 999px; background: var(--track); overflow: visible; }
        .scc-fill { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 999px; }
        .scc-fill.good { background: #52C41A; } .scc-fill.bad { background: #FF7875; }
        .scc-tg { position: absolute; top: -4px; bottom: -4px; width: 2px; background: #0F1B33; border-radius: 2px; }
        .scc-cap { font-size: 12.5px; color: var(--text-2); font-variant-numeric: tabular-nums; }
        .scc-list { list-style: none; margin: 0; padding: 0; display: grid; }
        .scc-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 7px 0; border-top: 1px solid #EEF1F6; cursor: help; }
        .scc-label { display: grid; font-size: 14px; font-weight: 600; }
        .scc-label small { font-size: 11.5px; font-weight: 400; color: var(--text-2); font-variant-numeric: tabular-nums; }
        .scc-val { flex: none; }
        .scc-val .sc-chip { font-size: 13.5px; }
        .scc-stats { display: grid; gap: 4px; background: var(--alt); border-radius: 8px; padding: 6px 10px; }
        .scc-stats > div { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 3px 0; }
        .scc-group .scc-stats { background: #fff; }
        .scc-stats span { font-size: 13px; color: var(--text-2); }
        .scc-stats span small { font-size: 11.5px; margin-left: 4px; }
        .scc-stats b { font-size: 15px; font-variant-numeric: tabular-nums; }
        .scc-types { width: 100%; border-collapse: collapse; font-size: 12.5px; font-variant-numeric: tabular-nums; }
        .scc-types th { font-size: 11.5px; color: var(--text-2); font-weight: 600; text-align: left; padding: 4px 2px; border-bottom: 1px solid var(--border); }
        .scc-types td { padding: 5px 2px; border-bottom: 1px solid #F0F2F6; }
        .scc-types .r { text-align: right; }
        .scc-note { margin: 12px 0 0; font-size: 13px; color: var(--text-2); line-height: 1.6; }
        .seg { display: inline-flex; gap: 2px; padding: 3px; background: var(--alt); border-radius: 8px; }
        .seg button { border: none; background: transparent; font: 400 13px var(--font-body); color: var(--text-2); padding: 6px 14px; border-radius: 6px; cursor: pointer; white-space: nowrap; transition: color .2s, background .2s; }
        .seg button:hover { color: var(--text); }
        .seg button.on { background: var(--primary); color: #FFFFFF; font-weight: 600; }
        .seg button:focus-visible { box-shadow: 0 0 0 3px var(--ring); }

        /* ── layout ── */
        .container { max-width: 1280px; margin: 0 auto; padding: 0 32px 64px; display: flex; flex-direction: column; gap: 24px; }
        /* หัวหน้าเพจสีแบรนด์ + ฟอร์ม filter วางทับขอบล่าง */
        .hero {
          position: relative; overflow: hidden; color: #FFFFFF; padding: 32px 32px 72px;
          background: linear-gradient(120deg, var(--primary) 0%, var(--brand) 60%, #5B9BFF 100%);
        }
        .hero::after { content: ''; position: absolute; right: -80px; top: -120px; width: 360px; height: 360px; border-radius: 9999px; background: rgba(255,255,255,0.08); }
        .hero::before { content: ''; position: absolute; right: 160px; bottom: -160px; width: 280px; height: 280px; border-radius: 9999px; background: rgba(255,255,255,0.06); }
        .hero-inner { position: relative; z-index: 1; max-width: 1280px; margin: 0 auto; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; }
        .hero .crumb { font-size: 13px; color: rgba(255,255,255,0.75); }
        .hero h1 { font: 600 32px/1.15 var(--font-display); letter-spacing: -0.03em; margin-top: 4px; }
        .hero p { color: rgba(255,255,255,0.85); font-size: 15px; margin-top: 6px; }
        .hero-chips { display: flex; gap: 8px; flex-wrap: wrap; }
        .hero-chip { font-size: 13px; padding: 6px 12px; border-radius: 9999px; background: rgba(255,255,255,0.16); border: 1px solid rgba(255,255,255,0.25); white-space: nowrap; }
        .filters-wrap { margin-top: -48px; position: relative; z-index: 2; }
        .filters-wrap .card { box-shadow: 0 12px 32px rgba(13,43,107,0.12); }
        .section { display: flex; flex-direction: column; gap: 16px; }
        .section-title { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
        .section-title h2 { font: 600 20px var(--font-display); letter-spacing: -0.02em; display: flex; align-items: center; gap: 10px; }
        .section-title h2::before { content: ''; width: 4px; height: 20px; border-radius: 9999px; background: var(--brand); }
        .section-title span { font-size: 13px; color: var(--text-2); }
        .grid-2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; align-items: start; }
        .grid-3 { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; }
        @media (max-width: 1024px) { .grid-3 { grid-template-columns: 1fr; } }
        @media (max-width: 900px) { .grid-2 { grid-template-columns: 1fr; } }

        /* ── card: แบน มีเส้นขอบ ไม่มีเงา (เงาเฉพาะของที่กดได้ตอน hover) ── */
        .card { container: card / inline-size; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 20px 24px; min-width: 0; box-shadow: 0 1px 2px rgba(15,27,51,0.04), 0 6px 20px rgba(15,27,51,0.04); }
        .card-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 16px; }
        .card-title { font: 600 16px var(--font-display); letter-spacing: -0.02em; }
        .card-sub { font-size: 13px; color: var(--text-2); }
        .empty { color: var(--text-2); text-align: center; padding: 32px 0; font-size: 13px; }
        .pill { font-size: 12px; color: var(--text-2); background: var(--alt); border-radius: 9999px; padding: 2px 10px; white-space: nowrap; }
        .note { font-size: 12px; color: #92400E; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 8px; padding: 8px 12px; }

        /* ── ฟอร์ม ── */
        .filters { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 12px; }
        .field { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .field-label { font-size: 12px; color: var(--text-2); }
        .field select, .input {
          height: 38px; padding: 0 14px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface);
          font: 400 14px var(--font-body); color: var(--text); outline: none; min-width: 150px; transition: border-color .2s, box-shadow .2s;
        }
        .field select:focus, .input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px var(--ring); }
        .field select:disabled { background: var(--alt); color: var(--neutral); }
        .arrow { color: var(--neutral); padding-bottom: 8px; }
        .filters-hint { font-size: 12px; color: var(--neutral); margin-left: auto; padding-bottom: 10px; }
        /* ── STANGS KPI & Compliance ── */
        .stg-filter-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px 14px; }
        .stg-filter-grid .field, .stg-filter-grid select, .stg-filter-grid input { min-width: 0; width: 100%; }
        .stg-filter-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--border); }
        .stg-filter-bar .seg button { font-size: 14px; padding: 7px 14px; }
        .stg-export { margin-left: auto; display: inline-flex; gap: 8px; flex-wrap: wrap; }
        .stg-filter-note { margin: 10px 0 0; font-size: 12.5px; color: var(--text-2); }
        .stg-band { border-radius: 12px; overflow: hidden; border: 1px solid var(--border); background: var(--surface); }
        .stg-band-head { background: #0D2B6B; color: #FFFFFF; font-size: 13px; letter-spacing: .04em; padding: 7px 16px; text-transform: uppercase; }
        .stg-band-head b { margin-right: 6px; }
        .stg-tiles { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); }
        .stg-tile { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 14px 10px 16px; text-align: center; border-left: 1px solid rgba(15,27,51,.06); }
        .stg-tile:first-child { border-left: none; }
        .stg-tile-label { font-size: 12.5px; font-weight: 600; color: var(--text-2); }
        .stg-tile-val { font-size: 28px; font-weight: 700; line-height: 1.15; font-variant-numeric: tabular-nums; }
        .stg-tile-sub { font-size: 12px; color: var(--text-2); }
        .stg-blue .stg-tiles { background: #E3EEFF; } .stg-blue .stg-tile-val { color: #1F66E5; }
        .stg-green .stg-tiles { background: #E3F6EA; } .stg-green .stg-tile-val { color: #18794E; }
        .stg-orange .stg-tiles { background: #FFF1E3; } .stg-orange .stg-tile-val { color: #C2410C; }
        .stg-warn { display: block; margin-bottom: 6px; padding: 8px 12px; border-radius: 8px; background: #FFF7E6; color: #AD4E00; font-weight: 600; }
        .stg-band-note { margin: 0; padding: 10px 16px; font-size: 12.5px; color: var(--text-2); line-height: 1.6; border-top: 1px solid var(--border); }
        .stg-table { font-size: 14px; table-layout: fixed; width: 100%; }
        .stg-table th:nth-child(1) { width: 48px; } .stg-table th:nth-child(2) { width: 14%; } .stg-table th:nth-child(3) { width: 17%; }
        .stg-table th:nth-child(4) { width: 17%; } .stg-table th:nth-child(5) { width: 18%; } .stg-table th:nth-child(7) { width: 116px; }
        /* ป้าย : ตัวเลข เรียงตรงกันทุกแถว */
        .stg-kv { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 3px 10px; margin: 0; font-size: 13px; line-height: 1.45; }
        .stg-kv dt { color: var(--neutral); white-space: nowrap; }
        .stg-kv dd { margin: 0; text-align: right; color: var(--text); font-variant-numeric: tabular-nums; white-space: nowrap; }
        .stg-kv dd b { font-weight: 700; }
        .stg-kv dd.stg-red, .stg-kv .stg-red { color: #C81E1E; font-weight: 700; }
        /* แผนทั้งทริปเทียบมาตรฐาน 600 / เดือน */
        .stg-plan { display: inline-block; padding: 1px 7px; border-radius: 6px; font-weight: 700; white-space: nowrap; }
        .stg-plan-ok { background: #E3F6EA; color: #18794E; }
        .stg-plan-over { background: #FFF1E0; color: #B45309; }
        .stg-plan-overHigh { background: #FFE4E4; color: #B91C1C; }
        .stg-plan-under { background: #E6F1FF; color: #1D4ED8; }
        .stg-plan-underLow { background: #F1E8FF; color: #6D28D9; }
        .stg-plan-none { font-weight: 400; color: var(--neutral); }
        .stg-plan-note { font-size: 12px; margin-top: 2px; line-height: 1.4; }
        .stg-plan-txt-ok { color: #18794E; } .stg-plan-txt-over { color: #B45309; } .stg-plan-txt-overHigh { color: #B91C1C; font-weight: 600; }
        .stg-plan-txt-under { color: #1D4ED8; } .stg-plan-txt-underLow { color: #6D28D9; font-weight: 600; }
        .stg-big { font-size: 16px; }
        .stg-cell .stg-kv { margin-top: 4px; }
        .stg-table td { padding-top: 16px; padding-bottom: 16px; }
        .stg-table td:nth-child(3), .stg-table td:nth-child(4), .stg-table td:nth-child(5) { padding-right: 18px; }
        .stg-rank { font-size: 15px; font-weight: 700; color: var(--neutral); }
        /* ตัวกรองบนตาราง Seller Monitoring */
        .stg-tbar { display: grid; grid-template-columns: minmax(200px, 2fr) repeat(3, minmax(140px, 1fr)) auto; gap: 10px 12px; align-items: end; margin: 4px 0 14px; padding: 12px; border: 1px solid var(--border); border-radius: 12px; background: var(--alt, #F7F9FC); }
        .stg-tbar .field { margin: 0; min-width: 0; }
        .store-box.seller-combo { flex: none; display: block; position: relative; width: 100%; }
        .seller-combo .input { width: 100%; padding-right: 30px; }
        .seller-combo-caret { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); pointer-events: none; color: var(--text-2); font-size: 12px; }
        .seller-combo-main { font-size: 14px; } .seller-combo-main span { color: var(--text-2); margin-left: 4px; }
        .seller-combo-sub { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-2); }
        .store-suggest-item.on { box-shadow: inset 3px 0 0 var(--primary); }
        .stg-tbar select, .stg-tbar .input { width: 100%; }
        .stg-tbar-n { align-self: end; padding-bottom: 10px !important; justify-self: end; font-size: 13px; font-weight: 600; color: var(--text-2); white-space: nowrap; padding-bottom: 2px; }
        @media (max-width: 900px) { .stg-tbar { grid-template-columns: 1fr 1fr; } .stg-tbar-q, .stg-tbar-sort { grid-column: 1 / -1; } .stg-tbar-n { grid-column: 1 / -1; justify-self: start; } }
        .stg-cell { display: flex; flex-direction: column; gap: 4px; line-height: 1.4; }
        .stg-cell.r { align-items: flex-end; text-align: right; }
        .stg-main { font-size: 17px; font-weight: 700; color: var(--text); font-variant-numeric: tabular-nums; }
        .stg-main small { font-size: 12.5px; font-weight: 500; color: var(--text-2); }
        .stg-sub { font-size: 12.5px; color: var(--neutral); }
        .stg-ok { font-size: 13px; color: #18794E; font-weight: 600; }
        .stg-facts { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; margin-bottom: 12px; }
        .stg-facts > div { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; }
        .stg-facts span { font-size: 12px; color: var(--text-2); }
        .stg-facts b { font-size: 15px; font-variant-numeric: tabular-nums; }
        .stg-chips.stg-chips-row { grid-template-columns: repeat(5, minmax(0, 1fr)); margin-bottom: 14px; }
        .stg-table td { vertical-align: top; overflow-wrap: anywhere; }
        /* ลำดับ: เลข 2–3 หลักต้องอยู่บรรทัดเดียว ไม่ตัดเป็น 1 / 0 */
        .stg-table td.stg-rank { overflow-wrap: normal; word-break: keep-all; white-space: nowrap; font-variant-numeric: tabular-nums; padding-left: 4px; padding-right: 4px; }
        .stg-row { cursor: pointer; }
        .stg-row:hover td { background: #F6F9FF; }
        .stg-row.on td { background: #EAF1FF; }
        .stg-idle td { color: var(--neutral); }
        .stg-future td { color: var(--neutral); }
        .stg-who, .stg-stack { display: flex; flex-direction: column; gap: 3px; font-size: 13px; }
        .stg-who b { font-size: 15px; } .stg-stack.r { align-items: flex-end; }
        .stg-stack b { font-size: 15px; }
        .stg-red { color: #C81E1E; font-weight: 700; }
        .stg-meter { display: block; height: 6px; border-radius: 9999px; background: var(--track); overflow: hidden; }
        .stg-meter > span { display: block; height: 100%; background: #1F66E5; border-radius: 9999px; }
        .stg-meter > span.low { background: #F59E0B; } .stg-meter > span.bad { background: #EF4444; }
        .stg-chips { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
        .stg-chip { display: flex; justify-content: space-between; gap: 8px; font-size: 12.5px; padding: 3px 10px; border-radius: 9999px; background: var(--alt); color: var(--text-2); white-space: nowrap; }
        .stg-chip > span:first-child { overflow: hidden; text-overflow: ellipsis; }
        .stg-filter-grid input[type="date"] { height: 38px; min-width: 0; width: 100%; flex: none; padding: 0 8px; }
        /* แต่ละข้อมูลอยู่คนละบรรทัด (ป้ายเล็ก + ตัวเลขหนา) */
        .stg-lines > span { line-height: 1.45; }
        .stg-lines b { font-size: 14px; }
        /* ปุ่มดูรายละเอียด: บอกให้รู้ว่ากดได้ */
        .stg-more {
          border: 1px solid var(--brand-100); background: var(--brand-50); color: var(--brand-700); font: 600 12.5px var(--font-body);
          padding: 5px 10px; border-radius: 8px; cursor: pointer; white-space: nowrap;
        }
        .stg-more:hover { background: var(--brand-100); }
        .stg-more.on { background: var(--primary); border-color: var(--primary); color: #FFFFFF; }
        .stg-more:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
        .stg-day { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
        .stg-chip b { font-weight: 700; color: var(--text); }
        .stg-chip.bad { background: #FFE4E4; color: #A8071A; } .stg-chip.bad b { color: #A8071A; }
        .stg-total { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
        .stg-total b { font-size: 20px; color: #A8071A; } .stg-total .stg-meter { width: 100%; }
        .stg-detail { scroll-margin-top: 16px; border: 1px solid var(--brand-100); }
        .stg-advice { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
        .stg-advice > div { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border-radius: 10px; background: var(--brand-50); }
        .stg-advice > div:first-child { background: #FFF1F1; }
        .stg-days { font-size: 14px; }
        .stg-visits-row td { background: #FAFBFD; padding: 8px 12px 12px; }
        /* ร้านที่เข้าพบในวัน: เวลา | ร้าน + ประเภท | นาที | ห่างร้าน | สถานะ | ขายได้ */
        .stg-visits { display: flex; flex-direction: column; gap: 3px; }
        .stg-vhead, .stg-vrow { display: grid; grid-template-columns: 92px minmax(0, 1.5fr) 52px 92px 120px minmax(0, 1.6fr); gap: 10px; align-items: baseline; padding: 5px 8px; border-radius: 6px; font-size: 13px; }
        .stg-vhead { font-size: 12px; font-weight: 600; color: var(--text-2); border-bottom: 1px solid var(--border); border-radius: 0; }
        .stg-vrow.warn { background: #FFF5F5; }
        .stg-vrow .r, .stg-vhead .r { text-align: right; }
        .stg-pt { display: inline-block; font-size: 11px; font-weight: 700; padding: 1px 7px; border-radius: 9999px; vertical-align: 1px; }
        .stg-pt-plan { background: #E3F6EA; color: #18794E; }
        .stg-pt-moved { background: #FFF1E0; color: #B45309; }
        .stg-pt-adhoc { background: #EEF2F7; color: #475569; }
        .stg-sale { font-size: 12.5px; line-height: 1.45; }
        .stg-docs { display: block; color: var(--neutral); font-size: 11.5px; }
        .stg-novisit { margin-top: 10px; }
        .stg-visits .t { font-variant-numeric: tabular-nums; color: var(--text-2); }
        @media (max-width: 1100px) {
          .stg-filter-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .stg-facts { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .stg-chips.stg-chips-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .stg-tiles { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (max-width: 640px) {
          .stg-filter-grid { grid-template-columns: 1fr 1fr; }
          .stg-seller-field { grid-column: 1 / -1; }
          .stg-export { margin-left: 0; width: 100%; }
          .stg-export > button { flex: 1 1 0; }
          .stg-filter-bar .seg { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
          .stg-filter-bar .seg button { white-space: normal; padding: 8px; }
          .stg-tiles { grid-template-columns: 1fr 1fr; }
          .stg-tile { border-left: none; border-top: 1px solid rgba(15,27,51,.06); }
          .stg-tile-val { font-size: 22px; }
          .stg-table { table-layout: auto; }
          .stg-advice { grid-template-columns: 1fr; }
          .stg-facts, .stg-chips.stg-chips-row { grid-template-columns: 1fr; }
          .stg-cell.r { align-items: flex-end; }
          .stg-vhead { display: none; }
          .stg-vrow { grid-template-columns: 1fr 1fr; }
          .stg-vrow .n, .stg-vrow .stg-sale { grid-column: 1 / -1; }
        }
        /* ปุ่มอัปเดตยอดขาย (หน้าสถานะระบบ) */
        .st-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        .data-refresh { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 14px; margin-top: 12px; }
        /* แถบ Export Excel (ร้านค้า / ร้านเครดิต) */
        .export-bar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; margin: 4px 0 16px; padding: 12px 14px; border: 1px dashed var(--brand-100); border-radius: 12px; background: var(--brand-50); }
        .export-card .export-bar { margin: 0; border: none; padding: 0; background: transparent; }
        .export-title { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; color: var(--brand-700); margin-right: 4px; }
        .export-bar .btn, .export-bar .clear-btn { min-width: 96px; }
        .export-hint { flex-basis: 100%; font-size: 12.5px; color: var(--text-2); }
        /* แถบลัดไปหัวข้อ: แสดงเฉพาะจอ ≤ 900px · ค้างด้านบนตอนเลื่อน · เลื่อนซ้าย-ขวาได้ */
        .sec-nav { display: none; }
        .sec-anchor { scroll-margin-top: 72px; }
        @media (max-width: 900px) {
          .sec-nav {
            display: flex; gap: 8px; overflow-x: auto; scrollbar-width: none; -webkit-overflow-scrolling: touch;
            position: sticky; top: 0; z-index: 40; margin: -8px 0 -8px; padding: 10px 2px;
            background: rgba(243,246,251,0.94); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border);
          }
          .sec-nav::-webkit-scrollbar { display: none; }
          .sec-nav button {
            flex-shrink: 0; border: 1px solid var(--border); background: var(--surface); color: var(--text-2);
            font: 500 14px var(--font-body); padding: 8px 14px; border-radius: 9999px; cursor: pointer; white-space: nowrap;
          }
          .sec-nav button.on { background: var(--primary); border-color: var(--primary); color: #FFFFFF; font-weight: 600; }
          .sec-nav button:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
        }
        /* ปุ่มลัด 3 / 6 / 12 เดือนย้อนหลัง — แถวเต็มความกว้างใต้ตัวกรอง */
        .range-presets { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding-top: 12px; border-top: 1px solid var(--border, #EEF0F4); }
        .range-presets .seg button { font-size: 14px; padding: 7px 16px; }
        .range-presets-note { font-size: 12px; color: var(--neutral); }
        .btn { height: 38px; padding: 0 16px; border-radius: 6px; font: 600 14px var(--font-body); cursor: pointer; transition: transform .2s, box-shadow .2s, background .2s; }
        .btn:hover { transform: translateY(-1px); }
        .btn-primary { background: var(--primary); color: #FAFAFA; border: 1px solid var(--primary); }
        .btn-primary:hover { background: var(--primary-hover); box-shadow: 0 4px 12px rgba(99,102,241,0.35); }
        .btn-secondary { background: transparent; color: var(--text); border: 1px solid var(--border); }
        .btn-secondary:hover { border-color: var(--primary); color: var(--primary); }
        .btn:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }

        /* ── แท่ง % + ขีด Time gone + ป้ายสถานะ ── */
        /* แท่งแบบ Ant Design Progress: พื้นเทาอ่อน ขอบมน แท่งค่อย ๆ วิ่งเติมตอนโหลด */
        .bar { position: relative; display: block; width: 100%; background: #F0F0F0; border-radius: 100px; overflow: hidden; }
        .bar-md { height: 8px; }
        .bar-sm { height: 8px; }
        .bar-fill { position: absolute; inset: 0 auto 0 0; border-radius: 100px; transform-origin: left center; animation: bar-grow .9s cubic-bezier(.08,.82,.17,1) both; }
        @keyframes bar-grow { from { transform: scaleX(0); } }
        @media (prefers-reduced-motion: reduce) { .bar-fill { animation: none; } }
        /* ตำแหน่ง Time gone = ช่องขาวบาง ๆ ในแท่ง (แทนขีดดำ) */
        .bar-tick { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: #FFFFFF; box-shadow: 0 0 0 0.5px rgba(0,0,0,0.08); }
        .chip { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; padding: 2px 10px; border-radius: 9999px; white-space: nowrap; }
        .chip-dot { width: 6px; height: 6px; border-radius: 9999px; background: currentColor; }
        /* ป้ายสถานะแบบ Ant Design Tag */
        .chip-ok   { color: #389E0D; background: #F6FFED; box-shadow: inset 0 0 0 1px #B7EB8F; }
        .chip-warn { color: #AD6800; background: #FFFBE6; box-shadow: inset 0 0 0 1px #FFE58F; }
        .chip-bad  { color: #CF1322; background: #FFF1F0; box-shadow: inset 0 0 0 1px #FFA39E; }
        .chip-none { color: var(--text-2); background: var(--alt); }
        .growth { font-size: 12px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .growth-up { color: #389E0D; }
        .growth-down { color: #CF1322; }
        .growth-none { color: var(--neutral); }
        .pct-cell { display: inline-flex; align-items: center; justify-content: flex-end; gap: 8px; width: 100%; }
        .pct-cell .bar { width: 88px; flex-shrink: 0; }
        .pct-cell b { min-width: 48px; text-align: right; font-variant-numeric: tabular-nums; }

        /* ── KPI แถวบน ── */
        .kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); padding: 0; }
        .kpi { display: flex; flex-direction: column; gap: 8px; padding: 20px 24px; border-left: 1px solid var(--border); min-width: 0; }
        .kpi:first-child { border-left: none; }
        .kpi-val { font: 600 28px/1.1 var(--font-display); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
        .kpi-top { display: flex; align-items: center; gap: 10px; }
        .kpi-ic { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; background: var(--brand-50); color: var(--primary); flex-shrink: 0; }
        .kpi-cap { font-size: 12px; color: var(--text-2); }
        @media (max-width: 900px) {
          .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .kpi:nth-child(3) { border-left: none; }
          .kpi:nth-child(n+3) { border-top: 1px solid var(--border); }
        }
        /* แถบ KPI 3 ช่อง: Target → Base → Time gone (ตัวเลขใหญ่ อ่านง่าย) */
        .kpis.kpis-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .kpis-3 .kpi-val { font-size: 34px; }
        .kpi-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 4px; align-items: end; }
        .kpi-pair > span { display: grid; gap: 2px; min-width: 0; }
        .kpi-pair small { font-size: 12px; color: var(--text-2); overflow-wrap: anywhere; }
        .kpi-pair b { font: 600 22px/1.2 var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
        .kpi-pair b.kpi-goal { color: var(--brand-700); font-size: 24px; }
        .kpi-pct { display: flex; align-items: center; gap: 12px; margin-top: 4px; }
        .kpi-pct > b { font: 600 28px var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; flex-shrink: 0; }
        .kpi-pct > b.sc-chip { font-size: 24px; padding: 2px 12px; }
        .kpi-pct .bar { flex: 1; }
        .kpis-3 .kpi-cap { font-size: 13.5px; line-height: 1.5; }
        .kpis-3 .kpi-cap b { color: var(--text); font-variant-numeric: tabular-nums; }
        .kpis-3 .eyebrow { font-size: 12.5px; }
        @media (max-width: 900px) {
          .kpis.kpis-3 { grid-template-columns: 1fr; }
          .kpis-3 .kpi { border-left: none; }
          .kpis-3 .kpi + .kpi { border-top: 1px solid var(--border); }
          .kpis-3 .kpi-val { font-size: 28px; }
        }

        /* ── ตาราง "เทียบ" ในการ์ด GIV / NIV: เทียบกับ | ยอด | ส่วนต่าง | % ของฐาน ── */
        .vs { margin-top: 16px; border-top: 1px solid var(--border); }
        .vs-row { display: grid; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1.1fr) minmax(0, 1.1fr) 70px; gap: 4px 10px; align-items: center; padding: 12px 0; border-bottom: 1px solid #F0F2F6; font-variant-numeric: tabular-nums; }
        .vs-head { padding: 8px 0; font-size: 12px; font-weight: 600; color: var(--text-2); letter-spacing: .02em; }
        .vs-head > div:not(:first-child) { text-align: right; }
        .vs-name { display: grid; gap: 1px; min-width: 0; }
        .vs-name b { font-size: 15px; }
        .vs-name .muted { font-size: 12px; }
        .vs-base { text-align: right; font-size: 15px; font-weight: 600; }
        .vs-diff { text-align: right; font-size: 13.5px; }
        /* คอลัมน์ MTD (ยอดตอนนี้) สีปกติ — สีเขียว / แดงใช้เฉพาะ % */
        .vs-diff { color: var(--text); font-weight: 600; }
        .vs-pct { text-align: right; font-size: 16px; }
        .vs-pct .sc-chip { font-size: 14px; padding: 2px 8px; }
        .vs-bar { grid-column: 1 / -1; }
        .vs-foot { margin-top: 10px; font-size: 12.5px; color: var(--text-2); }
        @container card (max-width: 400px) {
          .vs-head { display: none; }
          .vs-row { grid-template-columns: minmax(0, 1fr) auto; }
          .vs-name { grid-column: 1 / -1; }
          .vs-base { grid-column: 1; text-align: left; font-size: 17px; }
          .vs-pct { grid-column: 2; grid-row: 2; }
          .vs-diff { grid-column: 1 / -1; text-align: left; font-size: 13px; }
          .vs-diff::before { content: 'MTD '; color: var(--text-2); font-weight: 400; }
        }

        /* ── การ์ดรายบริษัท: vs Target / vs ปีก่อน / เฉลี่ยต่อเซลล์ ── */
        .co .co-val { font-size: 22px; }
        .co-vs { margin-top: 14px; border-top: 1px solid var(--border); }
        .co-vs-row { display: grid; grid-template-columns: minmax(0, 1fr) auto 72px; gap: 4px 12px; align-items: center; padding: 11px 0; border-bottom: 1px solid #F0F2F6; font-variant-numeric: tabular-nums; }
        .co-vs-row:last-child { border-bottom: none; }
        .co-vs-name { font-size: 14px; font-weight: 600; min-width: 0; }
        .co-vs-name .muted { font-weight: 400; font-size: 12px; }
        .co-vs-num { font-size: 15.5px; text-align: right; }
        .co-vs-pct { text-align: right; font-size: 15px; justify-self: end; }
        .co-vs-bar { grid-column: 1 / -1; }
        .co-vs-note { grid-column: 1 / -1; font-size: 12px; }
        .seg-group { display: flex; flex-wrap: wrap; gap: 8px; justify-content: flex-end; }

        /* ── Scorecard แบบตาราง (แถว = บริษัท): หัวคอลัมน์อังกฤษ + คำอธิบายไทยตัวเล็ก ── */
        .sc3-list { display: grid; gap: 26px; }
        .sc3-head { display: grid; gap: 3px; margin-bottom: 6px; }
        .sc3-head > b { font: 600 16px var(--font-display); }
        .sc3-head > span { font-size: 12.5px; color: var(--text-2); line-height: 1.5; }
        .sc3-head > span b { color: var(--text); }
        .sc3-table { font-size: 15px; }
        .sc3-table th { vertical-align: bottom; white-space: normal; }
        .sc3-th { display: inline-grid; gap: 1px; justify-items: end; font-size: 13px; color: var(--text); }
        .sc3-th small { font-size: 11px; font-weight: 400; color: var(--text-2); line-height: 1.3; }
        .sc3-table td.strong { font-size: 15.5px; }
        .sc3-table tfoot td { background: #FAFAFB; }
        .sc3-table tr.sc3-break td { border-top: 2px solid var(--border); }
        .sc3-table .sc-chip { font-size: 14px; padding: 2px 9px; }
        .sc3-bar { display: block; min-width: 110px; }
        @container card (max-width: 800px) { .sc3-bar { min-width: 0; width: 60%; margin-left: auto; } }

        /* ── Scorecard แบบใหม่: 1 แถว = 1 ตัวชี้วัด + สูตรตัวเล็ก ── */
        .score2 th:first-child { width: 34%; }
        .score2 td { vertical-align: middle; padding-top: 14px; padding-bottom: 14px; }
        .sc2-label { display: flex; flex-direction: column; gap: 3px; }
        .sc2-label b { font-size: 15px; }
        .sc2-formula { font-size: 12px; line-height: 1.5; color: var(--text-2); }
        .sc2-formula b { color: var(--text); font-weight: 600; }
        .sc2-cell { display: flex; flex-direction: column; gap: 5px; min-width: 0; font-variant-numeric: tabular-nums; }
        .sc2-main { font-size: 17px; width: fit-content; }
        .sc2-main.sc-chip { font-size: 16px; padding: 3px 10px; }
        .sc2-num { font: 600 19px var(--font-display); letter-spacing: -0.01em; }
        .sc2-sub { font-size: 13px; color: var(--text-2); }
        .sc2-sub b { color: var(--text); }
        @container card (max-width: 800px) {
          .score2 td.sc2-label { background: var(--brand-50); margin: -8px -14px 6px; padding: 10px 14px; width: auto; border-radius: 12px 12px 0 0; align-items: flex-start; text-align: left; }
          .score2 td:not(.sc2-label) { align-items: flex-start; }
          .score2 td:not(.sc2-label) > * { flex: 1; max-width: 68%; align-items: flex-end; text-align: right; }
        }
        .sc-visit { margin-top: 22px; padding-top: 16px; border-top: 2px solid var(--brand-100); }
        .sc-visit-head { display: grid; gap: 4px; margin-bottom: 14px; }
        .sc-visit-head > b { font-size: 12px; letter-spacing: .04em; text-transform: uppercase; color: var(--brand-700); }
        .sc-visit-grid { display: grid; gap: 14px; }
        .sc-visit-co { border: 1px solid var(--border); border-top: 4px solid var(--co); border-radius: 12px; padding: 12px 14px; min-width: 0; }
        .sc-visit-name { font: 600 17px var(--font-display); margin-bottom: 6px; }
        .sc-visit-table { font-size: 14.5px; }
        .sc-visit-table th { font-size: 12px; }
        .sc-visit-table th:first-child { width: 16%; }
        .sc-visit-table td.strong { font-size: 15px; }
        .sc-visit-total td { font-weight: 600; }

        /* ── การ์ด GIV / NIV ── */
        .metric-head { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
        .metric-name { font: 600 14px var(--font-display); letter-spacing: 0.02em; padding: 4px 12px; border-radius: 8px; }
        .metric-giv { background: var(--primary); color: #FFFFFF; }
        .metric-niv { background: var(--brand-100); color: var(--brand-700); }
        .metric-val { font: 600 clamp(26px, 3vw, 36px)/1.1 var(--font-display); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
        .rows { display: flex; flex-direction: column; margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--border); }
        .rows-title { margin-bottom: 4px; }
        .row { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 8px 0; font-size: 14px; }
        .row + .row { border-top: 1px solid #F4F4F6; }
        .row dt { color: var(--text-2); }
        .row dd { font-variant-numeric: tabular-nums; text-align: right; }
        .row dd.muted { color: var(--neutral); }
        .row-bar dd { display: flex; align-items: center; gap: 10px; flex: 1; justify-content: flex-end; }
        .row-bar dd .bar { max-width: 200px; }
        .row-bar dd b { min-width: 52px; text-align: right; }

        /* ── รายบริษัท ── */
        .co { display: flex; flex-direction: column; gap: 4px; }
        .co-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 12px; }
        .card.co { border-top: 4px solid var(--co-color); }
        .co-name { font: 600 18px var(--font-display); letter-spacing: -0.02em; display: flex; align-items: center; }
        .co-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        .co-col { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .co-col + .co-col { border-left: 1px solid var(--border); padding-left: 16px; }
        .co-val { font: 600 20px var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; white-space: nowrap; }
        .co-sub { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; flex-wrap: wrap; }
        .co .rows { margin-top: 12px; }
        .co .row { font-size: 13px; }

        /* ── ตาราง responsive: จอใหญ่ = ตาราง, จอเล็ก = การ์ดรายแถว (ไม่มี scroll ด้านข้าง) ── */
        .rtable { width: 100%; border-collapse: collapse; font-size: 13px; font-variant-numeric: tabular-nums; }
        .rtable th { text-align: left; font-size: 12px; color: var(--text-2); padding: 10px 12px; border-bottom: 1px solid var(--border); white-space: nowrap; }
        .rtable td { padding: 12px; border-bottom: 1px solid #F4F4F6; vertical-align: middle; }
        .rtable tbody tr { transition: background .2s; }
        .rtable tbody tr:hover { background: #FAFAFB; }
        .rtable tfoot td { border-top: 1px solid var(--border); border-bottom: none; background: #FAFAFB; }
        .rtable .r { text-align: right; }
        .rtable th.sortable { cursor: pointer; user-select: none; }
        .rtable th.sortable:hover, .rtable th.sorted { color: var(--primary); }
        .rtable .strong { font-weight: 600; }
        .rank-col { width: 36px; color: var(--neutral); }
        .stack { display: inline-flex; flex-direction: column; align-items: flex-end; gap: 2px; }
        .stack.left { align-items: flex-start; }
        .num-lg { font: 600 15px var(--font-display); letter-spacing: -0.01em; }
        .who { display: flex; flex-direction: column; gap: 2px; }
        .code { font-family: var(--font-mono); font-size: 12.5px; color: var(--text); }
        .warn-mark { color: #B45309; }
        .periods tbody tr:first-child td { background: #FAFAFB; }
        .sort-mobile { display: none; }
        @container card (max-width: 800px) {
          .rtable thead { display: none; }
          .rtable, .rtable tbody, .rtable tfoot, .rtable tr, .rtable td { display: block; width: 100%; }
          .rtable tr { border: 1px solid var(--border); border-radius: 12px; padding: 8px 14px; margin-bottom: 10px; background: var(--surface); }
          .rtable tfoot tr { background: #FAFAFB; }
          .rtable td { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 7px 0; border: none; text-align: right; }
          .rtable td + td { border-top: 1px solid #F4F4F6; }
          .rtable td::before { content: attr(data-label); color: var(--text-2); font-size: 12px; text-align: left; flex-shrink: 0; }
          .rtable td:not([data-label])::before { content: none; }
          .rtable .rank-col { display: none; }
          .rtable .stack { align-items: flex-end; }
          .rtable .pct-cell { width: auto; }
          .sort-mobile { display: block; }
        }

        /* ── Scorecard รายบริษัท ── */
        .score { table-layout: fixed; }
        .score th:first-child { width: 30%; }
        .score th:not(:first-child) { text-align: left; }
        .score td { vertical-align: top; }
        .sc-label { display: flex; flex-direction: column; gap: 2px; }
        .sc-label b { font-size: 14px; }
        .sc-label .muted { font-size: 11.5px; line-height: 1.4; }
        .sc-stack { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
        .sc-line { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 13px; font-variant-numeric: tabular-nums; }
        .sc-cmp { display: flex; flex-direction: column; gap: 1px; }
        .sc-cmp + .sc-cmp { margin-top: 6px; padding-top: 6px; border-top: 1px dashed var(--border); }
        .sc-nums { font-size: 12.5px; font-variant-numeric: tabular-nums; text-align: right; }
        .sc-big { font: 600 16px var(--font-display); letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
        /* หัวบริษัทค้างบนจอ + GIV เดือนนี้ · แถบสีบริษัทด้านบน */
        .score thead th { position: sticky; top: 0; z-index: 3; background: var(--surface); box-shadow: inset 0 -1px 0 var(--border); padding-top: 12px; padding-bottom: 10px; vertical-align: bottom; }
        .score thead th.sc-co { box-shadow: inset 0 3px 0 var(--co), inset 0 -1px 0 var(--border); }
        .sc-co-name { display: block; font: 600 16px var(--font-display); color: var(--text); }
        .sc-co-val { display: block; font-size: 12.5px; font-weight: 600; color: var(--text); font-variant-numeric: tabular-nums; }
        .sc-co-val .muted { font-weight: 400; }
        /* หัวหมวด */
        .score tr.sc-group td { padding: 14px 12px 6px; font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--brand-700); background: transparent; border-bottom: 2px solid var(--brand-100); }
        .score td:not(.sc-label) { font-size: 13.5px; }
        .sc-metric { font-size: 12px; font-weight: 600; color: var(--text-2); }
        .sc-nums b { font-size: 14px; }
        /* % เทียบฐาน: ป้ายสี */
        .sc-chip { display: inline-block; padding: 1px 8px; border-radius: 6px; font-size: 12.5px; font-weight: 600; white-space: nowrap; font-variant-numeric: tabular-nums; }
        .sc-chip.up { background: #F6FFED; color: #389E0D; }
        .sc-good { color: #389E0D; }
        .sc-chip.down { background: #FFF1F0; color: #CF1322; }
        @container card (max-width: 800px) {
          .score tr.sc-group { border: none; background: transparent; padding: 10px 2px 0; margin-bottom: 6px; }
          .score tr.sc-group td { display: block; padding: 0 0 4px; border: none; border-bottom: 2px solid var(--brand-100); text-align: left; font-size: 13px; }
          .score tr.sc-group td::before { content: none; }
          .score td.sc-label { background: var(--brand-50); margin: -8px -14px 6px; padding: 10px 14px; width: auto; border-radius: 12px 12px 0 0; flex-direction: column; align-items: flex-start; text-align: left; }
          .score td:not(.sc-label) { align-items: flex-start; }
          .score td:not(.sc-label) > * { flex: 1; max-width: 60%; }
          .score .sc-stack { align-items: stretch; }
        }

        /* ── toolbar ── */
        .toolbar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 12px; }
        .toolbar .search { flex: 1; min-width: 200px; }
        .more { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 12px; padding-top: 16px; font-size: 13px; }

        /* ── กราฟแนวโน้ม ── */
        .trend svg { width: 100%; height: auto; display: block; }
        .trend .axis { font: 400 11px var(--font-body); fill: var(--text-2); }
        .trend .direct { font: 600 12px var(--font-body); fill: var(--primary); }
        .trend .direct.muted { fill: var(--text-2); }
        .legend { display: flex; flex-wrap: wrap; gap: 16px; font-size: 12px; margin-top: 8px; }
        .legend span { display: inline-flex; align-items: center; gap: 6px; }
        .legend-line { display: inline-block; width: 18px; height: 0; border-top: 3px solid var(--primary); }
        .legend-line.dashed { border-top: 2px dashed var(--neutral); }

        /* ── สัดส่วน บริษัท → Principal ── */
        .share-top { display: grid; grid-template-columns: 180px 1fr; gap: 24px; align-items: center; }
        .share-donut { width: 180px; height: 180px; }
        .share-slice { cursor: pointer; transition: opacity .2s; }
        .donut-cap { font: 400 11px var(--font-body); fill: var(--text-2); }
        .donut-val { font: 600 20px var(--font-display); fill: var(--text); letter-spacing: -0.02em; }
        .share-tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
        .tile {
          display: flex; flex-direction: column; gap: 4px; text-align: left; padding: 14px 16px; min-width: 0;
          background: var(--surface); border: 1px solid var(--border); border-radius: 12px; cursor: pointer;
          font: 400 13px var(--font-body); color: var(--text); transition: transform .2s, box-shadow .2s, border-color .2s;
        }
        .tile:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(0,0,0,0.08); }
        .tile.on { border-color: var(--primary); box-shadow: 0 0 0 3px var(--ring); }
        .tile:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }
        .tile-name { font-weight: 600; display: flex; align-items: center; }
        .tile-val { font: 600 22px var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
        .tile-meta { font-size: 12px; color: var(--text-2); }
        .tile-stats { display: grid; gap: 3px; margin-top: 8px; padding-top: 8px; border-top: 1px dashed var(--border); width: 100%; font-variant-numeric: tabular-nums; }
        .tile-stats > span { display: grid; grid-template-columns: 1fr auto auto; gap: 6px; align-items: baseline; font-size: 12.5px; }
        .tile-stats i { font-style: normal; color: var(--text-2); text-align: left; white-space: nowrap; }
        .tile-stats b { font-size: 13.5px; color: var(--text); }
        .tile-stats em { font-style: normal; font-size: 11.5px; color: var(--text-2); min-width: 44px; text-align: right; }
        .tile-stats em.up { color: #389E0D; font-weight: 600; }
        .tile-stats em.down { color: #CF1322; font-weight: 600; }
        .tile-share { height: 4px; background: var(--track); border-radius: 9999px; overflow: hidden; margin-top: 4px; }
        .tile-share > span { display: block; height: 100%; }
        .share-detail { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--border); }
        .share-detail-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
        .share-stats { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 13px; color: var(--text-2); }
        .share-stats b { color: var(--text); font-variant-numeric: tabular-nums; }
        .princ-grid { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 0 32px; }
        .princ { display: grid; grid-template-columns: 24px 1fr auto; gap: 12px; align-items: center; padding: 10px 0; border-bottom: 1px solid #F4F4F6; }
        .princ-rank { font-size: 12px; color: var(--neutral); text-align: right; font-variant-numeric: tabular-nums; }
        .princ-main { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
        .princ-name { font-size: 13px; font-weight: 600; display: flex; gap: 6px; align-items: baseline; flex-wrap: wrap; }
        .princ-co { font-size: 11px; font-weight: 600; }
        .princ-bar { height: 4px; background: var(--track); border-radius: 9999px; overflow: hidden; }
        .princ-bar > span { display: block; height: 100%; border-radius: 9999px; }
        .princ-num { display: flex; flex-direction: column; align-items: flex-end; font-variant-numeric: tabular-nums; }
        .princ-val { font-size: 13px; font-weight: 600; }
        .princ-share { font-size: 12px; color: var(--text-2); }
        /* Principal กดเจาะดูได้: ปุ่มเต็มแถว + ลูกศร › */
        .princ.princ-click { display: block; padding: 0; }
        .princ-btn { width: 100%; display: grid; grid-template-columns: 24px 1fr auto 14px; gap: 12px; align-items: center; padding: 10px 6px 10px 0; border: none; background: transparent; font: inherit; color: inherit; text-align: left; cursor: pointer; border-radius: 8px; transition: background .2s; }
        .princ-btn::after { content: '›'; color: var(--neutral); font-size: 18px; line-height: 1; transition: transform .2s; }
        .princ-btn:hover { background: var(--brand-50); }
        .princ.on .princ-btn { background: var(--brand-50); box-shadow: inset 3px 0 0 var(--primary); }
        .princ.on .princ-btn::after { transform: rotate(90deg); color: var(--primary); }
        .princ-btn:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
        /* แผงเจาะดู Principal */
        .drill { margin-top: 18px; padding: 18px; border: 1px solid var(--brand-100); border-radius: 12px; background: linear-gradient(180deg, var(--brand-50), var(--surface) 140px); scroll-margin-top: 16px; animation: drill-in .25s ease-out; }
        @keyframes drill-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
        @media (prefers-reduced-motion: reduce) { .drill { animation: none; } }
        .drill-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 14px; }
        .drill-title { font: 600 22px/1.2 var(--font-display); margin-top: 2px; }
        .drill-title .muted { font-size: 15px; font-weight: 400; }
        .drill-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px; }
        .drill-up { color: #389E0D !important; font-weight: 600; }
        .drill-down { color: #CF1322 !important; font-weight: 600; }
        .drill-kpi .muted b { font: 700 13px var(--font-body); }
        /* เจาะดู Principal: ตารางรายสาขา เต็มความกว้าง */
        .drill-branches.drill-tables { grid-template-columns: minmax(0, 1fr); }
        .drill-table { font-size: 14px; }
        .drill-table th { font-size: 12px; white-space: normal; }
        .drill-table tr.drill-branch-row td { background: #F6F9FF; font-weight: 600; border-bottom: 2px solid var(--brand-100); }
        .drill-bname { display: inline-flex; align-items: center; gap: 8px; font-size: 16px; }
        .drill-contrib { display: inline-flex; align-items: center; gap: 8px; justify-content: flex-end; width: 100%; }
        .drill-contrib .princ-bar { width: 60px; flex-shrink: 0; }
        .drill-contrib b { min-width: 48px; text-align: right; }
        @container card (max-width: 800px) { .drill-contrib .princ-bar { display: none; } }
        .drill-note { margin: 4px 0 10px; font-size: 12.5px; color: var(--text-2); line-height: 1.5; }
        .drill-note b { color: var(--text); }
        .drill-bgrid { display: grid; grid-template-columns: 1.3fr 0.8fr 1fr 1fr; gap: 1px 10px; align-items: baseline; font-variant-numeric: tabular-nums; font-size: 14px; }
        .drill-bgrid .h { font-size: 11px; color: var(--text-2); font-weight: 600; }
        .drill-bgrid > b { font-size: 15px; }
        .drill-bgrid small { display: block; font-size: 11px; color: var(--text-2); }
        .drill-list-head { display: flex; justify-content: space-between; padding: 8px 0 2px 36px; font-size: 11px; font-weight: 600; color: var(--text-2); }
        .drill-bstats { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 12.5px; color: var(--text-2); font-variant-numeric: tabular-nums; }
        .drill-bstats b { color: var(--text); }
        .drill-kpi { display: grid; gap: 2px; padding: 12px 14px; background: var(--surface); border: 1px solid var(--border); border-radius: 10px; min-width: 0; }
        .drill-kpi b { font: 600 19px/1.25 var(--font-display); font-variant-numeric: tabular-nums; overflow-wrap: break-word; }
        .drill-kpi .muted { font-size: 12.5px; overflow-wrap: anywhere; }
        .drill-kpi.hl { border-color: #FFE58F; background: #FFFBE6; }
        .drill-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.3fr); gap: 24px; }
        .drill-list { list-style: none; margin: 8px 0 0; padding: 0; display: grid; }
        .drill-list li { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; align-items: center; padding: 8px 0; border-bottom: 1px solid #F0F2F6; }
        .drill-rank { width: 22px; height: 22px; border-radius: 999px; display: grid; place-items: center; font-size: 11.5px; font-weight: 600; background: var(--alt); color: var(--text-2); }
        .drill-rank.gold { background: #FADB14; color: #613400; }
        .drill-main { display: grid; gap: 6px; min-width: 0; }
        .drill-row { display: flex; justify-content: space-between; align-items: baseline; gap: 10px; font-size: 14px; font-variant-numeric: tabular-nums; }
        .drill-row .muted { font-size: 12.5px; }
        .drill-seller { display: grid; min-width: 0; }
        .drill-seller b { overflow-wrap: break-word; }
        .drill-val { white-space: nowrap; }
        .drill-more { margin-top: 10px; }
        .drill-branches { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 14px; margin-top: 8px; align-items: start; }
        .drill-branch { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; min-width: 0; }
        .drill-branch.top { border-color: #FFE58F; box-shadow: 0 0 0 3px #FFFBE6; }
        .drill-branch-head { display: grid; grid-template-columns: 26px minmax(0, 1fr); gap: 10px; align-items: center; padding-bottom: 10px; border-bottom: 1px solid var(--border); }
        .drill-branch-name { font: 600 18px var(--font-display); }
        .drill-branch .drill-list { margin-top: 2px; }
        .drill-branch .drill-list li:last-child { border-bottom: none; }
        .drill-rank.sm { width: 20px; height: 20px; font-size: 11px; background: transparent; color: var(--neutral); }
        .drill-top { display: inline-block; margin-left: 6px; padding: 1px 7px; border-radius: 999px; background: #FADB14; color: #613400; font-size: 11px; font-weight: 600; vertical-align: 1px; white-space: nowrap; }
        @container card (max-width: 820px) {
          .drill-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .drill-grid { grid-template-columns: minmax(0, 1fr); gap: 18px; }
        }
        @container card (max-width: 420px) {
          .drill { padding: 14px 12px; }
          .drill-kpi { padding: 10px; }
          .drill-kpi b { font-size: 16px; }
          .drill-row { flex-wrap: wrap; }
          .drill-seller { flex: 1 1 100%; }
        }
        @media (max-width: 900px) {
          .share-top { grid-template-columns: 1fr; justify-items: center; }
          .share-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
        }

        /* ── ยอดขายตามทีม ── */
        .branch-table { font-size: 15px; table-layout: fixed; }
        .branch-table th { font-size: 12.5px; padding: 10px 8px; white-space: normal; vertical-align: bottom; line-height: 1.3; }
        .branch-table td { padding: 13px 8px; }
        .branch-table th:first-child { width: 8%; }
        .branch-table td.strong { font-size: 15.5px; font-weight: 700; }
        .branch-table tfoot td { font-weight: 700; font-size: 15px; }
        .branch-table .idx-chip { font-size: 14px; min-width: 58px; padding: 3px 8px; }
        @container card (max-width: 800px) {
          .branch-table { font-size: 15px; table-layout: auto; }
          .branch-table td { padding: 9px 0; }
          .branch-table td::before { font-size: 13px; }
          .branch-table td.strong, .branch-table tfoot td { font-size: 16px; }
        }
        .pr-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-left: auto; }
        .princ-table { font-size: 15px; }
        .princ-table td.strong { font-size: 15.5px; }
        .princ-table tfoot td { font-weight: 700; }
        .pr-pct { display: inline-block; min-width: 52px; padding: 3px 10px; border-radius: 6px; font-weight: 600; text-align: center; }
        .pr-pct.good { background: #C6EFCE; color: #006100; }
        .pr-pct.bad { background: #FFC7CE; color: #9C0006; }
        @container card (max-width: 800px) { .pr-actions { margin-left: 0; width: 100%; } .pr-actions > * { flex: 1 1 auto; } }
        .store-search { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 4px; }
        .store-input { flex: 1 1 260px; min-width: 0; height: 44px; padding: 0 14px; font: inherit; font-size: 16px; border: 1px solid var(--border); border-radius: 10px; background: var(--surface); color: var(--text); }
        .store-input:focus { border-color: var(--primary); box-shadow: 0 0 0 3px var(--ring); }
        /* ── หน้าร้านเครดิต ── */
        .credit-table { font-size: 14.5px; }
        .credit-wrap { overflow-x: auto; }
        .credit-table th.c { text-align: center; }
        .credit-mhead { border-bottom: none; font-size: 13px; color: var(--text); }
        .credit-table th.credit-sh { font-size: 11.5px; }
        .credit-table > thead > tr:first-child > th:first-child, .credit-table > tbody > tr > td:first-child { min-width: 230px; }
        .credit-table td.credit-g { white-space: nowrap; }
        .credit-table td.credit-g { color: var(--text-2); font-size: 13.5px; }
        .credit-table td.credit-a, .credit-table th.credit-sh.credit-a { border-left: 1px solid #EEF1F6; }
        .credit-table th.credit-avg, .credit-table td.credit-avg { background: var(--brand-50); }
        .credit-search { flex: 1 1 220px; }
        .credit-search .store-input { flex: none; height: 38px; font-size: 14px; width: 100%; }
        .credit-search { flex: 1 1 220px; max-width: 360px; }
        .credit-count { align-self: center; font-size: 13px; }
        @container card (max-width: 800px) { .credit-wrap { overflow: visible; } .credit-table td.credit-a { border-left: none; } .credit-table > tbody > tr > td:first-child { min-width: 0; } }
        .credit-seller { display: grid; gap: 2px; color: var(--text); text-decoration: none; }
        .credit-seller b { color: var(--primary); font-size: 15px; }
        .credit-seller:hover b { text-decoration: underline; }
        .credit-seller .muted { font-size: 12.5px; }
        .credit-more { white-space: nowrap; justify-self: start; margin-top: 4px; font-size: 12.5px; font-weight: 600; color: var(--primary); border: 1px solid var(--brand-100); background: #F3F7FF; border-radius: 999px; padding: 2px 10px; }
        .credit-seller:hover .credit-more { background: var(--primary); color: #fff; border-color: var(--primary); }
        .dm-backdrop { position: fixed; inset: 0; z-index: 900; background: rgba(15,27,51,.55); display: flex; align-items: center; justify-content: center; padding: 16px; animation: dm-fade .15s ease-out; }
        .dm { background: var(--surface); border-radius: 14px; width: min(1180px, 100%); max-height: calc(100dvh - 32px); display: flex; flex-direction: column; box-shadow: 0 20px 60px rgba(0,0,0,.25); container: card / inline-size; }
        .dm-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; padding: 16px 18px 12px; border-bottom: 1px solid var(--border); }
        .dm-close { flex: none; border: 1px solid var(--border); background: var(--surface); border-radius: 8px; font-size: 16px; cursor: pointer; color: var(--text-2); padding: 4px 10px; }
        .dm-close:hover { background: #F3F7FF; color: var(--primary); }
        .dm-body { overflow-y: auto; overscroll-behavior: contain; padding: 14px 18px 18px; }
        @keyframes dm-fade { from { opacity: 0; } to { opacity: 1; } }
        @media (max-width: 640px) {
          .dm-backdrop { padding: 0; align-items: stretch; }
          .dm { border-radius: 0; max-height: 100dvh; height: 100dvh; }
        }
        .credit-table tr.credit-on td { background: var(--brand-50); }
        .credit-table tfoot td { background: #FAFAFB; }
        .credit-month-table { font-size: 15px; margin-bottom: 8px; }
        .cg-title { margin: 22px 0 10px; font-size: 14px; font-weight: 600; }
        .cg { container: cg / inline-size; display: grid; gap: 10px; }
        .cg-tabs { flex-wrap: wrap; width: fit-content; max-width: 100%; }
        .cg-list { list-style: none; margin: 0; padding: 0; }
        .cg-row { display: grid; grid-template-columns: minmax(150px, 1.1fr) minmax(0, 2fr) 52px 110px; gap: 12px; align-items: center; padding: 9px 4px; border-bottom: 1px solid #F0F2F6; font-size: 14px; font-variant-numeric: tabular-nums; }
        .cg-row .r { text-align: right; }
        .cg-headrow { font-size: 12px; font-weight: 600; color: var(--text-2); border-bottom: 1px solid var(--border); }
        .cg-store { display: grid; gap: 1px; min-width: 0; }
        .cg-store b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
        .cg-store .code { font-size: 11.5px; color: var(--text-2); }
        .cg-strip { display: grid; grid-auto-flow: column; grid-auto-columns: minmax(0, 1fr); gap: 3px; }
        .cg-mh { text-align: center; }
        .cg-cell { min-height: 40px; border-radius: 5px; background: var(--track); display: flex; flex-direction: column; align-items: center; justify-content: center; min-width: 0; overflow: hidden; padding: 3px 2px; line-height: 1.2; }
        .cg-cell.l1 { background: #DBE7FE; } .cg-cell.l2 { background: #A9C6FC; } .cg-cell.l3 { background: #5B93F5; color: #fff; } .cg-cell.l4 { background: #1A55C2; color: #fff; }
        .cg-v { display: grid; justify-items: center; font-size: 11.5px; white-space: nowrap; } .cg-v b { font-weight: 700; } .cg-v small { font-size: 10.5px; opacity: .85; }
        .cg-act { color: var(--text-2); }
        .cg-act.full { color: #389E0D; font-weight: 600; }
        .cg-more { width: fit-content; }
        /* เกิน 6 เดือน: ช่องรายเดือนตัดขึ้นบรรทัดใหม่ มีชื่อเดือนในช่อง (ตัวเลขเต็มอ่านได้) */
        .cg-wide .cg-headrow .cg-strip { visibility: hidden; }
        .cg-wide .cg-row .cg-strip { grid-auto-flow: row; grid-template-columns: repeat(auto-fill, minmax(84px, 1fr)); }
        .cg-wide .cg-cell::before { content: attr(data-m); font-size: 10px; font-weight: 600; opacity: .7; }
        @container cg (max-width: 640px) {
          .cg-row { grid-template-columns: minmax(0, 1fr) 44px 92px; gap: 4px 10px; }
          .cg-row .cg-strip { grid-column: 1 / -1; grid-row: 2; }
          .cg-headrow { display: none; }
          .cg-row .cg-strip { grid-auto-flow: row; grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); }
          .cg-cell { min-height: 38px; }
          .cg-cell::before { content: attr(data-m); font-size: 10px; font-weight: 600; opacity: .7; }
        }

        /* ── แถบเตือนความครบของข้อมูล / หน้าสถานะระบบ ── */
        .health { border-radius: 12px; padding: 12px 16px; font-size: 14px; display: grid; gap: 4px; border: 1px solid; }
        .health ul { margin: 0; padding-left: 20px; display: grid; gap: 2px; }
        .health a { color: inherit; font-weight: 600; width: fit-content; }
        .health.warn { background: #FFFBE6; border-color: #FFE58F; color: #874D00; }
        .health.bad { background: #FFF1F0; border-color: #FFCCC7; color: #A8071A; }
        .health.ok { background: #F6FFED; border-color: #B7EB8F; color: #237804; display: block; }
        .sc-chip.mid { background: #FFFBE6; color: #AD6800; }
        .status-table td { vertical-align: middle; }
        .st-job { font-family: var(--font-mono); font-size: 12px; }
        .st-err { display: block; margin-top: 4px; font-size: 12px; color: #A8071A; font-family: var(--font-mono); overflow-wrap: anywhere; }
        .status-table tr.st-fail td { background: #FFF8F7; }
        .st-backfill { list-style: none; margin: 10px 0 0; padding: 0; display: grid; gap: 8px; }
        .st-backfill li { display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid #F0F2F6; font-size: 14px; }

        /* ── หน้ายอดขายรายร้าน ── */
        .st-search .card-sub { margin-bottom: 14px; }
        .st-count { margin: 14px 0 0; font-size: 13px; color: var(--text-2); }
        .store-chip-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; max-width: 260px; }
        .store-chip { min-width: 0; }
        .store-examples > *, .st-search > * { min-width: 0; }
        .store-chip-val { flex-shrink: 0; }
        /* มือถือ: ชิปร้านเต็มแถว ชื่อยาวตัด … ไม่ล้นการ์ด · โปรไฟล์ร้าน รูปเล็กลงอยู่ข้างชื่อ */
        @container card (max-width: 520px) {
          .store-chips { display: grid; grid-template-columns: minmax(0, 1fr); }
          .store-chip { width: 100%; }
          .store-chip-name { max-width: none; flex: 1 1 auto; }
          .card.st-profile { gap: 12px 14px; }
          .st-profile .st-avatar { width: 48px; height: 48px; border-radius: 12px; }
          .st-profile .st-who { flex: 1 1 180px; }
          .st-profile .st-name h2 { font-size: 19px; }
          .st-search .card-sub { display: none; }
          .st-search .card-title { margin-bottom: 10px; }
          /* ร้านตัวอย่าง: โชว์ 4 ร้าน ที่เหลือกด "ดูเพิ่ม" */
          .store-chip.extra { display: none; }
          .st-search .store-more { display: block; }
          .st-meta { grid-auto-flow: row; justify-items: start; text-align: left; font-size: 13px; gap: 2px; }
          .st-codes { font-size: 12px; }
        }
        .store-more { display: none; }
        .store-more summary { cursor: pointer; font-size: 13px; color: var(--primary); padding: 4px 0; width: fit-content; }
        .store-more .store-chips { margin-top: 8px; }
        /* ตารางรายละเอียดร้านบนจอแคบ: แถวละ 2 บรรทัด (Princ | GIV · บริษัทรหัส | สัดส่วน) แทนการ์ด 6 บรรทัด */
        @container card (max-width: 800px) {
          .store-table tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; column-gap: 12px; row-gap: 2px; padding: 10px 12px; margin-bottom: 8px; }
          .store-table td { display: block; padding: 0; border: none !important; text-align: left; }
          .store-table td::before { content: none; }
          .store-table tbody tr:not(.grp) td:nth-child(2) { grid-area: 1 / 1; font-size: 15px; }
          .store-table tbody tr:not(.grp) td:nth-child(3) { grid-area: 1 / 2; text-align: right; font-size: 15px; }
          .store-table tbody tr:not(.grp) td:nth-child(1) { grid-area: 2 / 1; font-size: 12px; overflow-wrap: anywhere; }
          .store-table tbody tr:not(.grp) td:nth-child(6) { grid-area: 2 / 2; text-align: right; font-size: 12px; }
          .store-table tbody tr:not(.grp) td:nth-child(4), .store-table tbody tr:not(.grp) td:nth-child(5) { display: none; }
          .store-table tr.grp td:nth-child(1), .store-table tfoot td:nth-child(1) { grid-area: 1 / 1; }
          .store-table tr.grp td:nth-child(2), .store-table tfoot td:nth-child(2) { grid-area: 1 / 2; text-align: right; }
          .store-table tr.grp td:nth-child(5), .store-table tfoot td:nth-child(5) { grid-area: 2 / 2; text-align: right; font-size: 12px; color: var(--text-2); }
          .store-table tr.grp td:nth-child(3), .store-table tr.grp td:nth-child(4),
          .store-table tfoot td:nth-child(3), .store-table tfoot td:nth-child(4) { display: none; }
        }
        .store-chip-val { margin-left: 8px; font-weight: 600; color: var(--text-2); font-variant-numeric: tabular-nums; }
        .st-profile { display: flex; flex-wrap: wrap; align-items: center; gap: 16px 20px; background: linear-gradient(135deg, var(--brand-50), var(--surface) 60%); }
        .st-avatar { width: 64px; height: 64px; flex-shrink: 0; border-radius: 16px; display: grid; place-items: center; background: var(--brand); color: #fff; font: 600 28px var(--font-display); box-shadow: 0 6px 16px rgba(48,120,248,.28); }
        .st-who { flex: 1 1 320px; min-width: 0; display: grid; gap: 8px; }
        .st-name { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; }
        .st-name h2 { font: 600 clamp(20px, 2.4vw, 26px)/1.25 var(--font-display); overflow-wrap: anywhere; }
        .st-ids { display: flex; flex-wrap: wrap; gap: 6px; }
        .st-id { display: inline-flex; align-items: center; padding: 3px 10px; border: 1px solid var(--border); border-radius: 999px; background: var(--surface); font-size: 13px; font-family: var(--font-mono); white-space: nowrap; }
        .st-codes summary { cursor: pointer; font-size: 13px; color: var(--primary); width: fit-content; }
        .st-codes .st-ids { margin-top: 8px; }
        .st-id-rsm { background: var(--brand-100); border-color: transparent; color: var(--brand-700); font-weight: 600; }
        .st-meta { display: grid; gap: 4px; justify-items: end; text-align: right; font-size: 14px; }
        .st-last { margin-top: 4px; padding: 3px 10px; border-radius: 999px; background: #F6FFED; color: #389E0D; font-size: 13px; font-weight: 600; }
        .st-last.warn { background: #FFF7E6; color: #AD6800; }
        @container card (max-width: 640px) { .st-meta { justify-items: start; text-align: left; } }
        .st-kpis { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
        .st-kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 12px; padding: 18px 20px; display: grid; gap: 4px; min-width: 0; box-shadow: 0 1px 2px rgba(15,27,51,0.04); }
        .st-kpi-main { background: var(--brand); border-color: var(--brand); color: #fff; }
        .st-kpi-main .eyebrow, .st-kpi-main .st-kpi-cap { color: rgba(255,255,255,.82); }
        .st-kpi-val { font: 600 clamp(22px, 2.6vw, 30px)/1.2 var(--font-display); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
        .st-kpi-cap { font-size: 13px; color: var(--text-2); }
        @media (max-width: 1024px) { .st-kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        @media (max-width: 420px) { .st-kpis { gap: 10px; } .st-kpi { padding: 14px; } }
        /* การ์ดกราฟกับการ์ด Princ สูงเท่ากัน — กราฟยืดตามความสูงของการ์ด Princ */
        .st-grid { align-items: stretch; }
        .st-grid > .card { display: flex; flex-direction: column; }
        .st-grid .trend-chart { flex: 1; display: flex; flex-direction: column; }
        .st-grid .tc-plot { flex: 1; height: auto; min-height: 240px; }
        .st-split { margin: 6px 0 18px; display: grid; gap: 8px; }
        .st-split-bar { display: flex; gap: 2px; height: 12px; border-radius: 6px; overflow: hidden; background: var(--track); }
        .st-split-bar span { min-width: 3px; }
        .st-split-legend, .trend-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; font-size: 13px; }
        .st-split-legend i, .trend-legend i, .tc-tip i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: -1px; }
        .st-princ { list-style: none; margin: 8px 0 0; padding: 0; display: grid; gap: 12px; }
        .st-princ-head { display: flex; justify-content: space-between; gap: 12px; font-size: 14px; font-variant-numeric: tabular-nums; }
        .st-princ-name { font-weight: 600; min-width: 0; overflow-wrap: anywhere; }
        .st-princ-pct { display: inline-block; min-width: 52px; text-align: right; color: var(--text-2); }
        .st-princ-track { display: block; height: 8px; margin-top: 5px; border-radius: 4px; background: var(--track); overflow: hidden; }
        .st-princ-track span { display: block; height: 100%; border-radius: 4px; background: var(--brand); }
        .trend-chart { container: trend / inline-size; display: grid; gap: 10px; margin-top: 8px; }
        @container trend (max-width: 520px) { .tc-x.thin { visibility: hidden; } }
        .tc-plot { position: relative; height: 240px; padding-left: 44px; }
        .tc-grid { position: absolute; inset: 0 0 24px 44px; display: flex; flex-direction: column; justify-content: space-between; pointer-events: none; }
        .tc-gridline { position: relative; border-top: 1px dashed #E6EAF0; height: 0; }
        .tc-gridline span { position: absolute; right: calc(100% + 6px); top: -8px; font-size: 11px; color: var(--text-2); white-space: nowrap; font-variant-numeric: tabular-nums; }
        .tc-avg { position: absolute; left: 44px; right: 0; height: 0; border-top: 2px dashed #FA8C16; z-index: 2; pointer-events: none; }
        .tc-avg span { position: absolute; right: 0; bottom: 2px; font-size: 11px; font-weight: 600; color: #D46B08; background: rgba(255,255,255,.85); padding: 0 4px; border-radius: 4px; }
        .st-mode { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; }
        .st-mode .seg button { font-size: 14px; padding: 8px 16px; }
        .st-mode .muted { font-size: 13px; }
        .st-kpis.st-kpis-6 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        .st-kpis-6 .st-kpi-val .sc-chip { font-size: 22px; padding: 2px 12px; }
        @media (max-width: 1024px) { .st-kpis.st-kpis-6 { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
        .store-month-table { font-size: 15px; }
        .store-month-table tfoot td { background: #FAFAFB; }
        .store-month-table tr.st-nobuy td { color: var(--neutral); }
        .tc-cols { position: absolute; inset: 0 0 0 44px; display: flex; gap: 2px; }
        .tc-col { flex: 1 1 0; min-width: 0; display: flex; flex-direction: column; justify-content: flex-end; align-items: center; padding: 0 0 24px; border: none; background: transparent; cursor: pointer; font: inherit; border-radius: 6px; }
        .tc-col.on { background: rgba(48,120,248,.06); }
        .tc-stack { width: min(70%, 36px); display: flex; flex-direction: column-reverse; gap: 2px; border-radius: 4px 4px 0 0; overflow: hidden; }
        .tc-seg { display: block; min-height: 2px; }
        .tc-x { position: absolute; bottom: 0; font-size: 11px; color: var(--text-2); white-space: nowrap; transform: translateY(0); }
        .tc-col { position: relative; }
        .tc-tip { position: absolute; top: 0; transform: translateX(-50%); z-index: 5; min-width: 150px; padding: 10px 12px; border-radius: 10px; background: #0F1B33; color: #fff; font-size: 12.5px; display: grid; gap: 4px; pointer-events: none; box-shadow: 0 8px 24px rgba(0,0,0,.2); }
        .tc-tip-row { display: flex; justify-content: space-between; gap: 12px; font-variant-numeric: tabular-nums; }
        .store-box { position: relative; flex: 1 1 260px; min-width: 0; display: flex; }
        .store-box .store-input { flex: 1; width: 100%; }
        .store-suggest { position: absolute; top: calc(100% + 4px); left: 0; right: 0; z-index: 50; list-style: none; margin: 0; padding: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: 12px; box-shadow: 0 12px 32px rgba(15,27,51,.14); max-height: min(420px, 60vh); overflow-y: auto; }
        .store-suggest-empty { padding: 10px 12px; color: var(--text-2); font-size: 14px; }
        .store-suggest-item { width: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding: 9px 12px; border: none; border-radius: 8px; background: transparent; font: inherit; color: var(--text); text-align: left; cursor: pointer; }
        .store-suggest-item.active { background: var(--brand-50); }
        .store-examples { margin-top: 14px; display: grid; gap: 8px; }
        .store-chips { display: flex; flex-wrap: wrap; gap: 8px; }
        .store-chip { display: inline-flex; align-items: center; max-width: 100%; padding: 6px 12px; border: 1px solid var(--border); border-radius: 999px; font-size: 13px; color: var(--text); text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .store-chip:hover { background: #FAFAFB; }
        .store-chip.active { border-color: var(--primary); background: #F0F6FF; }
        .store-badge { display: inline-block; margin-right: 8px; padding: 2px 8px; border-radius: 6px; background: var(--brand-50); color: var(--brand-700); font-size: 12px; vertical-align: 2px; }
        .store-hits { list-style: none; margin: 14px 0 0; padding: 0; display: grid; gap: 8px; }
        .store-hit { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 16px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 12px; color: var(--text); text-decoration: none; transition: background .2s, border-color .2s; }
        .store-hit:hover { background: #FAFAFB; }
        .store-hit.active { border-color: var(--primary); background: #F0F6FF; }
        .store-hit-name { font-weight: 600; font-size: 15px; overflow-wrap: anywhere; }
        .store-hit-codes { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; font-size: 13px; color: var(--text-2); }
        .store-tag { white-space: nowrap; }
        .store-table { font-size: 15px; }
        /* หัวกลุ่มบริษัท (ยอดรวมบริษัท) อยู่บนรายการของบริษัทนั้น · แถบสีบริษัทด้านซ้าย */
        .store-table .st-co-head td { background: #F6F9FF; border-top: 1px solid var(--border); font-weight: 600; }
        .store-table .st-co-head td:first-child { box-shadow: inset 4px 0 0 var(--co); }
        .store-table .st-co-name { font-size: 16px; }
        .store-table .st-co-sub { font-weight: 400; font-size: 13px; }
        .store-table .st-co-row td:first-child { padding-left: 34px; }
        @container card (max-width: 800px) {
          .store-table .st-co-head { border-left: 4px solid var(--co); background: #F6F9FF; margin-top: 14px; }
          .store-table .st-co-head td { background: transparent; border: none; box-shadow: none !important; }
          .store-table .st-co-row { margin-left: 10px; width: calc(100% - 10px); }
          .store-table .st-co-row td:first-child { padding-left: 0; }
        }
        .store-table tfoot td { font-weight: 700; }
        .shots-backdrop { position: fixed; inset: 0; z-index: 1000; background: rgba(15,27,51,.55); display: flex; align-items: center; justify-content: center; padding: 16px; }
        .shots { background: var(--surface); border-radius: 14px; width: min(860px, 100%); max-height: calc(100dvh - 32px); display: flex; flex-direction: column; padding: 16px; gap: 10px; box-shadow: 0 20px 60px rgba(0,0,0,.25); }
        .shots-head { display: flex; justify-content: space-between; align-items: center; font-size: 17px; }
        .shots-close { border: none; background: transparent; font-size: 20px; cursor: pointer; color: var(--text-2); padding: 4px 8px; }
        .shots-tip { margin: 0; font-size: 13px; color: var(--text-2); }
        .shots-all { display: flex; flex-wrap: wrap; gap: 8px; }
        .shots-all > * { flex: 1 1 auto; }
        .shots-list { overflow-y: auto; display: grid; gap: 14px; overscroll-behavior: contain; }
        .shot { margin: 0; border: 1px solid var(--border); border-radius: 10px; padding: 10px; }
        .shot img { display: block; width: 100%; height: auto; border-radius: 6px; -webkit-touch-callout: default; }
        .shot figcaption { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px; margin-top: 8px; font-size: 13px; color: var(--text-2); }
        .shot-btns { display: flex; gap: 8px; }
        .xl-offscreen { position: fixed; left: -10000px; top: 0; pointer-events: none; }
        .shots.shots-wide { width: min(1400px, 100%); }
        .shots-wide .shot img { width: auto; max-width: none; }
        .shots-wide .shot { overflow-x: auto; }
        /* รูปตาราง STANGS Seller Monitoring (แบบชีต) */
        .stg-sheet { width: max-content; padding: 16px; background: #fff; color: #000; font-size: 13px; font-variant-numeric: tabular-nums; }
        .stg-sheet-top { display: flex; gap: 24px; align-items: baseline; margin-bottom: 10px; }
        .stg-sheet-top b { font-size: 17px; color: #0F2A6B; }
        .stg-sheet-top span { color: #444; }
        .stg-sheet table { border-collapse: collapse; }
        .stg-sheet th, .stg-sheet td { border: 1px solid #BFBFBF; padding: 4px 7px; text-align: right; white-space: nowrap; }
        .stg-sheet th { background: #0F2A6B; color: #fff; font-weight: 700; font-size: 12px; white-space: normal; max-width: 86px; text-align: center; vertical-align: middle; }
        .stg-sheet .l { text-align: left; }
        .stg-sheet td.wrap { white-space: normal; min-width: 260px; max-width: 340px; font-size: 12px; }
        .stg-sheet tbody tr:nth-child(even) td { background: #F6F8FC; }
        .stg-sheet td.bad, .stg-sheet tbody tr:nth-child(even) td.bad { background: #FFC7CE; color: #9C0006; }
        .stg-sheet td.strong { font-weight: 700; }
        .stg-sheet tfoot td { background: #DDEBF7; font-weight: 700; }
        .stg-sheet-note { margin: 8px 0 0; font-size: 12px; color: #444; }
        .xl-sheet { width: 760px; padding: 16px; background: #fff; color: #000; font-size: 15px; font-variant-numeric: tabular-nums; }
        .xl-top { display: flex; gap: 40px; margin-bottom: 10px; font-size: 15px; }
        .xl-top span { background: #DDEBF7; border: 1px solid #9BC2E6; padding: 3px 12px; }
        .xl-sheet table { width: 100%; border-collapse: collapse; }
        .xl-sheet th, .xl-sheet td { border: 1px solid #A6A6A6; padding: 4px 8px; text-align: right; white-space: nowrap; }
        .xl-sheet th { background: #DDEBF7; font-weight: 700; white-space: normal; vertical-align: bottom; }
        .xl-sheet .l { text-align: left; }
        .xl-sheet td.good { background: #C6EFCE; color: #006100; }
        .xl-sheet td.bad { background: #FFC7CE; color: #9C0006; }
        .xl-sheet tfoot td { background: #DDEBF7; font-weight: 700; border-top: 2px solid #5B9BD5; }
        .xl-foot { margin-top: 8px; font-size: 12px; color: #595959; }
        .idx-chip { display: inline-block; min-width: 56px; padding: 3px 10px; border-radius: 6px; font-weight: 600; text-align: center; }
        .idx-chip.up { background: #D9F7BE; color: #237804; }
        .idx-chip.down { background: #FFF1F0; color: #CF1322; }
        .team-filters { display: flex; flex-wrap: wrap; gap: 12px; align-items: flex-end; margin-bottom: 16px; }
        .team-summary { display: grid; grid-template-columns: 1.3fr repeat(3, 1fr); border: 1px solid var(--border); border-radius: 12px; margin-bottom: 16px; }
        .ts-item { display: flex; flex-direction: column; gap: 4px; padding: 14px 18px; border-left: 1px solid var(--border); min-width: 0; }
        .ts-item:first-child { border-left: none; }
        .ts-big { font: 600 24px var(--font-display); letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
        .ts-val { font: 600 17px var(--font-display); letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
        .ts-cap { font-size: 12px; color: var(--text-2); }
        .ts-pace { display: flex; align-items: center; gap: 8px; font-size: 12px; }
        .ts-pace .bar { flex: 1; }
        @media (max-width: 900px) {
          .team-summary { grid-template-columns: 1fr 1fr; }
          .ts-item:nth-child(3) { border-left: none; }
          .ts-item:nth-child(n+3) { border-top: 1px solid var(--border); }
        }
        /* ตารางทีม: แถวหัวกลุ่ม หัวหน้า (SM) → Sup พร้อมยอดรวมกลุ่ม */
        .team-table .grp td { font-weight: 600; }
        .team-table .grp-sm td { background: #E8F0FE; border-top: 2px solid var(--brand-100); }
        .team-table .grp-sup td { background: #F6F9FF; }
        .team-table .grp:hover td { filter: none; }
        .grp-name { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        .grp-tag { font-size: 11px; font-weight: 600; padding: 1px 8px; border-radius: 9999px; background: var(--primary); color: #FFFFFF; }
        .grp-sup .grp-tag { background: var(--brand-100); color: var(--brand-700); }
        .grp-count { font-size: 12px; font-weight: 400; color: var(--text-2); }
        .grp-open { border: none; background: none; padding: 0; font: 600 12px var(--font-body); color: var(--primary); cursor: pointer; }
        .grp-open:hover { text-decoration: underline; }
        .grp-open:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); border-radius: 4px; }
        .team-table td.seller-cell { padding-left: 28px; }
        .team-actions { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
        .team-xlsx { display: inline-flex; align-items: center; gap: 6px; }
        .team-table thead th { position: sticky; top: 0; z-index: 2; background: var(--surface); box-shadow: 0 1px 0 var(--border); }
        .team-table tr.grp-click { cursor: pointer; }
        .team-table tr.grp-click:hover td { background: #DCE8FD; }
        .grp-caret { border: none; background: none; padding: 0 2px; width: 20px; font-size: 14px; line-height: 1; color: var(--primary); cursor: pointer; transition: transform .15s ease; }
        .grp-caret:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); border-radius: 4px; }
        .grp-click.is-closed .grp-caret { transform: rotate(-90deg); }
        /* แถวรวมอยู่ล่างสุดของกลุ่ม (แบบชีต): รวม Sup = ฟ้าอ่อน · รวม SM = ฟ้าเข้ม เส้นบนหนา */
        .team-table tr.grp-total td { border-top: 1px solid var(--brand-100); }
        .team-table tr.grp-total.grp-chan-next td { border-top: 1px dashed var(--brand-100); }
        .team-table tr.grp-sm-total td { background: #DCE8FD; border-top: 2px solid var(--primary); border-bottom: 10px solid var(--surface); }
        .team-table .grp-total .grp-tag { background: var(--brand-100); color: var(--primary); }
        .team-table tr.grp-sm:not(.is-closed):not(.grp-total) td { padding-top: 8px; padding-bottom: 8px; }
        .store-ref { display: inline-block; margin-top: 4px; padding: 1px 8px; border-radius: 999px; font-size: 11px; font-weight: 600; color: #8C5A00; background: #FFF4D6; }
        .clear-btn { height: 38px; padding: 0 14px; border-radius: 6px; border: 1px solid var(--border); background: var(--surface); color: var(--primary); font: 600 13px var(--font-body); cursor: pointer; }
        .clear-btn:hover { border-color: var(--primary); }
        .clear-btn:disabled { color: var(--neutral); cursor: default; border-color: var(--border); }
        @container card (max-width: 800px) {
          .team-table .grp td { background: transparent !important; border: none; }
          .team-table tr.grp-sm { background: #E8F0FE; border-color: var(--brand-100); }
          .team-table tr.grp-sup { background: #F6F9FF; }
          .team-table td.seller-cell { padding-left: 0; }
          .team-table td.grp-fill { display: none; }
          /* การ์ดแบบกะทัดรัด: Target | GIV · % เต็มแถว · BE | NIV */
          .team-table tr { display: grid; grid-template-columns: 1fr 1fr; column-gap: 16px; }
          .team-table td { min-width: 0; }
          .team-table td:nth-child(1), .team-table td:nth-child(2), .team-table td[data-label="% เทียบ Target"] { grid-column: 1 / -1; }
          .team-table td[data-label="Target"], .team-table td[data-label="BE"] { border-top: 1px solid #F4F4F6; }
        }
        /* สรุปทีม 5 ช่อง: Target | BE | GIV MTD (เด่น) | NIV | Time gone */
        .team-summary.team-summary-5 { grid-template-columns: 1fr 1fr 1.5fr 1fr 0.8fr; }
        .team-summary-5 .ts-main { background: var(--brand-50); }
        .team-summary-5 .ts-val { font-size: 19px; }
        .team-summary-5 .ts-big { font-size: 26px; }
        .team-summary-5 .ts-cap { font-size: 12.5px; }
        @media (max-width: 900px) {
          .team-summary.team-summary-5 { grid-template-columns: 1fr 1fr; }
          .team-summary-5 .ts-main { grid-column: 1 / -1; order: -1; border-left: none; border-top: none; }
          .team-summary-5 .ts-item { border-top: 1px solid var(--border); }
          .team-summary-5 .ts-item:nth-child(odd) { border-left: none; }
          .team-summary-5 .ts-item:nth-child(even) { border-left: 1px solid var(--border); }
          .team-summary-5 .ts-item:nth-child(1) { border-left: none; }
          .team-summary-5 .ts-item:nth-child(2), .team-summary-5 .ts-item:nth-child(5) { border-left: 1px solid var(--border); }
          .team-summary-5 .ts-item:nth-child(4) { border-left: none; }
        }
        .team-table-7 { font-size: 14px; table-layout: fixed; }
        .team-table-7 th, .team-table-7 td { padding-left: 8px; padding-right: 8px; }
        .team-table-7 th { white-space: normal; }
        .team-table-7 th:nth-child(1) { width: 19%; } .team-table-7 th:nth-child(2) { width: 12%; }
        .team-table-7 th:nth-child(3), .team-table-7 th:nth-child(4), .team-table-7 th:nth-child(5) { width: 11%; }
        .team-table-7 th:nth-child(6) { width: 10%; } .team-table-7 th:nth-child(7) { width: 12%; }
        .team-table-7 th:nth-child(8), .team-table-7 th:nth-child(9) { width: 7%; }
        /* เดือนย้อนหลัง: ไม่มี BE → การ์ดสรุป 4 ช่อง / ตาราง 7 คอลัมน์ */
        .team-summary.team-summary-5.no-be { grid-template-columns: 1fr 1.5fr 1fr 0.8fr; }
        .team-table-7.no-be th:nth-child(n) { width: auto; }
        .team-table-7.no-be th:nth-child(1) { width: 22%; } .team-table-7.no-be th:nth-child(2) { width: 15%; }
        .team-table-7 .pct-cell { width: 100%; gap: 6px; }
        .team-table-7 .pct-cell .bar { flex: 1 1 auto; min-width: 24px; width: auto; }
        .team-table-7 td { overflow-wrap: anywhere; }
        @container card (max-width: 800px) {
          .team-table-7 { table-layout: auto; }
          .team-table-7 th, .team-table-7 td { padding-left: 0; padding-right: 0; }
        }
        .team-table-7 td.strong { font-size: 14.5px; }
        .behind-btn.on { background: #FFF1F0; border-color: #FFA39E; color: #CF1322; }
        .team-table tr.row-behind td.seller-cell { box-shadow: inset 3px 0 0 #FF7875; }

        @media (max-width: 640px) {
          .container { padding-left: 16px; padding-right: 16px; }
          .hero { padding: 24px 16px 64px; }
          .hero h1 { font-size: 26px; }
          .card { padding: 16px; }
          .kpis { padding: 0; }
          .kpi { padding: 16px; }
          .kpi-val { font-size: 22px; }
          .field, .field select { width: 100%; }
          .arrow { display: none; }
          .filters .btn { width: 100%; }
          .filters-hint { margin-left: 0; }
          .co-cols { grid-template-columns: 1fr; }
          .co-col + .co-col { border-left: none; padding-left: 0; border-top: 1px solid var(--border); padding-top: 12px; }

          /* ── มือถือ: บีบให้เลื่อนน้อยที่สุด ── */
          .container { gap: 14px; padding-bottom: 32px; }
          .hero { padding: 18px 16px 56px; }
          .hero h1 { font-size: 23px; }
          .hero p { margin-top: 2px; font-size: 14px; }
          .hero-inner { gap: 10px; }
          .hero-side { flex-direction: row; flex-wrap: wrap; align-items: center; gap: 8px; }
          .hero-chip { padding: 4px 10px; font-size: 12px; }
          /* ตัวกรองช่วงเดือน: 2 คอลัมน์ (ตั้งแต่ | ถึง · บริษัท | ปุ่มค้นหา) */
          .filters { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; }
          .filters > * { min-width: 0; }
          .filters select { width: 100%; min-width: 0; }
          /* ช่องค้นหาร้าน + ปุ่มค้นหา อยู่บรรทัดเดียวกัน */
          .store-search { flex-wrap: nowrap; }
          .store-box { flex: 1 1 0; }
          .store-search .btn { flex-shrink: 0; height: 44px; }
          .filters .field-label { font-size: 12px; }
          .filters .btn { align-self: end; }
          .filters-hint { display: none; }
          .range-presets { grid-column: 1 / -1; }
          /* มือถือ: ปุ่มเลือกเร็ว 2 × 2 ไม่ล้นจอ */
          .range-presets .seg { display: grid; grid-template-columns: 1fr 1fr; width: 100%; }
          .range-presets .seg button { padding: 9px 8px; white-space: normal; }
          .card { padding: 14px; }
        }

        /* ── SweetAlert2 ให้เข้ากับธีม ── */
        .swal2-popup.swal-genesis { border-radius: 12px; font-family: var(--font-body); padding: 24px; }
        .swal-genesis .swal2-title { font: 600 20px var(--font-display); letter-spacing: -0.02em; color: var(--text); }
        .swal-genesis .swal2-html-container { font-size: 14px; color: var(--text-2); }
        .swal-genesis .swal2-loader { border-color: var(--primary) transparent var(--primary) transparent; }
        .swal-actions { gap: 8px; }
        .swal-btn-ghost { background: transparent !important; color: var(--text) !important; border: 1px solid var(--border) !important; }
        .swal-btn { height: 38px; padding: 0 20px; border-radius: 6px; border: none; background: var(--primary); color: #FAFAFA; font: 600 14px var(--font-body); cursor: pointer; }

        /* ── skeleton ระหว่างโหลด ── */
        .sk { display: block; border-radius: 6px; background: linear-gradient(90deg, #EDF1F7 25%, #F7F9FC 50%, #EDF1F7 75%); background-size: 200% 100%; animation: sk-shine 1.2s ease-in-out infinite; }
        .sk-light { background: linear-gradient(90deg, rgba(255,255,255,0.18) 25%, rgba(255,255,255,0.32) 50%, rgba(255,255,255,0.18) 75%); background-size: 200% 100%; }
        .sk-col { display: flex; flex-direction: column; gap: 12px; }
        .sk-status { margin-left: auto; display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--primary); font-weight: 600; }
        .sk-spinner { width: 16px; height: 16px; border-radius: 9999px; border: 2px solid var(--brand-100); border-top-color: var(--primary); animation: sk-spin .8s linear infinite; }
        @keyframes sk-shine { from { background-position: 200% 0; } to { background-position: -200% 0; } }
        @keyframes sk-spin { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) { .sk, .sk-spinner { animation: none; } }

        /* ── focus กลาง: ทุกปุ่ม / ลิงก์ / ช่องติ๊ก ใช้วงสีแบรนด์ ไม่ใช้กรอบดำของเบราว์เซอร์ ── */
        a:focus-visible, button:focus-visible, [tabindex]:focus-visible, summary:focus-visible,
        input[type=checkbox]:focus-visible, input[type=radio]:focus-visible, select:focus-visible {
          outline: none; box-shadow: 0 0 0 3px var(--ring);
        }
        .sb-item:focus-visible { box-shadow: 0 0 0 3px rgba(255,255,255,0.55); }
        .princ-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px var(--ring); }

        /* ── ⓘ วิธีคำนวณ (InfoTip) ── */
        .infotip { position: relative; display: inline-flex; vertical-align: middle; margin-left: 4px; }
        .infotip-btn {
          width: 18px; height: 18px; border-radius: 9999px; border: 1px solid var(--brand-100); background: var(--brand-50);
          color: var(--primary); font: italic 600 11px/1 Georgia, 'Times New Roman', serif; cursor: pointer; display: grid; place-items: center; padding: 0;
        }
        .infotip-btn:hover, .infotip-btn[aria-expanded=true] { background: var(--primary); color: #FFFFFF; border-color: var(--primary); }
        .infotip-pop {
          position: absolute; top: calc(100% + 6px); z-index: 40; width: min(320px, 80vw);
          background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px;
          box-shadow: 0 10px 28px rgba(15,27,51,0.16); padding: 10px 12px; display: grid; gap: 4px;
          font: 400 13px/1.55 var(--font-body); text-align: left; white-space: normal; letter-spacing: 0; text-transform: none;
        }
        .infotip-start { left: -8px; }
        .infotip-end { right: -8px; }
        .infotip-title { font-size: 13px; color: var(--text); }
        .infotip-body { color: var(--text-2); display: grid; gap: 4px; }
        .infotip-body b { color: var(--text); }

        /* ── แถบ "เดือนนี้เพิ่งเริ่ม" ── */
        .early-note { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; justify-content: space-between;
          border: 1px solid var(--brand-100); background: var(--brand-50); color: var(--brand-900); border-radius: 12px; padding: 10px 16px; font-size: 14px; }
        .early-note a { color: var(--primary); font-weight: 600; text-decoration: none; white-space: nowrap; }
        .early-note a:hover { text-decoration: underline; }
        p.legend-line { display: block; width: auto; height: auto; border-top: none; font-size: 12.5px; color: var(--text-2); }
`;
