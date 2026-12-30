import { errosAgora, falhas } from '@/lib/mac';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const m = Number(new URL(req.url).searchParams.get('min'));
  return Response.json(m ? await errosAgora(Math.max(1, Math.min(15, m))) : await falhas());
}
