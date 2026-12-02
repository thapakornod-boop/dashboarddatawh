'use client';

// กราฟแนวโน้มยอดขายรายเดือน (หน้าภาพรวม)
//   GIV เส้นทึบสีแบรนด์ · NIV เส้นประสีเทา · GIV ปีก่อน (ทั้งเดือน) เส้นจุดสีฟ้าอ่อน
//   เดือนที่ยังไม่จบ = จุดกลวง + ป้าย "ถึง 2 ธ.ค." และเส้นช่วงสุดท้ายจางลง (ไม่ให้ดูเหมือนยอดดิ่ง)
//   ชี้ (เมาส์) หรือแตะ (มือถือ) ที่เดือนเพื่อดูตัวเลข · ปุ่มลูกศรซ้าย / ขวาเลื่อนเดือนได้
//   viewBox กว้างเท่าพื้นที่จริง → ตัวอักษรขนาดจริงทั้งจอคอมและมือถือ (ไม่ย่อจนอ่านไม่ออก)
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { fmtNum, fmtShort, fmtYoY, pctOf } from '@/app/lib/format';
import { formatThaiMonth, monthAbbr } from '@/app/lib/period';

export type TrendPoint = { month: string; GIV: number; NIV: number; lyGIV: number | null };

const C_GIV = '#1F66E5';
const C_NIV = '#94A0B4';
const C_LY = '#8DB4F8';

