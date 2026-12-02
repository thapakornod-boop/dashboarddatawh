'use client';

// ร้านของเซลล์เครดิตคนหนึ่ง: 1 แถว = 1 ร้าน, 1 ช่อง = 1 เดือน (มียอด = สีเข้มตามยอด / ไม่ซื้อ = ช่องว่าง)
// ดูได้ทันทีว่าร้านไหนซื้อประจำทุกเดือน ร้านไหนซื้อ ๆ หาย ๆ
//   แท็บตัดสินจาก "เดือนล่าสุดที่จบแล้ว" (doneCount เดือนแรกของช่วง) — เดือนที่ยังไม่จบยังแสดงในช่อง แต่ไม่ใช้ตัดสิน
//   ถ้าช่วงมีแค่เดือนที่ยังไม่จบ (เช่นเลือกเดือนปัจจุบันเดือนเดียว) ใช้เดือนนั้นตามเดิม
import { useMemo, useState } from 'react';
import { fmtInt } from '@/app/lib/format';
import { formatThaiMonth, monthAbbr } from '@/app/lib/period';
import InfoTip from '@/app/components/InfoTip';

// giv / billsM = ค่ารายเดือน (ลำดับตาม months)
export type CreditStore = { cardcode: string; name: string; giv: number[]; billsM?: number[]; total: number; active: number; bills?: number };
type Filter = 'all' | 'every' | 'some' | 'lost';
const FIRST = 40;

