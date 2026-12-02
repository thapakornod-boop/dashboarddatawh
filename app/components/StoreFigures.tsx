'use client';

// ตัวเลขของร้าน (KPI + ซื้อ Princ อะไรบ้าง) พร้อมปุ่มสลับ "ยอดรวม" / "เฉลี่ยต่อเดือน"
//   ยอดรวม      = ทั้งช่วงที่เลือก (รวมเดือนที่ยังไม่จบ)
//   เฉลี่ยต่อเดือน = ยอดของเดือนที่จบแล้ว ÷ จำนวนเดือนที่จบแล้ว (เดือนที่ยังไม่จบไม่นับ) — คิดมาจาก server แล้ว
//   เทียบปีก่อน / GIV ต่อบิล / เดือนที่ซื้อ ไม่เปลี่ยนตามปุ่ม
import { useState, type ReactNode } from 'react';
import { COMPANY_COLORS, fmtInt, fmtShort, fmtYoY, paceOfIndex } from '@/app/lib/format';
import InfoTip from '@/app/components/InfoTip';

type Mode = 'sum' | 'avg';
type Princ = { p: string; companies: string[]; giv: number };
type Co = { company: string; giv: number };
// prevGiv: null = โหลดยอดปีก่อนไม่สำเร็จ · 0 = ปีก่อนไม่มียอด
export type StoreFig = { giv: number; niv: number; bills: number; prevGiv: number | null; princs: Princ[]; cos: Co[] };

const CHIP = { ok: 'up', warn: 'mid', bad: 'down', none: '' } as const;

