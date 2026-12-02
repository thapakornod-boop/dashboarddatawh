// ยอดขายรายร้าน: ค้นด้วย รหัสร้าน (cardcode) / RSM code / ชื่อร้าน → ภาพรวมร้าน (KPI / แนวโน้มรายเดือน / สัดส่วน Princ / บริษัท)
// ร้านเดียวกันคนละบริษัทผูกกันด้วย RSM code (vw_rsmcode) · ชื่อร้าน / ยอดขาย จาก vw_lg014 (ทุกเซลล์ ยกเว้น GSM)
// ช่วงเดือน / บริษัท ตามตัวกรองด้านบน (?from=&to=&company=) + ?q= คำค้น + ?store= ร้านที่เลือก + ?top=1 เปิดจากรายการร้านยอดสูงสุด
//   ค่าเฉลี่ยต่อเดือน: นับเฉพาะเดือนที่จบแล้ว (เดือนที่ยังไม่จบไม่นับทั้งยอดและตัวหาร) · ยอดรวมยังรวมเดือนที่ยังไม่จบ
import {
  addDays, getAvailableMonths, getLastRefresh, getLatestDate, getStoreMonthly, getStoreSales, monthToRange,
  type StoreHit, type StoreMonthRow, type StoreSalesRow,
} from '@/app/lib/api';
import { getStoreLastBuyAllTime, getTopStoresFor, searchStoresSafe, SEARCH_LIMIT, type TopStore } from '@/app/lib/storesApi';
import { requireEmployee } from '@/app/lib/session';
import { lastYear } from '@/app/lib/scorecard';
import {
  COMPANY_ORDER, companyFromParams, completeMonths, formatDate, formatRange, formatThaiMonth, isPartialMonth, monthAbbr,
  rangeFromParams, shiftYM,
} from '@/app/lib/period';
import { COMPANY_COLORS, fmtInt, fmtShort } from '@/app/lib/format';
import { LoadingDone } from '@/app/components/Loading';
import StoreSearch from '@/app/components/StoreSearch';
import LoadingLink from '@/app/components/LoadingLink';
import StoreTrend, { type TrendMonth } from '@/app/components/StoreTrend';
import StoreFigures, { type StoreFig } from '@/app/components/StoreFigures';
import StoreExport from '@/app/components/StoreExport';
import InfoTip from '@/app/components/InfoTip';
import { Hero, RangeFilter, freshChips } from '../parts';

type Group = { key: string; rsmcode: string | null; stores: StoreHit[] };

// ร้านที่ RSM code เดียวกัน = กลุ่มเดียวกัน · ไม่มี RSM code = ร้านเดี่ยว
const keyOfHit = (h: StoreHit) => h.rsmcode ?? `${h.company}|${h.cardcode}`;
function groupHits(hits: StoreHit[]): Group[] {
  const map = new Map<string, Group>();
  for (const h of hits) {
    const key = keyOfHit(h);
    const g = map.get(key) ?? { key, rsmcode: h.rsmcode, stores: [] };
    g.stores.push(h);
    map.set(key, g);
  }
  return [...map.values()];
}

// เรียงผลค้นหา: รหัสตรงกับคำค้น → รหัสขึ้นต้นด้วยคำค้น → ชื่อร้าน (ก–ฮ)
function sortGroups(groups: Group[], q: string, nameOf: (g: Group) => string): Group[] {
  const t = q.toLowerCase();
  const rank = (g: Group) => {
    const codes = [g.rsmcode ?? '', ...g.stores.map((s) => s.cardcode)].map((c) => c.toLowerCase());
    return codes.includes(t) ? 0 : codes.some((c) => c.startsWith(t)) ? 1 : 2;
  };
  return [...groups].sort((a, b) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b), 'th'));
}

// ตารางรายละเอียด บริษัท × รหัสร้าน × Princ — ซ่อนไว้ก่อนตามที่ผู้บริหารขอ
const SHOW_DETAIL = false;
const OVERVIEW_MAX_MONTHS = 12; // ไฟล์ทุกร้าน (stores/export) ทำได้ไม่เกิน 12 เดือน
const LOAD_FAIL = 'ส่วนนี้ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';