export default function OverviewTrend({ points, partialYM, partialLabel }: {
  points: TrendPoint[]; partialYM: string | null; partialLabel: string;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(1100);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!points.length) return <p className="empty">ไม่มีข้อมูล</p>;

  const narrow = w < 560;
  const h = narrow ? 230 : 270;
  const padL = narrow ? 46 : 60, padR = narrow ? 50 : 64, padT = 26, padB = 30;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const n = points.length;
  const maxVal = Math.max(...points.map((p) => Math.max(p.NIV, p.GIV, p.lyGIV ?? 0)), 1);
  const stepX = n > 1 ? innerW / (n - 1) : 0;
  const xFor = (i: number) => (n > 1 ? padL + i * stepX : padL + innerW / 2);
  const yFor = (v: number) => padT + (1 - Math.max(v, 0) / maxVal) * innerH;
  const multiYear = new Set(points.map((p) => p.month.slice(0, 4))).size > 1;
  const labelEvery = stepX > 0 ? Math.max(1, Math.ceil((multiYear ? 52 : 36) / stepX)) : 1;
  const partialIdx = partialYM ? points.findIndex((p) => p.month === partialYM) : -1;
  const last = n - 1;

  // เส้นทึบของเดือนที่จบแล้ว + ช่วงสุดท้ายไปเดือนที่ยังไม่จบแยกเป็นเส้นจาง
  const path = (vals: (number | null)[], upto: number) => {
    let d = '';
    let pen = false;
    vals.forEach((v, i) => {
      if (i > upto) return;
      if (v == null) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${xFor(i)},${yFor(v)} `;
      pen = true;
    });
    return d.trim();
  };
  const tail = (vals: number[]) => (partialIdx > 0 ? `M${xFor(partialIdx - 1)},${yFor(vals[partialIdx - 1])} L${xFor(partialIdx)},${yFor(vals[partialIdx])}` : '');
  const fullUpto = partialIdx >= 0 ? partialIdx - 1 : last;
  const giv = points.map((p) => p.GIV);
  const niv = points.map((p) => p.NIV);
  const ly = points.map((p) => p.lyGIV);
  const hasLy = ly.some((v) => v != null);

  // ป้ายชื่อเส้นท้ายกราฟ (ไม่ให้ทับกัน)
  const ends = [
    { key: 'GIV', y: yFor(giv[last]), cls: 'direct' },
    { key: 'NIV', y: yFor(niv[last]), cls: 'direct muted' },
    ...(ly[last] != null ? [{ key: 'ปีก่อน', y: yFor(ly[last]!), cls: 'direct ly' }] : []),
  ].sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) ends[i].y = Math.max(ends[i].y, ends[i - 1].y + 14);

  const pick = (clientX: number) => {
    const box = wrap.current?.getBoundingClientRect();
    if (!box || n === 0) return;
    const x = clientX - box.left;
    const i = n > 1 ? Math.round((x - padL) / stepX) : 0;
    setActive(Math.min(Math.max(i, 0), last));
  };
  const onMove = (e: PointerEvent) => { if (e.pointerType === 'mouse') pick(e.clientX); };
  const onDown = (e: PointerEvent) => pick(e.clientX);
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') setActive(null); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); setActive((a) => Math.min((a ?? -1) + 1, last)); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); setActive((a) => Math.max((a ?? n) - 1, 0)); }
    else if (e.key === 'Escape') setActive(null);
  };

  const p = active != null ? points[active] : null;
  const isPartial = active != null && active === partialIdx;
  const tipW = 210;
  const tipLeft = active != null ? Math.min(Math.max(xFor(active) + 12, 4), w - tipW - 4) : 0;
  const flip = active != null && xFor(active) + 12 + tipW > w - 4;
  const left = flip && active != null ? Math.max(xFor(active) - tipW - 12, 4) : tipLeft;

  return (
    <figure className="ov-trend">
      <div
        ref={wrap} className="ov-trend-plot" tabIndex={0} role="group"
        aria-label="กราฟยอดขายรายเดือน ชี้หรือแตะที่เดือนเพื่อดูตัวเลข ใช้ปุ่มลูกศรซ้าย ขวาเลื่อนเดือน"
        onPointerMove={onMove} onPointerDown={onDown} onPointerLeave={onLeave} onKeyDown={onKey}
      >
        <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
          {[0, 0.25, 0.5, 0.75, 1].map((t) => {
            const y = padT + (1 - t) * innerH;
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#EEF1F6" strokeWidth={1} />
                <text x={padL - 8} y={y + 4} textAnchor="end" className="axis">{fmtShort(maxVal * t)}</text>
              </g>
            );
          })}
          {active != null && <line x1={xFor(active)} y1={padT} x2={xFor(active)} y2={padT + innerH} stroke="#C9D3E3" strokeWidth={1} />}

          {hasLy && <path d={path(ly, last)} fill="none" stroke={C_LY} strokeWidth={2} strokeDasharray="1 5" strokeLinecap="round" />}
          <path d={path(niv, fullUpto)} fill="none" stroke={C_NIV} strokeWidth={2} strokeDasharray="6 5" />
          <path d={path(giv, fullUpto)} fill="none" stroke={C_GIV} strokeWidth={2.5} strokeLinejoin="round" />
          {partialIdx > 0 && (
            <>
              <path d={tail(niv)} fill="none" stroke={C_NIV} strokeWidth={1.5} strokeDasharray="6 5" opacity={0.5} />
              <path d={tail(giv)} fill="none" stroke={C_GIV} strokeWidth={2} strokeDasharray="3 4" opacity={0.55} />
            </>
          )}

          {points.map((pt, i) => {
            const part = i === partialIdx;
            const on = i === active;
            return (
              <g key={pt.month}>
                <circle cx={xFor(i)} cy={yFor(pt.NIV)} r={on ? 4.5 : 3.5} fill={part ? '#FFFFFF' : C_NIV} stroke={part ? C_NIV : '#FFFFFF'} strokeWidth={part ? 2 : 1.5} />
                <circle cx={xFor(i)} cy={yFor(pt.GIV)} r={on ? 6 : 4.5} fill={part ? '#FFFFFF' : C_GIV} stroke={part ? C_GIV : '#FFFFFF'} strokeWidth={part ? 2.5 : 2} />
                {(last - i) % labelEvery === 0 && (
                  <text x={xFor(i)} y={h - 9} textAnchor="middle" className={`axis${on ? ' on' : ''}`}>
                    {multiYear ? `${monthAbbr(pt.month)} ${pt.month.slice(2, 4)}` : monthAbbr(pt.month)}
                  </text>
                )}
              </g>
            );
          })}
          {partialIdx >= 0 && (
            <text x={xFor(partialIdx)} y={Math.max(yFor(giv[partialIdx]) - 12, 12)} textAnchor={partialIdx === last ? 'end' : 'middle'} className="partial">
              {partialLabel}
            </text>
          )}
          {ends.map((e) => <text key={e.key} x={xFor(last) + 10} y={e.y + 4} className={e.cls}>{e.key}</text>)}
        </svg>

        {p && (
          <div className="ov-trend-tip" style={{ left, width: tipW }} role="status">
            <b>{formatThaiMonth(p.month)}{isPartial ? ` · ${partialLabel}` : ''}</b>
            <span><i style={{ background: C_GIV }} />GIV<em>{fmtNum(p.GIV)}</em></span>
            <span><i style={{ background: C_NIV }} />NIV<em>{fmtNum(p.NIV)}</em></span>
            <span><i style={{ background: C_LY }} />GIV ปีก่อน (ทั้งเดือน)<em>{p.lyGIV == null ? 'ไม่มีข้อมูล' : fmtNum(p.lyGIV)}</em></span>
            {p.lyGIV != null && (isPartial
              ? <small>เดือนนี้ยังไม่จบ ยังเทียบปีก่อนทั้งเดือนไม่ได้</small>
              : <small>เทียบปีก่อน {fmtYoY(pctOf(p.GIV, p.lyGIV))}</small>)}
          </div>
        )}
      </div>

      <figcaption className="ov-trend-legend">
        <span><i className="ov-ln" /> GIV</span>
        <span><i className="ov-ln dashed" /> NIV</span>
        {hasLy && <span><i className="ov-ln dotted" /> GIV ปีก่อน (ทั้งเดือน)</span>}
        {partialIdx >= 0 && <span><i className="ov-hollow" /> เดือนที่ยังไม่จบ ({partialLabel})</span>}
        <span className="muted">ชี้หรือแตะที่เดือนเพื่อดูตัวเลข</span>
      </figcaption>

      <details className="ov-trend-table">
        <summary>ดูเป็นตาราง</summary>
        <table className="rtable">
          <thead><tr><th>เดือน</th><th className="r">GIV</th><th className="r">NIV</th><th className="r">GIV ปีก่อน (ทั้งเดือน)</th><th className="r">เทียบปีก่อน</th></tr></thead>
          <tbody>
            {points.map((pt, i) => (
              <tr key={pt.month}>
                <td data-label="เดือน">{formatThaiMonth(pt.month)}{i === partialIdx ? ` (${partialLabel})` : ''}</td>
                <td className="r" data-label="GIV">{fmtNum(pt.GIV)}</td>
                <td className="r" data-label="NIV">{fmtNum(pt.NIV)}</td>
                <td className="r" data-label="GIV ปีก่อน (ทั้งเดือน)">{pt.lyGIV == null ? '–' : fmtNum(pt.lyGIV)}</td>
                <td className="r" data-label="เทียบปีก่อน">{pt.lyGIV == null || i === partialIdx ? '–' : fmtYoY(pctOf(pt.GIV, pt.lyGIV))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
