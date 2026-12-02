'use client';

// ปุ่ม "ดาวน์โหลด Excel" หน้าภาพรวม — ตัวเลขคิดมาจาก server แล้ว (ชุดเดียวกับที่เห็นบนจอ) ทำไฟล์ในเครื่อง
//   ชีต: สรุปรายบริษัท · รายสาขา · Scorecard · หัวไฟล์บอกช่วง วันที่ของยอดขาย และเดือนก่อนที่ยังไม่ปิดยอด
import { useState } from 'react';
import { closeLoading, showError, showLoading, showToast } from '@/app/components/Loading';
import { buildWorkbook, downloadBuffer, exportedAt, type XSheet } from '@/app/lib/xlsx';
import { paceOf, paceOfIndex, type Pace } from '@/app/lib/format';

// คอลัมน์ % ที่ต้องระบายสี: tg = เทียบ Time gone · growth = เทียบปีก่อน (ค่าเป็น % ที่โต เช่น 5.3) เกณฑ์ 0
export type PaceCol = { col: number; rule: 'tg' | 'growth'; tg?: number };
export type ExportSheet = Omit<XSheet, 'band' | 'band2' | 'cellStyle'> & { pace?: PaceCol[] };

const STYLE: Record<Pace, { font: string; fill: string } | undefined> = {
  ok: { font: 'FF237804', fill: 'FFF0FAEB' },
  warn: { font: 'FFAD6800', fill: 'FFFFFBE6' },
  bad: { font: 'FFCF1322', fill: 'FFFFF1F0' },
  none: undefined,
};

function IconSheet() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 13h8M8 17h8M12 11v8" />
    </svg>
  );
}

export default function OverviewExport({ sheets, fileName, hint }: { sheets: ExportSheet[]; fileName: string; hint: string }) {
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (busy) return;
    setBusy(true);
    showLoading('กำลังทำไฟล์ Excel', 'รอสักครู่');
    try {
      const at = exportedAt();
      const xs: XSheet[] = sheets.map(({ pace, ...s }) => {
        const byCol = new Map((pace ?? []).map((p) => [p.col, p]));
        return {
          ...s,
          info: [...s.info, ['Export เมื่อ', at]],
          cellStyle: (row, c) => {
            const p = byCol.get(c);
            const v = row[c];
            if (!p || typeof v !== 'number') return undefined;
            return STYLE[p.rule === 'growth' ? paceOfIndex(v + 100) : paceOf(v, p.tg ?? 0)];
          },
        };
      });
      downloadBuffer(await buildWorkbook(xs), fileName);
      closeLoading();
      showToast('ดาวน์โหลดไฟล์ Excel แล้ว');
    } catch (err) {
      closeLoading();
      showError('ทำไฟล์ไม่สำเร็จ', err instanceof Error ? err.message : String(err));
    } finally { setBusy(false); }
  };

  return (
    <div className="export-bar ov-export">
      <span className="export-title"><IconSheet /> Excel</span>
      <button type="button" className="btn btn-primary" onClick={run} disabled={busy || !sheets.length}>ดาวน์โหลด Excel</button>
      <span className="export-hint">{hint}</span>
    </div>
  );
}
