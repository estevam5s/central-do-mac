import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { run } from '@/lib/sh';
import { normalize } from '@/lib/safety';

/**
 * Lixeira do usuario: ~/.Trash e as lixeiras de volumes externos
 * (/Volumes/<disco>/.Trashes/<uid>).
 *
 * O macOS protege ~/.Trash: sem "Acesso Total ao Disco" a leitura falha com
 * EPERM. Nesse caso o painel cai para o Finder via AppleScript, que consegue
 * listar e esvaziar (mas nao apagar item a item).
 */

const HOME = os.homedir();
const UID = typeof process.getuid === 'function' ? process.getuid() : 501;
const OCULTOS = new Set(['.DS_Store', '.localized']);

const CATEGORIAS = [
  ['Imagens', /\.(png|jpe?g|gif|heic|heif|webp|svg|tiff?|bmp|raw|cr2|nef|dng|psd|ai|sketch|fig|ico|icns)$/i],
  ['Videos', /\.(mov|mp4|m4v|avi|mkv|webm|wmv|flv|mpe?g)$/i],
  ['Audio', /\.(mp3|wav|aac|m4a|flac|ogg|aiff?|opus)$/i],
  ['Documentos', /\.(pdf|docx?|xlsx?|pptx?|key|pages|numbers|txt|md|rtf|csv|odt|ods|epub)$/i],
  ['Instaladores', /\.(dmg|pkg|mpkg|iso|exe|msi|apk|ipa)$/i],
  ['Compactados', /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|zst)$/i],
  ['Codigo', /\.(js|jsx|mjs|ts|tsx|py|go|rs|java|kt|swift|c|cc|cpp|h|rb|php|json|ya?ml|toml|html|css|scss|sh|sql)$/i],
];

export const FAIXAS_IDADE = [
  { chave: 'semana', rotulo: 'ate 7 dias', max: 7 },
  { chave: 'mes', rotulo: '8 a 30 dias', max: 30 },
  { chave: 'trimestre', rotulo: '31 a 90 dias', max: 90 },
  { chave: 'antigo', rotulo: 'mais de 90 dias', max: Infinity },
];

export function categoria(nome, isDir) {
  if (/\.app$/i.test(nome)) return 'Aplicativos';
  for (const [c, re] of CATEGORIAS) if (re.test(nome)) return c;
  return isDir ? 'Pastas' : 'Outros';
}

function faixa(dias) {
  return FAIXAS_IDADE.find((f) => dias <= f.max).chave;
}

/** Lixeiras existentes: a do Mac e as de volumes externos montados. */
export async function raizes() {
  const lista = [{ path: path.join(HOME, '.Trash'), volume: 'Este Mac', interno: true }];
  let vols = [];
  try { vols = await fs.readdir('/Volumes'); } catch {}
  for (const v of vols) {
    const base = path.join('/Volumes', v);
    try {
      if ((await fs.realpath(base)) === '/') continue;        // "Macintosh HD" aponta para a raiz
      const p = path.join(base, '.Trashes', String(UID));
      if ((await fs.lstat(p)).isDirectory()) lista.push({ path: p, volume: v, interno: false });
    } catch { /* volume sem lixeira deste usuario */ }
  }
  return lista;
}

async function medir(caminhos) {
  const tam = new Map();
  for (let i = 0; i < caminhos.length; i += 100) {
    const lote = caminhos.slice(i, i + 100);
    const r = await run('du', ['-sk', '-x', '--', ...lote], { timeout: 180000 });
    for (const l of r.stdout.split('\n')) {
      const tab = l.indexOf('\t');
      if (tab < 0) continue;
      tam.set(l.slice(tab + 1), (Number(l.slice(0, tab)) || 0) * 1024);
    }
  }
  return tam;
}

/** Conta arquivos por item de topo e marca itens com git ou .env dentro. */
async function contar(raiz) {
  const r = await run('find', [raiz, '-mindepth', '1', '(', '-type', 'f', '-o', '-type', 'l', ')', '-print0'], { timeout: 90000 });
  const arquivos = new Map(), git = new Set(), env = new Set();
  if (r.timedOut) return { arquivos: null, git, env };
  for (const p of r.stdout.split('\0')) {
    if (!p) continue;
    const rel = p.slice(raiz.length + 1);
    const topo = rel.split('/')[0];
    arquivos.set(topo, (arquivos.get(topo) || 0) + 1);
    if (rel.includes('/.git/')) git.add(topo);
    if (/^\.env(\..+)?$/.test(path.basename(rel))) env.add(topo);
  }
  return { arquivos, git, env };
}

