import { run } from '@/lib/sh';
import { SAFE_COMMANDS } from '@/lib/commands';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON invalido.' }, { status: 400 }); }

  const entrada = SAFE_COMMANDS[body?.chave];
  if (!entrada) {
    return Response.json({ error: 'Comando fora da lista de leitura permitida.' }, { status: 403 });
  }

  const [bin, args] = entrada;
  const t0 = Date.now();
  const r = await run(bin, args, { timeout: 60000 });
  await record({ action: 'exec', chave: body.chave, cmd: `${bin} ${args.join(' ')}`, ms: Date.now() - t0 });

  return Response.json({
    chave: body.chave,
    cmd: `${bin} ${args.join(' ')}`,
    saida: r.stdout || r.stderr || '(sem saida)',
    ms: Date.now() - t0,
  });
}
