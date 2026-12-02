'use client';

// หน้าร้านค้าของเซลล์เครดิต (ส่วนที่กรองได้): ตัวกรอง บริษัท / Princ / ค้นหาเซลล์ → การ์ดสรุป · วงจรร้านรายเดือน · ตารางรายเซลล์
//   ทุกตัวเลขในส่วนนี้นับตามตัวกรอง (บอกไว้บนการ์ดสรุป) · ตัวกรองล้างเองเมื่อเปลี่ยนตัวกรองด้านบน (page ใส่ key ตาม URL)
//   Active Store รวม = รวมร้านของแต่ละเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)
//   ค่าเฉลี่ยต่อเดือน = เฉพาะเดือนที่จบแล้ว (avgMonths) · ยอดรวมยังรวมเดือนที่ยังไม่จบ
//   มือถือ: ตารางย่อเหลือ ค่าเฉลี่ย + ยอดรวม (รายเดือนดูในกล่องรายละเอียดของเซลล์)
import { Fragment, useMemo, useState } from 'react';
import { COMPANY_COLORS, fmtInt, fmtShort } from '@/app/lib/format';
import { formatThaiMonth, monthAbbr } from '@/app/lib/period';
import LoadingLink from '@/app/components/LoadingLink';
import ExportBar from '@/app/components/ExportBar';
import InfoTip from '@/app/components/InfoTip';
import type { CreditStore } from '@/app/components/CreditStoreGrid';
import { creditSheets, creditStoreSheet } from '@/app/lib/exportSheets';
import { exportedAt } from '@/app/lib/xlsx';

export type CreditSeller = {
  key: string; company: string; seller: string; name: string; branch: string; princ: string;
  stores: number; regular: number; giv: number; bills: number;
  months: Record<string, { stores: number; bills: number; giv: number; repeat: number }>;
};

const ALL = '';
const f1 = (n: number) => n.toLocaleString('th-TH', { maximumFractionDigits: 1 });
// สี % ร้านซื้อต่อเนื่อง: เขียว ≥ 70% · ส้ม 50–69% · แดง < 50%
export const repeatChip = (rate: number) => (rate >= 70 ? 'up' : rate >= 50 ? 'mid' : 'down');
export const REPEAT_LEGEND = 'เขียว ≥ 70% · ส้ม 50–69% · แดง < 50%';
export const CREDIT_WHO = 'เซลล์เครดิต = Channel ในชีต BEST เป็น Credit / MAS / MS · ไม่มีในชีต ดูจากรหัส: SDO มี MS / ASM / DSM / MAS (เช่น 700MS03) · PDC / DC มี CR+ตัวเลข หรือลงท้าย C+ตัวเลข (เช่น RCR001, PSLC01)';
const SUMMED = 'รวมร้านของแต่ละเซลล์ (ร้านที่ซื้อกับ 2 คนนับ 2)';

export type CreditExportInfo = { rangeLabel: string; company: string; overviewHref: string; fileTag: string };

