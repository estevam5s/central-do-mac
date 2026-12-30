import fs from 'node:fs/promises';
import path from 'node:path';
import { run } from '@/lib/sh';
import { assertDeletable, homedir } from '@/lib/safety';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const TRASH = path.join(homedir(), '.Trash');

async function paraLixeira(alvo) {
  await fs.mkdir(TRASH, { recursive: true });
  const base = path.basename(alvo);
  let destino = path.join(TRASH, base);
  let n = 1;
  while (true) {
    try { await fs.lstat(destino); } catch { break; }
    const ext = path.extname(base);
    const nome = ext ? base.slice(0, -ext.length) : base;
    destino = path.join(TRASH, `${nome} (${n})${ext}`);
    n++;
  }
  try {
    await fs.rename(alvo, destino);
  } catch (e) {
    if (e.code !== 'EXDEV') throw e;
    const r = await run('/bin/mv', [alvo, destino], { timeout: 600000 });
    if (r.code !== 0) throw new Error(r.stderr.trim() || 'mv falhou');
  }
  return destino;
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON inválido.' }, { status: 400 }); }

  const { paths = [], mode = 'trash', dryRun = true, motivo = '' } = body;
  if (!Array.isArray(paths) || paths.length === 0) {
    return Response.json({ error: 'Nenhum caminho informado.' }, { status: 400 });
  }
  if (paths.length > 5000) {
    return Response.json({ error: 'Lote grande demais (limite 5000).' }, { status: 400 });
  }
  if (!['trash', 'permanent'].includes(mode)) {
    return Response.json({ error: 'Modo inválido.' }, { status: 400 });
  }

  const resultados = [];
  let liberado = 0;

  for (const raw of paths) {
    const chk = await assertDeletable(raw);
    if (!chk.ok) {
      resultados.push({ path: raw, status: 'bloqueado', detalhe: chk.reason });
      continue;
    }

    const du = await run('du', ['-sk', '-x', chk.path], { timeout: 120000 });
    const size = Number((du.stdout.split('\t')[0] || '0').trim()) * 1024;

    if (dryRun) {
      resultados.push({
        path: chk.path, status: 'simulado', size,
        detalhe: chk.sensitive ? 'Contêm indício de dado sensível (git, credencial, .env). Revise.' : '',
        sensitive: chk.sensitive, isDir: chk.isDir,
      });
      liberado += size;
      continue;
    }

    try {
      if (mode === 'trash') {
        const destino = await paraLixeira(chk.path);
        resultados.push({ path: chk.path, status: 'na lixeira', size, destino });
      } else {
        await fs.rm(chk.path, { recursive: true, force: true, maxRetries: 2 });
        resultados.push({ path: chk.path, status: 'removido', size });
      }
      liberado += size;
    } catch (e) {
      resultados.push({ path: chk.path, status: 'erro', detalhe: e.code || e.message, size: 0 });
    }
  }

  await record({
    action: dryRun ? 'delete:simulacao' : `delete:${mode}`,
    motivo,
    quantidade: paths.length,
    liberado,
    ok: resultados.filter((r) => ['removido', 'na lixeira'].includes(r.status)).length,
    bloqueados: resultados.filter((r) => r.status === 'bloqueado').map((r) => r.path).slice(0, 20),
    alvos: resultados.map((r) => r.path).slice(0, 200),
  });

  return Response.json({ dryRun, mode, liberado, resultados });
}