const str = (v: string | string[] | undefined) => (typeof v === 'string' ? v.trim() : '');
const sum = (rows: { giv: number; niv: number; bills: number }[]) =>
  rows.reduce((s, r) => ({ giv: s.giv + r.giv, niv: s.niv + r.niv, bills: s.bills + r.bills }), { giv: 0, niv: 0, bills: 0 });
const byPrincOf = (rows: StoreSalesRow[]) =>
  [...rows.reduce((m, r) => m.set(r.principal, [...(m.get(r.principal) ?? []), r]), new Map<string, StoreSalesRow[]>())]
    .map(([p, rs]) => ({ p, companies: COMPANY_ORDER.filter((c) => rs.some((r) => r.company === c)), ...sum(rs) }))
    .sort((a, b) => b.giv - a.giv);
const byCoOf = (rows: StoreSalesRow[]) =>
  COMPANY_ORDER.map((c) => ({ company: c, rows: rows.filter((r) => r.company === c) }))
    .filter((x) => x.rows.length)
    .map((x) => ({ ...x, ...sum(x.rows) }));

export default async function StoreSalesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const me = await requireEmployee();
  const isAdmin = me.role === 'admin';
  const params = await searchParams;
  const companyFilter = companyFromParams(params);
  const companies = companyFilter === 'all' ? COMPANY_ORDER : [companyFilter];
  let q = str(params.q).slice(0, 60);
  const storeKey = str(params.store);
  const fromTop = str(params.top) === '1' && !!q; // เปิดจากรายการร้านยอดสูงสุด → รายการยังอยู่ กดร้านถัดไปได้ทันที

  let errorMessage: string | null = null;
  let latestDate = '';
  let lastRefresh: string | null = null;
  let months: string[] = [];
  let fromYM = '';
  let toYM = '';
  let givTo = '';
  let groups: Group[] = [];
  let truncated = false;
  let selected: Group | null = null;
  let sales: StoreSalesRow[] = [];
  let salesAvg: StoreSalesRow[] | null = null; // ยอดราย Princ เฉพาะเดือนที่จบแล้ว (ไว้คิดค่าเฉลี่ย) — null = ใช้ sales
  let monthly: StoreMonthRow[] | null = null;
  let monthlyPrev: StoreMonthRow[] | null = null; // ช่วงเดียวกันของปีก่อน (ถึงวันเดียวกัน) · null = โหลดไม่ได้
  let lastBuy: string | null = null; // ซื้อล่าสุด ทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด
  let lastBuyFailed = false;
  let lastBuyInRangeOnly = false; // โหลดย้อนหลังไม่ได้ → แสดงบิลล่าสุดในช่วงที่เลือกแทน (บอกให้รู้)
  // ยังไม่ได้ค้น → เปิดร้านยอดสูงสุดอันดับ 1 ให้ดูก่อน
  let examples: TopStore[] = [];
  let isExample = false;
  let topFromYM = '';
  let rangeMonths: string[] = [];
  let avgMonths: string[] = [];
  let partialYM: string | null = null;

  try {
    [latestDate, months, lastRefresh] = await Promise.all([getLatestDate(), getAvailableMonths(), getLastRefresh()]);
    ({ fromYM, toYM } = rangeFromParams(params, months, latestDate));
    rangeMonths = months.filter((m) => m >= fromYM && m <= toYM);
    avgMonths = completeMonths(rangeMonths, latestDate);
    // เดือนที่ยังไม่จบ (ถ้ามี) อยู่ท้ายช่วงเสมอ → ตัดออกจากค่าเฉลี่ยเมื่อมีเดือนที่จบแล้วให้เฉลี่ย
    partialYM = avgMonths.length < rangeMonths.length ? rangeMonths.find((m) => isPartialMonth(m, latestDate)) ?? null : null;
    const monthEnd = addDays(monthToRange(toYM).endDate, 1);
    const dataEnd = addDays(latestDate, 1);
    const rangeEnd = dataEnd < monthEnd ? dataEnd : monthEnd;
    givTo = addDays(rangeEnd, -1);
    if (!q || fromTop) {
      // ร้านยอดสูงสุดตามเดือน / บริษัทที่เลือก (ช่วงยาวใช้ 3 เดือนสุดท้าย ให้โหลดเร็ว)
      topFromYM = rangeMonths.slice(-3)[0] ?? toYM;
      examples = await getTopStoresFor(`${topFromYM}-01`, rangeEnd, companies);
      const first = examples[0];
      if (!q && first) { q = first.rsmcode ?? first.cardcode; isExample = true; }
    }
    if (q.length >= 2) {
      const found = await searchStoresSafe(q);
      truncated = found.truncated;
      groups = groupHits(found.hits);
      const wanted = isExample ? keyOfHit(examples[0]) : storeKey;
      selected = groups.find((g) => g.key === wanted) ?? (groups.length === 1 ? groups[0] : null);
      if (isExample || fromTop) groups = selected ? [selected] : [];
      if (selected) {
        const keys = selected.stores.filter((s) => companies.includes(s.company)).map((s) => `${s.company}|${s.cardcode}`);
        if (keys.length) {
          const prev = lastYear({ from: `${fromYM}-01`, to: rangeEnd });
          // ช่วงที่เลือกไม่ถึงวันที่ข้อมูลล่าสุด → ซื้อล่าสุดต้องดูนอกช่วงด้วย (ดึงพร้อมกัน)
          const lastAll = rangeEnd < dataEnd ? getStoreLastBuyAllTime(keys, latestDate) : null;
          let lastAllGot: string | null | undefined;
          [sales, monthly, monthlyPrev, salesAvg, lastAllGot] = await Promise.all([
            getStoreSales(keys, `${fromYM}-01`, rangeEnd),
            getStoreMonthly(keys, `${fromYM}-01`, rangeEnd),
            getStoreMonthly(keys, prev.from, prev.to).catch(() => null),
            partialYM ? getStoreSales(keys, `${fromYM}-01`, `${partialYM}-01`) : Promise.resolve(null),
            lastAll ?? Promise.resolve(undefined),
          ]);
          const inRange = (monthly ?? []).map((r) => r.lastD).filter((d): d is string => !!d).sort().at(-1) ?? null;
          // ช่วงที่เลือกถึงวันที่ข้อมูลล่าสุดและมีบิลในช่วง → บิลล่าสุดในช่วงคือบิลล่าสุดจริง · ไม่มีบิลในช่วง → ดูย้อนหลังทั้งหมด
          let tried = !!lastAll;
          if (!lastAll && !inRange) { lastAllGot = await getStoreLastBuyAllTime(keys, latestDate); tried = true; }
          if (!tried) lastBuy = inRange;
          else if (lastAllGot === undefined) { lastBuy = inRange; lastBuyInRangeOnly = !!inRange; lastBuyFailed = !inRange; }
          else lastBuy = lastAllGot ?? inRange;
        }
      }
    }
  } catch (err) {
    errorMessage = isAdmin && err instanceof Error ? err.message : 'ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';
  }

  const rangeLabel = fromYM ? formatRange(fromYM, toYM) : '';
  const keep = { from: fromYM, to: toYM, company: companyFilter };
  const hrefFor = (g: Group) => `?${new URLSearchParams({ ...keep, q, store: g.key }).toString()}`;
  const nameOf = (g: Group) => g.stores.find((s) => s.name)?.name ?? '(ไม่มีชื่อร้าน)';
  if (!isExample && !fromTop && groups.length > 1) groups = sortGroups(groups, q, nameOf);

  // ── ตัวเลขภาพรวมร้าน (ยอดรวมทั้งช่วง รวมเดือนที่ยังไม่จบ) ──
  const total = sum(sales);
  const byCo = byCoOf(sales);
  const byPrinc = byPrincOf(sales);

  const trend: TrendMonth[] = rangeMonths.map((ym) => {
    const rows = (monthly ?? []).filter((r) => r.ym === ym);
    return {
      ym,
      byCo: Object.fromEntries(rows.map((r) => [r.company, r.giv])),
      total: rows.reduce((s, r) => s + r.giv, 0),
      bills: rows.reduce((s, r) => s + r.bills, 0),
    };
  });
  const activeMonths = trend.filter((m) => m.bills > 0).length;
  // บิลเดียวมีหลาย Princ ได้ → จำนวนบิลรวมนับจากยอดรายเดือน (ไม่ซ้ำ) ถ้ามี
  const bills = monthly ? monthly.reduce((s, r) => s + r.bills, 0) : total.bills;
  const daysSince = lastBuy ? Math.round((Date.parse(latestDate) - Date.parse(lastBuy)) / 86_400_000) : null;
  const lastBuyOutside = !!lastBuy && (lastBuy < `${fromYM}-01` || lastBuy > givTo);
  const nMonths = Math.max(rangeMonths.length, 1);
  const prevTotal = monthlyPrev ? monthlyPrev.reduce((s, r) => s + r.giv, 0) : null;

  // ── ค่าเฉลี่ยต่อเดือน: เฉพาะเดือนที่จบแล้ว ──
  const nAvg = Math.max(avgMonths.length, 1);
  const avgSet = new Set(avgMonths);
  const avgSrc = partialYM ? salesAvg ?? [] : sales;
  const avgTot = sum(avgSrc);
  const avgBills = monthly ? monthly.filter((r) => avgSet.has(r.ym)).reduce((s, r) => s + r.bills, 0) : avgTot.bills;
  const prevAvgSet = new Set(avgMonths.map((m) => shiftYM(m, 1)));
  const prevAvg = monthlyPrev ? monthlyPrev.filter((r) => prevAvgSet.has(r.ym)).reduce((s, r) => s + r.giv, 0) : null;
  const sumFig: StoreFig = {
    giv: total.giv, niv: total.niv, bills, prevGiv: prevTotal,
    princs: byPrinc.map((x) => ({ p: x.p, companies: x.companies, giv: x.giv })),
    cos: byCo.map((c) => ({ company: c.company, giv: c.giv })),
  };
  const avgFig: StoreFig = {
    giv: avgTot.giv / nAvg, niv: avgTot.niv / nAvg, bills: avgBills / nAvg, prevGiv: prevAvg == null ? null : prevAvg / nAvg,
    princs: byPrincOf(avgSrc).map((x) => ({ p: x.p, companies: x.companies, giv: x.giv / nAvg })),
    cos: byCoOf(avgSrc).map((c) => ({ company: c.company, giv: c.giv / nAvg })),
  };
  const day = Number(latestDate.slice(8, 10));
  const avgNote = partialYM
    ? `เฉลี่ยจาก ${avgMonths.length} เดือนที่จบแล้ว · ${monthAbbr(partialYM)} ยังไม่จบ ไม่นับในค่าเฉลี่ย`
    : `ยอดรวม ÷ ${nMonths} เดือน`;
  const sumNote = isPartialMonth(toYM, latestDate) && toYM === latestDate.slice(0, 7)
    ? `ยอดรวมทั้งช่วงที่เลือก · ${monthAbbr(toYM)} นับถึงวันที่ ${day}`
    : 'ยอดรวมทั้งช่วงที่เลือก';

  const storeName = selected ? nameOf(selected) : '';
  // บิลรวมของบริษัท: นับจากยอดรายเดือน (บิลเดียวหลาย Princ ไม่นับซ้ำ) ถ้ามี
  const coBills = (company: string, fallback: number) =>
    monthly ? monthly.filter((r) => r.company === company).reduce((s, r) => s + r.bills, 0) : fallback;
  const pct = (v: number) => (total.giv ? `${((v / total.giv) * 100).toFixed(1)}%` : '–');

  const showTop = examples.length > 0 && (isExample || fromTop || !q);
  const rank = selected ? examples.findIndex((e) => keyOfHit(e) === selected!.key) + 1 : 0;
  const nTop = rangeMonths.filter((m) => m >= topFromYM).length;
  const topWhat = `ยอดรหัสนี้ · ${nTop > 1 ? `${nTop} เดือนล่าสุด (${formatRange(topFromYM, toYM)})` : formatThaiMonth(toYM)}`;
  const chip = (e: TopStore, extra: boolean) => (
    <LoadingLink key={`${e.company}|${e.cardcode}`} scrollToId="store-profile"
      className={`store-chip${selected && keyOfHit(e) === selected.key ? ' active' : ''}${extra ? ' extra' : ''}`}
      href={`?${new URLSearchParams({ ...keep, q: e.rsmcode ?? e.cardcode, store: keyOfHit(e), top: '1' }).toString()}`}>
      <span className="dot" style={{ background: COMPANY_COLORS[e.company] }} />
      <span className="store-chip-name">{e.name || e.cardcode}</span>
      <span className="store-chip-val" title={`${topWhat} · ${e.company} ${e.cardcode}`}>{fmtShort(e.giv)}</span>
    </LoadingLink>
  );

  return (
    <>
      <LoadingDone error={errorMessage} />
      <Hero
        crumb="แดชบอร์ด / ยอดขายรายร้าน"
        title="ยอดขายรายร้าน"
        subtitle={`${rangeLabel}${companyFilter !== 'all' ? ` · ${companyFilter}` : ' · SDO / PDC / DC'}`}
        chips={latestDate ? freshChips(latestDate, lastRefresh) : []}
      />
      <main className="container">
        <RangeFilter months={months} fromYM={fromYM} toYM={toYM} company={companyFilter} />
        {/* เปลี่ยนช่วงเดือนแล้วคำค้น / ร้านที่เลือกยังอยู่ */}
        {q && !isExample && <input type="hidden" name="q" value={q} form="filter-form" />}
        {selected && !isExample && <input type="hidden" name="store" value={selected.key} form="filter-form" />}
        {fromTop && <input type="hidden" name="top" value="1" form="filter-form" />}

        {/* ── ค้นหา ── */}
        <section className="card st-search">
          <h3 className="card-title">ค้นหาร้านค้า</h3>
          <p className="card-sub">รหัสร้าน (cardcode) · RSM code · ชื่อร้าน — พิมพ์ 2 ตัวอักษรขึ้นไปจะมีรายการแนะนำ · ร้านเดียวกันในบริษัทอื่น (RSM code เดียวกัน) รวมให้อัตโนมัติ</p>
          <StoreSearch key={isExample || fromTop ? '' : q} defaultQ={isExample || fromTop ? '' : q} keep={keep} />

          {showTop && (
            <div className="store-examples">
              <span className="field-label">
                ร้านยอด GIV สูงสุด{companyFilter !== 'all' ? ` (${companyFilter})` : ''} · ตัวเลขบนปุ่ม = {topWhat} · กดเพื่อดู
                <InfoTip title="ร้านยอดสูงสุด">
                  <span>เรียงตาม GIV ของ<b>รหัสร้านเดียว</b> ใน {nTop > 1 ? `${nTop} เดือนล่าสุดของช่วง` : 'เดือนที่เลือก'} ({formatRange(topFromYM, toYM)}) ตามบริษัทที่เลือก ไม่นับเซลล์ GSM และบัญชีเคลม</span>
                  <span>โปรไฟล์ร้านด้านล่างรวม<b>ทุกรหัสที่มี RSM code เดียวกัน</b> ตลอดช่วงที่เลือก ตัวเลขในโปรไฟล์จึงสูงกว่าบนปุ่มได้</span>
                </InfoTip>
              </span>
              <div className="store-chips">{examples.map((e, i) => chip(e, i >= 4))}</div>
              {/* มือถือ: ซ่อนร้านที่ 5 เป็นต้นไปไว้ใต้ "ดูเพิ่ม" (คอมโชว์ครบในแถวด้านบน) */}
              {examples.length > 4 && (
                <details className="store-more">
                  <summary>ดูอีก {examples.length - 4} ร้าน</summary>
                  <div className="store-chips">{examples.slice(4).map((e) => chip(e, false))}</div>
                </details>
              )}
            </div>
          )}

          {q.length >= 2 && !errorMessage && groups.length === 0 && !isExample && <p className="empty">ไม่พบร้านที่ตรงกับ “{q}”</p>}
          {groups.length > 1 && (
            <>
              <p className="st-count">
                พบ {groups.length} ร้าน — เลือกร้านที่ต้องการ
                {truncated && <span className="st-trunc"> · แสดง {SEARCH_LIMIT} รายการแรก — พิมพ์ให้เจาะจงขึ้น</span>}
              </p>
              <ul className="store-hits">
                {groups.map((g) => (
                  <li key={g.key}>
                    <LoadingLink href={hrefFor(g)} scrollToId="store-profile" className={`store-hit${selected?.key === g.key ? ' active' : ''}`}>
                      <span className="store-hit-name">{nameOf(g)}</span>
                      <span className="store-hit-codes">
                        {g.rsmcode && <span className="code">{g.rsmcode}</span>}
                        {g.stores.map((s) => (
                          <span key={`${s.company}|${s.cardcode}`} className="store-tag">
                            <span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company} {s.cardcode}
                          </span>
                        ))}
                      </span>
                    </LoadingLink>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        {/* ── Export Excel: ไฟล์ร้านนี้ (ร้านที่เลือก) / ไฟล์ทุกร้าน (ทุกร้านในช่วง) ── */}
        {!errorMessage && fromYM && (
          <StoreExport
            store={selected && sales.length ? {
              name: storeName, rsmcode: selected.rsmcode,
              codes: selected.stores.filter((s) => companies.includes(s.company)).map((s) => ({ company: s.company, cardcode: s.cardcode })),
              rangeLabel, lastBuy, sales, monthly: monthly ?? [], months: rangeMonths, prevGiv: prevTotal,
              avgMonths, salesAvg: partialYM ? salesAvg ?? [] : null, partialYM,
            } : null}
            company={companyFilter === 'all' ? 'ทั้งหมด (SDO / PDC / DC)' : companyFilter}
            rangeText={`${rangeLabel} (${formatDate(`${fromYM}-01`)} – ${formatDate(givTo)})`}
            overviewHref={`/dashboard/stores/export?${new URLSearchParams(keep).toString()}`}
            overviewBlocked={rangeMonths.length > OVERVIEW_MAX_MONTHS
              ? `ไฟล์ทุกร้านทำได้ไม่เกิน ${OVERVIEW_MAX_MONTHS} เดือน (ตอนนี้เลือก ${rangeMonths.length} เดือน) — ปรับช่วงเดือนด้านบนก่อน`
              : null}
            fileTag={`${fromYM}${toYM !== fromYM ? `_${toYM}` : ''}`}
          />
        )}

        {selected && (
          <>
            {/* ── โปรไฟล์ร้าน ── */}
            <section className="card st-profile" id="store-profile">
              <div className="st-avatar" aria-hidden="true">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l1.5-5h15L21 9M3 9h18M3 9c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 3 3s3-1.3 3-3" />
                  <path d="M5 12v8h14v-8M10 20v-5h4v5" />
                </svg>
              </div>
              <div className="st-who">
                <div className="st-name">
                  {(isExample || fromTop) && rank > 0 && <span className="store-badge">ยอดสูงสุดอันดับ {rank}</span>}
                  <h2>{storeName}</h2>
                </div>
                <div className="st-ids">
                  {selected.rsmcode && <span className="st-id st-id-rsm">RSM {selected.rsmcode}</span>}
                  {selected.stores.length <= 4
                    ? selected.stores.map((s) => (
                      <span key={`${s.company}|${s.cardcode}`} className="st-id">
                        <span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company} · {s.cardcode}
                      </span>
                    ))
                    // รหัสร้านเยอะ (เช่น 1 ร้านมีรหัสแยกทุก Princ) → สรุปจำนวนต่อบริษัท กดดูทั้งหมดได้
                    : COMPANY_ORDER.filter((c) => selected!.stores.some((s) => s.company === c)).map((c) => (
                      <span key={c} className="st-id">
                        <span className="dot" style={{ background: COMPANY_COLORS[c] }} />{c} · {selected!.stores.filter((s) => s.company === c).length} รหัส
                      </span>
                    ))}
                </div>
                {selected.stores.length > 4 && (
                  <details className="st-codes">
                    <summary>ดูรหัสร้านทั้งหมด ({selected.stores.length})</summary>
                    <div className="st-ids">
                      {selected.stores.map((s) => (
                        <span key={`${s.company}|${s.cardcode}`} className="st-id">
                          <span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company} · {s.cardcode}
                        </span>
                      ))}
                    </div>
                  </details>
                )}
              </div>
              <div className="st-meta">
                <span>{rangeLabel}</span>
                <span className="muted">{formatDate(`${fromYM}-01`)} – {formatDate(givTo)}</span>
                {lastBuy && (
                  <span className={`st-last${daysSince !== null && daysSince > 30 ? ' warn' : ''}`}>
                    ซื้อล่าสุด{lastBuyInRangeOnly ? 'ในช่วงที่เลือก' : ''} {formatDate(lastBuy)}
                    {daysSince !== null ? ` · ${daysSince === 0 ? 'วันล่าสุดที่มีข้อมูล' : `${daysSince} วันก่อน`}` : ''}
                    {lastBuyOutside ? ' (นอกช่วงที่เลือก)' : ''}
                    <InfoTip title="ซื้อล่าสุด" align="end">
                      <span>วันที่ของใบกำกับขายใบล่าสุดของร้านนี้ (ทุกรหัสในกลุ่ม{companyFilter !== 'all' ? ` เฉพาะ ${companyFilter}` : ''}) ไม่นับใบลดหนี้</span>
                      <span>ดูทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด {formatDate(latestDate)} ไม่จำกัดตามช่วงเดือนที่เลือก · “N วันก่อน” นับจากวันที่ข้อมูลล่าสุด · เกิน 30 วันเป็นสีส้ม</span>
                    </InfoTip>
                  </span>
                )}
                {!lastBuy && lastBuyFailed && <span className="muted">โหลดวันที่ซื้อล่าสุดไม่สำเร็จ</span>}
              </div>
            </section>

            {sales.length === 0 ? (
              <section className="card"><p className="empty">ไม่มียอดขายในช่วงที่เลือก{companyFilter !== 'all' ? ` (บริษัท ${companyFilter})` : ''}</p></section>
            ) : (
              <>
                {/* ── KPI + ซื้อ Princ อะไรบ้าง (สลับ ยอดรวม / เฉลี่ยต่อเดือน ได้) ── */}
                <StoreFigures
                  sum={sumFig} avg={avgFig} nMonths={nMonths} nAvg={avgMonths.length}
                  avgNote={avgNote} sumNote={sumNote} partialMonth={partialYM ? monthAbbr(partialYM) : null}
                  activeMonths={monthly ? activeMonths : null} rangeLabel={rangeLabel}
                  chart={
                    <section className="card">
                      <h3 className="card-title">
                        GIV รายเดือน
                        <InfoTip title="GIV รายเดือน">
                          <span>แท่ง = GIV ของร้านในแต่ละเดือน (หักใบลดหนี้แล้ว){byCo.length > 1 ? ' สีตามบริษัท' : ''}</span>
                          <span>เส้นประ = เฉลี่ยต่อเดือน{partialYM ? ` จาก ${avgMonths.length} เดือนที่จบแล้ว (${monthAbbr(partialYM)} ยังไม่จบ ไม่นับ)` : ''}</span>
                          {partialYM && <span>แท่ง {monthAbbr(partialYM)} เป็นยอดถึงวันที่ {day} เท่านั้น</span>}
                        </InfoTip>
                      </h3>
                      <p className="card-sub">
                        ชี้ / แตะที่แท่งเพื่อดูยอด{byCo.length > 1 ? ' · สีตามบริษัท' : ''} · เส้นประ = เฉลี่ยต่อเดือน {fmtShort(avgFig.giv)}
                        {partialYM ? ` (${avgMonths.length} เดือนที่จบแล้ว)` : ''}
                      </p>
                      {monthly ? (
                        <StoreTrend months={trend} companies={byCo.map((c) => c.company)} avg={avgFig.giv}
                          partial={partialYM ? { ym: partialYM, note: `ถึงวันที่ ${day} · ยังไม่จบเดือน` } : undefined} />
                      ) : (
                        <p className="empty">{LOAD_FAIL}{isAdmin ? ' (admin: ฟังก์ชัน store_monthly ใน Supabase ไม่ตอบ / ไม่มี)' : ''}</p>
                      )}
                    </section>
                  }
                />

                {/* ── ตารางรายละเอียด บริษัท × รหัสร้าน × Princ: ซ่อนไว้ก่อน (เปิดด้วย SHOW_DETAIL) ── */}
                {SHOW_DETAIL && (
                  <>
                <section className="card">
                  <h3 className="card-title">รายละเอียด บริษัท × รหัสร้าน × Princ</h3>
                  <table className="rtable store-table">
                    <thead>
                      <tr>
                        <th>รหัสร้าน</th>
                        <th>Princ</th>
                        <th className="r">GIV</th>
                        <th className="r">NIV</th>
                        <th className="r">บิล</th>
                        <th className="r">สัดส่วน</th>
                      </tr>
                    </thead>
                    {/* แยกกลุ่มตามบริษัท: หัวกลุ่ม (ยอดรวมบริษัท) อยู่บนสุด แล้วตามด้วยรหัสร้าน × Princ ของบริษัทนั้น */}
                    {byCo.map(({ company, rows, ...t }) => (
                      <tbody key={company} className="st-co">
                        <tr className="grp st-co-head" style={{ ['--co' as string]: COMPANY_COLORS[company] }}>
                          <td colSpan={2}>
                            <span className="st-co-name"><span className="dot" style={{ background: COMPANY_COLORS[company] }} />{company}</span>
                            <span className="muted st-co-sub"> · {new Set(rows.map((r) => r.cardcode)).size} รหัสร้าน · {rows.length} Princ</span>
                          </td>
                          <td data-label="GIV" className="r strong">{fmtInt(t.giv)}</td>
                          <td data-label="NIV" className="r">{fmtInt(t.niv)}</td>
                          <td data-label="บิล" className="r">{fmtInt(coBills(company, t.bills))}</td>
                          <td data-label="สัดส่วน" className="r strong">{pct(t.giv)}</td>
                        </tr>
                        {[...rows].sort((a, b) => b.giv - a.giv).map((r) => (
                          <tr key={`${r.cardcode}|${r.principal}`} className="st-co-row">
                            <td data-label="รหัสร้าน" className="muted"><span className="code">{r.cardcode}</span></td>
                            <td data-label="Princ" className="strong">{r.principal}</td>
                            <td data-label="GIV" className="r strong">{fmtInt(r.giv)}</td>
                            <td data-label="NIV" className="r">{fmtInt(r.niv)}</td>
                            <td data-label="บิล" className="r">{fmtInt(r.bills)}</td>
                            <td data-label="สัดส่วน" className="r muted">{pct(r.giv)}</td>
                          </tr>
                        ))}
                      </tbody>
                    ))}
                    <tfoot>
                      <tr>
                        <td colSpan={2}><b>รวมทั้งหมด</b></td>
                        <td data-label="GIV" className="r strong">{fmtInt(total.giv)}</td>
                        <td data-label="NIV" className="r strong">{fmtInt(total.niv)}</td>
                        <td data-label="บิล" className="r strong">{fmtInt(bills)}</td>
                        <td data-label="สัดส่วน" className="r strong">100%</td>
                      </tr>
                    </tfoot>
                  </table>
                </section>
                  </>
                )}
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
