// ข้อมูลหน้า "ยอดขายรายร้าน" ที่ต้องปรับจาก api.ts เดิม (ใช้ rpc / cached ตัวเดียวกัน) — ใช้ฝั่ง server เท่านั้น
//   - ค้นหาร้าน: ใส่ \ หน้า % และ _ ก่อนส่ง (ใน ILIKE สองตัวนี้เป็นตัวแทนอักษร → ค้น "10_1" แล้วไปเจอ "1001…")
//   - ร้านยอดสูงสุด: กรองตามบริษัทที่เลือก
//   - ซื้อล่าสุด: ดูทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด ไม่ใช่เฉพาะช่วงเดือนที่เลือก
import 'server-only';
import { addDays, cached, getStoreMonthly, rpc, type StoreHit } from '@/app/lib/api';

// ฟังก์ชันใน store_search / store_suggest ต่อคำค้นเข้ากับ ILIKE ตรง ๆ (escape ค่าเริ่มต้นของ ILIKE = \)
export function escapeLike(q: string): string {
  return q.replace(/[\\%_]/g, (c) => `\\${c}`);
}

type HitRow = { rsmcode: string | null; company_code: string; cardcode: string; card_name: string | null };
const toHit = (r: HitRow): StoreHit => ({ rsmcode: r.rsmcode, company: r.company_code, cardcode: r.cardcode, name: r.card_name ?? '' });

// ค้นแบบเต็ม: SQL คืนได้สูงสุด 60 รหัส → ครบ 60 = ถูกตัด (มีมากกว่านี้)
export const SEARCH_LIMIT = 60;
export async function searchStoresSafe(q: string): Promise<{ hits: StoreHit[]; truncated: boolean }> {
  const rows = await rpc<HitRow>('store_search', { p_q: escapeLike(q) });
  return { hits: rows.map(toHit), truncated: rows.length >= SEARCH_LIMIT };
}

// คำแนะนำตอนพิมพ์ (SQL คืนสูงสุด 10 ร้าน)
export const SUGGEST_LIMIT = 10;
export async function suggestStoresSafe(q: string): Promise<StoreHit[]> {
  return (await rpc<HitRow>('store_suggest', { p_q: escapeLike(q) })).map(toHit);
}

// ร้านยอด GIV สูงสุดในช่วง [from, to) ของบริษัทที่เลือก
//   store_top ไม่มีตัวกรองบริษัท → เลือกบริษัทเดียวก็ขอมาเยอะขึ้นแล้วกรองที่นี่ (ขอ 14 กับ 150 ร้านใช้เวลาพอ ๆ กัน)
export type TopStore = StoreHit & { giv: number };
export function getTopStoresFor(from: string, to: string, companies: string[], take = 8): Promise<TopStore[]> {
  const all = companies.length >= 3;
  return cached(`top2|${from}|${to}|${companies.join(',')}`, async () => {
    try {
      const rows = await rpc<HitRow & { giv: number }>('store_top', { p_from: from, p_to: to, p_limit: all ? 14 : 150 });
      return rows
        .filter((r) => !/CLAIM/i.test(r.cardcode) && companies.includes(r.company_code)) // ตัดบัญชีเคลม (ไม่ใช่ร้านค้าจริง)
        .slice(0, take)
        .map((r) => ({ ...toHit(r), giv: Number(r.giv) }));
    } catch (err) {
      if (err instanceof Error && /PGRST202|: 404 /.test(err.message)) return [];
      throw err;
    }
  });
}

// วันที่ซื้อล่าสุด (ใบกำกับขาย ไม่นับใบลดหนี้) ของรหัสร้านเหล่านี้ ทุกช่วงเวลาจนถึงวันที่ข้อมูลล่าสุด
//   null = ไม่เคยซื้อ · undefined = โหลดไม่ได้
export async function getStoreLastBuyAllTime(keys: string[], latestDate: string): Promise<string | null | undefined> {
  if (!keys.length) return null;
  try {
    const rows = await getStoreMonthly(keys, '2024-01-01', addDays(latestDate, 1));
    if (!rows) return undefined;
    return rows.map((r) => r.lastD).filter((d): d is string => !!d).sort().at(-1) ?? null;
  } catch {
    return undefined;
  }
}
