// ประเภทเซลล์: Credit / Van / Presale / อื่น ๆ — ใช้แยก Scorecard (วันทำงาน, Avg.Call/Day, Line/Bill) และหน้าร้านเครดิต
//   1. คอลัมน์ Channel ในชีต BEST (ถ้ามี): Credit, MAS, MS → Credit · Van → Van · Presale, PS → Presale (ไม่สนตัวพิมพ์ / ช่องว่าง)
//   2. ไม่มีในชีต → ดูจากรหัสเซลล์
//        SDO     : ตัวอักษรกลางรหัส MS / ASM / DSM / MAS → Credit · PS / DSP / AD → Presale (เช่น 700MS03, 708PS07)
//        PDC / DC: มี CR หรือลงท้าย C + ตัวเลข → Credit · มี VN หรือลงท้าย V / O + ตัวเลข → Van · มี PS → Presale
//   รหัสของ PDC / DC ไม่มีรูปแบบตายตัว (เช่น PSLC01 = Credit, PSLO01 = Van) จึงยึดชีตก่อนเสมอ
export type SellerType = 'CREDIT' | 'VAN' | 'PRESALE' | 'OTHER';

export const SELLER_TYPES: SellerType[] = ['CREDIT', 'VAN', 'PRESALE', 'OTHER'];
export const SELLER_TYPE_LABEL: Record<SellerType, string> = { CREDIT: 'Credit', VAN: 'Van', PRESALE: 'Presale', OTHER: 'อื่น ๆ' };

// คีย์ของ Channel สำหรับเทียบ: ตัดช่องว่าง / ขีด / ตัวพิมพ์ — "Pre-sale", " PS ", "presale" → "PRESALE" / "PS"
const channelKey = (channel: string | undefined) => (channel ?? '').replace(/[\s\-_.]+/g, '').toUpperCase();

function fromChannel(channel: string | undefined): SellerType | null {
  const c = channelKey(channel);
  if (!c) return null;
  if (c === 'CREDIT' || c === 'MAS' || c === 'MS') return 'CREDIT';
  if (c === 'VAN') return 'VAN';
  if (c === 'PRESALE' || c === 'PS') return 'PRESALE';
  return null;
}

// ชื่อ Channel แบบเดียวกันทั้งชีต (ก่อนจัดกลุ่ม / แถวรวมช่องทาง) — ชีตเขียนทั้ง "Presale" และ "PS"
//   PS / Presale / Pre-sale → "Presale" · MAS / MS → "MAS" · credit → "Credit" · van → "Van" · อื่น ๆ คงตามชีต (ตัดช่องว่างหัวท้าย)
export function normalizeChannel(channel: string | undefined): string {
  const raw = (channel ?? '').replace(/\s+/g, ' ').trim();
  const c = channelKey(raw);
  if (!c) return '';
  if (c === 'PRESALE' || c === 'PS') return 'Presale';
  if (c === 'MAS' || c === 'MS') return 'MAS';
  if (c === 'CREDIT') return 'Credit';
  if (c === 'VAN') return 'Van';
  return raw;
}

function fromCode(company: string, seller: string): SellerType {
  const s = seller.toUpperCase();
  if (company === 'SDO') {
    const mid = /^\d+([A-Z]+)\d*$/.exec(s)?.[1] ?? '';
    if (['MS', 'ASM', 'DSM', 'MAS'].includes(mid)) return 'CREDIT';
    if (['PS', 'DSP', 'AD'].includes(mid)) return 'PRESALE';
    return 'OTHER';
  }
  if (/CR\d|C\d+$/.test(s)) return 'CREDIT';
  if (/VN|[VO]\d+$/.test(s)) return 'VAN';
  if (/PS\d/.test(s)) return 'PRESALE';
  return 'OTHER';
}

// channels = รหัสเซลล์ → Channel จากชีต
export function sellerTypeOf(company: string, seller: string, channels: Record<string, string>): SellerType {
  return fromChannel(channels[seller]) ?? fromCode(company, seller);
}
