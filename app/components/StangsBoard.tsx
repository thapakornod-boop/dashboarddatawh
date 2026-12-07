'use client';

// หน้า STANGS KPI & Compliance (ทั้งหน้า): ตัวกรองชุดเดียว → การ์ดสรุป 3 แถบ → ตารางเซลล์ (ไม่ต้องเลื่อนซ้าย-ขวา) → รายละเอียดเซลล์ที่เลือก
// ทุกส่วนคำนวณจากตัวกรองเดียวกัน (lib/stangsCalc) เปลี่ยนตัวกรองแล้วตัวเลขเปลี่ยนตามทันที
// ทุกการ์ด / หัวคอลัมน์มีปุ่ม ⓘ บอกวิธีคำนวณ (แตะได้บนมือถือ)
import { Fragment, useEffect, useMemo, useState, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
  ADHOC_LABEL, dayStats, hhmm, isFar, isVisitOk, ISSUES, NEXT_ACTION, PLAN_LEVEL_LABEL, PLAN_TYPE_LABEL, PLAN_RULE, planLevel, planStandard,
  rangeInfo, RULES, sellerRows, statusBreakdown, totals, VISIT_OK_STATUS,
  type DayStat, type IssueKey, type Metrics, type SellerRow, type StangsData,
} from '@/app/lib/stangsCalc';
import { COMPANY_COLORS, fmtInt } from '@/app/lib/format';
import { formatThaiMonth } from '@/app/lib/period';
import InfoTip from '@/app/components/InfoTip';
import StangsShot from '@/app/components/StangsShot';
import StangsSyncButton from '@/app/components/StangsSyncButton';
import { buildWorkbook, downloadBuffer, exportedAt, type XCell, type XSheet } from '@/app/lib/xlsx';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';
import type { DayStore } from '@/app/dashboard/stangs/day/route';

type DaySales = { state: 'loading' } | { state: 'error'; message: string } | { state: 'ok'; stores: DayStore[] };
type Tile = { label: string; value: string; sub?: ReactNode; tip: ReactNode; off?: ReactNode };

