import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { run } from '@/lib/sh';
import { config, sshArgs, remoto } from '@/lib/vps';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const HOME = os.homedir();

const CAMINHOS = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', '/bin', `${HOME}/.local/bin`, `${HOME}/.cargo/bin`, '/opt/anaconda3/bin'];

async function bin(nome) {
  for (const d of CAMINHOS) {
    const r = await run('test', ['-x', `${d}/${nome}`], { timeout: 3000 });
    if (r.code === 0) return `${d}/${nome}`;
  }
  const nvm = await run('sh', ['-c', `ls -d ${HOME}/.nvm/versions/node/*/bin/${nome} 2>/dev/null | tail -1`], { timeout: 4000 });
  return nvm.stdout.trim() || null;
}

async function listar(nome, args, transformar) {
  const b = await bin(nome);
  if (!b) return null;
  const r = await run(b, args, { timeout: 60000 });
  if (!r.stdout.trim()) return [];
  return transformar(r.stdout);
}

export async function GET(req) {
  const secao = new URL(req.url).searchParams.get('secao');

  const coletas = {
    // --- gerenciadores ---
    brewFormulas: () => listar('brew', ['leaves', '-r'], (s) => s.trim().split('\n').filter(Boolean)),
    brewCasks: () => listar('brew', ['list', '--cask'], (s) => s.trim().split(/\s+/).filter(Boolean)),
    brewTaps: () => listar('brew', ['tap'], (s) => s.trim().split('\n').filter(Boolean)),
    npmGlobais: async () => {
      const b = await bin('npm');
      if (!b) return null;
      const r = await run(b, ['ls', '-g', '--depth=0', '--json'], { timeout: 60000 });
      try {
        const j = JSON.parse(r.stdout);
        return Object.entries(j.dependencies || {})
          .filter(([n]) => n !== 'npm' && n !== 'corepack')
          .map(([n, v]) => `${n}@${v.version || 'latest'}`);
      } catch { return []; }
    },
    pipPacotes: () => listar('pip3', ['list', '--format=freeze', '--user'], (s) => s.trim().split('\n').filter((l) => l && !l.startsWith('-'))),
    cargoBins: () => listar('cargo', ['install', '--list'], (s) => s.trim().split('\n').filter((l) => !l.startsWith(' ')).map((l) => l.split(' ')[0])),
    gems: () => listar('gem', ['list', '--no-versions'], (s) => s.trim().split('\n').filter((l) => l && !l.startsWith('***'))),
    nodeVersoes: async () => {
      try { return (await fs.readdir(`${HOME}/.nvm/versions/node`)).sort(); } catch { return null; }
    },
    vscodeExt: async () => {
      const b = await bin('code');
      if (b) return listar('code', ['--list-extensions'], (s) => s.trim().split('\n').filter(Boolean));
      try {
        return (await fs.readdir(`${HOME}/.vscode/extensions`))
          .filter((n) => !n.startsWith('.'))
          .map((n) => n.replace(/-\d+\.\d+\.\d+.*$/, ''));
      } catch { return null; }
    },

    // --- aplicativos ---
    apps: async () => {
      const saida = [];
      for (const d of ['/Applications', `${HOME}/Applications`, '/Applications/Utilities']) {
        let itens = [];
        try { itens = await fs.readdir(d); } catch { continue; }
        for (const n of itens) {
          if (!n.endsWith('.app')) continue;
          const p = path.join(d, n);
          const bid = await run('plutil', ['-extract', 'CFBundleIdentifier', 'raw', '-o', '-', path.join(p, 'Contents/Info.plist')], { timeout: 5000 });
          saida.push({
            nome: n.replace(/\.app$/, ''), path: p,
            bundle: bid.stdout.trim().startsWith('<') ? '' : bid.stdout.trim(),
          });
        }
      }
      return saida.sort((a, b) => a.nome.localeCompare(b.nome));
    },

    // --- configuracoes pessoais ---
    dotfiles: async () => {
      const alvos = ['.zshrc', '.zprofile', '.bashrc', '.bash_profile', '.gitconfig', '.gitignore_global',
        '.ssh/config', '.npmrc', '.editorconfig', '.vimrc', '.tmux.conf', '.curlrc', '.aliases', '.functions'];
      const achados = [];
      for (const a of alvos) {
        try {
          const st = await fs.stat(path.join(HOME, a));
          achados.push({ nome: a, path: path.join(HOME, a), tamanho: st.size, mtime: st.mtimeMs });
        } catch { /* nao existe */ }
      }
      return achados;
    },
    fontes: async () => {
      try { return (await fs.readdir(`${HOME}/Library/Fonts`)).filter((n) => !n.startsWith('.')); } catch { return []; }
    },
    ajustes: async () => {
      const chaves = [
        ['com.apple.dock', 'autohide'], ['com.apple.dock', 'tilesize'],
        ['com.apple.finder', 'AppleShowAllFiles'], ['com.apple.finder', 'ShowPathbar'],
        ['NSGlobalDomain', 'AppleInterfaceStyle'], ['NSGlobalDomain', 'KeyRepeat'],
        ['NSGlobalDomain', 'InitialKeyRepeat'], ['NSGlobalDomain', 'AppleShowAllExtensions'],
        ['com.apple.screencapture', 'location'], ['com.apple.screencapture', 'type'],
      ];
      const saida = [];
      for (const [dom, chave] of chaves) {
        const r = await run('defaults', ['read', dom, chave], { timeout: 5000 });
        if (r.code === 0 && r.stdout.trim()) saida.push({ dominio: dom, chave, valor: r.stdout.trim() });
      }
      return saida;
    },

    // --- configuracoes de verdade ---
    versoes: async () => {
      const alvos = [
        ['node', ['-v']], ['npm', ['-v']], ['pnpm', ['-v']], ['bun', ['-v']], ['yarn', ['-v']],
        ['python3', ['--version']], ['pip3', ['--version']], ['uv', ['--version']],
        ['ruby', ['-v']], ['go', ['version']], ['rustc', ['--version']], ['cargo', ['--version']],
        ['java', ['-version']], ['php', ['-v']], ['deno', ['--version']],
        ['git', ['--version']], ['brew', ['--version']], ['docker', ['--version']],
        ['psql', ['--version']], ['redis-cli', ['--version']], ['sqlite3', ['--version']],
        ['swift', ['--version']], ['xcodebuild', ['-version']], ['make', ['--version']],
        ['cmake', ['--version']], ['ffmpeg', ['-version']], ['gh', ['--version']],
      ];
      const saida = [];
      for (const [n, a] of alvos) {
        const b = await bin(n);
        if (!b) continue;
        const r = await run(b, a, { timeout: 10000 });
        const txt = (r.stdout || r.stderr).trim().split('\n')[0];
        saida.push({ nome: n, caminho: b, versao: txt.slice(0, 70) });
      }
      return saida;
    },
    gitConfig: async () => {
      const b = await bin('git');
      if (!b) return null;
      const r = await run(b, ['config', '--global', '--list'], { timeout: 10000 });
      return r.stdout.trim().split('\n').filter(Boolean).map((l) => {
        const i = l.indexOf('=');
        const chave = l.slice(0, i);
        let valor = l.slice(i + 1);
        if (/token|password|secret/i.test(chave)) valor = '••••••';
        return { chave, valor };
      });
    },
    vscodeConfig: async () => {
      const base = `${HOME}/Library/Application Support/Code/User`;
      const saida = {};
      for (const [nome, arq] of [['settings', 'settings.json'], ['keybindings', 'keybindings.json']]) {
        try {
          const txt = await fs.readFile(path.join(base, arq), 'utf8');
          saida[nome] = { tamanho: txt.length, linhas: txt.split('\n').length, conteudo: txt.slice(0, 6000) };
        } catch { /* nao existe */ }
      }
      try {
        const s2 = await fs.readdir(path.join(base, 'snippets'));
        saida.snippets = s2;
      } catch { /* sem snippets */ }
      return Object.keys(saida).length ? saida : null;
    },
    shell: async () => {
      const r = await run('dscl', ['.', '-read', `/Users/${os.userInfo().username}`, 'UserShell'], { timeout: 8000 });
      const atual = r.stdout.split(':').pop()?.trim() || process.env.SHELL;
      let plugins = null;
      try {
        const zshrc = await fs.readFile(`${HOME}/.zshrc`, 'utf8');
        plugins = {
          ohmyzsh: zshrc.includes('oh-my-zsh'),
          tema: zshrc.match(/ZSH_THEME="?([^"\n]+)"?/)?.[1] || null,
          plugins: zshrc.match(/^plugins=\(([^)]*)\)/m)?.[1]?.trim().split(/\s+/) || [],
          paths: [...zshrc.matchAll(/export PATH="?([^"\n]+)"?/g)].map((m) => m[1]).slice(0, 12),
          aliases: [...zshrc.matchAll(/^alias\s+(\S+)=/gm)].map((m) => m[1]).slice(0, 40),
          linhas: zshrc.split('\n').length,
        };
      } catch { /* sem zshrc */ }
      return { shell: atual, config: plugins };
    },
    homebrewInfo: async () => {
      const b = await bin('brew');
      if (!b) return null;
      const [prefix, cfg, servicos] = await Promise.all([
        run(b, ['--prefix'], { timeout: 15000 }),
        run(b, ['config'], { timeout: 25000 }),
        run(b, ['services', 'list'], { timeout: 25000 }),
      ]);
      const conf = {};
      for (const l of cfg.stdout.split('\n')) {
        const i = l.indexOf(':');
        if (i > 0) conf[l.slice(0, i).trim()] = l.slice(i + 1).trim();
      }
      return {
        prefix: prefix.stdout.trim(),
        config: conf,
        servicos: servicos.stdout.trim().split('\n').slice(1).filter(Boolean).map((l) => {
          const c = l.trim().split(/\s+/);
          return { nome: c[0], estado: c[1], usuario: c[2] || null };
        }),
      };
    },
    ajustesCompletos: async () => {
      const dominios = [
        'com.apple.dock', 'com.apple.finder', 'com.apple.screencapture',
        'com.apple.Safari', 'com.apple.terminal', 'com.apple.menuextra.clock',
        'com.apple.AppleMultitouchTrackpad', 'com.apple.universalaccess',
      ];
      const saida = [];
      for (const dom of dominios) {
        const r = await run('defaults', ['read', dom], { timeout: 10000 });
        if (r.code !== 0 || !r.stdout.trim()) continue;
        const pares = [...r.stdout.matchAll(/^\s{4}(\w[\w.-]*)\s*=\s*(.+?);?$/gm)]
          .map((m) => ({ chave: m[1], valor: m[2].trim().slice(0, 80) }))
          .filter((x) => !/token|password|secret|key$/i.test(x.chave))
          .slice(0, 25);
        if (pares.length) saida.push({ dominio: dom, pares });
      }
      return saida;
    },
    globalNpmConfig: async () => {
      const b = await bin('npm');
      if (!b) return null;
      const r = await run(b, ['config', 'list'], { timeout: 20000 });
      return r.stdout.split('\n')
        .filter((l) => l.includes('=') && !/token|_auth|password/i.test(l))
        .map((l) => l.trim()).slice(0, 25);
    },

    // --- o que vale a pena guardar ---
    pastas: async () => {
      const alvos = ['Documents', 'Desktop', 'Downloads', 'Pictures', 'Movies', 'Music', 'Developer', 'Projects'];
      const saida = [];
      for (const a of alvos) {
        const p = path.join(HOME, a);
        try {
          await fs.access(p);
          const du = await run('du', ['-sk', '-x', p], { timeout: 180000 });
          saida.push({ nome: a, path: p, tamanho: Number(du.stdout.split('\t')[0] || 0) * 1024 });
        } catch { /* nao existe */ }
      }
      return saida.sort((a, b) => b.tamanho - a.tamanho);
    },
  };

  if (secao && coletas[secao]) {
    return Response.json({ [secao]: await coletas[secao]() });
  }

  const chaves = Object.keys(coletas);
  const resultados = await Promise.all(chaves.map(async (k) => {
    try { return [k, await coletas[k]()]; } catch { return [k, null]; }
  }));

  const inventario = Object.fromEntries(resultados);
  return Response.json({
    maquina: {
      host: os.hostname().replace(/\.local$/, ''), usuario: os.userInfo().username,
      macos: os.release(), arch: os.arch(), cpus: os.cpus().length, memoria: os.totalmem(),
      gerado: new Date().toISOString(),
    },
    inventario,
    contagens: Object.fromEntries(Object.entries(inventario).map(([k, v]) => [k, Array.isArray(v) ? v.length : v ? 1 : 0])),
  });
}


