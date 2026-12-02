// ลำดับสาขาที่ใช้เรียงทุกตาราง (ไฟล์นี้ไม่มี 'use client' → ใช้ได้ทั้งฝั่ง server และ client)
export const BRANCH_ORDER = ['RSM', 'UTH', 'KKC', 'RCB', 'BON', 'PSL', 'PTT', 'SRT', 'HDY'];

export const rank = (b: string) => {
  const i = BRANCH_ORDER.indexOf(b);
  return i < 0 ? BRANCH_ORDER.length : i;
};
