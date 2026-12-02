// หน้ายอดขายรายทีม: กล่อง "ชีต เทียบ ระบบ" (GIV ชีต กับ GIV ระบบ รายบริษัท + เวลาข้อมูลแต่ละฝั่ง)
// และ "ตรวจชีต BEST" (แท็บอ่านไม่ได้ / หาคอลัมน์ไม่เจอ / GIV ว่าง / เซลล์มียอดแต่ไม่มีแถวในชีต)
import { fmtInt } from '@/app/lib/format';
import { formatThaiMonth } from '@/app/lib/period';
import type { SheetWarning } from '@/app/lib/targets';
import { MISSING_MIN_GIV, type BlankGivRow, type MissingSeller, type ReconRow } from '@/app/lib/teamData';
import InfoTip from '@/app/components/InfoTip';

const SHOW_MAX = 12;
const fmtM = (n: number) => (Math.abs(n) >= 1_000_000 ? `${(n / 1_000_000).toFixed(2)} ล้าน` : fmtInt(n));

export default function TeamRecon({ recon, missing, blanks, warnings, sheetUpdated, sysFrom, sysTo, lastRefresh, noSheetText, multiMonth, showCheck = true }: {
  recon: ReconRow[]; missing: MissingSeller[]; blanks: BlankGivRow[]; warnings: SheetWarning[];
  sheetUpdated: string; sysFrom: string; sysTo: string; lastRefresh: string | null;
  noSheetText: string; // เดือนในช่วงที่ชีตไม่มี (ยอดระบบนับ แต่ชีตไม่มี → ต่างมาก)
  multiMonth: boolean;
  showCheck?: boolean; // กล่อง "ตรวจชีต BEST" แสดงเฉพาะหน้าสถานะระบบ (admin) — หน้าทีมไม่แสดง
}) {
  const total = recon.reduce(
    (s, r) => ({ sheet: s.sheet + r.sheetGiv, sys: s.sys + r.sysGiv, miss: s.miss + r.missingGiv, n: s.n + r.missingCount }),
    { sheet: 0, sys: 0, miss: 0, n: 0 }
  );
  const issues = warnings.length + (missing.length ? 1 : 0) + (blanks.length ? 1 : 0);
  const hasBad = warnings.some((w) => w.level === 'bad') || missing.length > 0;
  const missGiv = missing.reduce((s, m) => s + m.giv, 0);

  const diffCell = (sheet: number, sys: number) => {
    const d = sheet - sys;
    const pct = sys ? (d / Math.abs(sys)) * 100 : null;
    return (
      <>
        <b>{d >= 0 ? '+' : '−'}{fmtInt(Math.abs(d))}</b>
        {pct != null && <span className="muted"> ({d >= 0 ? '+' : '−'}{Math.abs(pct).toFixed(1)}%)</span>}
      </>
    );
  };

  return (
    <section className="card team-recon">
      {recon.length > 0 && (
        <>
          <header className="card-head">
            <div>
              <h3 className="card-title">
                GIV ชีต เทียบ ระบบ
                <InfoTip title="ทำไมสองฝั่งไม่เท่ากัน">
                  <span><b>คนละเวลา:</b> ชีตเป็นยอด ณ เวลาที่ฝ่ายขายอัปเดตชีต ระบบอัปเดตวันละ 3 รอบ (ราว 06:30 / 12:30 / 17:30) · เดือนที่ปิดแล้ว แท็บในชีตถูกแช่ค่าไว้ตอนคัดลอก แต่ระบบยังขยับจนปิดยอด</span>
                  <span><b>คนไม่ครบ:</b> ชีตมีเฉพาะรหัสที่ใส่ไว้ เซลล์ที่มียอดแต่ไม่มีแถวในชีตจะอยู่แค่ฝั่งระบบ (ดูรายชื่อด้านล่าง)</span>
                  <span><b>SDO:</b> ชีตรวมเป็นรหัสเขต ระบบแยกรายคน จึงเทียบได้แค่ระดับบริษัท</span>
                  <span>ส่วนต่างส่วนใหญ่จึงมาจากเวลา ไม่ได้แปลว่าตัวเลขผิด</span>
                </InfoTip>
              </h3>
              <p className="card-sub">
                ชีต: ช่อง GIV ทุกแถวในชีต BEST (ไม่รวมแถวยอดร้าน){sheetUpdated ? ` · อัปเดต ${sheetUpdated}` : ''}
                {' '}· ระบบ: บิลในระบบ {sysFrom} – {sysTo}{lastRefresh ? ` (รอบอัปเดต ${lastRefresh})` : ''} ของเซลล์ที่นับยอด
              </p>
              {noSheetText && <p className="cover-warn">⚠ ชีตไม่มีเดือน {noSheetText} แต่ฝั่งระบบนับเดือนนั้นด้วย ส่วนต่างจึงสูงกว่าปกติ</p>}
            </div>
          </header>
          <table className="rtable recon-table">
            <thead>
              <tr>
                <th>บริษัท</th>
                <th className="r">GIV ชีต<span className="th-sub">{sheetUpdated ? `ณ ${sheetUpdated}` : 'ไม่มีเวลาอัปเดตในชีต'}</span></th>
                <th className="r">GIV ระบบ<span className="th-sub">ถึง {sysTo}{lastRefresh ? ` · ${lastRefresh}` : ''}</span></th>
                <th className="r">ต่าง (ชีต − ระบบ)</th>
                <th className="r">
                  ในส่วนต่าง: รหัสที่ไม่มีในชีต
                  <InfoTip title="รหัสที่ไม่มีในชีต" align="end">ยอดในระบบของเซลล์ที่มียอดตั้งแต่ {fmtInt(MISSING_MIN_GIV)} บาทขึ้นไป แต่ไม่มีแถวในชีต BEST · ยอดนี้อยู่ฝั่งระบบอย่างเดียว ทำให้ชีตต่ำกว่าระบบ</InfoTip>
                </th>
              </tr>
            </thead>
            <tbody>
              {recon.map((r) => (
                <tr key={r.company}>
                  <td data-label="บริษัท" className="strong">{r.company}</td>
                  <td data-label="GIV ชีต" className="r">{fmtInt(r.sheetGiv)}</td>
                  <td data-label="GIV ระบบ" className="r">{fmtInt(r.sysGiv)}</td>
                  <td data-label="ต่าง (ชีต − ระบบ)" className="r">{diffCell(r.sheetGiv, r.sysGiv)}</td>
                  <td data-label="รหัสที่ไม่มีในชีต" className="r muted">{r.missingCount ? `${r.missingCount} รหัส · ${fmtInt(r.missingGiv)}` : '–'}</td>
                </tr>
              ))}
            </tbody>
            {recon.length > 1 && (
              <tfoot>
                <tr>
                  <td className="strong">รวม</td>
                  <td data-label="GIV ชีต" className="r strong">{fmtInt(total.sheet)}</td>
                  <td data-label="GIV ระบบ" className="r strong">{fmtInt(total.sys)}</td>
                  <td data-label="ต่าง (ชีต − ระบบ)" className="r">{diffCell(total.sheet, total.sys)}</td>
                  <td data-label="รหัสที่ไม่มีในชีต" className="r muted">{total.n ? `${total.n} รหัส · ${fmtInt(total.miss)}` : '–'}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </>
      )}

      {/* ── ตรวจชีต BEST ── */}
      {showCheck && <details className={`sheet-check${hasBad ? ' bad' : issues ? ' warn' : ' ok'}`} open={hasBad}>
        <summary>
          <b>ตรวจชีต BEST</b>
          {issues ? <span className="sc-count">พบ {issues} เรื่อง</span> : <span className="sc-count ok">ไม่พบปัญหา</span>}
        </summary>
        {issues === 0 ? (
          <p className="muted">ทุกแท็บในช่วงนี้อ่านได้ครบ · คอลัมน์ครบ · ทุกรหัสที่มียอดในระบบมีแถวในชีต</p>
        ) : (
          <ul>
            {warnings.map((w) => <li key={`${w.tab}|${w.text}`} className={w.level}>{w.text}</li>)}
            {missing.length > 0 && (
              <li className="bad">
                เซลล์มียอดในระบบ ≥ {fmtInt(MISSING_MIN_GIV)} บาท แต่ไม่มีแถวในชีต {missing.length} รหัส รวม {fmtM(missGiv)} บาท — ยอดนี้ไม่อยู่ในตารางทีม แจ้งฝ่ายขายให้เพิ่มแถวในชีต
                <span className="sc-chips">
                  {missing.slice(0, SHOW_MAX).map((m) => (
                    <span key={`${m.company}|${m.seller}`} className="sc-chip"><b>{m.seller}</b> {m.company} · {m.princ} · {fmtInt(m.giv)}</span>
                  ))}
                  {missing.length > SHOW_MAX && <span className="sc-chip muted">และอีก {missing.length - SHOW_MAX} รหัส</span>}
                </span>
              </li>
            )}
            {blanks.length > 0 && (
              <li className="warn">
                มีแถวในชีตแต่ช่อง GIV ว่าง {blanks.length} แถว — ตารางทีม (GIV จากชีต) จึงเป็น 0 ทั้งที่อาจมียอด
                <span className="sc-chips">
                  {blanks.slice(0, SHOW_MAX).map((b) => (
                    <span key={`${b.company}|${b.seller}|${b.princ}`} className="sc-chip">
                      <b>{b.seller}</b> {b.company} · {b.princ}
                      {multiMonth ? ` · ${b.months.map(formatThaiMonth).join(', ')}` : ''}
                      {b.sysGiv != null ? ` · ยอดระบบ ${fmtInt(b.sysGiv)}` : ''}
                    </span>
                  ))}
                  {blanks.length > SHOW_MAX && <span className="sc-chip muted">และอีก {blanks.length - SHOW_MAX} แถว</span>}
                </span>
              </li>
            )}
          </ul>
        )}
      </details>}
    </section>
  );
}
