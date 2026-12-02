'use client';

// STANGS: ปุ่มทำรูปตาราง Seller Monitoring (ตามตัวกรองที่เลือก) — คัดลอกไปวางในไลน์ / บันทึก / แชร์ (มือถือ)
// ตารางสำหรับถ่ายรูปวางไว้นอกจอ (ต้องอยู่ในหน้าถึงจะถ่ายได้) แล้วใช้ html-to-image แปลงเป็น PNG
// หน้าต่างรูป: เปิดแล้วโฟกัสย้ายเข้าไป · Tab วนอยู่ในหน้าต่าง · Esc ปิด · ปิดแล้วโฟกัสกลับปุ่มเดิม
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { getFontEmbedCSS, toBlob } from 'html-to-image';
import { fmtInt } from '@/app/lib/format';
import { ADHOC_LABEL, hhmm, ISSUES, RULES, type SellerRow } from '@/app/lib/stangsCalc';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';

const isTouch = () => window.matchMedia('(pointer: coarse)').matches;
const noSubscribe = () => () => {};
// % ปัด 1 ตำแหน่งก่อน แล้วค่อยเทียบเกณฑ์ (สีตรงกับตัวเลขที่เห็น)
const pct1 = (a: number, b: number) => (b ? Math.round((a / b) * 1000) / 10 : null);
const per = (a: number, b: number, d = 1) => (b ? (a / b).toLocaleString('th-TH', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–');
const n0 = (v: number) => (v ? fmtInt(v) : '–');
const issueLabel = (k: string) => ISSUES.find((i) => i.key === k)!.label;

function download(blob: Blob, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

type Shot = { url: string; file: File };

export default function StangsShot({ rows, title, sub, fileTag, problemText, actionText, disabled, farNote }: {
  rows: SellerRow[]; title: string; sub: string; fileTag: string;
  problemText: (r: SellerRow) => string; actionText: (r: SellerRow) => string; disabled?: boolean;
  farNote?: string | null; // พิกัดร้านน่าจะผิด → คอลัมน์เช็คอินไกลเป็นสีเทา ไม่นับใน Total Issues
}) {
  const sheet = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const fontCss = useRef<Promise<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [shot, setShot] = useState<Shot | null>(null);
  const touch = useSyncExternalStore(noSubscribe, isTouch, () => false);
  const name = `STANGS-Seller-Monitoring-${fileTag}.png`;
  const open = !!shot;

  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  // เปิดหน้าต่าง: โฟกัสปุ่มปิด · Esc ปิด · Tab วนในหน้าต่าง · ปิดแล้วโฟกัสกลับปุ่ม "รูปตาราง"
  useEffect(() => {
    if (!open) return;
    const back = opener.current;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); setShot(null); return; }
      if (e.key !== 'Tab' || !dialog.current) return;
      const items = [...dialog.current.querySelectorAll<HTMLElement>('button, a[href], [tabindex]:not([tabindex="-1"])')].filter((el) => !el.hasAttribute('disabled'));
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); back?.focus(); };
  }, [open]);

  const render = async () => {
    const node = sheet.current;
    if (!node) throw new Error('ไม่พบตาราง');
    fontCss.current ??= getFontEmbedCSS(node).catch(() => '');
    const blob = await toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff', fontEmbedCSS: await fontCss.current });
    if (!blob) throw new Error('สร้างรูปไม่สำเร็จ');
    return blob;
  };

  const make = async () => {
    if (busy) return;
    setBusy(true);
    showLoading('กำลังทำรูปตาราง', `${rows.length} เซลล์`);
    try {
      const blob = await render();
      setShot({ url: URL.createObjectURL(blob), file: new File([blob], name, { type: 'image/png' }) });
      closeLoading();
    } catch (err) {
      closeLoading();
      showError('ทำรูปไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  const copy = async (s: Shot) => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': s.file })]);
      showToast('คัดลอกรูปแล้ว — วางในไลน์ได้เลย (Ctrl+V)');
    } catch {
      showError('คัดลอกไม่ได้', 'กดปุ่มบันทึกแทน หรือคลิกขวาที่รูปแล้วเลือกคัดลอกรูป');
    }
  };
  const share = async (s: Shot) => {
    if (!navigator.canShare?.({ files: [s.file] })) {
      showError('แชร์ไม่ได้', 'กดค้างที่รูปแล้วเลือก "บันทึกรูป" หรือกดปุ่มบันทึกแทน (ถ้าเปิดจากในไลน์ ให้เปิดด้วย Chrome / Safari)');
      return;
    }
    try { await navigator.share({ files: [s.file] }); } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showError('แชร์ไม่สำเร็จ', 'กดบันทึกรูปแล้วส่งจากแกลเลอรีแทน');
    }
  };

  // ไฮไลท์แดง = เกินเกณฑ์ (เหมือนชีต Seller Monitoring) · เทา = ตัวเลขยังใช้ไม่ได้
  const bad = (on: boolean) => (on ? 'bad' : undefined);
  const far = (r: SellerRow) => (farNote ? 'off' : bad(r.farCheckin > 0));
  const tot = rows.reduce((t, r) => ({
    planned: t.planned + r.plannedTrip, toDate: t.toDate + r.plannedToDate, visits: t.visits + r.visits, visitOk: t.visitOk + r.visitOk,
    planVisited: t.planVisited + r.planVisited, missed: t.missed + r.missed, adhoc: t.adhoc + r.adhoc, buying: t.buying + r.buyingStores,
    bills: t.bills + r.bills, sales: t.sales + r.sales, lines: t.lines + r.lines, late: t.late + r.lateStart, early: t.early + r.earlyFinish,
    short: t.short + r.shortHours, quick: t.quick + r.shortVisits, far: t.far + r.farCheckin, issues: t.issues + r.totalIssues,
  }), { planned: 0, toDate: 0, visits: 0, visitOk: 0, planVisited: 0, missed: 0, adhoc: 0, buying: 0, bills: 0, sales: 0, lines: 0, late: 0, early: 0, short: 0, quick: 0, far: 0, issues: 0 });
  const totComp = pct1(tot.planVisited, tot.toDate);

  return (
    <>
      <button ref={opener} type="button" className="clear-btn" onClick={make} disabled={disabled || busy || !rows.length} title="ทำรูปตาราง Seller Monitoring ตามตัวกรองที่เลือก">
        รูปตาราง
      </button>

      {shot && createPortal(
        <div className="shots-backdrop" onClick={() => setShot(null)}>
          <div ref={dialog} className="shots shots-wide" role="dialog" aria-modal="true" aria-labelledby="stg-shot-title" onClick={(e) => e.stopPropagation()}>
            <div className="shots-head">
              <b id="stg-shot-title">รูปตาราง Seller Monitoring</b>
              <button ref={closeBtn} type="button" className="shots-close" onClick={() => setShot(null)} aria-label="ปิด (Esc)">✕</button>
            </div>
            <p className="shots-tip">
              {touch ? 'กด "แชร์" แล้วเลือก LINE · หรือกดค้างที่รูปเพื่อบันทึกลงเครื่อง' : 'กด "คัดลอก" แล้ววางในไลน์ (Ctrl+V) · หรือกด "บันทึก" · กด Esc เพื่อปิด'}
            </p>
            <div className="shots-list">
              <figure className="shot">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={shot.url} alt={name} onLoad={(e) => { e.currentTarget.style.width = `${e.currentTarget.naturalWidth / 2}px`; }} />
                <figcaption>
                  <span>{name}</span>
                  <span className="shot-btns">
                    {touch
                      ? <button type="button" className="btn btn-primary" onClick={() => share(shot)}>แชร์</button>
                      : <button type="button" className="btn btn-primary" onClick={() => copy(shot)}>คัดลอก</button>}
                    <button type="button" className="clear-btn" onClick={() => download(shot.file, name)}>บันทึก</button>
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ตารางสำหรับทำรูป (นอกจอ) */}
      <div className="xl-offscreen" aria-hidden="true">
        <div ref={sheet} className="stg-sheet">
          <div className="stg-sheet-top">
            <b>{title}</b>
            <span>{sub}</span>
          </div>
          <table>
            <thead>
              <tr>
                <th>#</th><th>Supervisor Manager</th><th>Supervisor</th><th>Seller</th><th>ชื่อเซลล์</th>
                <th>เข้าพบ / แผนถึงวันล่าสุด (วัน)</th><th>Avg Start</th><th>Avg Finish</th><th>Avg Work Hours</th><th>Avg Store Hours</th>
                <th>ร้านตามแผน (ช่วงที่เลือก)</th><th>ไปถึงร้าน</th><th>เข้าเยี่ยมสำเร็จ</th><th>Plan Compliance %</th><th>Missed Visits</th><th>{ADHOC_LABEL}</th>
                <th>Active Store (ร้านที่ซื้อ)</th><th>Total Bills</th><th>Total Sales (GIV)</th><th>รายการ / บิล</th><th>บาท / บิล</th>
                <th>{issueLabel('lateStart')}</th><th>{issueLabel('earlyFinish')}</th><th>{issueLabel('shortHours')}</th><th>{issueLabel('shortVisits')}</th>
                <th className={farNote ? 'off' : undefined}>{issueLabel('farCheckin')}{farNote ? ' (ยังใช้ไม่ได้)' : ''}</th><th>Total Issues</th>
                <th className="l">Main Problem</th><th className="l">Next Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const comp = pct1(r.planVisited, r.plannedToDate);
                return (
                  <tr key={`${r.company}|${r.seller}`}>
                    <td>{i + 1}</td>
                    <td className="l">{r.manager || '–'}</td>
                    <td className="l">{r.supervisor || '–'}</td>
                    <td className="l">{r.seller}</td>
                    <td className="l">{r.name || '–'}</td>
                    <td className={bad(r.missedDays > 0)}>{r.workDays} / {r.planDays || '–'}</td>
                    <td className={bad(r.avgStart != null && r.avgStart > RULES.lateStart)}>{hhmm(r.avgStart)}</td>
                    <td className={bad(r.avgFinish != null && r.avgFinish < RULES.earlyFinish)}>{hhmm(r.avgFinish)}</td>
                    <td className={bad(r.avgWork != null && r.avgWork < RULES.shortHours)}>{hhmm(r.avgWork)}</td>
                    <td>{hhmm(r.avgStore)}</td>
                    <td>{n0(r.plannedTrip)}</td>
                    <td>{n0(r.visits)}</td>
                    <td>{n0(r.visitOk)}</td>
                    <td className={bad(comp != null && comp < RULES.complianceLow)}>{comp == null ? '–' : `${comp.toFixed(1)}%`}</td>
                    <td className={bad(r.missed > 0)}>{n0(r.missed)}</td>
                    <td>{n0(r.adhoc)}</td>
                    <td>{n0(r.buyingStores)}</td>
                    <td>{n0(r.bills)}</td>
                    <td>{n0(Math.round(r.sales))}</td>
                    <td>{per(r.lines, r.bills, 2)}</td>
                    <td>{r.bills ? fmtInt(r.sales / r.bills) : '–'}</td>
                    <td className={bad(r.lateStart > 0)}>{n0(r.lateStart)}</td>
                    <td className={bad(r.earlyFinish > 0)}>{n0(r.earlyFinish)}</td>
                    <td className={bad(r.shortHours > 0)}>{n0(r.shortHours)}</td>
                    <td className={bad(r.shortVisits > 0)}>{n0(r.shortVisits)}</td>
                    <td className={far(r)}>{n0(r.farCheckin)}</td>
                    <td className={`strong ${r.totalIssues ? 'bad' : ''}`}>{n0(r.totalIssues)}</td>
                    <td className="l wrap">{problemText(r)}</td>
                    <td className="l wrap">{actionText(r)}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td className="l" colSpan={5}>รวม {rows.length} คน</td>
                <td /><td /><td /><td /><td />
                <td>{fmtInt(tot.planned)}</td>
                <td>{fmtInt(tot.visits)}</td>
                <td>{fmtInt(tot.visitOk)}</td>
                <td>{totComp == null ? '–' : `${totComp.toFixed(1)}%`}</td>
                <td>{fmtInt(tot.missed)}</td>
                <td>{fmtInt(tot.adhoc)}</td>
                <td>{fmtInt(tot.buying)}</td>
                <td>{fmtInt(tot.bills)}</td>
                <td>{fmtInt(Math.round(tot.sales))}</td>
                <td>{per(tot.lines, tot.bills, 2)}</td>
                <td>{tot.bills ? fmtInt(tot.sales / tot.bills) : '–'}</td>
                <td>{fmtInt(tot.late)}</td>
                <td>{fmtInt(tot.early)}</td>
                <td>{fmtInt(tot.short)}</td>
                <td>{fmtInt(tot.quick)}</td>
                <td className={farNote ? 'off' : undefined}>{fmtInt(tot.far)}</td>
                <td>{fmtInt(tot.issues)}</td>
                <td /><td />
              </tr>
            </tfoot>
          </table>
          <p className="stg-sheet-note">
            แดง = เกินเกณฑ์ · เข้าพบ / แผน แดงเมื่อมีวันที่มีแผนแต่ไม่ได้เข้าพบเลย (วันที่จบแล้ว) · เริ่มงานสาย หลัง {hhmm(RULES.lateStart)} · เลิกงานก่อน {hhmm(RULES.earlyFinish)} ·
            ชม.ทำงาน &lt; {RULES.shortHours / 60} ชม. · เยี่ยมสั้น &lt; {RULES.shortVisit} นาที · เช็คอินไกล &gt; {RULES.farCheckinM} ม. · Plan Compliance &lt; {RULES.complianceLow}% ·
            เริ่มสาย / เลิกก่อน / ชม.น้อย นับเป็นวัน (ไม่นับวันนี้ที่ยังไม่จบ) · เยี่ยมสั้น / เช็คอินไกล นับเป็นครั้ง
            {farNote ? <><br />เช็คอินไกลร้าน (สีเทา): {farNote} · Total Issues จึงไม่นับข้อนี้</> : null}
          </p>
        </div>
      </div>
    </>
  );
}
