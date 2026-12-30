import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';
const HOME = homedir();

export const PRESETS = {
  node_modules: {
    label: 'Dependências Node (node_modules)',
    detalhe: 'Reconstruído com npm install / pnpm install. Não contêm código seu.',
    risco: 'baixo',
    find: ['-name', 'node_modules', '-type', 'd', '-prune'],
    root: HOME,
  },
  next: {
    label: 'Caches de build (.next, .turbo)',
    detalhe: 'Regenerado no próximo build ou npm run dev.',
    risco: 'baixo',
    find: ['(', '-name', '.next', '-o', '-name', '.turbo', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
  pycache: {
    label: 'Python (__pycache__, .venv)',
    detalhe: '__pycache__ e sempre descartável. .venv volta com pip install -r.',
    risco: 'baixo',
    find: ['(', '-name', '__pycache__', '-o', '-name', '.venv', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
  rust: {
    label: 'Rust (target/)',
    detalhe: 'Artefatos de compilação. Volta com cargo build.',
    risco: 'baixo',
    find: ['-name', 'target', '-type', 'd', '-prune'],
    root: HOME,
  },
  gradle: {
    label: 'Gradle e Android (build/)',
    detalhe: 'Artefatos de compilação Java/Android. Refeitos no próximo build.',
    risco: 'baixo',
    find: ['(', '-name', '.gradle', '-o', '-name', 'build', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
  dsstore: {
    label: 'Arquivos .DS_Store',
    detalhe: 'Metadados de pasta do Finder. Regenerados sozinhos, e uma chateação em repositórios.',
    risco: 'baixo',
    find: ['-name', '.DS_Store', '-type', 'f'],
    root: HOME,
  },
  logs: {
    label: 'Logs grandes (*.log acima de 10 MB)',
    detalhe: 'Arquivos de log que cresceram demais. Confira antes se algum é de produção.',
    risco: 'medio',
    find: ['-name', '*.log', '-type', 'f', '-size', '+10M'],
    root: HOME,
  },
  dist: {
    label: 'Saídas de build (dist, build, out)',
    detalhe: 'Confira: algum projeto sem git pode ter só o dist.',
    risco: 'medio',
    find: ['(', '-name', 'dist', '-o', '-name', 'out', ')', '-type', 'd', '-prune'],
    root: HOME,
  },
};

/** Alvos fixos, sem varredura. Agrupados por familia. */
export const FIXOS = [
  // --- caches do proprio macOS ---
  { key: 'sysCaches',   familia: 'macOS', label: 'Caches de aplicativos',   path: `${HOME}/Library/Caches`,                 risco: 'baixo',  detalhe: 'O macOS reconstrói sozinho. Feche os apps antes para não brigar por arquivo aberto.' },
  { key: 'logs',        familia: 'macOS', label: 'Logs de usuário',          path: `${HOME}/Library/Logs`,                   risco: 'baixo',  detalhe: 'Diagnóstico antigo de apps.' },
  { key: 'estadoJanelas', familia: 'macOS', label: 'Estado de janelas salvo', path: `${HOME}/Library/Saved Application State`, risco: 'baixo', detalhe: 'Apps reabrem sem restaurar janelas antigas.' },
  { key: 'quicklook',   familia: 'macOS', label: 'Miniaturas do Quick Look', path: `${HOME}/Library/Caches/com.apple.QuickLook.thumbnailcache`, risco: 'baixo', detalhe: 'Regeradas ao navegar no Finder.' },
  { key: 'crash',       familia: 'macOS', label: 'Relatórios de travamento', path: `${HOME}/Library/Logs/DiagnosticReports`, risco: 'baixo',  detalhe: 'Úteis só para depurar um crash específico.' },
  { key: 'mail',        familia: 'macOS', label: 'Anexos baixados do Mail',  path: `${HOME}/Library/Containers/com.apple.mail/Data/Library/Mail Downloads`, risco: 'medio', detalhe: 'Baixe de novo pelo Mail se precisar.' },
  { key: 'iosBackup',   familia: 'macOS', label: 'Backups de iPhone/iPad',   path: `${HOME}/Library/Application Support/MobileSync/Backup`, risco: 'alto', detalhe: 'Backups locais de dispositivos. Confira antes: podem ser insubstituíveis.' },
  { key: 'fotosCache',  familia: 'macOS', label: 'Cache da Fototeca',        path: `${HOME}/Library/Containers/com.apple.photoanalysisd`, risco: 'baixo', detalhe: 'Análise de rostos e cenas, refeita em segundo plano.' },
  { key: 'siri',        familia: 'macOS', label: 'Vozes da Siri baixadas',   path: `${HOME}/Library/Caches/SiriTTS`,         risco: 'baixo',  detalhe: 'Rebaixadas quando a Siri falar.' },
  { key: 'appstore',    familia: 'macOS', label: 'Cache da App Store',       path: `${HOME}/Library/Caches/com.apple.appstore`, risco: 'baixo', detalhe: 'Instaladores já aplicados.' },

  // --- navegadores ---
  { key: 'chromeCache', familia: 'Navegadores', label: 'Cache do Chrome',    path: `${HOME}/Library/Caches/Google/Chrome`,   risco: 'baixo',  detalhe: 'Não apaga senhas nem histórico, só cache.' },
  { key: 'braveCache',  familia: 'Navegadores', label: 'Cache do Brave',     path: `${HOME}/Library/Caches/BraveSoftware`,   risco: 'baixo',  detalhe: 'Idem Chrome.' },
  { key: 'safariCache', familia: 'Navegadores', label: 'Cache do Safari',    path: `${HOME}/Library/Caches/com.apple.Safari`, risco: 'baixo', detalhe: 'Idem.' },
  { key: 'webkit',      familia: 'Navegadores', label: 'Dados do WebKit',    path: `${HOME}/Library/WebKit`,                 risco: 'medio',  detalhe: 'Pode deslogar de sites que usam WebView.' },

  // --- desenvolvimento ---
  { key: 'npm',        familia: 'Desenvolvimento', label: 'Cache do npm',            path: `${HOME}/.npm`,                          risco: 'baixo',  detalhe: 'npm cache clean --force faz o mesmo.' },
  { key: 'pnpm',       familia: 'Desenvolvimento', label: 'Store do pnpm',           path: `${HOME}/Library/pnpm/store`,            risco: 'baixo',  detalhe: 'Prefira pnpm store prune.' },
  { key: 'pip',        familia: 'Desenvolvimento', label: 'Cache do pip',            path: `${HOME}/Library/Caches/pip`,            risco: 'baixo',  detalhe: 'Rodas Python baixadas.' },
  { key: 'puppeteer',  familia: 'Desenvolvimento', label: 'Chromium do Puppeteer',   path: `${HOME}/.cache/puppeteer`,              risco: 'baixo',  detalhe: 'Rebaixado quando algum script precisar.' },
  { key: 'uv',         familia: 'Desenvolvimento', label: 'Cache do uv',             path: `${HOME}/.cache/uv`,                     risco: 'baixo',  detalhe: 'Gerenciador Python uv.' },
  { key: 'xcode',      familia: 'Desenvolvimento', label: 'Xcode DerivedData',       path: `${HOME}/Library/Developer/Xcode/DerivedData`, risco: 'baixo', detalhe: 'Builds intermediarios.' },
  { key: 'vscodeship', familia: 'Desenvolvimento', label: 'Atualizador do VS Code',  path: `${HOME}/Library/Caches/com.microsoft.VSCode.ShipIt`, risco: 'baixo', detalhe: 'Instaladores já aplicados.' },
  { key: 'colima',     familia: 'Desenvolvimento', label: 'Cache do colima',         path: `${HOME}/Library/Caches/colima`,         risco: 'medio',  detalhe: 'Imagens de VM. Apague se não usa colima.' },
  { key: 'lima',       familia: 'Desenvolvimento', label: 'Cache do lima',           path: `${HOME}/Library/Caches/lima`,           risco: 'medio',  detalhe: 'Idem colima.' },
  { key: 'ollama',     familia: 'IA', label: 'Modelos do Ollama',       path: `${HOME}/.ollama/models`,                risco: 'medio',  detalhe: 'Modelos de IA locais. Baixar de novo custa banda.' },
  { key: 'gradle',     familia: 'Desenvolvimento', label: 'Cache do Gradle',         path: `${HOME}/.gradle/caches`,                risco: 'baixo',  detalhe: 'Dependências Java/Android.' },
  { key: 'trash',      familia: 'Sistema', label: 'Lixeira',              path: `${HOME}/.Trash`,                        risco: 'medio',  detalhe: 'Esvaziar é definitivo.' },
  { key: 'yarn',       familia: 'Desenvolvimento', label: 'Cache do Yarn',  path: `${HOME}/Library/Caches/Yarn`,           risco: 'baixo',  detalhe: 'Pacotes baixados pelo Yarn.' },
  { key: 'go',         familia: 'Desenvolvimento', label: 'Cache do Go',    path: `${HOME}/Library/Caches/go-build`,       risco: 'baixo',  detalhe: 'Refeito no próximo go build.' },
  { key: 'gomod',      familia: 'Desenvolvimento', label: 'Módulos do Go',  path: `${HOME}/go/pkg/mod`,                     risco: 'medio',  detalhe: 'Rebaixados no próximo go get.' },
  { key: 'cargoReg',   familia: 'Desenvolvimento', label: 'Registro do Cargo', path: `${HOME}/.cargo/registry`,            risco: 'baixo',  detalhe: 'Fontes de crates, rebaixadas quando preciso.' },
  { key: 'composer',   familia: 'Desenvolvimento', label: 'Cache do Composer', path: `${HOME}/.composer/cache`,            risco: 'baixo',  detalhe: 'PHP.' },
  { key: 'cocoapods',  familia: 'Desenvolvimento', label: 'Cache do CocoaPods', path: `${HOME}/Library/Caches/CocoaPods`,  risco: 'baixo',  detalhe: 'iOS.' },
  { key: 'swiftpm',    familia: 'Desenvolvimento', label: 'Cache do SwiftPM', path: `${HOME}/Library/Caches/org.swift.swiftpm`, risco: 'baixo', detalhe: 'Dependências Swift.' },
  { key: 'homebrewCache', familia: 'Desenvolvimento', label: 'Downloads do Homebrew', path: `${HOME}/Library/Caches/Homebrew`, risco: 'baixo', detalhe: 'Mesma coisa que brew cleanup.' },
  { key: 'docker',     familia: 'Desenvolvimento', label: 'Cache de build do Docker', path: `${HOME}/Library/Containers/com.docker.docker/Data/log`, risco: 'baixo', detalhe: 'Logs do Docker Desktop.' },
  { key: 'jetbrains',  familia: 'Desenvolvimento', label: 'Caches do JetBrains', path: `${HOME}/Library/Caches/JetBrains`,  risco: 'baixo',  detalhe: 'Índices de IDE, reconstruídos ao abrir.' },
  { key: 'vscodeCache', familia: 'Desenvolvimento', label: 'Cache do VS Code', path: `${HOME}/Library/Application Support/Code/Cache`, risco: 'baixo', detalhe: 'Não mexe em extensões nem ajustes.' },
  { key: 'vscodeCacheData', familia: 'Desenvolvimento', label: 'CachedData do VS Code', path: `${HOME}/Library/Application Support/Code/CachedData`, risco: 'baixo', detalhe: 'Bytecode compilado, refeito ao abrir.' },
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
