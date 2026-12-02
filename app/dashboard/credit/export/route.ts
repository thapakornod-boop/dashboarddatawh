// Excel "ไฟล์เซลล์ทุกคน" ร้านค้าของเซลล์เครดิต: GET /dashboard/credit/export?from=&to=&company=
//   เซลล์เครดิตทุกคน (ไม่ใช้ตัวกรองในหน้า) — สรุปรายบริษัท / Active Store และบิล / GIV รายเดือน / ร้านของทุกเซลล์
//   ค่าเฉลี่ยต่อเดือนนับเฉพาะเดือนที่จบแล้ว · ข้อความผิดพลาดเชิงเทคนิคเห็นเฉพาะ admin
import type { NextRequest } from 'next/server';
import { getAvailableMonths, getCreditExport, getLatestDate } from '@/app/lib/api';
import { currentEmployee } from '@/app/lib/session';
import { CREDIT_MAX_MONTHS, loadCreditSellers } from '@/app/lib/credit';
import { COMPANY_ORDER, companyFromParams, completeMonths, formatDate, formatRange, rangeFromParams } from '@/app/lib/period';
import { buildWorkbook, exportedAt, XLSX_TYPE } from '@/app/lib/xlsx';
import { creditSheets, creditStoreSheet, type CreditStoreX } from '@/app/lib/exportSheets';

export const maxDuration = 120;
const LOAD_FAIL = 'ส่วนนี้ยังโหลดไม่ได้ ลองรีเฟรช หรือแจ้งผู้ดูแลระบบ';

export async function GET(request: NextRequest) {
  const me = await currentEmployee();
  if (!me) return new Response('unauthorized', { status: 401 });
  const isAdmin = me.role === 'admin';
  const params = Object.fromEntries(request.nextUrl.searchParams);
  const company = companyFromParams(params);
  const companies = company === 'all' ? COMPANY_ORDER : [company];
  try {
    const [latestDate, months] = await Promise.all([getLatestDate(), getAvailableMonths()]);
    const { fromYM, toYM } = rangeFromParams(params, months, latestDate);
    const rangeMonths = months.filter((m) => m >= fromYM && m <= toYM);
    if (rangeMonths.length > CREDIT_MAX_MONTHS) {
      return new Response(`เลือกช่วงได้ไม่เกิน ${CREDIT_MAX_MONTHS} เดือน (เลือกอยู่ ${rangeMonths.length} เดือน)`, { status: 400 });
    }
    const avgMonths = completeMonths(rangeMonths, latestDate);
    const data = await loadCreditSellers({ fromYM, toYM, latestDate, months, companies });
    if (!data.ready) {
      return new Response(isAdmin ? `${LOAD_FAIL} (admin: ไม่พบฟังก์ชัน credit_summary — supabase/seller_kpi.sql)` : LOAD_FAIL, { status: 503 });
    }

    const info: [string, string][] = [
      ['ช่วงเดือน', `${formatRange(fromYM, toYM)} (${formatDate(data.from)} – ${formatDate(data.givTo)})`],
      ['บริษัท', company === 'all' ? 'ทั้งหมด (SDO / PDC / DC)' : company],
      ['ประเภทไฟล์', 'ดาวน์โหลดทั้งหมด — เซลล์เครดิตทุกคน ไม่ใช้ตัวกรองในหน้า'],
      ['Export เมื่อ', exportedAt()],
    ];
    const sellers = data.sellers.map((s) => ({
      ...s, months: Object.fromEntries(s.months.map((m) => [m.ym, { stores: m.stores, bills: m.bills, giv: m.giv, repeat: m.repeatStores }])),
    }));
    const sheets = creditSheets(sellers, rangeMonths, info, avgMonths);

    // ร้านของทุกเซลล์ (supabase/export.sql) — โหลดไม่ได้ก็ยังได้ไฟล์ แค่ไม่มีชีตรายร้าน
    const keys = data.sellers.map((s) => s.key);
    const st = keys.length ? await getCreditExport(keys, data.from, data.rangeEnd) : null;
    if (st) {
      const names = new Map(st.names.map(([co, code, name]) => [`${co}|${code}`, name ?? '']));
      const sellerName = new Map(data.sellers.map((s) => [s.key, s.name]));
      const map = new Map<string, CreditStoreX>();
      for (const [co, seller, code, ym, giv, bills] of st.rows) {
        const i = rangeMonths.indexOf(ym);
        if (i < 0) continue;
        const k = `${co}|${seller}|${code}`;
        let s = map.get(k);
        if (!s) map.set(k, (s = { company: co, seller, sellerName: sellerName.get(`${co}|${seller}`) ?? '', cardcode: code, name: names.get(`${co}|${code}`) ?? '', giv: rangeMonths.map(() => 0), billsM: rangeMonths.map(() => 0), bills: 0 }));
        s.giv[i] += Number(giv);
        s.bills += Number(bills);
        s.billsM![i] += Number(bills);
      }
      const order = new Map(data.sellers.map((s, i) => [s.key, i]));
      const stores = [...map.values()].sort((a, b) =>
        (order.get(`${a.company}|${a.seller}`) ?? 0) - (order.get(`${b.company}|${b.seller}`) ?? 0) ||
        b.giv.reduce((x, y) => x + y, 0) - a.giv.reduce((x, y) => x + y, 0));
      sheets.push(creditStoreSheet(stores, rangeMonths, info, 'ร้านค้าของเซลล์เครดิต · ร้านของเซลล์ทุกคน (GIV และบิล รายเดือน)', avgMonths));
    }

    const buf = await buildWorkbook(sheets);
    const name = `ร้านค้าเซลล์เครดิต-เซลล์ทุกคน-${fromYM}${toYM !== fromYM ? `_${toYM}` : ''}${company !== 'all' ? `-${company}` : ''}.xlsx`;
    return new Response(buf, {
      headers: {
        'Content-Type': XLSX_TYPE,
        'Content-Disposition': `attachment; filename="credit-overview.xlsx"; filename*=UTF-8''${encodeURIComponent(name)}`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err) {
    return new Response(isAdmin && err instanceof Error ? err.message : `ทำไฟล์ไม่สำเร็จ — ${LOAD_FAIL}`, { status: 500 });
  }
}
