import { buscar, tiposDeBusca } from '@/lib/mac';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const p = Object.fromEntries(new URL(req.url).searchParams);
  return Response.json({ ...(await buscar({ q: String(p.q || '').slice(0, 120), tipo: p.tipo, minMB: p.min, dias: p.dias, dentro: p.dentro === '1', ordem: p.ordem })), tipos: tiposDeBusca });
}