/** Le uma lixeira. Lanca { code: 'EPERM' } quando o macOS bloqueia. */
async function lerRaiz(r) {
  const entradas = (await fs.readdir(r.path, { withFileTypes: true })).filter((e) => !OCULTOS.has(e.name));
  const caminhos = entradas.map((e) => path.join(r.path, e.name));
  const [tam, cont] = await Promise.all([medir(caminhos), contar(r.path)]);
  const agora = Date.now();

  const itens = [];
  for (const e of entradas) {
    const p = path.join(r.path, e.name);
    let st;
    try { st = await fs.lstat(p); } catch { continue; }
    const isDir = st.isDirectory();
    const desde = st.ctimeMs;                          // mover para a lixeira altera o ctime
    const dias = Math.max(0, Math.floor((agora - desde) / 86400000));
    itens.push({
      nome: e.name, path: p, raiz: r.path, volume: r.volume,
      tamanho: tam.get(p) ?? st.size,
      isDir, isSymlink: st.isSymbolicLink(),
      categoria: categoria(e.name, isDir),
      arquivos: cont.arquivos ? (cont.arquivos.get(e.name) || (isDir ? 0 : 1)) : null,
      temGit: cont.git.has(e.name) || e.name === '.git',
      temEnv: cont.env.has(e.name),
      desde, dias, faixa: faixa(dias),
      modificado: st.mtimeMs,
    });
  }
  return itens;
}

function agrupar(itens, chave, ordem) {
  const m = new Map();
  for (const i of itens) {
    const k = i[chave];
    const g = m.get(k) || { chave: k, tamanho: 0, quantidade: 0 };
    g.tamanho += i.tamanho; g.quantidade += 1;
    m.set(k, g);
  }
  const lista = [...m.values()];
  return ordem ? ordem.map((o) => m.get(o) || { chave: o, tamanho: 0, quantidade: 0 }) : lista.sort((a, b) => b.tamanho - a.tamanho);
}

/** Analise completa: itens, totais e distribuicoes. */
export async function analisar() {
  const rs = await raizes();
  const itens = [], locais = [];
  let acesso = true;

  for (const r of rs) {
    try {
      const lidos = await lerRaiz(r);
      itens.push(...lidos);
      locais.push({ ...r, acesso: true, quantidade: lidos.length, tamanho: lidos.reduce((s, i) => s + i.tamanho, 0) });
    } catch (e) {
      if (r.interno) acesso = false;
      locais.push({ ...r, acesso: false, erro: e.code || e.message, quantidade: 0, tamanho: 0 });
    }
  }
  itens.sort((a, b) => b.tamanho - a.tamanho);

  const arquivos = itens.every((i) => i.arquivos !== null) ? itens.reduce((s, i) => s + i.arquivos, 0) : null;
  return {
    acesso, locais, itens,
    resumo: {
      tamanho: itens.reduce((s, i) => s + i.tamanho, 0),
      quantidade: itens.length,
      arquivos,
      maisAntigoDias: itens.reduce((m, i) => Math.max(m, i.dias), 0),
      comGit: itens.filter((i) => i.temGit).length,
      porCategoria: agrupar(itens, 'categoria'),
      porIdade: agrupar(itens, 'faixa', FAIXAS_IDADE.map((f) => f.chave))
        .map((g) => ({ ...g, rotulo: FAIXAS_IDADE.find((f) => f.chave === g.chave).rotulo })),
    },
  };
}

/** Tamanho total, barato, para o agente. null quando nao ha acesso. */
export async function tamanhoTotal() {
  const rs = await raizes();
  let total = 0, algum = false;
  for (const r of rs) {
    try { await fs.readdir(r.path); } catch { continue; }
    const d = await run('du', ['-sk', '-x', r.path], { timeout: 60000 });
    const kb = Number((d.stdout.split('\t')[0] || '').trim());
    if (Number.isFinite(kb)) { total += kb * 1024; algum = true; }
  }
  return algum ? total : null;
}

/**
 * Garante que o caminho e um item DENTRO de uma lixeira (nunca a propria
 * lixeira) e que nenhuma pasta-pai e um link apontando para fora dela.
 */
export async function validarItem(raw) {
  const p = normalize(raw);
  if (!p || p.includes('\0')) return { ok: false, motivo: 'Caminho invalido.' };
  for (const r of await raizes()) {
    if (!p.startsWith(r.path + '/')) continue;
    try {
      const pai = await fs.realpath(path.dirname(p));
      const raizReal = await fs.realpath(r.path);
      if (pai !== raizReal && !pai.startsWith(raizReal + '/')) return { ok: false, motivo: 'O caminho sai da Lixeira por um link.' };
      await fs.lstat(p);
    } catch (e) {
      return { ok: false, motivo: e.code === 'EPERM' ? 'Sem Acesso Total ao Disco.' : 'Item nao existe mais.' };
    }
    return { ok: true, path: p, raiz: r };
  }
  return { ok: false, motivo: 'Fora da Lixeira. Esta rota so apaga o que ja esta na Lixeira.' };
}

