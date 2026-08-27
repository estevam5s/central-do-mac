import fs from 'node:fs/promises';
import path from 'node:path';
import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';

export const dynamic = 'force-dynamic';
const HOME = homedir();

const PASTAS = [
  { dir: `${HOME}/Library/LaunchAgents`, escopo: 'seu usuario', pode: true },
  { dir: '/Library/LaunchAgents', escopo: 'todos os usuarios', pode: false },
  { dir: '/Library/LaunchDaemons', escopo: 'sistema (root)', pode: false },
];

export async function GET() {
  const plists = [];
  for (const { dir, escopo, pode } of PASTAS) {
    let itens = [];
    try { itens = await fs.readdir(dir); } catch { continue; }
    for (const n of itens) {
      if (!n.endsWith('.plist')) continue;
      const full = path.join(dir, n);
      const [prog, args, roda, st] = await Promise.all([
        run('plutil', ['-extract', 'Program', 'raw', '-o', '-', full], { timeout: 5000 }),
        run('plutil', ['-extract', 'ProgramArguments.0', 'raw', '-o', '-', full], { timeout: 5000 }),
        run('plutil', ['-extract', 'RunAtLoad', 'raw', '-o', '-', full], { timeout: 5000 }),
        fs.stat(full).catch(() => null),
      ]);
      const alvo = (prog.stdout.trim().startsWith('<') ? '' : prog.stdout.trim())
        || (args.stdout.trim().startsWith('<') ? '' : args.stdout.trim());
      plists.push({
        label: n.replace(/\.plist$/, ''),
        path: full, escopo, gerenciavel: pode,
        alvo, noLogin: roda.stdout.trim() === 'true',
        tamanho: st?.size || 0, mtime: st?.mtimeMs || 0,
        apple: n.startsWith('com.apple.'),
      });
    }
  }

  const [carregados, login] = await Promise.all([
    run('launchctl', ['list'], { timeout: 10000 }),
    run('osascript', ['-e', 'tell application "System Events" to get the name of every login item'], { timeout: 10000 }),
  ]);

  const ativos = new Map();
  for (const l of carregados.stdout.trim().split('\n').slice(1)) {
    const c = l.trim().split(/\s+/);
    const label = c.slice(2).join(' ');
    if (label) ativos.set(label, { pid: c[0] === '-' ? null : Number(c[0]), status: c[1] });
  }

  const lista = plists.map((p) => ({ ...p, ...(ativos.get(p.label) || {}), carregado: ativos.has(p.label) }))
    .sort((a, b) => (a.apple - b.apple) || a.label.localeCompare(b.label));

  return Response.json({
    plists: lista,
    naoApple: lista.filter((p) => !p.apple).length,
    loginItems: login.stdout.trim() ? login.stdout.trim().split(', ') : [],
    orfaos: lista.filter((p) => !p.apple && [...ativos.keys()].includes(p.label) === false).length,
  });
}