const ALL = '';
const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))].sort();
const pct = (a: number, b: number) => (b ? (a / b) * 100 : null);
const pctText = (a: number, b: number) => { const p = pct(a, b); return p == null ? '–' : `${p.toFixed(1)}%`; };
const per = (a: number, b: number) => (b ? (a / b).toLocaleString('th-TH', { maximumFractionDigits: 1 }) : '–');
const f2 = (n: number | null) => (n == null ? '–' : n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
const dShort = (d: string) => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
const dThai = (d: string) => (d ? `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}/${d.slice(0, 4)}` : '–');
const WEEKDAY = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const weekday = (d: string) => WEEKDAY[new Date(`${d}T00:00:00Z`).getUTCDay()];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const ISSUE_ORDER: IssueKey[] = ['lateStart', 'earlyFinish', 'shortHours', 'shortVisits', 'farCheckin'];
const issueOf = (k: IssueKey) => ISSUES.find((x) => x.key === k)!;

function Band({ no, title, tone, items, note }: { no: string; title: string; tone: 'blue' | 'green' | 'orange'; items: Tile[]; note: ReactNode }) {
  return (
    <section className={`stg-band stg-${tone}`}>
      <div className="stg-band-head"><b>{no}</b> {title}</div>
      <div className={`stg-tiles stg-tiles-${items.length}`}>
        {items.map((it) => (
          <div key={it.label} className={`stg-tile${it.off ? ' stg-off' : ''}`}>
            <span className="stg-tile-label">{it.label}<InfoTip title={it.label}>{it.tip}</InfoTip></span>
            <span className="stg-tile-val">{it.value}</span>
            {it.sub && <span className="stg-tile-sub">{it.sub}</span>}
            {it.off && <span className="stg-tile-offnote">{it.off}</span>}
          </div>
        ))}
      </div>
      <p className="stg-band-note">{note}</p>
    </section>
  );
}

// หัวคอลัมน์ + ⓘ
function Th({ children, tip, className, end }: { children: ReactNode; tip: ReactNode; className?: string; end?: boolean }) {
  return <th className={className}>{children}<InfoTip title={typeof children === 'string' ? children : undefined} align={end ? 'end' : 'start'}>{tip}</InfoTip></th>;
}

export default function StangsBoard({ data, isAdmin = false }: { data: StangsData; isAdmin?: boolean }) {
  const from = data.rangeFrom;
  const to = data.rangeTo;
  const info = useMemo(() => rangeInfo(data, from, to), [data, from, to]);
  const { asOf, doneTo, todayOpen, far } = info;
  const router = useRouter();
  const [loading, startLoading] = useTransition();
  useEffect(() => { if (!loading) closeLoading(); }, [loading]);
  // เปลี่ยนช่วงวันที่ = โหลดข้อมูลช่วงนั้นจาก server ใหม่ (ตัวกรองอื่นคงไว้)
  const setRange = (a: string, b: string) => {
    if (!DATE_RE.test(a) || !DATE_RE.test(b) || (a === from && b === to)) return;
    const [x, y] = a <= b ? [a, b] : [b, a];
    showLoading('กำลังโหลดข้อมูล', `${dThai(x)} – ${dThai(y)}`);
    startLoading(() => router.push(`?from=${x}&to=${y}`, { scroll: false }));
  };
  const [co, setCo] = useState(ALL);
  const [branch, setBranch] = useState(ALL);
  const [princ, setPrinc] = useState(ALL);
  const [manager, setManager] = useState(ALL);
  const [sup, setSup] = useState(ALL);
  const [seller, setSeller] = useState(ALL);
  const [onlyIssue, setOnlyIssue] = useState(false);
  const [openDay, setOpenDay] = useState('');
  const [daySales, setDaySales] = useState<Record<string, DaySales>>({});
  const toggleDay = (seller: string, company: string, d: string) => {
    if (openDay === d) { setOpenDay(''); return; }
    setOpenDay(d);
    const key = `${seller}|${d}`;
    if (daySales[key]?.state === 'ok' || daySales[key]?.state === 'loading') return;
    setDaySales((m) => ({ ...m, [key]: { state: 'loading' } }));
    fetch(`/dashboard/stangs/day?${new URLSearchParams({ company, seller, d })}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error ?? `HTTP ${r.status}`);
        setDaySales((m) => ({ ...m, [key]: { state: 'ok', stores: j.stores as DayStore[] } }));
      })
      .catch((e: unknown) => setDaySales((m) => ({ ...m, [key]: { state: 'error', message: e instanceof Error ? e.message : String(e) } })));
  };

  // ตัวเลือกแต่ละช่องขึ้นกับช่องก่อนหน้า
  const s = data.sellers;
  const okCo = (x: (typeof s)[number]) => !co || x.company === co;
  const okBr = (x: (typeof s)[number]) => okCo(x) && (!branch || x.branch === branch);
  const okPr = (x: (typeof s)[number]) => okBr(x) && (!princ || x.principal === princ);
  const okMg = (x: (typeof s)[number]) => okPr(x) && (!manager || x.manager === manager);
  const okSp = (x: (typeof s)[number]) => okMg(x) && (!sup || x.supervisor === sup);
  const opts = {
    co: uniq(s.map((x) => x.company)),
    branch: uniq(s.filter(okCo).map((x) => x.branch)),
    princ: uniq(s.filter(okBr).map((x) => x.principal)),
    manager: uniq(s.filter(okPr).map((x) => x.manager)),
    sup: uniq(s.filter(okMg).map((x) => x.supervisor)),
    seller: s.filter(okSp).sort((a, b) => a.seller.localeCompare(b.seller)),
  };

  const allRows = useMemo(() => sellerRows(data, data.sellers.filter(okSp), from, to),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, from, to, co, branch, princ, manager, sup]);
  const rows = allRows.filter((r) => (!seller || r.seller === seller) && (!onlyIssue || r.totalIssues > 0));
  const t: Metrics = totals(rows);
  // วันสุดท้ายของทริปแต่ละเดือน = วันสุดท้ายที่มีแผนเยี่ยมของเดือนนั้น (server ส่งมา ดูทั้งเดือน)
  const tripEnd = useMemo(() => new Map(Object.entries(data.tripEnd)), [data.tripEnd]);
  const planStd = planStandard(from, to, tripEnd); // มาตรฐานร้านในแผนของช่วงนี้ (600 / ทริป ตามสัดส่วนวัน)
  const planOf = (r: SellerRow) => planLevel(r.plannedTrip, planStd);
  const noPlan = rows.filter((r) => r.plannedTrip === 0); // เซลล์ที่ไม่มีแผนใน tab Visit (ช่วงที่เลือก)
  const picked = seller ? rows.find((r) => r.seller === seller) ?? null : null;
  const days: DayStat[] = useMemo(() => (seller ? dayStats(data, seller, from, to) : []), [data, seller, from, to]);
  const rowSet = new Set(rows.map((r) => r.seller));
  const statusAll = statusBreakdown(data.visits, rowSet, from, to);
  const statusOther = statusAll.filter((x) => x.status !== VISIT_OK_STATUS);
  const statusText = (list: { status: string; n: number }[]) => (list.length ? list.map((x) => `${x.status} ${fmtInt(x.n)}`).join(' · ') : 'ไม่มี');

  const pick = (code: string) => {
    setSeller(code);
    setOpenDay('');
    if (code) setTimeout(() => document.getElementById('stg-detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  };
  const reset = () => { setCo(ALL); setBranch(ALL); setPrinc(ALL); setManager(ALL); setSup(ALL); setSeller(ALL); setOnlyIssue(false); };
  // ปุ่มลัด: อิงวันที่ล่าสุดที่มีข้อมูลที่บันทึกไว้
  const shift = (d: string, n: number) => { const x = new Date(`${d}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  const clip = (d: string) => (d < data.minDate ? data.minDate : d > data.maxDate ? data.maxDate : d);
  const lastOf = (ym: string) => new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const latestAll = data.latestAll || data.maxDate;
  const curYm = latestAll.slice(0, 7);
  const prevYm = shift(`${curYm}-01`, -1).slice(0, 7);
  const presets = [
    { key: 'cur', label: formatThaiMonth(curYm), a: clip(`${curYm}-01`), b: clip(lastOf(curYm)) },
    { key: 'prev', label: formatThaiMonth(prevYm), a: clip(`${prevYm}-01`), b: clip(lastOf(prevYm)) },
    { key: '7d', label: '7 วันล่าสุด', a: clip(shift(latestAll, -6)), b: latestAll },
    { key: '1d', label: `วันล่าสุด (${dShort(latestAll)})`, a: latestAll, b: latestAll },
  ].filter((p) => p.a <= p.b && !(p.key === 'prev' && prevYm < data.minDate.slice(0, 7)));
  const rangeText = `${dThai(from)} – ${dThai(to)}`;
  const hasDone = doneTo >= from;
  const doneText = hasDone ? `ถึง ${dShort(doneTo)}` : 'ยังไม่มีวันที่จบแล้ว';
  const toDateText = todayOpen
    ? `วันนี้ (${dThai(data.today)}) ยังไม่จบ — Plan Compliance / Missed / เริ่มสาย / เลิกก่อน / ชม.น้อย นับถึง ${dThai(doneTo)}`
    : to > asOf ? `แผน / การเข้าพบนับถึง ${dThai(asOf)} (วันที่มีข้อมูลเข้าพบล่าสุด)` : '';
  const km = far.medianM == null ? '–' : (far.medianM / 1000).toLocaleString('th-TH', { maximumFractionDigits: 1 });
  const farNote = far.broken
    ? `พิกัดร้านใน Master น่าจะผิด (ค่ากลางห่างร้าน ${km} กม.) — ตัวเลขนี้ยังใช้ไม่ได้ ต้องแก้พิกัดร้านก่อน`
    : null;
  const issuesCount = far.broken ? 4 : 5;

  const problemText = (r: SellerRow) => (r.problems.length ? r.problems.slice(0, 3).map((p) => `${p.label} ${fmtInt(p.n)} ${p.unit}`).join(' · ') : 'ไม่พบปัญหา');
  const actionText = (r: SellerRow) => (r.workDays === 0 ? 'ไม่มีข้อมูลเข้าพบ — ตรวจสอบการใช้แอป STANGS'
    : r.problems.length ? r.problems.slice(0, 2).map((p) => NEXT_ACTION[p.key]).join(' · ') : 'รักษามาตรฐาน');

  // ── Excel: scope 'filter' = เซลล์ตามตัวกรองที่เลือก · 'all' = ทุกเซลล์ในช่วงวันที่ (ไม่สนตัวกรองอื่น) ──
  const exportExcel = async (scope: 'filter' | 'all') => {
    showLoading('กำลังทำไฟล์ Excel', scope === 'all' ? 'ทุกเซลล์ในช่วงวันที่ที่เลือก' : 'ตามตัวกรองที่เลือก');
    try {
      const rowsX = scope === 'all' ? sellerRows(data, data.sellers, from, to) : rows;
      const tX = totals(rowsX);
      const sellerSet = new Set(rowsX.map((r) => r.seller));
      const statusX = statusBreakdown(data.visits, sellerSet, from, to).filter((x) => x.status !== VISIT_OK_STATUS);
      const filterText = scope === 'all' ? 'ทั้งหมด (ไม่ใช้ตัวกรอง)'
        : [co, branch, princ && `Princ ${princ}`, manager && `Manager ${manager}`, sup && `Sup ${sup}`, seller && `เซลล์ ${seller}`, onlyIssue && 'เฉพาะคนที่มีปัญหา'].filter(Boolean).join(' · ') || 'ทั้งหมด';
      const info: [string, string][] = [
        ['ช่วงวันที่', `${rangeText}${toDateText ? ` · ${toDateText}` : ''}`],
        ['ตัวกรอง', filterText],
        ['จำนวนเซลล์', `${rowsX.length} คน`],
        ['Export เมื่อ', exportedAt()],
      ];
      const nm = new Map(data.sellers.map((s) => [s.seller, s]));
      const pctN = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);

      // 1) Summary — 3 แถบ + วิธีคำนวณ
      const sumRows: XCell[][] = [
        ['01 KPI COMPLIANCE', null, null],
        ['ร้านตามแผน (ช่วงที่เลือก)', tX.plannedTrip, 'จำนวนร้าน × วัน ในแผนเยี่ยม (แท็บ Visit) ทุกวันในช่วงที่เลือก รวมวันที่ยังไม่ถึง'],
        [`ร้านตามแผน ถึง ${dThai(doneTo)}`, tX.plannedToDate, 'แผนตั้งแต่ต้นช่วงถึงวันที่จบแล้วล่าสุด (ไม่นับวันนี้ที่ยังไม่จบ / วันที่ยังไม่ถึง)'],
        ['ไปถึงร้าน (Actual Visits)', tX.visits, 'จำนวนครั้งที่เช็คอินทั้งหมด (แท็บ Compliance) รวมร้านที่ไม่อยู่ในแผน และรวมทุกสถานะ'],
        ['เข้าเยี่ยมสำเร็จ', tX.visitOk, `เฉพาะสถานะ = ${VISIT_OK_STATUS} (${pctN(tX.visitOk, tX.visits) ?? '–'}% ของที่ไปถึงร้าน)`],
        ['ไปถึงแต่ไม่ได้เยี่ยม', tX.visits - tX.visitOk, statusText(statusX)],
        ['Plan Compliance %', pctN(tX.planVisited, tX.plannedToDate) == null ? null : `${pctN(tX.planVisited, tX.plannedToDate)}%`, 'ร้านในแผนที่เซลล์คนเดิมเช็คอินวันเดียวกับแผน ÷ ร้านตามแผนถึงวันที่จบแล้วล่าสุด'],
        ['Missed Visits', tX.missed, 'ร้านตามแผนถึงวันที่จบแล้วล่าสุด − ร้านในแผนที่ไปวันเดียวกัน (คิดรายคนแล้วรวม)'],
        ['สลับวัน', tX.moved, 'ร้านอยู่ในแผนของเซลล์คนนี้ แต่ไปคนละวันกับแผน'],
        ['ไม่อยู่ในแผน', tX.offPlan, 'ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย (ดูจากแผนในชีต)'],
        [ADHOC_LABEL, tX.adhoc, 'แอป STANGS ระบุ Adhoc Route = yes (คนละเรื่องกับ "ไม่อยู่ในแผน")'],
        ['มาตรฐานแผนของช่วงนี้', planStd, `${PLAN_RULE.perTrip} ร้าน / ทริป / คน (ตามสัดส่วนวันถ้าเลือกไม่เต็มทริป) · ห่างไม่เกิน ±${PLAN_RULE.tolerance * 100}% = ตามมาตรฐาน`],
        ['02 SALES PERFORMANCE', null, null],
        ['Active Store (รวมร้านของแต่ละเซลล์)', tX.buyingStores, 'ร้านที่มีบิลขายกับเซลล์แต่ละคน นับ 1 ต่อร้านต่อเซลล์ แล้วรวมทุกเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)'],
        ['ร้านซื้อเฉลี่ย / คน / วัน', tX.billDays ? (tX.buyStoreDays / tX.billDays).toFixed(1) : null, 'ร้านที่มีบิลแต่ละวันของแต่ละคนรวมกัน ÷ จำนวนวันที่มีบิลของแต่ละคนรวมกัน'],
        ['Total Bills', tX.bills, 'จำนวนใบกำกับขาย (ไม่นับใบลดหนี้)'],
        ['Total Sales (GIV)', Math.round(tX.sales), 'ยอดก่อนหักส่วนลด จากบิลในระบบ หักใบลดหนี้แล้ว (รวมวันที่ร้านมีแต่ใบลดหนี้)'],
        ['NIV', Math.round(tX.niv), 'ยอดหลังหักส่วนลด หักใบลดหนี้แล้ว'],
        ['รายการ / บิล', tX.bills ? (tX.lines / tX.bills).toFixed(2) : null, 'บรรทัดสินค้าในบิลขาย (รวมของแถม) ÷ จำนวนบิล'],
        ['บาท / บิล', tX.bills ? Math.round(tX.sales / tX.bills) : null, 'GIV ÷ จำนวนบิล'],
        ['03 ISSUE MONITORING', null, null],
        ...ISSUE_ORDER.map((k): XCell[] => [
          `${issueOf(k).label} (${issueOf(k).unit})`, tX[k],
          `${issueOf(k).rule}${issueOf(k).unit === 'วัน' ? ' · ไม่นับวันนี้ที่ยังไม่จบ' : ''}${k === 'farCheckin' && farNote ? ` · ${farNote}` : ''}`,
        ]),
        ['Total Issues', rowsX.reduce((n, r) => n + r.totalIssues, 0), far.broken ? 'รวม 4 ข้อ (ไม่นับเช็คอินไกลร้าน จนกว่าจะแก้พิกัดร้าน)' : 'รวม 5 ข้อด้านบน'],
      ];
      // สรุปรายสาขา
      const byBranch = new Map<string, SellerRow[]>();
      for (const r of rowsX) { const k = `${r.company}|${r.branch}`; byBranch.set(k, [...(byBranch.get(k) ?? []), r]); }
      const sheets: XSheet[] = [{
        name: 'Summary', title: 'SALES KPI & COMPLIANCE · STANGS · SUMMARY', info,
        cols: [{ header: 'หัวข้อ', width: 40 }, { header: 'ค่า', width: 18, fmt: 'int' }, { header: 'วิธีคำนวณ', width: 90 }],
        band: (r) => r[1] == null && r[2] == null,
        rows: sumRows,
        notes: [
          'ประเภทการเข้าพบ: ตามแผน = ร้านอยู่ในแผนของวันนั้น · สลับวัน = ร้านอยู่ในแผนของเซลล์คนนี้แต่เป็นแผนของวันอื่น · ไม่อยู่ในแผน = ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย',
          `${ADHOC_LABEL} = ช่อง Adhoc Route ในแอป STANGS (แอประบุเอง) — คนละตัวกับ "ไม่อยู่ในแผน"`,
          ...NOTES,
        ],
      }, {
        name: 'สรุปรายสาขา', title: 'สรุปรายบริษัท × สาขา', info,
        cols: [
          { header: 'บริษัท', width: 9 }, { header: 'สาขา', width: 8 }, { header: 'เซลล์', width: 8, fmt: 'int' },
          { header: 'ร้านตามแผน (ช่วงที่เลือก)', width: 12, fmt: 'int' }, { header: 'ไปถึงร้าน', width: 10, fmt: 'int', note: X_NOTE.visits }, { header: 'เข้าเยี่ยมสำเร็จ', width: 10, fmt: 'int', note: X_NOTE.visitOk },
          { header: 'Plan Compliance %', width: 12, fmt: 'pct' }, { header: 'Missed', width: 9, fmt: 'int' }, { header: ADHOC_LABEL, width: 10, fmt: 'int' },
          { header: 'Active Store (รวมร้านของแต่ละเซลล์)', width: 13, fmt: 'int' },
          { header: 'บิล', width: 9, fmt: 'int' }, { header: 'GIV', width: 14, fmt: 'int', bar: true }, { header: 'NIV', width: 14, fmt: 'int' },
          ...ISSUE_ORDER.map((k) => ({ header: `${issueOf(k).label} (${issueOf(k).unit})`, width: 10, fmt: 'int' as const })),
          { header: 'Total Issues', width: 10, fmt: 'int', bar: true },
        ],
        coColor: 0,
        rows: [...byBranch.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, list]) => {
          const m = totals(list);
          return [k.split('|')[0], k.split('|')[1], list.length, m.plannedTrip, m.visits, m.visitOk, pctN(m.planVisited, m.plannedToDate), m.missed, m.adhoc,
            m.buyingStores, m.bills, Math.round(m.sales), Math.round(m.niv), ...ISSUE_ORDER.map((i) => m[i]),
            list.reduce((n, r) => n + r.totalIssues, 0)];
        }),
      }];

      // 2) Seller Monitoring
      sheets.push({
        name: 'Seller Monitoring', title: 'SALES KPI & COMPLIANCE · STANGS', info,
        cols: [
          { header: 'Rank', width: 6, fmt: 'int' }, { header: 'Company', width: 9 }, { header: 'Branch', width: 8 }, { header: 'Principal', width: 9 },
          { header: 'Supervisor Manager', width: 22 }, { header: 'Supervisor', width: 22 }, { header: 'Seller', width: 10 }, { header: 'ชื่อเซลล์', width: 24 },
          { header: 'เข้าพบ (วัน)', width: 9, fmt: 'int' }, { header: 'แผนถึงวันล่าสุด (วัน)', width: 10, fmt: 'int' }, { header: 'วันที่มีแผนแต่ไม่ได้เข้าพบ', width: 11, fmt: 'int' },
          { header: 'Avg Start', width: 9 }, { header: 'Avg Finish', width: 9 }, { header: 'Avg Work Hours', width: 10 }, { header: 'Avg Store Hours', width: 10 },
          { header: 'ไปถึงร้าน / วัน', width: 9, fmt: 'dec1' },
          { header: 'ร้านตามแผน (ช่วงที่เลือก)', width: 12, fmt: 'int' }, { header: `แผนเทียบมาตรฐาน (${PLAN_RULE.perTrip}/ทริป ±${PLAN_RULE.tolerance * 100}%)`, width: 18 },
          { header: 'ไปถึงร้าน', width: 10, fmt: 'int', note: X_NOTE.visits }, { header: 'เข้าเยี่ยมสำเร็จ', width: 10, fmt: 'int', note: X_NOTE.visitOk },
          { header: `เยี่ยมตามแผน (ถึง ${dShort(doneTo)})`, width: 11, fmt: 'int', note: X_NOTE.planVisited }, { header: 'Plan Compliance %', width: 11, fmt: 'pct' }, { header: 'Missed Visits', width: 10, fmt: 'int' },
          { header: 'สลับวัน', width: 8, fmt: 'int' }, { header: 'ไม่อยู่ในแผน', width: 9, fmt: 'int' }, { header: ADHOC_LABEL, width: 10, fmt: 'int' },
          { header: 'Active Store (ร้านที่ซื้อ)', width: 11, fmt: 'int' }, { header: 'ร้านซื้อ / วัน', width: 10, fmt: 'dec1' }, { header: 'Total Bills', width: 10, fmt: 'int' },
          { header: 'Total Sales (GIV)', width: 14, fmt: 'int', bar: true }, { header: 'NIV', width: 14, fmt: 'int' },
          { header: 'รายการ / บิล', width: 9, fmt: 'dec1' }, { header: 'บาท / บิล', width: 10, fmt: 'int' },
          ...ISSUE_ORDER.map((k) => ({ header: `${issueOf(k).label} (${issueOf(k).unit})`, width: 10, fmt: 'int' as const })),
          { header: 'Total Issues', width: 10, fmt: 'int', bar: true }, { header: 'Main Problem', width: 44 }, { header: 'Next Action', width: 52 },
        ],
        coColor: 1,
        rows: rowsX.map((r, i) => [
          i + 1, r.company, r.branch, r.principal, r.manager, r.supervisor, r.seller, r.name || null, r.workDays, r.planDays, r.missedDays,
          hhmm(r.avgStart), hhmm(r.avgFinish), hhmm(r.avgWork), hhmm(r.avgStore), r.workDays ? Math.round((r.visits / r.workDays) * 10) / 10 : null,
          r.plannedTrip, r.plannedTrip ? PLAN_LEVEL_LABEL[planOf(r).level] : 'ไม่มีแผน', r.visits, r.visitOk, r.planVisited, pctN(r.planVisited, r.plannedToDate), r.missed,
          r.moved, r.offPlan, r.adhoc,
          r.buyingStores, r.billDays ? Math.round((r.buyStoreDays / r.billDays) * 10) / 10 : null, r.bills, Math.round(r.sales), Math.round(r.niv),
          r.bills ? Math.round((r.lines / r.bills) * 10) / 10 : null, r.bills ? Math.round(r.sales / r.bills) : null,
          ...ISSUE_ORDER.map((k) => r[k]), r.totalIssues, problemText(r), actionText(r),
        ]),
        notes: NOTES,
      });

      // 3) รายวัน ทุกเซลล์ × ทุกวัน (ผลรวมของแต่ละคนเท่ากับตัวเลขในชีต Seller Monitoring)
      const visitsX = data.visits.filter((v) => sellerSet.has(v.s) && v.d >= from && v.d <= to);
      sheets.push({
        name: 'รายวัน', title: 'รายวัน · ทุกเซลล์', info,
        cols: [
          { header: 'บริษัท', width: 8 }, { header: 'สาขา', width: 7 }, { header: 'Princ', width: 8 }, { header: 'เซลล์', width: 10 }, { header: 'ชื่อเซลล์', width: 22 },
          { header: 'วันที่', width: 13 }, { header: 'เข้าร้านแรก', width: 10 }, { header: 'ออกร้านสุดท้าย', width: 11 }, { header: 'ชม.ทำงาน', width: 9 }, { header: 'เวลาในร้าน', width: 9 },
          { header: 'แผน', width: 7, fmt: 'int' }, { header: 'ไปถึงร้าน', width: 9, fmt: 'int', note: X_NOTE.visits }, { header: 'เข้าเยี่ยมสำเร็จ', width: 9, fmt: 'int', note: X_NOTE.visitOk },
          { header: 'ตามแผน', width: 8, fmt: 'int', note: X_NOTE.planVisited }, { header: 'สลับวัน', width: 7, fmt: 'int' }, { header: 'ไม่อยู่ในแผน', width: 9, fmt: 'int' }, { header: ADHOC_LABEL, width: 10, fmt: 'int' },
          { header: issueOf('shortVisits').label, width: 10, fmt: 'int' }, { header: issueOf('farCheckin').label, width: 10, fmt: 'int' },
          { header: 'บิล', width: 7, fmt: 'int' }, { header: 'ร้านที่ซื้อ', width: 9, fmt: 'int' }, { header: 'GIV', width: 12, fmt: 'int', bar: true }, { header: 'ปัญหาของวัน', width: 30 },
        ],
        coColor: 0,
        rows: rowsX.flatMap((r) => dayStats(data, r.seller, from, to).map((x): XCell[] => [
          r.company, r.branch, r.principal, r.seller, r.name || null, `${weekday(x.d)} ${dThai(x.d)}`,
          x.start == null ? null : hhmm(x.start), x.end == null ? null : hhmm(x.end), x.work == null ? null : hhmm(x.work), x.start == null ? null : hhmm(x.store),
          x.planned, x.visits, x.visitOk, x.planVisited, x.moved, x.offPlan, x.adhoc, x.shortVisits, x.farCheckin, x.bills, x.storeDays, Math.round(x.giv),
          x.open && x.visits ? 'วันนี้ยังไม่จบ' : [x.late && 'เริ่มสาย', x.early && 'เลิกก่อนเวลา', x.shortHrs && 'ชม.น้อย'].filter(Boolean).join(' · ') || null,
        ])),
      });

      // 4) การเข้าพบรายร้าน + ยอดขายของร้านวันนั้น (เลือกเซลล์คนเดียว → มีเลขที่ invoice / SKU)
      const saleOf = new Map<string, { b: number; g: number; n: number; l: number }>();
      for (const s of data.sales) {
        if (!sellerSet.has(s.s) || s.d < from || s.d > to) continue;
        const k = `${s.s}|${s.d}|${s.c}`; const x = saleOf.get(k) ?? { b: 0, g: 0, n: 0, l: 0 };
        x.b += s.b; x.g += s.g; x.n += s.n; x.l += s.l; saleOf.set(k, x);
      }
      const inv = new Map<string, { docs: string; skus: number }>();
      if (rowsX.length === 1) {
        const one = rowsX[0];
        const dates = [...new Set(visitsX.map((v) => v.d)), ...new Set(data.sales.filter((s) => s.s === one.seller && s.d >= from && s.d <= to).map((s) => s.d))];
        for (const d of [...new Set(dates)].sort()) {
          const r = await fetch(`/dashboard/stangs/day?${new URLSearchParams({ company: one.company, seller: one.seller, d })}`);
          if (!r.ok) continue;
          const j = (await r.json()) as { stores: DayStore[] };
          for (const st of j.stores) inv.set(`${one.seller}|${d}|${st.store}`, { docs: st.docs.map((x) => `${x.credit ? 'ลดหนี้ ' : ''}${x.no}`).join(', '), skus: st.skus });
        }
      }
      const withInv = rowsX.length === 1;
      sheets.push({
        name: 'การเข้าพบรายร้าน', title: 'การเข้าพบรายร้าน (แท็บ Compliance) + ยอดขายของร้านวันนั้น', info,
        cols: [
          { header: 'บริษัท', width: 8 }, { header: 'สาขา', width: 7 }, { header: 'เซลล์', width: 10 }, { header: 'ชื่อเซลล์', width: 20 }, { header: 'วันที่', width: 12 },
          { header: 'เข้า', width: 7 }, { header: 'ออก', width: 7 }, { header: 'นาที', width: 7, fmt: 'int' }, { header: 'รหัสร้าน', width: 16 }, { header: 'ชื่อร้าน', width: 28 },
          { header: 'ประเภท', width: 11 }, { header: ADHOC_LABEL, width: 10 }, { header: 'ห่างพิกัดร้าน (ม.)', width: 12, fmt: 'int' }, { header: 'Compliance', width: 10 }, { header: 'สถานะ', width: 20 },
          { header: 'ขายได้', width: 8 }, { header: 'บิล', width: 6, fmt: 'int' }, { header: 'GIV', width: 11, fmt: 'int' }, { header: 'NIV', width: 11, fmt: 'int' },
          ...(withInv ? [{ header: 'SKU', width: 6, fmt: 'int' as const }, { header: 'เลขที่เอกสาร', width: 34 }] : [{ header: 'บรรทัดสินค้า', width: 10, fmt: 'int' as const }]),
        ],
        coColor: 0,
        rows: [...visitsX].sort((a, b) => a.s.localeCompare(b.s) || a.d.localeCompare(b.d) || (a.start ?? 0) - (b.start ?? 0)).map((v): XCell[] => {
          const s = nm.get(v.s); const sale = saleOf.get(`${v.s}|${v.d}|${v.store}`); const iv = inv.get(`${v.s}|${v.d}|${v.store}`);
          return [s?.company ?? null, s?.branch ?? null, v.s, s?.name || null, dThai(v.d), hhmm(v.start), hhmm(v.end), v.dur, v.store, v.storeName || null,
            PLAN_TYPE_LABEL[v.pt], v.adhoc ? 'ใช่' : null, v.diff == null ? null : Math.round(v.diff), v.comp == null ? null : v.comp ? 'yes' : 'no', v.status || null,
            sale && sale.b > 0 ? 'ขายได้' : 'ไม่ได้ขาย', sale?.b ?? null, sale ? Math.round(sale.g) : null, sale ? Math.round(sale.n) : null,
            ...(withInv ? [iv?.skus ?? null, iv?.docs ?? null] : [sale?.l ?? null])];
        }),
        notes: [
          'ประเภท: ตามแผน = ร้านในแผนวันนั้น · สลับวัน = ร้านในแผนของเซลล์คนนี้แต่เป็นวันอื่น · ไม่อยู่ในแผน = ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย',
          `${ADHOC_LABEL} = ช่อง Adhoc Route = yes ในแอป STANGS`,
          ...(farNote ? [`ห่างพิกัดร้าน: ${farNote}`] : []),
          withInv ? 'SKU = รหัสสินค้าไม่ซ้ำที่ขายได้ในวันนั้น (ไม่นับของแถม / ใบลดหนี้) · เลขที่เอกสารจากบิลในระบบ' : 'เลือกเซลล์คนเดียวแล้ว Export อีกครั้ง จะได้เลขที่ invoice และจำนวน SKU รายร้านด้วย',
        ],
      });

      // 5) บิลที่ไม่มีการเข้าพบในวันนั้น
      const visited = new Set(visitsX.map((v) => `${v.s}|${v.d}|${v.store}`));
      sheets.push({
        name: 'บิลไม่มีการเข้าพบ', title: 'ร้านที่มีบิลขาย แต่วันนั้นไม่มีการเข้าพบใน STANGS', info,
        cols: [
          { header: 'บริษัท', width: 8 }, { header: 'สาขา', width: 7 }, { header: 'เซลล์', width: 10 }, { header: 'ชื่อเซลล์', width: 20 }, { header: 'วันที่', width: 12 },
          { header: 'รหัสร้าน', width: 18 }, { header: 'บิล', width: 6, fmt: 'int' }, { header: 'GIV', width: 12, fmt: 'int', bar: true }, { header: 'NIV', width: 12, fmt: 'int' },
        ],
        coColor: 0,
        rows: [...saleOf.entries()].filter(([k, x]) => x.b > 0 && !visited.has(k)).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]): XCell[] => {
          const [sCode, d, store] = k.split('|'); const s = nm.get(sCode);
          return [s?.company ?? null, s?.branch ?? null, sCode, s?.name || null, dThai(d), store, x.b, Math.round(x.g), Math.round(x.n)];
        }),
      });

      downloadBuffer(await buildWorkbook(sheets), `STANGS-KPI-Compliance-${scope === 'all' ? 'ทั้งหมด' : 'ตามfilter'}-${from}_${to}${scope === 'filter' && seller ? `-${seller}` : ''}.xlsx`);
      closeLoading();
      showToast('ดาวน์โหลดไฟล์ Excel แล้ว');
    } catch (err) {
      closeLoading();
      showError('ทำไฟล์ไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    }
  };

  const maxIssues = Math.max(1, ...rows.map((r) => r.totalIssues));
  const dayIssue = (k: IssueKey) => (issueOf(k).unit === 'วัน' ? ' · นับเป็นวัน ไม่นับวันนี้ที่ยังไม่จบ' : ` · นับเป็นครั้ง · % = ครั้ง ÷ ไปถึงร้าน`);
  // ชิปปัญหา 5 ข้อ (ตารางเซลล์ / รายละเอียด) — มือถือแสดงเกณฑ์ใต้ชื่อ ไม่ต้อง hover
  const chips = (r: SellerRow) => ISSUES.map((it) => {
    const n = r[it.key];
    const off = it.key === 'farCheckin' && far.broken;
    return (
      <span key={it.key} className={`stg-chip${off ? ' off' : n ? ' bad' : ''}`} title={off ? farNote ?? it.rule : it.rule}>
        <span>{it.label}<small className="stg-chip-rule">{off ? 'ยังใช้ไม่ได้ (พิกัดร้านน่าจะผิด)' : it.rule}</small></span>
        <span><b>{fmtInt(n)}</b> {it.unit}</span>
      </span>
    );
  });

  return (
    <>
      {data.syncError && (
        <div className="health warn" role="status">
          <b>อัปเดตจากชีตครั้งล่าสุดไม่สำเร็จ ({dThai(data.syncError.at.slice(0, 10))})</b>
          <span>{isAdmin || data.syncError.message.startsWith('ยังไม่ได้อัปเดต') ? data.syncError.message : 'ตัวเลขด้านล่างเป็นข้อมูลที่บันทึกไว้ครั้งก่อน — ถ้ายังเป็นอยู่นาน แจ้งผู้ดูแลระบบ'}</span>
        </div>
      )}

      {/* ── ตัวกรองหลัก (ชุดเดียวทั้งหน้า) ── */}
      <section className="card stg-filter">
        <div className="stg-filter-grid">
          {/* วันที่: โหลดใหม่เมื่อกด Enter หรือคลิกออกจากช่อง (ไม่โหลดทุกครั้งที่พิมพ์) */}
          <label className="field"><span className="field-label">ตั้งแต่วันที่</span>
            <input key={`from-${from}`} className="input" type="date" defaultValue={from} min={data.minDate} max={data.maxDate} disabled={loading}
              title="เลือกวันที่แล้วกด Enter หรือคลิกที่อื่นเพื่อโหลด"
              onBlur={(e) => setRange(e.currentTarget.value, to)} onKeyDown={(e) => { if (e.key === 'Enter') setRange(e.currentTarget.value, to); }} /></label>
          <label className="field"><span className="field-label">ถึงวันที่</span>
            <input key={`to-${to}`} className="input" type="date" defaultValue={to} min={data.minDate} max={data.maxDate} disabled={loading}
              title="เลือกวันที่แล้วกด Enter หรือคลิกที่อื่นเพื่อโหลด"
              onBlur={(e) => setRange(from, e.currentTarget.value)} onKeyDown={(e) => { if (e.key === 'Enter') setRange(from, e.currentTarget.value); }} /></label>
          <label className="field"><span className="field-label">บริษัท</span>
            <select value={co} onChange={(e) => { setCo(e.target.value); setBranch(ALL); setPrinc(ALL); setManager(ALL); setSup(ALL); setSeller(ALL); }}>
              <option value={ALL}>ทั้งหมด</option>{opts.co.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="field"><span className="field-label">สาขา</span>
            <select value={branch} onChange={(e) => { setBranch(e.target.value); setPrinc(ALL); setManager(ALL); setSup(ALL); setSeller(ALL); }}>
              <option value={ALL}>ทั้งหมด ({opts.branch.length})</option>{opts.branch.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="field"><span className="field-label">Princ</span>
            <select value={princ} onChange={(e) => { setPrinc(e.target.value); setManager(ALL); setSup(ALL); setSeller(ALL); }}>
              <option value={ALL}>ทั้งหมด ({opts.princ.length})</option>{opts.princ.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="field"><span className="field-label">Supervisor Manager</span>
            <select value={manager} onChange={(e) => { setManager(e.target.value); setSup(ALL); setSeller(ALL); }}>
              <option value={ALL}>ทั้งหมด ({opts.manager.length})</option>{opts.manager.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="field"><span className="field-label">Supervisor</span>
            <select value={sup} onChange={(e) => { setSup(e.target.value); setSeller(ALL); }}>
              <option value={ALL}>ทั้งหมด ({opts.sup.length})</option>{opts.sup.map((v) => <option key={v} value={v}>{v}</option>)}
            </select></label>
          <label className="field stg-seller-field"><span className="field-label">เซลล์ (เลือกเพื่อดูรายละเอียด)</span>
            <select value={seller} onChange={(e) => pick(e.target.value)}>
              <option value={ALL}>ทั้งหมด ({opts.seller.length})</option>
              {opts.seller.map((x) => <option key={x.seller} value={x.seller}>{x.seller}{x.name ? ` · ${x.name}` : ''}</option>)}
            </select></label>
        </div>
        <div className="stg-filter-bar">
          <div className="seg" role="group" aria-label="ช่วงวันที่">
            {presets.map((p) => (
              <button key={p.key} type="button" className={from === p.a && to === p.b ? 'on' : ''} aria-pressed={from === p.a && to === p.b} disabled={loading} onClick={() => setRange(p.a, p.b)}>{p.label}</button>
            ))}
          </div>
          <button type="button" className={`clear-btn behind-btn${onlyIssue ? ' on' : ''}`} aria-pressed={onlyIssue} onClick={() => setOnlyIssue((v) => !v)}>
            {onlyIssue ? '✓ ' : ''}เฉพาะคนที่มีปัญหา
          </button>
          <button type="button" className="clear-btn" onClick={reset}>ล้างตัวกรอง</button>
          <span className="stg-export">
            <button type="button" className="btn btn-primary" onClick={() => exportExcel('filter')} disabled={!rows.length} title="เฉพาะเซลล์ตามตัวกรองที่เลือก">Excel ตาม filter</button>
            <button type="button" className="clear-btn" onClick={() => exportExcel('all')} title="ทุกเซลล์ในช่วงวันที่ที่เลือก ไม่ใช้ตัวกรองอื่น">Excel ทั้งหมด</button>
            <StangsShot
              rows={rows}
              title={`STANGS · Seller Monitoring · ${rangeText}`}
              sub={`${[co, branch, princ && `Princ ${princ}`, manager, sup && sup !== manager ? sup : '', seller, onlyIssue && 'เฉพาะคนที่มีปัญหา'].filter(Boolean).join(' · ') || 'ทุกเซลล์'} · ${rows.length} คน${toDateText ? ` · ${toDateText}` : ''}`}
              fileTag={`${from}_${to}`}
              problemText={problemText}
              actionText={actionText}
              farNote={farNote}
            />
          </span>
        </div>
        <div className="stg-filter-note">
          <span>
            {data.fromDb ? `ข้อมูล STANGS ที่บันทึกไว้ ${dThai(data.minDate)} – ${dThai(data.maxDate)}` : 'อ่านจาก Google Sheet โดยตรง (ยังไม่ได้ติดตั้งตารางเก็บข้อมูล STANGS)'} ·
            ช่วงที่เลือก {rangeText} · เข้าพบล่าสุด {dThai(asOf)} · แสดง {rows.length} เซลล์
            {toDateText ? ` · ${toDateText}` : ''}
          </span>
          {data.fromDb && <StangsSyncButton where="stangs" />}
        </div>
      </section>

      {/* ── สรุป 3 แถบ (ตามตัวกรอง) ── */}
      <Band no="01" title="KPI COMPLIANCE" tone="blue"
        items={[
          {
            label: 'ร้านตามแผน (ช่วงที่เลือก)', value: fmtInt(t.plannedTrip), sub: `${doneText}: ${fmtInt(t.plannedToDate)} ร้าน`,
            tip: <>
              <span>จำนวนร้าน × วัน ในแผนเยี่ยม (แท็บ Visit ในชีต STANGS) ทุกวันในช่วงที่เลือก รวมวันที่ยังไม่ถึง · ร้านเดียวกันอยู่ในแผน 2 วัน นับ 2</span>
              <span>บรรทัดล่าง = เฉพาะวันที่จบแล้ว (ใช้คิด Plan Compliance / Missed)</span>
            </>,
          },
          {
            label: 'ไปถึงร้าน (Actual Visits)', value: fmtInt(t.visits), sub: `สลับวัน ${fmtInt(t.moved)} · ไม่อยู่ในแผน ${fmtInt(t.offPlan)}`,
            tip: <>
              <span>นับทุกครั้งที่เช็คอินในแอป STANGS (แท็บ Compliance) รวมร้านที่ไม่อยู่ในแผน และรวมทุกสถานะ เช่น เจ้าของไม่สะดวก / ร้านปิด</span>
              <span>สลับวัน = ร้านอยู่ในแผนของเซลล์คนนี้แต่ไปคนละวัน · ไม่อยู่ในแผน = ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย</span>
              <span>แยกตามสถานะ: {statusText(statusAll)}</span>
            </>,
          },
          {
            label: 'เข้าเยี่ยมสำเร็จ', value: fmtInt(t.visitOk), sub: `${pctText(t.visitOk, t.visits)} ของที่ไปถึงร้าน`,
            tip: <>
              <span>เฉพาะการเช็คอินที่สถานะ = &quot;{VISIT_OK_STATUS}&quot; · % = เข้าเยี่ยมสำเร็จ ÷ ไปถึงร้าน</span>
              <span>ไปถึงแต่ไม่ได้เยี่ยม {fmtInt(t.visits - t.visitOk)} ครั้ง: {statusText(statusOther)}</span>
            </>,
          },
          {
            label: 'Plan Compliance %', value: pctText(t.planVisited, t.plannedToDate), sub: `ตามแผน ${fmtInt(t.planVisited)} / ${fmtInt(t.plannedToDate)}`,
            tip: <span>ร้านในแผนที่เซลล์คนเดิมเช็คอินในวันเดียวกับแผน ÷ ร้านตามแผนถึงวันที่จบแล้วล่าสุด ({hasDone ? dThai(doneTo) : '–'}) · ไปคนละวัน (สลับวัน) ไม่นับ · วันนี้ยังไม่จบจึงไม่นับ</span>,
          },
          {
            label: 'Missed Visits', value: fmtInt(t.missed), sub: doneText,
            tip: <span>ร้านตามแผนถึงวันที่จบแล้วล่าสุด − ร้านในแผนที่ไปวันเดียวกัน · คิดรายคน (ไม่ติดลบ) แล้วรวม</span>,
          },
          {
            label: ADHOC_LABEL, value: fmtInt(t.adhoc), sub: 'ช่อง Adhoc Route = yes',
            tip: <span>การเช็คอินที่แอป STANGS ระบุ Adhoc Route = yes (แอประบุเอง) · คนละตัวกับ &quot;ไม่อยู่ในแผน&quot; ที่ดูจากแผนในชีต (ช่วงนี้ไม่อยู่ในแผน {fmtInt(t.offPlan)} ครั้ง)</span>,
          },
        ]}
        note={<>
          {noPlan.length > 0 && (
            <span className="stg-warn">
              ⚠ ไม่มีแผนเยี่ยมในแท็บ Visit ของชีต STANGS {noPlan.length} จาก {rows.length} เซลล์ (เช่น {noPlan.slice(0, 4).map((r) => r.seller).join(', ')}{noPlan.length > 4 ? ' …' : ''})
              — ร้านตามแผน / Plan Compliance / Missed จึงนับเฉพาะคนที่มีแผน · เติมแผนในชีตแล้วหน้านี้อัปเดตเองภายในราว 1 ชม. (หรือกด &quot;อัปเดตข้อมูล STANGS จากชีต&quot;)
            </span>
          )}
          <b>แผนเทียบมาตรฐาน</b> = แผนทั้งช่วงของเซลล์ ÷ {fmtInt(PLAN_RULE.perTrip)} ร้าน / เดือน (ช่วงนี้ {fmtInt(planStd)} ร้าน):
          ห่างไม่เกิน ±{PLAN_RULE.tolerance * 100}% = ตามมาตรฐาน (เขียว) · เกิน = ส้ม · เกิน ≥ {Math.round(PLAN_RULE.high * 100)}% = แดง · ต่ำกว่า = ฟ้า · ต่ำกว่า ≤ {Math.round(PLAN_RULE.low * 100)}% = ม่วง ·
          กด ⓘ ที่แต่ละช่องเพื่อดูวิธีคำนวณ
        </>} />
      <Band no="02" title="SALES PERFORMANCE" tone="green"
        items={[
          {
            label: 'Active Store (ร้านที่ซื้อ)', value: fmtInt(t.buyingStores), sub: `เฉลี่ย ${per(t.buyStoreDays, t.billDays)} ร้าน / คน / วัน`,
            tip: <>
              <span>ร้านที่มีบิลขายกับเซลล์คนนั้นในช่วงที่เลือก นับ 1 ต่อร้านต่อเซลล์ ไม่ว่าซื้อกี่บิล / กี่วัน</span>
              <span>ตัวเลขรวม = รวมร้านของแต่ละเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)</span>
              <span>เฉลี่ยต่อคนต่อวัน = ร้านที่มีบิลแต่ละวันของแต่ละคนรวมกัน ÷ จำนวนวันที่มีบิลของแต่ละคนรวมกัน</span>
            </>,
          },
          { label: 'Total Bills', value: fmtInt(t.bills), tip: <span>จำนวนใบกำกับขาย (ไม่นับใบลดหนี้) ของเซลล์ตามตัวกรอง ช่วงวันเดียวกัน</span> },
          {
            label: 'Total Sales (GIV)', value: f2(t.sales), sub: `NIV ${f2(t.niv)}`,
            tip: <span>ยอดก่อนหักส่วนลด จากบิลในระบบ ตามกติกาเดียวกับหน้าอื่น หักใบลดหนี้แล้ว รวมวันที่ร้านมีแต่ใบลดหนี้ · NIV = ยอดหลังหักส่วนลด · ผลรวมรายวันในรายละเอียดเซลล์เท่ากับตัวเลขนี้</span>,
          },
          { label: 'รายการ / บิล', value: t.bills ? (t.lines / t.bills).toFixed(2) : '–', tip: <span>บรรทัดสินค้าในบิลขาย (รวมของแถม) ÷ จำนวนบิล</span> },
          { label: 'บาท / บิล', value: t.bills ? f2(t.sales / t.bills) : '–', tip: <span>GIV ÷ จำนวนบิล</span> },
        ]}
        note={<>
          ยอดขายจากบิลในระบบ (GIV) ของเซลล์ในตัวกรอง ช่วงวันเดียวกัน · <b>Active Store</b> รวม = รวมร้านของแต่ละเซลล์ ·
          <b> GIV</b> หักใบลดหนี้แล้ว (รวมวันที่มีแต่ใบลดหนี้) ตรงกับหน้าอื่น
        </>} />
      <Band no="03" title="ISSUE MONITORING" tone="orange"
        items={ISSUE_ORDER.map((k): Tile => {
          const it = issueOf(k);
          const share = it.unit === 'ครั้ง' ? ` · ${pctText(t[k], t.visits)} ของที่ไปถึงร้าน` : '';
          const off = k === 'farCheckin' && farNote ? farNote : undefined;
          return {
            label: it.label, value: `${fmtInt(t[k])} ${it.unit}`, sub: `${it.rule}${share}`, off,
            tip: <>
              <span>{it.rule}{dayIssue(k)}</span>
              {k === 'farCheckin' && <span>ระยะจากช่อง Diff (m) ในแอป · ไม่มีค่า ใช้ช่อง Compliance = no แทน · ช่วงนี้เช็คอินไกล {pctText(far.far, far.total)} ของทั้งหมด ค่ากลางห่างร้าน {km} กม.</span>}
              {k === 'farCheckin' && far.broken && <span>เกินครึ่งของการเข้าพบ → น่าจะเป็นพิกัดร้านใน Master ผิด ไม่ใช่เซลล์เช็คอินไกลจริง จึงไม่นับใน Total Issues จนกว่าจะแก้พิกัด</span>}
            </>,
          };
        })}
        note={<>
          {ISSUES.map((it, i) => <span key={it.key}>{i ? ' · ' : ''}<b>{it.label}</b> = {it.rule} (นับเป็น{it.unit})</span>)}
          {' · '}<b>Total Issues</b> = รวม {issuesCount} ข้อ{far.broken ? ' (ไม่นับเช็คอินไกลร้าน จนกว่าจะแก้พิกัดร้าน)' : ''} · ปัญหาที่นับเป็นวันไม่นับวันนี้ที่ยังไม่จบ
        </>} />

      {/* ── ตารางเซลล์: 1 แถว = 1 เซลล์ · ตัวเลขหลักตัวใหญ่ · รายละเอียดอื่นอยู่ในหน้าต่างรายละเอียด ── */}
      <section className="card">
        <header className="card-head">
          <div>
            <h3 className="card-title">Seller Monitoring · Total Issues มากไปน้อย</h3>
            <p className="card-sub">
              เวลาเป็น<b>ค่าเฉลี่ยต่อวันทำงาน</b> (วันที่จบแล้ว) · ยอดขายจากบิลในระบบ ·
              กด <b>ดูรายละเอียด</b> เพื่อดูรายวัน / รายร้านที่เข้าพบ · ป้ายแดง = มีปัญหา{far.broken ? ' · ป้ายเทา = ตัวเลขยังใช้ไม่ได้' : ''}
            </p>
          </div>
        </header>
        {rows.length === 0 ? <p className="empty">ไม่มีเซลล์ตามตัวกรอง</p> : (
          <table className="rtable stg-table">
            <thead>
              <tr>
                <Th className="c" tip="อันดับตาม Total Issues มากไปน้อย (เท่ากันเรียงตามรหัสเซลล์)">#</Th>
                <Th tip="รหัส / ชื่อเซลล์จากแท็บ Seller · บริษัท · สาขา · Princ">เซลล์</Th>
                <Th tip={<>
                  <span><b>เข้าพบ X วัน</b> = วันที่มีการเช็คอิน · <b>แผนถึงวันล่าสุด Y วัน</b> = วันที่มีแผนของเซลล์คนนี้ ถึงวันที่มีข้อมูลล่าสุด (ไม่มีแผน → วันตามปฏิทินทริป) · แดง (ขาด N) = มีแผนแต่ไม่ได้เข้าพบเลย N วัน (นับเฉพาะวันที่จบแล้ว)</span>
                  <span><b>เข้า – ออก</b> = ร้านแรก / ร้านสุดท้ายเฉลี่ยต่อวัน · <b>ชม.ทำงาน</b> = ร้านแรก → ร้านสุดท้าย · <b>อยู่ในร้าน</b> = เวลาในร้านรวมต่อวัน · <b>ไปถึงร้าน / วัน</b> = ไปถึงร้าน ÷ วันที่เข้าพบ</span>
                  <span>ค่าเฉลี่ยใช้วันที่จบแล้ว (วันนี้ยังไม่จบไม่นับ)</span>
                </>}>การทำงาน (เฉลี่ยต่อวัน)</Th>
                <Th tip={<>
                  <span><b>% ตามแผน</b> = ร้านในแผนที่ไปวันเดียวกับแผน ÷ ร้านตามแผนถึงวันที่จบแล้ว (ปัด % ก่อนเทียบ {RULES.complianceLow}% · ต่ำกว่า = แถบส้ม)</span>
                  <span><b>แผนทั้งช่วง</b> เทียบมาตรฐาน {PLAN_RULE.perTrip} ร้าน / ทริป (±{PLAN_RULE.tolerance * 100}% = ตามมาตรฐาน)</span>
                  <span><b>ไปถึงร้าน</b> = เช็คอินทุกครั้ง · <b>เยี่ยมสำเร็จ</b> = สถานะ {VISIT_OK_STATUS} · <b>{ADHOC_LABEL}</b> = ช่อง Adhoc Route = yes</span>
                </>}>แผนเยี่ยม</Th>
                <Th tip={<>
                  <span><b>GIV / NIV</b> หักใบลดหนี้แล้ว (รวมวันที่มีแต่ใบลดหนี้) · <b>บิล</b> = ใบกำกับขาย</span>
                  <span><b>Active Store</b> = ร้านที่มีบิลกับเซลล์คนนี้ · <b>ร้านซื้อ / วัน</b> = ร้านที่มีบิลแต่ละวันรวม ÷ วันที่มีบิล</span>
                  <span><b>รายการ / บิล</b> = บรรทัดสินค้า ÷ บิล · <b>บาท / บิล</b> = GIV ÷ บิล</span>
                </>}>ยอดขาย (บิลในระบบ)</Th>
                <Th end tip={<>{ISSUES.map((it) => <span key={it.key}><b>{it.label}</b> = {it.rule} (นับเป็น{it.unit})</span>)}<span>ปัญหาที่นับเป็นวันไม่นับวันนี้ที่ยังไม่จบ</span></>}>ปัญหา (นับ)</Th>
                <Th className="r" end tip={<span>รวมปัญหา {issuesCount} ข้อ (วัน + ครั้ง){far.broken ? ' · ไม่นับเช็คอินไกลร้านจนกว่าจะแก้พิกัดร้าน' : ''}</span>}>Total Issues</Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const comp = pct(r.planVisited, r.plannedToDate);
                const compR = comp == null ? null : Math.round(comp); // ปัดก่อนเทียบเกณฑ์ (สีตรงกับตัวเลขที่เห็น)
                return (
                  <tr key={r.seller} className={`stg-row${seller === r.seller ? ' on' : ''}${r.workDays === 0 ? ' stg-idle' : ''}`} onClick={() => pick(seller === r.seller ? ALL : r.seller)}>
                    <td className="c stg-rank" data-label="#">{i + 1}</td>
                    <td data-label="เซลล์">
                      <div className="stg-cell">
                        <span className="stg-main">{r.seller}</span>
                        <span>{r.name || '—'}</span>
                        <span className="stg-sub"><span className="dot" style={{ background: COMPANY_COLORS[r.company] }} />{r.company} · {r.branch} · {r.principal}</span>
                      </div>
                    </td>
                    <td data-label="การทำงาน">
                      <dl className="stg-kv">
                        <dt>เข้าพบ</dt><dd><b>{r.workDays}</b> วัน</dd>
                        <dt>แผนถึงวันล่าสุด</dt>
                        <dd className={r.missedDays > 0 ? 'stg-red' : ''}>
                          {r.planDays || '–'} วัน{r.missedDays > 0 ? ` (ขาด ${r.missedDays})` : ''}
                        </dd>
                        <dt>เข้า – ออก</dt>
                        <dd>
                          <span className={r.avgStart != null && r.avgStart > RULES.lateStart ? 'stg-red' : ''}>{hhmm(r.avgStart)}</span>
                          {' – '}
                          <span className={r.avgFinish != null && r.avgFinish < RULES.earlyFinish ? 'stg-red' : ''}>{hhmm(r.avgFinish)}</span>
                        </dd>
                        <dt>ชม.ทำงาน</dt><dd className={r.avgWork != null && r.avgWork < RULES.shortHours ? 'stg-red' : ''}>{hhmm(r.avgWork)}</dd>
                        <dt>อยู่ในร้าน</dt><dd>{hhmm(r.avgStore)}</dd>
                        <dt>ไปถึงร้าน / วัน</dt><dd>{per(r.visits, r.workDays)} ร้าน</dd>
                      </dl>
                    </td>
                    <td data-label="แผนเยี่ยม">
                      <div className="stg-cell">
                        {r.plannedTrip > 0 && (
                          <>
                            <span className="stg-main">{compR == null ? '–' : `${compR}%`}<small> ตามแผน</small></span>
                            <span className="stg-meter"><span style={{ width: `${Math.min(compR ?? 0, 100)}%` }} className={compR != null && compR < RULES.complianceLow ? 'low' : ''} /></span>
                          </>
                        )}
                        <dl className="stg-kv">
                          {r.plannedTrip > 0 ? <>
                            <dt>เยี่ยมตามแผน</dt><dd><b>{fmtInt(r.planVisited)}</b> / {fmtInt(r.plannedToDate)}</dd>
                            <dt>แผนทั้งช่วง</dt>
                            <dd>
                              {(() => {
                                const p = planOf(r);
                                return <span className={`stg-plan stg-plan-${p.level}`}>{fmtInt(r.plannedTrip)} ร้าน</span>;
                              })()}
                            </dd>
                          </> : <>
                            <dt>แผน</dt><dd className="stg-sub">ไม่มีในแท็บ Visit</dd>
                          </>}
                          <dt>ไปถึงร้าน</dt><dd>{fmtInt(r.visits)} ครั้ง</dd>
                          <dt>เยี่ยมสำเร็จ</dt><dd>{fmtInt(r.visitOk)} ครั้ง</dd>
                          <dt>{ADHOC_LABEL}</dt><dd>{fmtInt(r.adhoc)} ครั้ง</dd>
                        </dl>
                        {r.plannedTrip > 0 && (() => {
                          const p = planOf(r);
                          return <span className={`stg-plan-note stg-plan-txt-${p.level}`}>※ แผน{PLAN_LEVEL_LABEL[p.level]} (มาตรฐาน {fmtInt(planStd)} ร้าน ±{PLAN_RULE.tolerance * 100}%)</span>;
                        })()}
                      </div>
                    </td>
                    <td data-label="ยอดขาย">
                      <dl className="stg-kv">
                        <dt>GIV</dt><dd><b className="stg-big">{fmtInt(r.sales)}</b></dd>
                        <dt>NIV</dt><dd>{fmtInt(r.niv)}</dd>
                        <dt>บิล</dt><dd>{fmtInt(r.bills)}</dd>
                        <dt>Active Store</dt><dd>{fmtInt(r.buyingStores)} ร้าน</dd>
                        <dt>ร้านซื้อ / วัน</dt><dd>{per(r.buyStoreDays, r.billDays)}</dd>
                        <dt>รายการ · บาท / บิล</dt><dd>{r.bills ? (r.lines / r.bills).toFixed(1) : '–'} · {r.bills ? fmtInt(r.sales / r.bills) : '–'}</dd>
                      </dl>
                    </td>
                    <td data-label="ปัญหา">
                      <div className="stg-chips">{chips(r)}</div>
                    </td>
                    <td className="r" data-label="Total Issues">
                      <div className="stg-total">
                        <b>{fmtInt(r.totalIssues)}</b>
                        <span className="stg-meter"><span className="bad" style={{ width: `${(r.totalIssues / maxIssues) * 100}%` }} /></span>
                        <button type="button" className={`stg-more${seller === r.seller ? ' on' : ''}`} aria-expanded={seller === r.seller}
                          onClick={(e) => { e.stopPropagation(); pick(seller === r.seller ? ALL : r.seller); }}>
                          {seller === r.seller ? 'ปิด ✕' : 'ดูรายละเอียด ›'}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* ── รายละเอียดเซลล์ที่เลือก ── */}
      {picked && (() => {
        const mine = statusBreakdown(data.visits, new Set([picked.seller]), from, to).filter((x) => x.status !== VISIT_OK_STATUS);
        return (
          <section className="card stg-detail" id="stg-detail">
            <header className="card-head">
              <div>
                <h3 className="card-title">{picked.seller} · {picked.name || 'ไม่มีชื่อในชีต'}</h3>
                <p className="card-sub">
                  <span className="dot" style={{ background: COMPANY_COLORS[picked.company] }} />{picked.company} · {picked.branch} · {picked.principal} ·
                  {' '}{picked.manager}{picked.supervisor && picked.supervisor !== picked.manager ? ` › ${picked.supervisor}` : ''} · {rangeText}
                </p>
              </div>
              <button type="button" className="clear-btn" onClick={() => pick(ALL)}>✕ ปิด</button>
            </header>
            <div className="stg-facts">
              <div><span>เข้าพบ / แผนถึงวันล่าสุด</span><b className={picked.missedDays > 0 ? 'stg-red' : ''}>เข้าพบ {picked.workDays} วัน / แผนถึงวันล่าสุด {picked.planDays || '–'} วัน</b></div>
              <div><span>เข้าร้านแรก – ออกร้านสุดท้าย (เฉลี่ย)</span><b>{hhmm(picked.avgStart)} – {hhmm(picked.avgFinish)}</b></div>
              <div><span>ชม.ทำงาน / อยู่ในร้าน (เฉลี่ย)</span><b>{hhmm(picked.avgWork)} / {hhmm(picked.avgStore)}</b></div>
              <div><span>ไปถึงร้าน / เข้าเยี่ยมสำเร็จ</span><b>{fmtInt(picked.visits)} / {fmtInt(picked.visitOk)} ครั้ง ({pctText(picked.visitOk, picked.visits)})</b></div>
              <div><span>ตามแผน / สลับวัน / ไม่อยู่ในแผน</span><b>{fmtInt(picked.visits - picked.moved - picked.offPlan)} / {fmtInt(picked.moved)} / {fmtInt(picked.offPlan)} ครั้ง</b></div>
              <div><span>{ADHOC_LABEL}</span><b>{fmtInt(picked.adhoc)} ครั้ง</b></div>
              <div><span>ยอดขาย GIV / NIV</span><b>{fmtInt(picked.sales)} / {fmtInt(picked.niv)}</b></div>
              <div><span>บิล · Active Store · ร้านซื้อ / วัน</span><b>{fmtInt(picked.bills)} บิล · {fmtInt(picked.buyingStores)} ร้าน · {per(picked.buyStoreDays, picked.billDays)}</b></div>
            </div>
            {mine.length > 0 && <p className="stg-status-line">ไปถึงแต่ไม่ได้เยี่ยม: {statusText(mine)}</p>}
            <div className="stg-chips stg-chips-row">{chips(picked)}</div>
            <div className="stg-advice">
              <div><span className="eyebrow">Main Problem</span><b>{problemText(picked)}</b></div>
              <div><span className="eyebrow">Next Action</span><b>{actionText(picked)}</b></div>
            </div>

            <h4 className="cg-title">รายวัน · กดปุ่ม <b>ดูร้าน</b> เพื่อดูร้านที่เข้าพบ / ร้านที่ซื้อในวันนั้น · ตัวแดง = ผิดเกณฑ์ · ผลรวมรายวันเท่ากับตัวเลขของเซลล์ด้านบน</h4>
            {days.length === 0 ? <p className="empty">ไม่มีข้อมูลในช่วงที่เลือก</p> : (
              <table className="rtable stg-days">
                <thead>
                  <tr>
                    <Th tip="วันในช่วงที่เลือกที่มีแผน / การเข้าพบ / ยอดขาย · สีเทา = วันที่ยังไม่ถึง">วันที่</Th>
                    <Th className="r" tip={`ร้านแรก – ร้านสุดท้ายของวัน · แดงเมื่อเข้าหลัง ${hhmm(RULES.lateStart)} / ออกก่อน ${hhmm(RULES.earlyFinish)} (ไม่ตัดสินวันนี้ที่ยังไม่จบ)`}>เข้า – ออก</Th>
                    <Th className="r" tip={`ร้านแรก → ร้านสุดท้าย · แดงเมื่อน้อยกว่า ${RULES.shortHours / 60} ชม.`}>ชม.ทำงาน</Th>
                    <Th className="r" tip="เวลาอยู่ในร้านรวมทุกร้านของวัน">ในร้าน</Th>
                    <Th className="r" tip={`ไปถึงร้าน (เช็คอินทั้งหมด) / ร้านในแผนของวัน · วงเล็บ = เข้าเยี่ยมสำเร็จ (สถานะ ${VISIT_OK_STATUS}) และร้านในแผนที่ไปวันนั้น`}>ไปถึง / แผน</Th>
                    <Th className="r" tip="สลับวัน = ร้านอยู่ในแผนของเซลล์คนนี้แต่เป็นวันอื่น · ไม่อยู่ในแผน = ร้านไม่อยู่ในแผนของเซลล์คนนี้เลย">สลับวัน / ไม่อยู่ในแผน</Th>
                    <Th className="r" tip={issueOf('shortVisits').rule}>{issueOf('shortVisits').label}</Th>
                    <Th className="r" end tip={farNote ?? issueOf('farCheckin').rule}>เช็คอินไกลร้าน</Th>
                    <Th className="r" end tip="ใบกำกับขาย (ไม่นับใบลดหนี้)">บิล</Th>
                    <Th className="r" end tip="GIV ของวัน หักใบลดหนี้แล้ว (รวมวันที่มีแต่ใบลดหนี้)">ยอดขาย</Th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((x) => {
                    const dayVisits = data.visits.filter((v) => v.s === picked.seller && v.d === x.d);
                    const vs = openDay === x.d ? [...dayVisits].sort((a, b) => (a.start ?? 0) - (b.start ?? 0)) : [];
                    const ds = daySales[`${picked.seller}|${x.d}`];
                    const sold = ds?.state === 'ok' ? new Map(ds.stores.map((s) => [s.store, s])) : null;
                    const visitedStores = new Set(dayVisits.map((v) => v.store));
                    const soldNoVisit = ds?.state === 'ok' ? ds.stores.filter((s) => !visitedStores.has(s.store)) : [];
                    const canOpen = x.visits > 0 || x.bills > 0 || x.giv !== 0;
                    return (
                      <Fragment key={x.d}>
                        <tr className={`stg-row${openDay === x.d ? ' on' : ''}${x.d > asOf ? ' stg-future' : ''}`} onClick={() => canOpen && toggleDay(picked.seller, picked.company, x.d)}>
                          <td data-label="วันที่" className="strong">
                            <span className="stg-day">
                              {weekday(x.d)} {dShort(x.d)}
                              {x.open && x.visits > 0 && <span className="stg-open">วันนี้ยังไม่จบ</span>}
                              {canOpen && (
                                <button type="button" className={`stg-more${openDay === x.d ? ' on' : ''}`} aria-expanded={openDay === x.d}
                                  onClick={(e) => { e.stopPropagation(); toggleDay(picked.seller, picked.company, x.d); }}>
                                  {openDay === x.d ? 'ซ่อน ▴' : x.visits > 0 ? `ดูร้าน (${x.visits}) ▾` : 'ดูร้านที่ซื้อ ▾'}
                                </button>
                              )}
                            </span>
                          </td>
                          <td className="r" data-label="เข้า – ออก">
                            <span className={x.late ? 'stg-red' : ''}>{hhmm(x.start)}</span> – <span className={x.early ? 'stg-red' : ''}>{hhmm(x.end)}</span>
                          </td>
                          <td className={`r ${x.shortHrs ? 'stg-red' : ''}`} data-label="ชม.ทำงาน">{hhmm(x.work)}</td>
                          <td className="r" data-label="ในร้าน">{x.start == null ? '—' : hhmm(x.store)}</td>
                          <td className="r" data-label="ไปถึง / แผน">{x.visits} / {x.planned} <span className="muted">(สำเร็จ {x.visitOk} · ตามแผน {x.planVisited})</span></td>
                          <td className="r" data-label="สลับวัน / ไม่อยู่ในแผน">{x.moved || x.offPlan ? `${x.moved} / ${x.offPlan}` : '–'}</td>
                          <td className={`r ${x.shortVisits ? 'stg-red' : ''}`} data-label={issueOf('shortVisits').label}>{x.shortVisits || '–'}</td>
                          <td className={`r ${far.broken ? 'stg-off-cell' : x.farCheckin ? 'stg-red' : ''}`} data-label="เช็คอินไกลร้าน">{x.farCheckin || '–'}</td>
                          <td className="r" data-label="บิล">{x.bills || '–'}</td>
                          <td className="r strong" data-label="ยอดขาย">{x.giv ? fmtInt(x.giv) : '–'}</td>
                        </tr>
                        {openDay === x.d && (
                          <tr className="stg-visits-row">
                            <td colSpan={10}>
                              {vs.length === 0 ? <p className="muted">ไม่มีการเข้าพบในวันนี้</p> : (
                                <div className="stg-visits">
                                  <div className="stg-vhead">
                                    <span>เวลา</span><span>ร้าน · ประเภท</span><span className="r">นาที</span><span className="r">ห่างร้าน</span><span>สถานะ</span><span>ขายได้ (บิลในระบบ)</span>
                                  </div>
                                  {vs.map((v, j) => {
                                    const s = sold?.get(v.store);
                                    const farOn = isFar(v) && !far.broken;
                                    return (
                                      <div key={j} className={`stg-vrow${farOn || (v.dur != null && v.dur < RULES.shortVisit) ? ' warn' : ''}`}>
                                        <span className="t">{hhmm(v.start)}–{hhmm(v.end)}</span>
                                        <span className="n">
                                          <b>{v.storeName || v.store}</b> <span className="muted">{v.store}</span>{' '}
                                          <span className={`stg-pt stg-pt-${v.pt}`}>{PLAN_TYPE_LABEL[v.pt]}</span>
                                          {v.adhoc && <span className="stg-pt stg-pt-app">{ADHOC_LABEL}</span>}
                                        </span>
                                        <span className={`r ${v.dur != null && v.dur < RULES.shortVisit ? 'stg-red' : ''}`}>{v.dur ?? '–'}</span>
                                        <span className={`r ${farOn ? 'stg-red' : far.broken ? 'muted' : ''}`}>{v.diff == null ? '–' : `${fmtInt(v.diff)} ม.`}</span>
                                        <span className={isVisitOk(v) ? 'muted' : 'stg-status-other'}>{v.status || '–'}</span>
                                        <span className="stg-sale">
                                          {!ds || ds.state === 'loading' ? <span className="muted">กำลังโหลด…</span>
                                            : ds.state === 'error' ? <span className="stg-red">โหลดไม่สำเร็จ</span>
                                            : !s ? <span className="muted">ไม่ได้ขาย</span>
                                            : <>
                                              <b>GIV {fmtInt(s.giv)}</b> · NIV {fmtInt(s.niv)} · <b>{s.skus}</b> SKU
                                              <span className="stg-docs">{s.docs.map((d) => `${d.credit ? 'ลดหนี้ ' : ''}${d.no}`).join(', ')}</span>
                                            </>}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              {ds?.state === 'loading' && vs.length === 0 && <p className="muted">กำลังโหลดยอดขาย…</p>}
                              {ds?.state === 'error' && vs.length === 0 && <p className="stg-red">โหลดยอดขายไม่สำเร็จ — {ds.message}</p>}
                              {soldNoVisit.length > 0 && (
                                <div className="stg-visits stg-novisit">
                                  <div className="stg-vhead"><span>ขายโดยไม่มีการเข้าพบวันนี้ ({soldNoVisit.length} ร้าน)</span></div>
                                  {soldNoVisit.map((s) => (
                                    <div key={s.store} className="stg-vrow">
                                      <span className="t">—</span>
                                      <span className="n"><b>{s.name || s.store}</b> <span className="muted">{s.store}</span></span>
                                      <span /><span /><span />
                                      <span className="stg-sale">
                                        <b>GIV {fmtInt(s.giv)}</b> · NIV {fmtInt(s.niv)} · <b>{s.skus}</b> SKU
                                        <span className="stg-docs">{s.docs.map((d) => `${d.credit ? 'ลดหนี้ ' : ''}${d.no}`).join(', ')}</span>
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            )}
          </section>
        );
      })()}
    </>
  );
}

// คำอธิบายบนหัวคอลัมน์ในไฟล์ Excel (วางเมาส์ที่หัวคอลัมน์)
const X_NOTE = {
  visits: `ไปถึงร้าน = จำนวนครั้งที่เช็คอินร้านในแอป STANGS ทุกครั้ง ทุกสถานะ (${VISIT_OK_STATUS} / ร้านปิด / เจ้าของไม่สะดวก ฯลฯ) รวมร้านนอกแผน
ร้านเดียวเช็คอิน 2 ครั้ง นับ 2`,
  visitOk: `เข้าเยี่ยมสำเร็จ = เฉพาะเช็คอินที่สถานะ "${VISIT_OK_STATUS}"
ไปถึงร้าน − เข้าเยี่ยมสำเร็จ = ไปถึงแต่ไม่ได้เยี่ยม (เช่น ร้านปิด / เจ้าของไม่สะดวก)`,
  planVisited: `เยี่ยมตามแผน = ร้านในแผนของวันนั้น ที่เซลล์ไปเช็คอินในวันเดียวกัน (ทุกสถานะ) นับถึงวันที่จบแล้วล่าสุด
ไม่รวมสลับวัน / ร้านไม่อยู่ในแผน · อาจมากกว่าเข้าเยี่ยมสำเร็จได้
Plan Compliance % = เยี่ยมตามแผน ÷ แผนถึงวันที่จบแล้ว`,
};

const NOTES = [
  'เข้าพบ (วัน) = วันที่มีการเช็คอิน · แผนถึงวันล่าสุด (วัน) = วันที่มีแผนของเซลล์คนนั้นถึงวันที่มีข้อมูลล่าสุด (ไม่นับวันที่ยังไม่ถึง) · Avg Start / Finish = เข้าร้านแรก / ออกร้านสุดท้ายเฉลี่ยต่อวัน (วันที่จบแล้ว)',
  'Avg Work Hours = ร้านแรก → ร้านสุดท้าย · Avg Store Hours = เวลาในร้านรวมต่อวัน',
  `ไปถึงร้าน = จำนวนครั้งที่เช็คอินร้านในแอป STANGS ทุกสถานะ (${VISIT_OK_STATUS} / ร้านปิด / เจ้าของไม่สะดวก ฯลฯ) รวมร้านนอกแผน · ร้านเดียวเช็คอิน 2 ครั้งนับ 2`,
  `เข้าเยี่ยมสำเร็จ = เฉพาะเช็คอินที่สถานะ "${VISIT_OK_STATUS}" · ไปถึงร้าน − เข้าเยี่ยมสำเร็จ = ไปถึงแต่ไม่ได้เยี่ยม (ดูสาเหตุในชีต Summary)`,
  'เยี่ยมตามแผน = ร้านในแผนของวันนั้นที่ไปเช็คอินในวันเดียวกัน (ทุกสถานะ) นับถึงวันที่จบแล้วล่าสุด · ไม่รวมสลับวัน / ไม่อยู่ในแผน · จึงอาจมากกว่าเข้าเยี่ยมสำเร็จได้ และใช้คิด Plan Compliance %',
  'Plan Compliance % = ร้านในแผนที่ไปจริงในวันเดียวกัน ÷ แผนถึงวันที่จบแล้วล่าสุด · Missed Visits = แผนถึงวันที่จบแล้วล่าสุด − ร้านในแผนที่ไปจริง · วันนี้ยังไม่จบไม่นับ',
  'GIV / NIV หักใบลดหนี้แล้ว รวมวันที่ร้านมีแต่ใบลดหนี้ (ตรงกับหน้าอื่น) · Active Store รวม = รวมร้านของแต่ละเซลล์',
  `เกณฑ์: เริ่มงานสาย > ${hhmm(RULES.lateStart)} · เลิกงานก่อนเวลา < ${hhmm(RULES.earlyFinish)} · ชม.ทำงานน้อย < ${RULES.shortHours / 60} ชม. · เยี่ยมสั้น < ${RULES.shortVisit} นาที · เช็คอินไกลร้าน = ห่างพิกัดร้าน > ${RULES.farCheckinM} ม. (Diff m)`,
  `Total Issues = เริ่มงานสาย + เลิกงานก่อนเวลา + ชม.ทำงานน้อย + เยี่ยมสั้น + เช็คอินไกลร้าน (ถ้าเช็คอินไกลเกิน ${RULES.farBrokenShare * 100}% ของการเข้าพบ = พิกัดร้านน่าจะผิด ไม่นับข้อนี้)`,
];
