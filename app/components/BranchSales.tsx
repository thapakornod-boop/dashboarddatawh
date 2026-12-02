'use client';

import { useMemo, useState } from 'react';
import type { BranchPrincRow } from '@/app/lib/api';
import { fmtInt, paceOf, type Pace } from '@/app/lib/format';
import { rank as branchRank } from '@/app/lib/branchOrder';
import { TIP } from '@/app/lib/overviewTips';
import InfoTip from '@/app/components/InfoTip';
import PaceLegend from '@/app/components/PaceLegend';

// ยอดขายรายสาขา (GIV จากบิลในระบบ · Target / BE จากชีต) — 2 มุมมอง
//   เทียบ Target : Target | ปีก่อน (ทั้งเดือน) | GIV | % ทำได้ (GIV ÷ Target) | % เทียบปีก่อน | Time gone | BE | BE ÷ Target
//   เทียบปีก่อน  : ปีก่อน (ทั้งเดือน) | ปีนี้ | % เทียบปีก่อน | เฉลี่ยต่อเดือน  (เลือก GIV / NIV ได้)
// สาขา: SDO = สาขาที่ออกบิล · PDC / DC = สาขาของเซลล์ตามชีต (ตรงกับสาขาของ Target) — จัดมาแล้วจากหน้า page
// เลือกบริษัท / Princ ได้ในการ์ด (บริษัทที่เลือกได้ = ตาม filter ด้านบน · หน้า page ใส่ key จาก URL → เปลี่ยน filter บนแล้วค่าในการ์ดเริ่มใหม่)
// สีทุก % ใช้กฎเดียว: เทียบ Time gone 3 ระดับ (เขียว / ส้ม / แดง) + เทา = ยังไม่มีตัวเทียบ
// ลำดับสาขาย้ายไป lib/branchOrder (ใช้ฝั่ง server ได้ด้วย) — คง export เดิมไว้ให้ไฟล์อื่นที่ import จากที่นี่
export const rank = branchRank;
const ALL = '';

export type BranchTarget = { company: string; branch: string; principal: string; target: number; be: number };
type View = 'target' | 'yoy';
type Row = { cur: number; prev: number; base: number; target: number; be: number };

const pct = (a: number, b: number) => (b ? (a / b) * 100 : null);
const CHIP: Record<Pace, string> = { ok: 'up', warn: 'mid', bad: 'down', none: 'none' };

function PctChip({ value, tg, label }: { value: number | null; tg: number; label: string }) {
  if (value === null) return <td className="r" data-label={label}><span className="muted">–</span></td>;
  return (
    <td className="r" data-label={label}>
      <span className={`idx-chip ${CHIP[paceOf(value, tg)]}`}>{value.toFixed(1)}%</span>
    </td>
  );
}

function Th({ children, tip, title, end = true }: { children: React.ReactNode; tip?: string; title?: string; end?: boolean }) {
  return (
    <th className="r">
      <span className="ov-th">{children}{tip && <InfoTip title={title} align={end ? 'end' : 'start'}>{tip}</InfoTip>}</span>
    </th>
  );
}

