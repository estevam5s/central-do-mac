import { run } from '@/lib/sh';
import { assertReadable, homedir } from '@/lib/safety';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const u = new URL(req.url);
  const chk = assertReadable(u.searchParams.get('path') || homedir());
  if (!chk.ok) return Response.json({ error: chk.reason }, { status: 400 });

  const minMB = Math.max(1, Math.min(5000, Number(u.searchParams.get('min')) || 100));
  const ocultos = u.searchParams.get('ocultos') === '1';
  const limite = Math.min(400, Number(u.searchParams.get('limite')) || 120);

  const args = [chk.path, '-type', 'f', '-size', `+${minMB}M`];
  if (!ocultos) args.push('-not', '-path', '*/.*');
  args.push('-print0');

  const t0 = Date.now();
  const r = await run('find', args, { timeout: 300000 });
  const caminhos = r.stdout.split('\0').filter(Boolean);

  // mede em lotes para nao estourar a linha de comando
  const itens = [];
  for (let i = 0; i < caminhos.length; i += 200) {
    const lote = caminhos.slice(i, i + 200);
    const d = await run('du', ['-k', ...lote], { timeout: 60000 });
    for (const l of d.stdout.split('\n')) {
      const [kb, ...resto] = l.split('\t');
      const p = resto.join('\t');
      if (!p) continue;
      itens.push({ path: p, size: Number(kb) * 1024, oculto: p.split('/').some((s) => s.startsWith('.')) });
    }
  }
  itens.sort((a, b) => b.size - a.size);

  await record({ action: 'grandes', path: chk.path, minMB, encontrados: itens.length, ms: Date.now() - t0 });
  return Response.json({
    path: chk.path, minMB, ocultos,
    total: itens.reduce((s, i) => s + i.size, 0),
    encontrados: itens.length,
    itens: itens.slice(0, limite),
  });
}