async function remover(p) {
  try {
    await fs.rm(p, { recursive: true, force: true, maxRetries: 2 });
  } catch (e) {
    if (!['EPERM', 'EACCES'].includes(e.code)) throw e;
    // arquivos travados (Finder > Obter Informacoes > Travado) tem a flag uchg
    await run('chflags', ['-R', 'nouchg', p], { timeout: 120000 });
    await fs.rm(p, { recursive: true, force: true, maxRetries: 2 });
  }
}

/** Apaga itens da Lixeira em definitivo. Com dryRun so mede. */
export async function apagar(paths, { dryRun = true } = {}) {
  const resultados = [];
  let liberado = 0;
  const validos = [];
  for (const raw of paths) {
    const v = await validarItem(raw);
    if (v.ok) validos.push(v.path);
    else resultados.push({ path: raw, status: 'bloqueado', detalhe: v.motivo, tamanho: 0 });
  }
  const tam = await medir(validos);

  for (const p of validos) {
    const tamanho = tam.get(p) || 0;
    if (dryRun) { resultados.push({ path: p, status: 'simulado', tamanho }); liberado += tamanho; continue; }
    try {
      await remover(p);
      resultados.push({ path: p, status: 'removido', tamanho });
      liberado += tamanho;
    } catch (e) {
      resultados.push({ path: p, status: 'erro', detalhe: e.code || e.message, tamanho: 0 });
    }
  }
  return { dryRun, liberado, resultados };
}

/** Esvazia todas as lixeiras legiveis, ou so os itens com mais de N dias. */
export async function esvaziar({ antigosDias = 0, dryRun = true } = {}) {
  const a = await analisar();
  if (!a.acesso && !a.itens.length) return { semAcesso: true, dryRun, liberado: 0, resultados: [] };
  const alvos = a.itens.filter((i) => !antigosDias || i.dias > antigosDias).map((i) => i.path);
  // inclui os .DS_Store da lixeira so quando esvazia tudo
  if (!antigosDias) {
    for (const l of a.locais.filter((x) => x.acesso)) alvos.push(path.join(l.path, '.DS_Store'));
  }
  const existentes = [];
  for (const p of alvos) { try { await fs.lstat(p); existentes.push(p); } catch {} }
  return apagar(existentes, { dryRun });
}

// ---------------------------------------------------------------- Finder

function osa(script, timeout = 90000) {
  return run('/usr/bin/osascript', ['-e', script], { timeout });
}

/** Lista pelo Finder (funciona sem Acesso Total ao Disco; pede Automacao uma vez). */
export async function finderListar() {
  const script = `
tell application "Finder"
  set saida to ""
  repeat with i in (get items of trash)
    set s to physical size of i
    if s is missing value then set s to -1
    set saida to saida & (name of i) & tab & (s as text) & tab & (kind of i) & tab & ((modification date of i) as «class isot» as string) & linefeed
  end repeat
  return saida
end tell`;
  const r = await osa(script);
  if (r.code !== 0 && !r.stdout) {
    const negado = /-1743|not authori[sz]ed|nao autorizado/i.test(r.stderr);
    return { ok: false, motivo: negado ? 'automacao-negada' : (r.stderr.trim() || 'O Finder nao respondeu.') };
  }
  const itens = r.stdout.split('\n').filter(Boolean).map((l) => {
    const [nome, s, tipo, data] = l.split('\t');
    const tamanho = Number(String(s).replace(',', '.'));
    const quando = Date.parse(data);
    return {
      nome, tipo,
      tamanho: tamanho >= 0 ? tamanho : null,
      categoria: categoria(nome, /pasta|folder/i.test(tipo || '')),
      modificado: Number.isFinite(quando) ? quando : null,
    };
  }).sort((a, b) => (b.tamanho || 0) - (a.tamanho || 0));
  return { ok: true, itens, tamanho: itens.reduce((s, i) => s + (i.tamanho || 0), 0) };
}

/** Esvazia pelo Finder: todas as lixeiras, inclusive de volumes externos. */
export async function finderEsvaziar() {
  const r = await osa('tell application "Finder" to empty trash', 600000);
  return { ok: r.code === 0, motivo: r.stderr.trim() };
}

export async function finderAbrir() {
  await osa('tell application "Finder"\nopen trash\nactivate\nend tell', 15000);
}

export async function mostrarNoFinder(p) {
  await run('/usr/bin/open', ['-R', p], { timeout: 10000 });
}

export async function abrirAjustesPrivacidade() {
  await run('/usr/bin/open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_AllFiles'], { timeout: 10000 });
}

export async function mostrarApp() {
  for (const d of [path.join(HOME, 'Applications'), '/Applications']) {
    const app = path.join(d, 'Central do Mac.app');
    try { await fs.lstat(app); await run('/usr/bin/open', ['-R', app], { timeout: 10000 }); return true; } catch {}
  }
  return false;
}
