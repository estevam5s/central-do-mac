import fs from 'node:fs/promises';
import path from 'node:path';
import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';

export const dynamic = 'force-dynamic';
const HOME = homedir();

async function plist(appPath, chave) {
  const r = await run('plutil', ['-extract', chave, 'raw', '-o', '-', path.join(appPath, 'Contents', 'Info.plist')], { timeout: 8000 });
  const v = r.stdout.trim();
  return v && !v.startsWith('<') ? v : '';
}

export async function GET(req) {
  const url = new URL(req.url);
  const detalharDe = url.searchParams.get('restos');

  if (detalharDe) return restos(detalharDe);

  const dirs = ['/Applications', path.join(HOME, 'Applications'), '/Applications/Utilities'];
  const achados = [];
  for (const d of dirs) {
    let nomes = [];
    try { nomes = await fs.readdir(d); } catch { continue; }
    for (const n of nomes) {
      if (!n.endsWith('.app')) continue;
      achados.push({ nome: n.replace(/\.app$/, ''), path: path.join(d, n), local: d });
    }
  }

  const apps = await Promise.all(achados.map(async (a) => {
    const [du, bid, ver, st] = await Promise.all([
      run('du', ['-sk', '-x', a.path], { timeout: 60000 }),
      plist(a.path, 'CFBundleIdentifier'),
      plist(a.path, 'CFBundleShortVersionString'),
      fs.lstat(a.path).catch(() => null),
    ]);
    return {
      ...a,
      size: Number((du.stdout.split('\t')[0] || '0').trim()) * 1024,
      bundle: bid,
      versao: ver,
      instalado: st?.birthtimeMs || st?.mtimeMs || 0,
      sistema: a.path.startsWith('/System') || ['Safari', 'Mail', 'Fotos', 'Photos', 'Mensagens', 'Messages', 'FaceTime', 'Notas', 'Notes'].includes(a.nome),
    };
  }));

  apps.sort((a, b) => b.size - a.size);
  return Response.json({ apps, total: apps.reduce((s, a) => s + a.size, 0) });
}

async function restos(appPath) {
  const bundle = await plist(appPath, 'CFBundleIdentifier');
  const nome = path.basename(appPath).replace(/\.app$/, '');
  const chaves = [bundle, nome].filter(Boolean);

  const pastas = [
    `${HOME}/Library/Application Support`,
    `${HOME}/Library/Caches`,
    `${HOME}/Library/Preferences`,
    `${HOME}/Library/Containers`,
    `${HOME}/Library/Group Containers`,
    `${HOME}/Library/Logs`,
    `${HOME}/Library/Saved Application State`,
    `${HOME}/Library/HTTPStorages`,
    `${HOME}/Library/WebKit`,
    `${HOME}/Library/LaunchAgents`,
  ];

  const encontrados = [];
  for (const base of pastas) {
    let nomes = [];
    try { nomes = await fs.readdir(base); } catch { continue; }
    for (const n of nomes) {
      const bate = chaves.some((k) => k && n.toLowerCase().includes(k.toLowerCase()));
      if (!bate) continue;
      const full = path.join(base, n);
      const du = await run('du', ['-sk', '-x', full], { timeout: 60000 });
      encontrados.push({
        path: full,
        size: Number((du.stdout.split('\t')[0] || '0').trim()) * 1024,
        origem: base.replace(HOME, '~'),
      });
    }
  }

  const agentes = await run('launchctl', ['list'], { timeout: 10000 });
  const servicos = agentes.stdout.split('\n')
    .filter((l) => chaves.some((k) => k && l.toLowerCase().includes(k.toLowerCase())))
    .map((l) => l.trim().split(/\s+/).pop())
    .filter(Boolean);

  const du = await run('du', ['-sk', '-x', appPath], { timeout: 120000 });
  encontrados.sort((a, b) => b.size - a.size);

  return Response.json({
    app: { path: appPath, nome, bundle, size: Number((du.stdout.split('\t')[0] || '0').trim()) * 1024 },
    restos: encontrados,
    servicos,
    totalRestos: encontrados.reduce((s, r) => s + r.size, 0),
  });
}