export default function StoreFigures({
  sum, avg, nMonths, nAvg, avgNote, sumNote, partialMonth, activeMonths, rangeLabel, chart,
}: {
  sum: StoreFig; avg: StoreFig; nMonths: number; nAvg: number; avgNote: string; sumNote: string;
  partialMonth: string | null; activeMonths: number | null; rangeLabel: string; chart: ReactNode;
}) {
  const [mode, setMode] = useState<Mode>(nMonths > 1 ? 'avg' : 'sum');
  const f = mode === 'avg' ? avg : sum;
  const unit = mode === 'avg' ? ' / เดือน' : '';
  // เทียบปีก่อน: ยอดทั้งช่วง ÷ ช่วงวันเดียวกันของปีก่อน (ไม่เปลี่ยนตามปุ่ม)
  const yago = sum.prevGiv ? (sum.giv / sum.prevGiv) * 100 : null;
  const pct = (x: number) => (f.giv ? `${((x / f.giv) * 100).toFixed(1)}%` : '–');
  const maxPrinc = Math.max(...f.princs.map((x) => x.giv), 1);
  const avgWhat = partialMonth ? `ยอดของ ${nAvg} เดือนที่จบแล้ว ÷ ${nAvg} (${partialMonth} ยังไม่จบ ไม่นับ)` : `ยอดรวม ÷ ${nMonths} เดือน`;

  return (
    <>
      <div className="st-mode">
        {nMonths > 1 && (
          <div className="seg" role="tablist" aria-label="แสดงเป็น">
            <button type="button" role="tab" aria-selected={mode === 'sum'} className={mode === 'sum' ? 'on' : ''} onClick={() => setMode('sum')}>ยอดรวม {rangeLabel}</button>
            <button type="button" role="tab" aria-selected={mode === 'avg'} className={mode === 'avg' ? 'on' : ''} onClick={() => setMode('avg')}>
              เฉลี่ยต่อเดือน ({nAvg} เดือน{partialMonth ? 'ที่จบแล้ว' : ''})
            </button>
          </div>
        )}
        <span className="muted">{mode === 'avg' ? avgNote : sumNote}</span>
      </div>

      <section className="st-kpis st-kpis-6">
        <div className="st-kpi st-kpi-main">
          <span className="eyebrow">
            GIV{unit}
            <InfoTip title="GIV">
              <span>ยอดก่อนหักส่วนลด รวมทุกรหัสร้านที่มี RSM code เดียวกัน (ตามบริษัทที่เลือก) หักใบลดหนี้แล้ว</span>
              <span>นับทุกเซลล์ยกเว้น GSM · ไม่นับเอกสาร CMP / DMP / -VAT</span>
              {mode === 'avg' && <span>เฉลี่ยต่อเดือน = {avgWhat}</span>}
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(f.giv)}</span>
          <span className="st-kpi-cap">{mode === 'avg' ? `รวม ${fmtInt(avg.giv * nAvg)} ÷ ${nAvg} เดือน` : rangeLabel}</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            NIV{unit}
            <InfoTip title="NIV">
              <span>ยอดหลังหักส่วนลด ตามบรรทัดบิล หักใบลดหนี้แล้ว</span>
              <span>ส่วนต่าง GIV–NIV = (GIV − NIV) ÷ GIV</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{fmtInt(f.niv)}</span>
          <span className="st-kpi-cap">ส่วนต่าง GIV–NIV {f.giv ? `${(((f.giv - f.niv) / f.giv) * 100).toFixed(1)}%` : '–'} ของ GIV</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            เทียบปีก่อน (ช่วงเดียวกัน)
            <InfoTip title="เทียบปีก่อน">
              <span>GIV ช่วงนี้ ÷ GIV ช่วงวันเดียวกันของปีก่อน · +5.0% = มากกว่าปีก่อน 5%</span>
              <span>เขียว = ≥ ปีก่อน · ส้ม = ต่ำกว่าไม่เกิน 10% · แดง = ต่ำกว่านั้น</span>
              <span>ถ้าร้านเปลี่ยนรหัส จะไม่มียอดปีก่อนให้เทียบ · ไม่เปลี่ยนตามปุ่มเฉลี่ยต่อเดือน</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">
            {yago == null ? '–' : <span className={`sc-chip ${CHIP[paceOfIndex(yago)]}`}>{fmtYoY(yago)}</span>}
          </span>
          <span className="st-kpi-cap">
            {sum.prevGiv == null ? 'โหลดยอดปีก่อนไม่สำเร็จ'
              : !sum.prevGiv ? 'ปีก่อนไม่มียอด (ช่วงเดียวกัน)'
                : `= ${yago!.toFixed(1)}% ของปีก่อน · ปีก่อน ${fmtInt(sum.prevGiv)}`}
          </span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            จำนวนบิล{unit}
            <InfoTip title="จำนวนบิล">
              <span>จำนวนใบกำกับขายไม่ซ้ำ ไม่นับใบลดหนี้ · บิลเดียวที่มีหลาย Princ นับครั้งเดียว</span>
              {mode === 'avg' && <span>เฉลี่ยต่อเดือน = {avgWhat}</span>}
            </InfoTip>
          </span>
          <span className="st-kpi-val">{mode === 'avg' ? f.bills.toLocaleString('th-TH', { maximumFractionDigits: 1 }) : fmtInt(f.bills)}</span>
          <span className="st-kpi-cap">จำนวนใบกำกับขาย (ไม่นับใบลดหนี้)</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            GIV เฉลี่ยต่อบิล (บาท)
            <InfoTip title="GIV เฉลี่ยต่อบิล">
              <span>GIV ทั้งช่วง ÷ จำนวนบิลทั้งช่วง · ไม่เปลี่ยนตามปุ่มเฉลี่ยต่อเดือน</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val">{sum.bills ? fmtInt(sum.giv / sum.bills) : '–'}</span>
          <span className="st-kpi-cap">GIV ÷ จำนวนบิล</span>
        </div>
        <div className="st-kpi">
          <span className="eyebrow">
            เดือนที่ซื้อ
            <InfoTip title="เดือนที่ซื้อ" align="end">
              <span>จำนวนเดือนที่มีใบกำกับขาย จากทุกเดือนในช่วงที่เลือก{partialMonth ? ` (รวม ${partialMonth} ที่ยังไม่จบ)` : ''}</span>
            </InfoTip>
          </span>
          <span className="st-kpi-val st-kpi-val-sm">{activeMonths == null ? '–' : `ซื้อ ${activeMonths} จาก ${nMonths} เดือน`}</span>
          <span className="st-kpi-cap">เดือนที่มีบิล ÷ เดือนในช่วง</span>
        </div>
      </section>

      <div className="grid-2 st-grid">
        {chart}
        <section className="card">
          <h3 className="card-title">
            ซื้อ Princ อะไรบ้าง{unit}
            <InfoTip title="ซื้อ Princ อะไรบ้าง" align="end">
              <span>SDO = P&amp;G ทั้งหมด · PDC / DC แยก Princ จากหัวรหัสสินค้า (ถ้าไม่ตรงกับ Princ ของเซลล์ ใช้ Princ แรกของเซลล์)</span>
              <span>% = สัดส่วนจาก GIV ของร้าน{mode === 'avg' && partialMonth ? ` (เฉพาะ ${nAvg} เดือนที่จบแล้ว)` : ''}</span>
            </InfoTip>
          </h3>
          <p className="card-sub">เรียงตาม GIV · % = สัดส่วนจากยอดรวมของร้าน</p>
          {f.cos.length > 1 && (
            <div className="st-split" role="img" aria-label={f.cos.map((c) => `${c.company} ${pct(c.giv)}`).join(', ')}>
              <div className="st-split-bar">
                {f.cos.map((c) => <span key={c.company} style={{ flexGrow: Math.max(c.giv, 0), background: COMPANY_COLORS[c.company] }} />)}
              </div>
              <div className="st-split-legend">
                {f.cos.map((c) => (
                  <span key={c.company}><i style={{ background: COMPANY_COLORS[c.company] }} />{c.company} <b>{pct(c.giv)}</b> <span className="muted">{fmtShort(c.giv)}</span></span>
                ))}
              </div>
            </div>
          )}
          {f.princs.length === 0 ? <p className="empty">ไม่มียอดในเดือนที่จบแล้ว</p> : (
            <ul className="st-princ">
              {f.princs.map((x) => (
                <li key={x.p}>
                  <div className="st-princ-head">
                    <span className="st-princ-name">{x.p}<span className="muted"> · {x.companies.join(' / ')}</span></span>
                    <span><b>{fmtInt(x.giv)}</b> <span className="st-princ-pct">{pct(x.giv)}</span></span>
                  </div>
                  <span className="st-princ-track"><span style={{ width: `${Math.max((x.giv / maxPrinc) * 100, 0)}%` }} /></span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