/** Guarda o script e o inventario na VPS, junto dos backups. */
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ ok: false, erro: 'JSON inválido.' }, { status: 400 }); }
  const { script, inventario, maquina } = body;
  if (typeof script !== 'string' || script.length < 20) {
    return Response.json({ ok: false, erro: 'Script vazio.' }, { status: 400 });
  }

  const cfg = await config();
  if (!cfg) return Response.json({ ok: false, erro: 'VPS não configurada.' }, { status: 400 });

  const nome = os.hostname().replace(/\.local$/, '');
  const carimbo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const pasta = `/backups/${nome}/posinstall-${carimbo}`;

  const mk = await remoto(cfg, `mkdir -p '${pasta}' && echo ok`, 30000);
  if (!mk.ok) return Response.json({ ok: false, erro: `Não consegui criar ${pasta}: ${mk.motivo}` }, { status: 502 });

  // envia por stdin do ssh: nada toca o disco local
  const enviar = async (conteudo, arquivo) => {
    const r = await new Promise((res) => {
      const { spawn } = require('node:child_process');
      const p = spawn('ssh', [...sshArgs(cfg), `cat > '${pasta}/${arquivo}'`], { stdio: ['pipe', 'pipe', 'pipe'] });
      let err = '';
      p.stderr.on('data', (c) => { err += c; });
      p.on('close', (code) => res({ code, err }));
      p.stdin.write(conteudo);
      p.stdin.end();
    });
    return r.code === 0;
  };

  const okScript = await enviar(script, 'posinstall.sh');
  const okInv = await enviar(JSON.stringify({ maquina, inventario, gerado: new Date().toISOString() }, null, 2), 'inventario.json');
  if (!okScript) return Response.json({ ok: false, erro: 'Falha ao enviar o script.' }, { status: 502 });

  await remoto(cfg, `chmod +x '${pasta}/posinstall.sh'`, 15000);
  await record({ action: 'vps:posinstall', destino: pasta, tamanho: script.length });

  return Response.json({ ok: true, destino: pasta, inventarioEnviado: okInv });
}
