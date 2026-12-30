import { agirDocker, docker } from '@/lib/mac';
import { record } from '@/lib/audit';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(await docker()); }
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (b.confirmado !== true) return Response.json({ error: 'confirmacao', detalhe: 'Confirme antes.' }, { status: 400 });
  const r = await agirDocker(String(b.acao), String(b.id)); await record({ action: `docker:${b.acao}`, id: b.id, ok: !!r.ok });
  return r.erro ? Response.json({ error: 'docker', detalhe: r.erro }, { status: 400 }) : Response.json(r);
}
