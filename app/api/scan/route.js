import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const HOME = homedir();

export const PRESETS = {
  node_modules: {
    label: 'Dependencias Node (node_modules)',
    detalhe: 'Reconstruido com npm install / pnpm install. Nao contem codigo seu.',
    risco: 'baixo',
    find: ['-name', 'node_modules', '-type', 'd', '-prune'],
    root: HOME,
  },
  next: {
    label: 'Caches de build (.next, .turbo)',
    detalhe: 'Regenerado no proximo build ou npm run dev.',
    risco: 'baixo',
    find: ['(', '-name', '.next', '-o', '-name', '.turbo', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
  pycache: {
    label: 'Python (__pycache__, .venv)',
    detalhe: '__pycache__ e sempre descartavel. .venv volta com pip install -r.',
    risco: 'baixo',
    find: ['(', '-name', '__pycache__', '-o', '-name', '.venv', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
  rust: {
    label: 'Rust (target/)',
    detalhe: 'Artefatos de compilacao. Volta com cargo build.',
    risco: 'baixo',
    find: ['-name', 'target', '-type', 'd', '-prune'],
    root: HOME,
  },
  dist: {
    label: 'Saidas de build (dist, build, out)',
    detalhe: 'Confira: algum projeto sem git pode ter so o dist.',
    risco: 'medio',
    find: ['(', '-name', 'dist', '-o', '-name', 'out', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
};

/** Alvos fixos, sem varredura. */
export const FIXOS = [
  { key: 'npm',        label: 'Cache do npm',            path: `${HOME}/.npm`,                          risco: 'baixo',  detalhe: 'npm cache clean --force faz o mesmo.' },
  { key: 'pnpm',       label: 'Store do pnpm',           path: `${HOME}/Library/pnpm/store`,            risco: 'baixo',  detalhe: 'Prefira pnpm store prune.' },
  { key: 'pip',        label: 'Cache do pip',            path: `${HOME}/Library/Caches/pip`,            risco: 'baixo',  detalhe: 'Rodas Python baixadas.' },
  { key: 'puppeteer',  label: 'Chromium do Puppeteer',   path: `${HOME}/.cache/puppeteer`,              risco: 'baixo',  detalhe: 'Rebaixado quando algum script precisar.' },
  { key: 'uv',         label: 'Cache do uv',             path: `${HOME}/.cache/uv`,                     risco: 'baixo',  detalhe: 'Gerenciador Python uv.' },
  { key: 'xcode',      label: 'Xcode DerivedData',       path: `${HOME}/Library/Developer/Xcode/DerivedData`, risco: 'baixo', detalhe: 'Builds intermediarios.' },
  { key: 'vscodeship', label: 'Atualizador do VS Code',  path: `${HOME}/Library/Caches/com.microsoft.VSCode.ShipIt`, risco: 'baixo', detalhe: 'Instaladores ja aplicados.' },
  { key: 'colima',     label: 'Cache do colima',         path: `${HOME}/Library/Caches/colima`,         risco: 'medio',  detalhe: 'Imagens de VM. Apague se nao usa colima.' },
  { key: 'lima',       label: 'Cache do lima',           path: `${HOME}/Library/Caches/lima`,           risco: 'medio',  detalhe: 'Idem colima.' },
  { key: 'ollama',     label: 'Modelos do Ollama',       path: `${HOME}/.ollama/models`,                risco: 'medio',  detalhe: 'Modelos de IA locais. Baixar de novo custa banda.' },
  { key: 'gradle',     label: 'Cache do Gradle',         path: `${HOME}/.gradle/caches`,                risco: 'baixo',  detalhe: 'Dependencias Java/Android.' },
  { key: 'trash',      label: 'Lixeira',                 path: `${HOME}/.Trash`,                        risco: 'medio',  detalhe: 'Esvaziar e definitivo.' },
];

async function sizeOf(p) {
  const r = await run('du', ['-sk', '-x', p], { timeout: 120000 });
  const kb = Number((r.stdout.trim().split('\t')[0] || '0').trim());
  return Number.isFinite(kb) ? kb * 1024 : 0;
}

export async function GET(req) {
  const url = new URL(req.url);
  const tipo = url.searchParams.get('tipo');

  if (tipo === 'fixos') {
    const itens = await Promise.all(FIXOS.map(async (f) => ({ ...f, size: await sizeOf(f.path) })));
    return Response.json({ itens: itens.filter((i) => i.size > 0).sort((a, b) => b.size - a.size) });
  }

  const preset = PRESETS[tipo];
  if (!preset) return Response.json({ error: 'Tipo desconhecido.' }, { status: 400 });

  const started = Date.now();
  const PODAR = ['.nvm', '.volta', '.bun', '.npm', 'Library'].flatMap(
    (d) => ['-not', '-path', `${HOME}/${d}/*`]
  );
  const f = await run('find', [preset.root, ...PODAR, ...preset.find, '-print'], { timeout: 300000 });
  // Filtra o que NAO e dependencia de projeto: instalacao global de
  // ferramentas (npm, pnpm, CLIs) e areas internas de gerenciadores.
  const FORA = [
    `${HOME}/Library/Containers`,
    `${HOME}/.nvm`, `${HOME}/.volta`, `${HOME}/.bun`, `${HOME}/.npm`,
    `${HOME}/Library/pnpm`, `${HOME}/.cache`, `${HOME}/.local/share`,
    '/opt/homebrew', '/usr/local/lib',
  ];
  const paths = f.stdout.trim().split('\n').filter(Boolean)
    .filter((p) => !p.includes('/lib/node_modules'))
    .filter((p) => !FORA.some((f2) => p === f2 || p.startsWith(f2 + '/')));

  const itens = [];
  for (const p of paths) itens.push({ path: p, size: await sizeOf(p) });
  itens.sort((a, b) => b.size - a.size);

  await record({ action: 'scan', tipo, encontrados: itens.length, ms: Date.now() - started });
  return Response.json({
    tipo, label: preset.label, detalhe: preset.detalhe, risco: preset.risco,
    total: itens.reduce((s, i) => s + i.size, 0),
    itens,
  });
}