export default function CreditSellers({
  sellers, months, avgMonths, partialYM, openYM, partialNote, companies, pickedKey, hrefFor, exportInfo, pickedStores, rangeLabel, dateText,
}: {
  sellers: CreditSeller[]; months: string[]; avgMonths: string[]; partialYM: string | null; openYM: string | null; partialNote: string;
  companies: string[]; pickedKey: string; hrefFor: Record<string, string>; exportInfo: CreditExportInfo;
  pickedStores?: CreditStore[]; rangeLabel: string; dateText: string;
}) {
  const [co, setCo] = useState(ALL);
  const [princ, setPrinc] = useState(ALL);
  const [q, setQ] = useState('');
  const n = months.length;
  const nAvg = Math.max(avgMonths.length, 1);
  const avgSet = useMemo(() => new Set(avgMonths), [avgMonths]);
  const avgNote = partialYM
    ? `เฉลี่ยจาก ${avgMonths.length} เดือนที่จบแล้ว · ${monthAbbr(partialYM)} ยังไม่จบ ไม่นับในค่าเฉลี่ย`
    : `รวมทุกเดือน ÷ ${n} เดือน`;

  const coRows = useMemo(() => sellers.filter((s) => !co || s.company === co), [sellers, co]);
  const princOptions = useMemo(
    () => Array.from(new Set(coRows.flatMap((s) => s.princ.split('/').filter(Boolean)))).sort(),
    [coRows]
  );
  const term = q.trim().toLowerCase();
  const list = useMemo(() => coRows.filter((s) =>
    (!princ || s.princ.split('/').includes(princ)) &&
    (!term || s.seller.toLowerCase().includes(term) || s.name.toLowerCase().includes(term) || s.branch.toLowerCase().includes(term))
  ), [coRows, princ, term]);
  const filtered = !!(co || princ || term);
  const scopeText = [co && `บริษัท ${co}`, princ && `Princ ${princ}`, term && `ค้นหา “${q.trim()}”`].filter(Boolean).join(' · ');

  // รวมทุกเซลล์ที่กรอง (Active Store รวม = รวมร้านของแต่ละเซลล์)
  const tot = useMemo(() => {
    const m = Object.fromEntries(months.map((ym) => [ym, { stores: 0, bills: 0, giv: 0, repeat: 0 }]));
    let stores = 0, regular = 0, bills = 0, giv = 0;
    for (const s of list) {
      stores += s.stores; regular += s.regular; bills += s.bills; giv += s.giv;
      for (const ym of months) {
        const x = s.months[ym];
        if (!x) continue;
        m[ym].stores += x.stores; m[ym].bills += x.bills; m[ym].giv += x.giv; m[ym].repeat += x.repeat;
      }
    }
    const all = (k: 'stores' | 'bills' | 'giv' | 'repeat', only?: Set<string>) => months.reduce((t, ym) => t + (only && !only.has(ym) ? 0 : m[ym][k]), 0);
    return { m, stores, regular, bills, giv, all };
  }, [list, months]);
  const monthStores = tot.all('stores');
  const monthRepeat = tot.all('repeat');
  const repeatRate = monthStores ? (monthRepeat / monthStores) * 100 : null;

  // Export ตามที่เห็น: เซลล์ที่เห็นในตารางตอนนี้ (+ ร้านของเซลล์ที่เลือกอยู่ ถ้าอยู่ในตัวกรอง)
  const filterSheets = () => {
    const info: [string, string][] = [
      ['ช่วงเดือน', exportInfo.rangeLabel],
      ['บริษัท', co || exportInfo.company],
      ['ตัวกรอง', [princ && `Princ ${princ}`, term && `ค้นหา "${q.trim()}"`].filter(Boolean).join(' · ') || 'ไม่มี'],
      ['จำนวนเซลล์', `${list.length} คน`],
      ['Export เมื่อ', exportedAt()],
    ];
    const sheets = creditSheets(list, months, info, avgMonths);
    const picked = list.find((s) => s.key === pickedKey);
    if (picked && pickedStores?.length) {
      sheets.push(creditStoreSheet(
        pickedStores.map((x) => ({ company: picked.company, seller: picked.seller, sellerName: picked.name, cardcode: x.cardcode, name: x.name, giv: x.giv, billsM: x.billsM, bills: x.bills ?? 0 })),
        months, info, `ร้านของ ${picked.name || picked.seller} (${picked.company} · ${picked.seller}) · GIV และบิล รายเดือน`, avgMonths,
      ));
    }
    return sheets;
  };

  const avg = (s: CreditSeller, k: 'stores' | 'bills' | 'giv') => avgMonths.reduce((t, ym) => t + (s.months[ym]?.[k] ?? 0), 0) / nAvg;

  if (sellers.length === 0) {
    return <section className="card"><p className="empty">ไม่มีเซลล์เครดิตที่มียอดในช่วงนี้</p></section>;
  }

  return (
    <>
      {/* ── ตัวกรองเซลล์ (มีผลกับทุกตัวเลขด้านล่าง) + Export ── */}
      <section className="card credit-filter-card">
        <div className="team-filters">
          <label className="field">
            <span className="field-label">บริษัท</span>
            <select value={co} onChange={(e) => { setCo(e.target.value); setPrinc(ALL); }} disabled={companies.length < 2}>
              {companies.length > 1 && <option value={ALL}>ทั้งหมด</option>}
              {companies.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Princ</span>
            <select value={princ} onChange={(e) => setPrinc(e.target.value)}>
              <option value={ALL}>ทั้งหมด ({princOptions.length})</option>
              {princOptions.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          <label className="field credit-search">
            <span className="field-label">ค้นหาเซลล์</span>
            <input className="store-input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="รหัส / ชื่อเซลล์ / สาขา" />
          </label>
          <button type="button" className="clear-btn" onClick={() => { setCo(ALL); setPrinc(ALL); setQ(''); }} disabled={!filtered}>ล้างตัวกรอง</button>
          <span className="muted credit-count">{list.length} คน</span>
        </div>
        <p className={`credit-scope${filtered ? ' on' : ''}`} role="status">
          {filtered
            ? <>ตัวเลขทั้งหน้าด้านล่าง นับเฉพาะ <b>{list.length} คน</b> ตามตัวกรอง: {scopeText}</>
            : <>ตัวเลขทั้งหน้าด้านล่าง นับเซลล์เครดิต<b>ทุกคน {sellers.length} คน</b> ในช่วงที่เลือก</>}
        </p>
        <ExportBar
          filterLabel="ดาวน์โหลดตาม filter"
          overviewLabel="ดาวน์โหลดทั้งหมด"
          filterSheets={filterSheets}
          filterName={`ร้านค้าเซลล์เครดิต-ตามที่เห็น-${exportInfo.fileTag}.xlsx`}
          filterHint={`เซลล์ ${list.length} คนที่เห็นตอนนี้ (บริษัท / Princ / ค้นหา)${pickedStores?.length ? ' + ร้านของเซลล์ที่เลือก' : ''}`}
          overviewHref={exportInfo.overviewHref}
          overviewHint="เซลล์เครดิตทุกคนในช่วงเดือน / บริษัทที่เลือก + ร้านของทุกคน (ไม่สนตัวกรองในหน้านี้)"
          disabled={list.length === 0}
        />
      </section>

      {/* ── การ์ดสรุป (ตามตัวกรอง) ── */}
      <section className="st-kpis credit-kpis">
        <div className="st-kpi st-kpi-main">
          <span className="eyebrow">
            GIV เซลล์เครดิต · {rangeLabel}
            <InfoTip title="GIV เซลล์เครดิต">
              <span>ยอดก่อนหักส่วนลดของเซลล์เครดิต{filtered ? 'ตามตัวกรอง' : 'ทุกคน'} ทั้งช่วง (รวมเดือนที่ยังไม่จบ) หักใบลดหนี้แล้ว</span>
              <span>นับเฉพาะยอดที่ลงชื่อเซลล์คนนั้น ไม่ใช่ยอดทั้งหมดของร้าน</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(tot.giv)}</span>
          <span className="st-kpi-cap">{dateText}</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            เซลล์เครดิต
            <InfoTip title="ใครคือเซลล์เครดิต">
              <span>{CREDIT_WHO}</span>
              <span>นับเฉพาะเซลล์ที่นับยอด (SDO ทุกคนยกเว้น GSM · PDC / DC เฉพาะเซลล์ในตารางจับคู่ Princ) และมียอดในช่วง</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(list.length)} คน</span>
          <span className="st-kpi-cap">{filtered ? `จาก ${sellers.length} คน` : 'ที่มียอดขายในช่วง'}</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            GIV / เซลล์ (ทั้งช่วง)
            <InfoTip title="GIV / เซลล์" align="end">
              <span>GIV ทั้งช่วง ÷ จำนวนเซลล์ · ไม่ได้หารต่อเดือน</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{list.length ? fmtShort(tot.giv / list.length) : '–'}</span>
          <span className="st-kpi-cap">GIV รวม ÷ {fmtInt(list.length)} คน</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            Active Store เฉลี่ย / เดือน
            <InfoTip title="Active Store เฉลี่ย / เดือน" align="end">
              <span>Active ของเซลล์ 1 คน 1 เดือน = จำนวนร้านที่ GIV สุทธิกับเซลล์คนนั้นในเดือนนั้น &gt; 0 (ร้านที่คืนมากกว่าซื้อ หรือมีแต่ของแถมไม่นับ)</span>
              <span>ตัวเลขนี้ = ผลรวม Active ของทุกเซลล์ ÷ จำนวนเดือน · {SUMMED}</span>
              <span>{avgNote}</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(tot.all('stores', avgSet) / nAvg)} ร้าน</span>
          <span className="st-kpi-cap">{SUMMED} · ทั้งช่วง {fmtInt(tot.stores)} ร้าน</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            จำนวนบิลเฉลี่ย / เดือน
            <InfoTip title="จำนวนบิลเฉลี่ย / เดือน">
              <span>บิล = จำนวนใบกำกับขาย ไม่นับใบลดหนี้ (ร้านเดียวขาย 10 ครั้ง = 10 บิล)</span>
              <span>{avgNote}</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(tot.all('bills', avgSet) / nAvg)} บิล</span>
          <span className="st-kpi-cap">จำนวนใบกำกับขาย (ไม่นับใบลดหนี้) · รวม {fmtInt(tot.bills)} บิล</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            บิลต่อร้าน
            <InfoTip title="บิลต่อร้าน">
              <span>บิลรวมทั้งช่วง ÷ ผลรวม Active ทุกเดือน = ร้านหนึ่งซื้อกับเซลล์เฉลี่ยกี่ครั้งต่อเดือน</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{monthStores ? f1(tot.bills / monthStores) : '–'}</span>
          <span className="st-kpi-cap">บิล ÷ Active Store (ร้านหนึ่งซื้อกี่ครั้งต่อเดือน)</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            % ร้านซื้อต่อเนื่องจากเดือนก่อน
            <InfoTip title="% ร้านซื้อต่อเนื่อง">
              <span>ร้านที่ซื้อเดือนนี้ และเดือนก่อนก็ซื้อกับเซลล์คนเดิม ÷ ร้านที่ซื้อ (รวมทุกเดือนในช่วง)</span>
              <span>สี: {REPEAT_LEGEND}</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">
            {repeatRate == null ? '–' : <span className={`sc-chip ${repeatChip(repeatRate)}`}>{repeatRate.toFixed(0)}%</span>}
          </span>
          <span className="st-kpi-cap">{REPEAT_LEGEND}</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            ร้านประจำ (ซื้อทุกเดือน)
            <InfoTip title="ร้านประจำ" align="end">
              <span>ร้านที่ซื้อกับเซลล์คนเดิมครบทุกเดือนในช่วงที่เลือก ({n} เดือน) · {SUMMED}</span>
              {openYM && <span>นับ {monthAbbr(openYM)} ที่ยังไม่จบด้วย ร้านที่ยังไม่ได้ซื้อเดือนนี้จึงยังไม่นับ ตัวเลขจะต่ำในช่วงต้นเดือน</span>}
            </InfoTip>
          </span>
          <span className="st-kpi-val">{n > 1 ? `${fmtInt(tot.regular)} ร้าน` : '–'}</span>
          <span className="st-kpi-cap">
            {n > 1 ? `ครบ ${n} เดือน${openYM ? ` (รวม ${monthAbbr(openYM)} ที่ยังไม่จบ)` : ''}` : 'เลือกมากกว่า 1 เดือนจึงจะเห็น'}
          </span>
        </div>
      </section>

      {/* ── วงจรร้านรายเดือน (ตามตัวกรอง) ── */}
      <section className="card">
        <h3 className="card-title">
          วงจรร้านรายเดือน
          <InfoTip title="วงจรร้านรายเดือน">
            <span><b>ซื้อต่อเนื่อง</b> = ร้านที่ซื้อเดือนนี้ และเดือนก่อนก็ซื้อกับเซลล์คนเดิม</span>
            <span><b>ใหม่ / กลับมาซื้อ</b> = ร้านที่ซื้อเดือนนี้ − ซื้อต่อเนื่อง (เดือนก่อนไม่ได้ซื้อกับเซลล์คนนี้)</span>
            <span><b>หายไป</b> = ร้านที่ซื้อเดือนก่อน − ซื้อต่อเนื่อง (เดือนก่อนซื้อ เดือนนี้ไม่ซื้อ)</span>
            <span>นับต่อเซลล์แล้วรวมกัน · {SUMMED}</span>
          </InfoTip>
        </h3>
        <p className="card-sub">ร้านของเซลล์{filtered ? 'ตามตัวกรอง' : 'เครดิตทุกคน'} แต่ละเดือน: ซื้อต่อเนื่อง · ใหม่ / กลับมาซื้อ · หายไป · {SUMMED}</p>
        <table className="rtable credit-life">
          <thead>
            <tr>
              <th>เดือน</th>
              <th className="r">ร้านที่ซื้อ</th>
              <th className="r">ซื้อต่อเนื่อง</th>
              <th className="r">ใหม่ / กลับมาซื้อ</th>
              <th className="r">หายไป</th>
              <th className="r">% ซื้อต่อเนื่อง</th>
            </tr>
          </thead>
          <tbody>
            {months.map((ym, i) => {
              const m = tot.m[ym];
              const prev = i > 0 ? tot.m[months[i - 1]] : null;
              const rate = m.stores ? (m.repeat / m.stores) * 100 : null;
              const open = ym === openYM;
              return (
                <tr key={ym}>
                  <td className="strong">{formatThaiMonth(ym)}{open && <span className="muted"> · {partialNote}</span>}</td>
                  <td data-label="ร้านที่ซื้อ" className="r strong">{fmtInt(m.stores)}</td>
                  <td data-label="ซื้อต่อเนื่อง" className="r">{fmtInt(m.repeat)}</td>
                  <td data-label="ใหม่ / กลับมาซื้อ" className="r">{fmtInt(m.stores - m.repeat)}</td>
                  <td data-label="หายไป" className="r">
                    {!prev ? <span className="muted" title="ไม่มีข้อมูลเดือนก่อนในช่วงที่เลือก">–</span>
                      : open ? <span className="muted">ยังไม่จบเดือน</span>
                        : fmtInt(prev.stores - m.repeat)}
                  </td>
                  <td data-label="% ซื้อต่อเนื่อง" className="r">
                    {rate == null ? '–' : <span className={`sc-chip ${repeatChip(rate)}`}>{rate.toFixed(0)}%</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="legend-line">สี % ซื้อต่อเนื่อง: {REPEAT_LEGEND} · เดือนแรกของช่วงไม่มีตัวเลข “หายไป” เพราะไม่ได้ดึงเดือนก่อนหน้ามา</p>
      </section>

      {/* ── รายเซลล์: Active Store / บิล รายเดือน + ค่าเฉลี่ย ── */}
      <section className="card">
        <header className="card-head">
          <div>
            <h3 className="card-title">เซลล์เครดิต · Active Store และจำนวนบิลรายเดือน</h3>
            <p className="card-sub">
              <b>Active</b> = ร้านที่ซื้อกับเซลล์คนนั้นในเดือนนั้น (ร้านเดียวซื้อกี่บิลก็นับ 1) ·
              <b> บิล</b> = จำนวนใบกำกับขาย ไม่นับใบลดหนี้ ·
              <b> เฉลี่ย / เดือน</b> = {avgNote} · กดชื่อเซลล์ หรือ <b>ดูรายละเอียด</b> เพื่อดูรายเดือน / รายร้าน
            </p>
            <p className="card-sub credit-mobile-hint">จอเล็กแสดงเฉพาะค่าเฉลี่ยและยอดรวม · แตะชื่อเซลล์เพื่อดูรายเดือน</p>
          </div>
        </header>
        {list.length === 0 ? <p className="empty">ไม่มีเซลล์ตามตัวกรอง</p> : (
          <div className="credit-wrap">
            <table className="rtable credit-table">
              <thead>
                <tr>
                  <th rowSpan={2}>
                    เซลล์
                    <InfoTip title="เซลล์เครดิต"><span>{CREDIT_WHO}</span></InfoTip>
                  </th>
                  {months.map((ym) => (
                    <th key={ym} colSpan={3} className="c credit-mhead credit-m">
                      {formatThaiMonth(ym)}{ym === openYM ? ' *' : ''}
                    </th>
                  ))}
                  <th colSpan={3} className="c credit-mhead credit-avg">
                    เฉลี่ย / เดือน
                    <InfoTip title="เฉลี่ย / เดือน" align="end"><span>{avgNote}</span></InfoTip>
                  </th>
                  <th rowSpan={2} className="r">
                    GIV รวม
                    <InfoTip title="GIV รวม" align="end"><span>GIV ทั้งช่วงของเซลล์ (รวมเดือนที่ยังไม่จบ) หักใบลดหนี้แล้ว</span></InfoTip>
                  </th>
                  <th rowSpan={2} className="r">
                    Active Store<br /><small>ทั้งช่วง</small>
                    <InfoTip title="Active Store ทั้งช่วง" align="end">
                      <span>ร้านไม่ซ้ำที่ซื้อกับเซลล์คนนี้ตลอดช่วง (GIV รวมทั้งช่วง &gt; 0)</span>
                      <span>แถวรวมด้านล่าง = {SUMMED}</span>
                    </InfoTip>
                  </th>
                </tr>
                <tr>
                  {[...months, 'avg'].map((ym) => (
                    <Fragment key={ym}>
                      <th className={`r credit-sh credit-a${ym === 'avg' ? '' : ' credit-m'}`} title="ร้านที่ซื้อกับเซลล์คนนี้ (ซื้อกี่บิลก็นับ 1)">Active</th>
                      <th className={`r credit-sh${ym === 'avg' ? '' : ' credit-m'}`} title="จำนวนใบกำกับขาย (ไม่นับใบลดหนี้)">บิล</th>
                      <th className={`r credit-sh${ym === 'avg' ? '' : ' credit-m'}`} title="ยอดขาย GIV ของเดือน">GIV</th>
                    </Fragment>
                  ))}
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.key} className={pickedKey === s.key ? 'credit-on' : ''}>
                    <td>
                      <LoadingLink className="credit-seller" href={hrefFor[s.key]} message="กำลังโหลดข้อมูลเซลล์" sub="ร้านที่ขายในแต่ละเดือน">
                        <b>{s.name || s.seller}</b>
                        <span className="muted"><span className="dot" style={{ background: COMPANY_COLORS[s.company] }} />{s.company} · {s.seller}{s.branch ? ` · ${s.branch}` : ''}{s.princ ? ` · ${s.princ}` : ''}</span>
                        <span className="credit-more">ดูรายละเอียด ›</span>
                      </LoadingLink>
                    </td>
                    {months.map((ym) => {
                      const m = s.months[ym];
                      const lb = formatThaiMonth(ym);
                      return [
                        <td key={`${ym}a`} className="r credit-a credit-m" data-label={`${lb} Active`}>{m ? fmtInt(m.stores) : <span className="muted">–</span>}</td>,
                        <td key={`${ym}b`} className="r credit-b credit-m" data-label={`${lb} บิล`}>{m ? fmtInt(m.bills) : <span className="muted">–</span>}</td>,
                        <td key={`${ym}g`} className="r credit-g credit-m" data-label={`${lb} GIV`}>{m ? fmtInt(m.giv) : <span className="muted">–</span>}</td>,
                      ];
                    })}
                    <td className="r credit-a credit-avg strong" data-label="Active เฉลี่ย / เดือน">{f1(avg(s, 'stores'))}</td>
                    <td className="r credit-b credit-avg strong" data-label="บิลเฉลี่ย / เดือน">{f1(avg(s, 'bills'))}</td>
                    <td className="r credit-g credit-avg strong" data-label="GIV เฉลี่ย / เดือน">{fmtInt(avg(s, 'giv'))}</td>
                    <td className="r strong" data-label="GIV รวม">{fmtInt(s.giv)}</td>
                    <td className="r" data-label="Active Store ทั้งช่วง">{fmtInt(s.stores)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td><b>รวม {list.length} คน</b><br /><small className="muted">Active = {SUMMED}</small></td>
                  {months.map((ym) => {
                    const lb = formatThaiMonth(ym);
                    return [
                      <td key={`${ym}a`} className="r credit-a credit-m strong" data-label={`${lb} Active`}>{fmtInt(tot.m[ym].stores)}</td>,
                      <td key={`${ym}b`} className="r credit-b credit-m strong" data-label={`${lb} บิล`}>{fmtInt(tot.m[ym].bills)}</td>,
                      <td key={`${ym}g`} className="r credit-g credit-m strong" data-label={`${lb} GIV`}>{fmtInt(tot.m[ym].giv)}</td>,
                    ];
                  })}
                  <td className="r credit-a credit-avg strong" data-label="Active เฉลี่ย / เดือน">{f1(tot.all('stores', avgSet) / nAvg)}</td>
                  <td className="r credit-b credit-avg strong" data-label="บิลเฉลี่ย / เดือน">{f1(tot.all('bills', avgSet) / nAvg)}</td>
                  <td className="r credit-g credit-avg strong" data-label="GIV เฉลี่ย / เดือน">{fmtInt(tot.all('giv', avgSet) / nAvg)}</td>
                  <td className="r strong" data-label="GIV รวม">{fmtInt(tot.giv)}</td>
                  <td className="r strong" data-label="Active Store ทั้งช่วง (รวมของแต่ละเซลล์)">{fmtInt(tot.stores)}</td>
                </tr>
              </tfoot>
            </table>
            {openYM && <p className="legend-line">* {monthAbbr(openYM)} {partialNote}{partialYM ? ' — ไม่นับในค่าเฉลี่ย' : ''}</p>}
          </div>
        )}
      </section>
    </>
  );
}
