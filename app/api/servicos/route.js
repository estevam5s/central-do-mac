import { agirServico, logDoServico, servicos } from '@/lib/mac';
import { record } from '@/lib/audit';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const n = new URL(req.url).searchParams.get('log');
  if (!n) return Response.json({ itens: await servicos() });
  const l = await logDoServico(n);
  return l ? Response.json({ logs: l }) : Response.json({ error: 'nao-encontrado', detalhe: 'Serviço não encontrado.' }, { status: 404 });
}
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (b.confirmado !== true) return Response.json({ error: 'confirmacao', detalhe: 'Confirme antes.' }, { status: 400 });
  const r = await agirServico(String(b.acao), String(b.nome)); await record({ action: `servico:${b.acao}`, nome: b.nome, ok: !!r.ok });
  return r.erro ? Response.json({ error: 'servico', detalhe: r.erro }, { status: 400 }) : Response.json(r);
}
