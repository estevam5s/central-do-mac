import fs from 'node:fs/promises';
import path from 'node:path';
import { assertReadable, homedir } from '@/lib/safety';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const raw = new URL(req.url).searchParams.get('path') || homedir();
  const chk = assertReadable(raw);
  if (!chk.ok) return Response.json({ error: chk.reason }, { status: 400 });

  let names;
  try {
    names = await fs.readdir(chk.path);
  } catch (e) {
    return Response.json({ error: `Nao consegui ler: ${e.code || e.message}` }, { status: 400 });
  }

  const entries = await Promise.all(names.map(async (name) => {
    const full = path.join(chk.path, name);
    try {
      const st = await fs.lstat(full);
      return {
        name, path: full,
        dir: st.isDirectory(),
        link: st.isSymbolicLink(),
        size: st.isDirectory() ? null : st.size,
        mtime: st.mtimeMs,
        hidden: name.startsWith('.'),
      };
    } catch {
      return { name, path: full, dir: false, link: false, size: null, mtime: 0, hidden: name.startsWith('.'), erro: true };
    }
  }));

  entries.sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, 'pt-BR'));
  return Response.json({ path: chk.path, parent: path.dirname(chk.path), entries });
}
