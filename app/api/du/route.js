import { run } from '@/lib/sh';
import { assertReadable, homedir } from '@/lib/safety';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const raw = new URL(req.url).searchParams.get('path') || homedir();
  const chk = assertReadable(raw);
  if (!chk.ok) return Response.json({ error: chk.reason }, { status: 400 });

  const started = Date.now();
  const r = await run('du', ['-k', '-x', '-d', '1', chk.path], { timeout: 300000 });
  if (!r.stdout.trim()) {
    return Response.json({ error: 'Nada legível nesse caminho (permissão ou caminho inexistente).' }, { status: 400 });
  }

  const rows = r.stdout.trim().split('\n').map((l) => {
    const [kb, ...rest] = l.split('\t');
    return { size: Number(kb) * 1024, path: rest.join('\t') };
  });

  const self = rows.find((x) => x.path === chk.path) || rows[rows.length - 1];
  const children = rows
    .filter((x) => x.path !== self.path)
    .sort((a, b) => b.size - a.size);

  const known = children.reduce((s, c) => s + c.size, 0);
  await record({ action: 'du', path: chk.path, ms: Date.now() - started });

  return Response.json({
    path: chk.path,
    total: self.size,
    outros: Math.max(0, self.size - known),
    children,
    parcial: r.stderr.includes('Permission denied'),
  });
}
