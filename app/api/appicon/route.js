import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { run } from '@/lib/sh';
import { assertReadable } from '@/lib/safety';

export const dynamic = 'force-dynamic';

const CACHE = path.join(os.homedir(), '.mac-control', 'icones');

/** Descobre o .icns declarado no Info.plist, com os palpites de sempre. */
async function acharIcns(appPath) {
  const recursos = path.join(appPath, 'Contents', 'Resources');
  const r = await run('plutil', ['-extract', 'CFBundleIconFile', 'raw', '-o', '-', path.join(appPath, 'Contents', 'Info.plist')], { timeout: 6000 });
  let nome = r.stdout.trim();
  if (nome && !nome.startsWith('<')) {
    if (!nome.endsWith('.icns')) nome += '.icns';
    const p = path.join(recursos, nome);
    try { await fs.access(p); return p; } catch { /* segue */ }
  }
  // fallback: o primeiro .icns que existir na pasta de recursos
  try {
    const itens = await fs.readdir(recursos);
    const icns = itens.find((i) => i.toLowerCase().endsWith('.icns'));
    if (icns) return path.join(recursos, icns);
  } catch { /* sem recursos */ }
  return null;
}

export async function GET(req) {
  const bruto = new URL(req.url).searchParams.get('app');
  const chk = assertReadable(bruto || '');
  if (!chk.ok || !chk.path.endsWith('.app')) {
    return new Response('caminho invalido', { status: 400 });
  }

  const chave = crypto.createHash('sha1').update(chk.path).digest('hex').slice(0, 16);
  const destino = path.join(CACHE, `${chave}.png`);

  const enviar = async () => {
    const dados = await fs.readFile(destino);
    return new Response(dados, {
      headers: {
        'content-type': 'image/png',
        'cache-control': 'public, max-age=86400',
        'access-control-allow-origin': req.headers.get('origin') || '*',
      },
    });
  };

  try { await fs.access(destino); return await enviar(); } catch { /* gera */ }

  const icns = await acharIcns(chk.path);
  if (!icns) return new Response('sem icone', { status: 404 });

  await fs.mkdir(CACHE, { recursive: true });
  const conv = await run('sips', ['-s', 'format', 'png', '-z', '128', '128', icns, '--out', destino], { timeout: 15000 });
  try { await fs.access(destino); } catch {
    return new Response(`falha ao converter: ${conv.stderr.slice(0, 120)}`, { status: 500 });
  }
  return await enviar();
}