// refOpen = เดือนที่ใช้ตัดสินเองยังไม่จบ (ช่วงมีแค่เดือนปัจจุบัน) → แท็บเขียน "ยังไม่ซื้อ"
export default function CreditStoreGrid({ stores, months, doneCount, refOpen = false }: {
  stores: CreditStore[]; months: string[]; doneCount?: number; refOpen?: boolean;
}) {
  const [filter, setFilter] = useState<Filter>('all');
  const [showAll, setShowAll] = useState(false);
  const n = months.length;
  const done = Math.min(Math.max(doneCount ?? n, 1), n); // จำนวนเดือนที่ใช้ตัดสิน (นับจากต้นช่วง)
  const ref = done - 1; // เดือนล่าสุดที่จบแล้ว
  const openMonths = months.slice(done); // เดือนที่ยังไม่จบ (ไม่ใช้ตัดสิน)

  const kind = useMemo(() => {
    const k = new Map<string, Filter>();
    for (const s of stores) {
      const act = s.giv.slice(0, done).filter((v) => v > 0).length;
      k.set(s.cardcode, !(s.giv[ref] > 0) ? 'lost' : act === done ? 'every' : 'some');
    }
    return k;
  }, [stores, done, ref]);

  const counts = useMemo(() => {
    const c = { all: stores.length, every: 0, some: 0, lost: 0 };
    for (const s of stores) c[kind.get(s.cardcode)!] += 1;
    return c;
  }, [stores, kind]);

  const list = useMemo(() => stores.filter((s) => filter === 'all' || kind.get(s.cardcode) === filter), [stores, filter, kind]);
  const shown = showAll ? list : list.slice(0, FIRST);
  const max = Math.max(...stores.flatMap((s) => s.giv), 1);
  // ความเข้มของช่องตามยอด (4 ระดับ)
  const level = (v: number) => (v <= 0 ? 0 : v >= max * 0.5 ? 4 : v >= max * 0.2 ? 3 : v >= max * 0.05 ? 2 : 1);
  const refLabel = monthAbbr(months[ref]);

  const tabs: { key: Filter; label: string }[] = [
    { key: 'all', label: `ทั้งหมด (${counts.all})` },
    ...(done > 1 ? [
      { key: 'every' as Filter, label: `ซื้อทุกเดือน (${counts.every})` },
      { key: 'some' as Filter, label: `ซื้อเดือนล่าสุด แต่ไม่ครบ (${counts.some})` },
    ] : []),
    { key: 'lost', label: `${refLabel} ${refOpen ? 'ยังไม่ซื้อ' : 'ไม่ซื้อ'} (${counts.lost})` },
  ];

  return (
    <div className={`cg${n > 6 ? ' cg-wide' : ''}`}>
      <div className="seg cg-tabs" role="tablist" aria-label="กรองร้าน">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" aria-selected={filter === t.key} className={filter === t.key ? 'on' : ''}
            onClick={() => { setFilter(t.key); setShowAll(false); }}>{t.label}</button>
        ))}
      </div>
      <p className="cg-note">
        ตัดสินจากเดือนล่าสุดที่{openMonths.length ? 'จบแล้ว' : 'เลือก'} = <b>{formatThaiMonth(months[ref])}</b>{refOpen ? ' (ยังไม่จบเดือน)' : ''}
        {done > 1 && <> · ซื้อทุกเดือน = ซื้อครบ {done} เดือน{openMonths.length ? 'ที่จบแล้ว' : ''}</>}
        {openMonths.length > 0 && <> · {openMonths.map(monthAbbr).join(', ')} ยังไม่จบ ไม่ใช้ตัดสิน (ช่องของเดือนนั้นยังแสดงให้ดู)</>}
      </p>

      {list.length === 0 ? <p className="empty">ไม่มีร้านตามตัวกรอง</p> : (
        <>
          <div className="cg-row cg-headrow">
            <span>ร้านค้า</span>
            <span className="cg-strip" aria-hidden="true">{months.map((m) => <span key={m} className="cg-mh">{monthAbbr(m)}</span>)}</span>
            <span className="r">
              เดือนที่ซื้อ
              <InfoTip title="เดือนที่ซื้อ" align="end">
                <span>จำนวนเดือนที่ร้านซื้อกับเซลล์คนนี้ (GIV สุทธิ &gt; 0) จากทุกเดือนในช่วงที่เลือก</span>
                <span>สีเขียว = ซื้อครบทุกเดือน{openMonths.length ? 'ที่จบแล้ว' : ''}</span>
              </InfoTip>
            </span>
            <span className="r">GIV รวม</span>
          </div>
          <ol className="cg-list">
            {shown.map((s) => {
              const active = s.giv.filter((v) => v > 0).length;
              return (
                <li key={s.cardcode} className="cg-row">
                  <span className="cg-store">
                    <b>{s.name || '(ไม่มีชื่อร้าน)'}</b>
                    <span className="code">{s.cardcode}</span>
                  </span>
                  <span className="cg-strip" role="img" aria-label={months.map((m, i) => `${formatThaiMonth(m)} ${s.giv[i] > 0 ? `${fmtInt(s.giv[i])} บาท ${s.billsM?.[i] ?? 0} บิล` : 'ไม่ซื้อ'}`).join(', ')}>
                    {months.map((m, i) => (
                      <span key={m} data-m={formatThaiMonth(m)} className={`cg-cell l${level(s.giv[i])}${i >= done ? ' cg-open' : ''}`}
                        title={`${formatThaiMonth(m)}${i >= done ? ' (ยังไม่จบ)' : ''}: ${s.giv[i] ? `${fmtInt(s.giv[i])} · ${s.billsM?.[i] ?? 0} บิล` : 'ไม่ซื้อ'}`}>
                        {s.giv[i] !== 0 && (
                          <span className="cg-v">
                            <b>{s.giv[i] < 0 ? `คืน ${fmtInt(-s.giv[i])}` : fmtInt(s.giv[i])}</b>
                            {s.billsM && <small>{fmtInt(s.billsM[i] ?? 0)} บิล</small>}
                          </span>
                        )}
                      </span>
                    ))}
                  </span>
                  <span className={`r cg-act${kind.get(s.cardcode) === 'every' && done > 1 ? ' full' : ''}`}>{active}/{n}</span>
                  <span className="r strong">{fmtInt(s.total)}</span>
                </li>
              );
            })}
          </ol>
          {list.length > FIRST && (
            <button type="button" className="clear-btn cg-more" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'ย่อ' : `ดูทั้งหมด ${list.length} ร้าน`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
