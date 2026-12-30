import { spawn } from 'node:child_process';
import os from 'node:os';
import { run } from '@/lib/sh';
import { criar, ler, listar, atualizarSync } from '@/lib/tarefas';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const HOME = os.homedir();

/**
 * Catalogo do que dá para instalar. Cada gerenciador declara como instalar,
 * e o nome do pacote vai como ARGUMENTO, nunca concatenado num shell.
 */
export const GERENCIADORES = {
  brew:      { bin: 'brew',  args: (p) => ['install', ...p],            rotulo: 'Homebrew',    verifica: ['brew', ['--version']] },
  brewCask:  { bin: 'brew',  args: (p) => ['install', '--cask', ...p],  rotulo: 'Homebrew (app)', verifica: ['brew', ['--version']] },
  npm:       { bin: 'npm',   args: (p) => ['install', '-g', ...p],      rotulo: 'npm global',  verifica: ['npm', ['-v']] },
  pip:       { bin: 'pip3',  args: (p) => ['install', '--user', ...p],  rotulo: 'pip',         verifica: ['pip3', ['--version']] },
  cargo:     { bin: 'cargo', args: (p) => ['install', ...p],            rotulo: 'cargo',       verifica: ['cargo', ['--version']] },
  gem:       { bin: 'gem',   args: (p) => ['install', ...p],            rotulo: 'gem',         verifica: ['gem', ['-v']] },
  code:      { bin: 'code',  args: (p) => p.flatMap((x) => ['--install-extension', x]), rotulo: 'VS Code', verifica: ['code', ['--version']] },
};