// base = ยอดปีก่อน "ทั้งเดือน" ราย สาขา × เซลล์ × Princ (จัดสาขาแบบเดียวกับปีนี้)
// targetOk = ทุกเดือนในช่วงมี Target ในชีต · baseOk = ทุกเดือนในช่วงมียอดปีก่อน → ไม่ครบไม่คิด % (กัน % สูงเกินจริง)
export function BranchSales({
  cur, prev, base, baseLabel, targets, companies, curLabel, nMonths, timeGonePct, showBe = true,
  targetOk = true, baseOk = true, notes = [],
}: {
  showBe?: boolean; // false = เลือกเดือนย้อนหลัง / หลายเดือน → ไม่มีคอลัมน์ BE
  cur: BranchPrincRow[]; prev: BranchPrincRow[]; base: BranchPrincRow[]; baseLabel: string; targets: BranchTarget[]; companies: string[];
  curLabel: string; prevLabel?: string; nMonths: number; timeGonePct: number;
  targetOk?: boolean; baseOk?: boolean; notes?: string[];
}) {
  const [co, setCo] = useState(ALL);
  const [princ, setPrinc] = useState(ALL);
  const [view, setView] = useState<View>('target');
  const [metric, setMetric] = useState<'giv' | 'niv'>('giv');
  // Target ตั้งเป็นยอด GIV → มุมมองเทียบ Target ใช้ GIV เสมอ
  const m = view === 'target' ? 'giv' : metric;

  const inCo = (c: string) => companies.includes(c) && (!co || c === co);
  const princOptions = useMemo(
    () => Array.from(new Set([...cur.filter((r) => inCo(r.company)).map((r) => r.principal), ...targets.filter((t) => inCo(t.company)).map((t) => t.principal)])).sort(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cur, targets, co, companies]
  );
  const keep = (c: string, p: string) => inCo(c) && (!princ || p === princ);

  const rows = useMemo(() => {
    const map = new Map<string, Row>();
    const at = (b: string) => {
      let x = map.get(b);
      if (!x) map.set(b, (x = { cur: 0, prev: 0, base: 0, target: 0, be: 0 }));
      return x;
    };
    for (const r of cur) if (keep(r.company, r.principal)) at(r.branch).cur += r[m];
    for (const r of prev) if (keep(r.company, r.principal)) at(r.branch).prev += r[m];
    for (const r of base) if (keep(r.company, r.principal)) at(r.branch).base += r[m];
    for (const t of targets) if (keep(t.company, t.principal)) { const x = at(t.branch || '-'); x.target += t.target; x.be += t.be; }
    return [...map.entries()]
      .filter(([, v]) => Math.abs(v.cur) >= 1 || Math.abs(v.prev) >= 1 || v.target || v.be)
      .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur, prev, base, targets, co, princ, companies, m]);

  const total = rows.reduce<Row>((s, [, v]) => ({ cur: s.cur + v.cur, prev: s.prev + v.prev, base: s.base + v.base, target: s.target + v.target, be: s.be + v.be }), { cur: 0, prev: 0, base: 0, target: 0, be: 0 });
  const avg = (v: number) => (nMonths > 0 ? v / nMonths : 0);
  const label = m.toUpperCase();
  const tg = `${timeGonePct.toFixed(1)}%`;
  const vsT = (v: Row) => (targetOk ? pct(v.cur, v.target) : null);
  const vsB = (v: Row) => (baseOk ? pct(v.cur, v.base) : null);

  const line = (name: string, v: Row, strong = false) => {
    const s = strong ? ' strong' : '';
    return view === 'target' ? (
      <>
        <td className="strong">{name}</td>
        <td className={`r${s}`} data-label="Target">{v.target ? fmtInt(v.target) : '–'}</td>
        <td className={`r${s}`} data-label="ปีก่อน (ทั้งเดือน)">{v.base ? fmtInt(v.base) : '–'}</td>
        <td className="r strong" data-label="GIV">{fmtInt(v.cur)}</td>
        <PctChip value={vsT(v)} tg={timeGonePct} label="% ทำได้ (GIV ÷ Target)" />
        <PctChip value={vsB(v)} tg={timeGonePct} label="% เทียบปีก่อน" />
        <td className="r muted" data-label="Time gone">{tg}</td>
        {showBe && <td className={`r${s}`} data-label="BE">{v.be ? fmtInt(v.be) : '–'}</td>}
        {showBe && <td className="r" data-label="BE ÷ Target">{pct(v.be, v.target) === null ? '–' : `${pct(v.be, v.target)!.toFixed(1)}%`}</td>}
      </>
    ) : (
      <>
        <td className="strong">{name}</td>
        <td className={`r${s}`} data-label="ปีก่อน (ทั้งเดือน)">{v.base ? fmtInt(v.base) : '–'}</td>
        <td className="r strong" data-label={`${label} ${curLabel}`}>{fmtInt(v.cur)}</td>
        <PctChip value={vsB(v)} tg={timeGonePct} label="% เทียบปีก่อน" />
        <td className={`r${s}`} data-label="เฉลี่ยต่อเดือน">{fmtInt(avg(v.cur))}</td>
      </>
    );
  };

  return (
    <section className="card">
      <header className="card-head">
        <div>
          <h3 className="card-title">
            {view === 'target' ? 'GIV รายสาขา เทียบ Target' : `${label} รายสาขา เทียบปีก่อน`} · {curLabel}
            <InfoTip title="วิธีคำนวณ">
              <span><b>สาขา</b> {TIP.branch}</span>
              <span><b>Target</b> {TIP.target}</span>
              <span><b>% ทำได้</b> {TIP.vsTarget}</span>
              <span><b>ปีก่อน</b> {TIP.base}</span>
              <span><b>Time gone</b> {TIP.timeGone}</span>
              {showBe && <span><b>BE</b> {TIP.be}</span>}
              <span><b>เฉลี่ยต่อเดือน</b> {TIP.avgMonth}</span>
              <span><b>รวมทั้งหมด</b> = ผลรวมของแถวที่แสดงตามตัวกรองในการ์ดนี้</span>
            </InfoTip>
          </h3>
          <p className="card-sub">
            {view === 'target'
              ? `ยอดขายจากบิลในระบบ · ${showBe ? 'Target / BE' : 'Target'} จากชีต BEST · ปีก่อน = ยอดปีก่อนทั้งเดือน (${baseLabel})`
              : `ปีก่อน = ยอดปีก่อนทั้งเดือน (${baseLabel}) · เฉลี่ยต่อเดือน = ยอด ÷ ${nMonths} เดือน`}
            {' '}· สาขา PDC / DC ตามสาขาของเซลล์ในชีต
          </p>
        </div>
        <div className="seg-group">
          <div className="seg" role="tablist" aria-label="มุมมอง">
            <button type="button" role="tab" aria-selected={view === 'target'} className={view === 'target' ? 'on' : ''} onClick={() => setView('target')}>เทียบ Target</button>
            <button type="button" role="tab" aria-selected={view === 'yoy'} className={view === 'yoy' ? 'on' : ''} onClick={() => setView('yoy')}>GIV / NIV เทียบปีก่อน</button>
          </div>
          {view === 'yoy' && (
            <div className="seg" role="tablist" aria-label="ตัวชี้วัด">
              {(['giv', 'niv'] as const).map((x) => (
                <button key={x} type="button" role="tab" aria-selected={metric === x} className={metric === x ? 'on' : ''} onClick={() => setMetric(x)}>
                  {x.toUpperCase()}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <PaceLegend tgPct={timeGonePct} />
      {notes.map((n) => <p key={n} className="note ov-note">{n}</p>)}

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
            {princOptions.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <button type="button" className="clear-btn" onClick={() => { setCo(ALL); setPrinc(ALL); }} disabled={!co && !princ}>ล้างตัวกรอง</button>
      </div>

      {rows.length === 0 ? (
        <p className="empty">ไม่มียอดขายในช่วงที่เลือก</p>
      ) : (
        <table className="rtable branch-table">
          <thead>
            {view === 'target' ? (
              <tr>
                <th><span className="ov-th">สาขา<InfoTip title="สาขา">{TIP.branch}</InfoTip></span></th>
                <Th tip={TIP.target} title="Target" end={false}>Target</Th>
                <Th tip={TIP.base} title="ปีก่อน (ทั้งเดือน)" end={false}>ปีก่อน (ทั้งเดือน)</Th>
                <Th tip={TIP.giv} title="GIV">GIV</Th>
                <Th tip={TIP.vsTarget} title="% ทำได้ (GIV ÷ Target)">% ทำได้ (GIV ÷ Target)</Th>
                <Th tip={TIP.base} title="% เทียบปีก่อน">% เทียบปีก่อน</Th>
                <Th tip={TIP.timeGone} title="Time gone">Time gone</Th>
                {showBe && <Th tip={TIP.be} title="BE">BE</Th>}
                {showBe && <Th tip={TIP.be} title="BE ÷ Target">BE ÷ Target</Th>}
              </tr>
            ) : (
              <tr>
                <th><span className="ov-th">สาขา<InfoTip title="สาขา">{TIP.branch}</InfoTip></span></th>
                <Th tip={TIP.base} title="ปีก่อน (ทั้งเดือน)" end={false}>ปีก่อน (ทั้งเดือน)</Th>
                <Th tip={m === 'giv' ? TIP.giv : TIP.niv} title={label}>{label} {curLabel}</Th>
                <Th tip={TIP.base} title="% เทียบปีก่อน">% เทียบปีก่อน</Th>
                <Th tip={TIP.avgMonth} title="เฉลี่ยต่อเดือน">เฉลี่ยต่อเดือน</Th>
              </tr>
            )}
          </thead>
          <tbody>
            {rows.map(([b, v]) => <tr key={b}>{line(b, v)}</tr>)}
          </tbody>
          <tfoot>
            <tr>{line('รวมทั้งหมด', total, true)}</tr>
          </tfoot>
        </table>
      )}
    </section>
  );
}
