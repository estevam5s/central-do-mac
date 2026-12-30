import { apps, controlar, controles } from '@/lib/mac';
import { record } from '@/lib/audit';
export const dynamic = 'force-dynamic';
export async function GET(req) { return Response.json(new URL(req.url).searchParams.get('apps') ? { itens: await apps() } : await controles()); }
export async function POST(req) {
  const b = await req.json().catch(() => ({})), r = await controlar(b);
  // o texto copiado ou falado pode ser particular: não vai para o histórico
  if (!['volume', 'mudo'].includes(b.acao)) await record({ action: `controle:${b.acao}`, ok: !!r.ok });
  return r.erro ? Response.json({ error: 'controle', detalhe: r.erro }, { status: 400 }) : Response.json(r);
}