/** Sugestoes por assunto, com o que cada coisa faz. */
export const CATALOGO = [
  { grupo: 'Essenciais de linha de comando', itens: [
    { nome: 'git', ger: 'brew', desc: 'Controle de versão.' },
    { nome: 'gh', ger: 'brew', desc: 'CLI do GitHub: PRs, issues, releases.' },
    { nome: 'jq', ger: 'brew', desc: 'Processa JSON no terminal.' },
    { nome: 'ripgrep', ger: 'brew', desc: 'Busca em arquivos, muito mais rápida que grep.' },
    { nome: 'fd', ger: 'brew', desc: 'Alternativa ao find, com sintaxe humana.' },
    { nome: 'bat', ger: 'brew', desc: 'cat com cores e numeração.' },
    { nome: 'eza', ger: 'brew', desc: 'ls moderno, com ícones e git.' },
    { nome: 'fzf', ger: 'brew', desc: 'Busca interativa em qualquer lista.' },
    { nome: 'tree', ger: 'brew', desc: 'Mostra a árvore de pastas.' },
    { nome: 'wget', ger: 'brew', desc: 'Baixa arquivos por HTTP.' },
    { nome: 'htop', ger: 'brew', desc: 'Monitor de processos no terminal.' },
    { nome: 'tmux', ger: 'brew', desc: 'Multiplexador de terminal.' },
  ]},
  { grupo: 'Runtimes e gerenciadores', itens: [
    { nome: 'node', ger: 'brew', desc: 'Node.js. Se você usa nvm, prefira o nvm.' },
    { nome: 'pnpm', ger: 'brew', desc: 'Gerenciador de pacotes rápido e econômico em disco.' },
    { nome: 'bun', ger: 'brew', desc: 'Runtime e gerenciador tudo em um.' },
    { nome: 'deno', ger: 'brew', desc: 'Runtime JS/TS seguro por padrão.' },
    { nome: 'python@3.13', ger: 'brew', desc: 'Python recente.' },
    { nome: 'uv', ger: 'brew', desc: 'Gerenciador Python muito rápido.' },
    { nome: 'go', ger: 'brew', desc: 'Linguagem Go.' },
    { nome: 'rust', ger: 'brew', desc: 'Toolchain Rust.' },
  ]},
  { grupo: 'Containers e banco', itens: [
    { nome: 'docker', ger: 'brewCask', desc: 'Docker Desktop, com interface.' },
    { nome: 'colima', ger: 'brew', desc: 'Containers sem o Docker Desktop, mais leve.' },
    { nome: 'lazydocker', ger: 'brew', desc: 'Interface de terminal para o Docker.' },
    { nome: 'postgresql@16', ger: 'brew', desc: 'Banco PostgreSQL.' },
    { nome: 'redis', ger: 'brew', desc: 'Cache e fila em memória.' },
    { nome: 'sqlite', ger: 'brew', desc: 'Banco em arquivo único.' },
  ]},
  { grupo: 'Bibliotecas Node globais', itens: [
    { nome: 'vercel', ger: 'npm', desc: 'CLI da Vercel: deploy e logs.' },
    { nome: 'pm2', ger: 'npm', desc: 'Mantém processos Node rodando.' },
    { nome: 'serve', ger: 'npm', desc: 'Servidor estático numa linha.' },
    { nome: 'typescript', ger: 'npm', desc: 'Compilador TypeScript.' },
    { nome: 'eslint', ger: 'npm', desc: 'Análise estática de JS/TS.' },
    { nome: 'prettier', ger: 'npm', desc: 'Formatador de código.' },
    { nome: 'nodemon', ger: 'npm', desc: 'Reinicia o app ao salvar.' },
    { nome: 'npm-check-updates', ger: 'npm', desc: 'Atualiza as versões do package.json.' },
  ]},
  { grupo: 'Python', itens: [
    { nome: 'requests', ger: 'pip', desc: 'Cliente HTTP.' },
    { nome: 'rich', ger: 'pip', desc: 'Saída bonita no terminal.' },
    { nome: 'httpie', ger: 'pip', desc: 'curl com cara de gente.' },
    { nome: 'ruff', ger: 'pip', desc: 'Linter e formatador rapidíssimo.' },
    { nome: 'ipython', ger: 'pip', desc: 'Shell Python melhorado.' },
  ]},
  { grupo: 'Rede e diagnóstico', itens: [
    { nome: 'nmap', ger: 'brew', desc: 'Varredura de portas e serviços.' },
    { nome: 'mtr', ger: 'brew', desc: 'traceroute e ping juntos.' },
    { nome: 'dog', ger: 'brew', desc: 'dig moderno para DNS.' },
    { nome: 'speedtest-cli', ger: 'brew', desc: 'Mede a velocidade da internet.' },
    { nome: 'ncdu', ger: 'brew', desc: 'Analisador de disco no terminal.' },
    { nome: 'duti', ger: 'brew', desc: 'Define o app padrão de cada tipo de arquivo.' },
  ]},
];

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const t = await ler(id);
    return t ? Response.json(t) : Response.json({ error: 'Tarefa não encontrada.' }, { status: 404 });
  }

  const caminhos = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', `${HOME}/.local/bin`, `${HOME}/.cargo/bin`, '/opt/anaconda3/bin'];
  const achar = async (b) => {
    for (const d of caminhos) {
      if ((await run('test', ['-x', `${d}/${b}`], { timeout: 3000 })).code === 0) return `${d}/${b}`;
    }
    const nvm = await run('sh', ['-c', `ls -d ${HOME}/.nvm/versions/node/*/bin/${b} 2>/dev/null | tail -1`], { timeout: 4000 });
    return nvm.stdout.trim() || null;
  };

  const disp = {};
  for (const [k, g] of Object.entries(GERENCIADORES)) disp[k] = { rotulo: g.rotulo, bin: await achar(g.bin) };

  // o que ja está instalado, para nao oferecer de novo
  const brew = await run(disp.brew?.bin || 'brew', ['list', '--formula', '-1'], { timeout: 45000 });
  const casks = await run(disp.brew?.bin || 'brew', ['list', '--cask', '-1'], { timeout: 45000 });
  const instalados = new Set([
    ...brew.stdout.trim().split('\n').filter(Boolean),
    ...casks.stdout.trim().split('\n').filter(Boolean),
  ]);

  return Response.json({
    catalogo: CATALOGO.map((g) => ({
      ...g,
      itens: g.itens.map((i) => ({ ...i, instalado: instalados.has(i.nome.split('@')[0]) || instalados.has(i.nome) })),
    })),
    gerenciadores: disp,
    tarefas: await listar(10),
  });
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON inválido.' }, { status: 400 }); }
  const { gerenciador, pacotes = [] } = body;

  const g = GERENCIADORES[gerenciador];
  if (!g) return Response.json({ error: 'Gerenciador desconhecido.' }, { status: 400 });
  if (!Array.isArray(pacotes) || !pacotes.length) return Response.json({ error: 'Nenhum pacote.' }, { status: 400 });
  if (pacotes.length > 40) return Response.json({ error: 'Muitos pacotes de uma vez.' }, { status: 400 });

  // nome de pacote: so o que faz sentido, e vai como argumento separado
  const limpos = [];
  for (const p of pacotes) {
    if (typeof p !== 'string' || !/^[@a-zA-Z0-9][\w.@/+-]{0,80}$/.test(p)) {
      return Response.json({ error: `Nome de pacote inválido: ${p}` }, { status: 400 });
    }
    limpos.push(p);
  }

  const caminhos = ['/opt/homebrew/bin', '/usr/local/bin', '/usr/bin', `${HOME}/.local/bin`, `${HOME}/.cargo/bin`];
  let bin = null;
  for (const d of caminhos) {
    if ((await run('test', ['-x', `${d}/${g.bin}`], { timeout: 3000 })).code === 0) { bin = `${d}/${g.bin}`; break; }
  }
  if (!bin) {
    const nvm = await run('sh', ['-c', `ls -d ${HOME}/.nvm/versions/node/*/bin/${g.bin} 2>/dev/null | tail -1`], { timeout: 4000 });
    bin = nvm.stdout.trim() || null;
  }
  if (!bin) return Response.json({ error: `${g.rotulo} não está instalado nesta máquina.` }, { status: 400 });

  const args = g.args(limpos);
  const tarefa = await criar('instalacao', {
    gerenciador, rotulo: g.rotulo, pacotes: limpos,
    comando: `${g.bin} ${args.join(' ')}`,
  });

  const p = spawn(bin, args, {
    detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PATH: `${caminhos.join(':')}:${process.env.PATH || ''}`, HOMEBREW_NO_AUTO_UPDATE: '1', NONINTERACTIVE: '1' },
  });
  atualizarSync(tarefa.id, { estado: 'rodando', pid: p.pid });

  const consumir = (c) => {
    for (const l of c.toString().split('\n')) {
      const t = l.trim();
      if (t) atualizarSync(tarefa.id, { linha: t.slice(0, 180) });
    }
  };
  p.stdout.on('data', consumir);
  p.stderr.on('data', consumir);
  p.on('close', async (code) => {
    atualizarSync(tarefa.id, { estado: code === 0 ? 'concluida' : 'falhou', codigo: code, progresso: code === 0 ? 100 : undefined });
    await record({ action: 'instalar', gerenciador, pacotes: limpos, codigo: code });
  });
  p.unref();

  return Response.json({ tarefa: await ler(tarefa.id) });
}
