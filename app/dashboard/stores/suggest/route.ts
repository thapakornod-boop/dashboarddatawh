// คำแนะนำตอนพิมพ์ในช่องค้นหาร้าน: GET /dashboard/stores/suggest?q=...
//   % และ _ ในคำค้นเป็นตัวอักษรธรรมดา (escape ก่อนส่งเข้า ILIKE ใน storesApi)
import type { NextRequest } from 'next/server';
import { suggestStoresSafe } from '@/app/lib/storesApi';
import { currentEmployee } from '@/app/lib/session';

export async function GET(request: NextRequest) {
  if (!(await currentEmployee())) return Response.json({ error: 'unauthorized' }, { status: 401 });
  const q = (request.nextUrl.searchParams.get('q') ?? '').trim().slice(0, 60);
  if (q.length < 2) return Response.json([]);
  try {
    return Response.json(await suggestStoresSafe(q));
  } catch {
    return Response.json([], { status: 502 });
  }
}
