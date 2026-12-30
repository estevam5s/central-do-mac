import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { run } from './sh.js';

const HOME = os.homedir();
const UID = os.userInfo().uid;
const json = (s, reserva) => { try { return JSON.parse(s); } catch { return reserva; } };
/** Roda f sobre a lista, n por vez. */
export async function emLotes(l, n, f) { const r = []; let i = 0; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) { const k = i++; r[k] = await f(l[k]); } })); return r; }

/** Tira do texto o que tem cara de segredo antes de mostrar um registro. */
export function semSegredo(t) {
  return t
    .replace(/-----BEGIN [^-]*PRIVATE KEY-----[\s\S]*?-----END [^-]*PRIVATE KEY-----/g, '[chave escondida]')
    .replace(/\b(?:gh[pousr]_|github_pat_|sk[-_]|rk_|pk_live_|xox[abp]-|nvapi-|AKIA|AIza|glpat-|npm_|hf_)[\w-]{8,}/g, '[chave escondida]')
    .replace(/\beyJ[\w-]{8,}\.[\w-]+\.[\w-]*/g, '[token escondido]')
    .replace(/\b\d{8,10}:[\w-]{30,}/g, '[token escondido]')
    .replace(/(:\/\/[^\s:/@]+:)[^\s@/]+@/g, '$1[escondida]@')
    .replace(/\b(bearer|basic)\s+[\w.~+/=-]{8,}/gi, '$1 [escondido]')
    .replace(/((?:pass(?:word|wd)?|senha|secret|segredo|token|api[_-]?key|authorization)["']?\s*[:=]\s*["']?)(?!\[)[^\s"',;&]{4,}/gi, '$1[escondido]');
}

// ------------------------------------------------------------ busca
const TIPOS = { imagem: 'public.image', video: 'public.movie', audio: 'public.audio', pdf: 'com.adobe.pdf', codigo: 'public.source-code', planilha: 'public.spreadsheet', pasta: 'public.folder', compactado: 'public.archive', app: 'com.apple.application-bundle' };
export const tiposDeBusca = Object.keys(TIPOS);
export function consulta({ q, tipo, minMB, dias, dentro }) {
  const t = String(q || '').replace(/[\\"*?]/g, (c) => (c === '*' || c === '?' ? '' : `\\${c}`)).trim();
  const p = [];
  if (t) p.push(dentro ? `(kMDItemTextContent == "*${t}*"cd || kMDItemDisplayName == "*${t}*"cd)` : t.split(/\s+/).map((x) => `kMDItemFSName == "*${x}*"cd`).join(' && '));
  if (Object.hasOwn(TIPOS, tipo)) p.push(`kMDItemContentTypeTree == "${TIPOS[tipo]}"`);
  if (Number(minMB) > 0) p.push(`kMDItemFSSize > ${Math.round(Number(minMB) * 1048576)}`);
  if (Number(dias) > 0) p.push(`kMDItemFSContentChangeDate > $time.now(-${Math.round(Number(dias) * 86400)})`);
  return p.join(' && ');
}
export async function buscar(o) {
  const c = consulta(o); if (!c) return { itens: [], total: 0 };
  const r = await run('/usr/bin/mdfind', ['-onlyin', HOME, c], { timeout: 20000 });
  const l = r.stdout.split('\n').filter((x) => x && !/\/(node_modules|\.git|\.next)\//.test(x) && !x.startsWith(path.join(HOME, 'Library', 'Caches')));
  const st = (await emLotes(l.slice(0, 1500), 24, async (p) => { const s = await fs.lstat(p).catch(() => null); return s && { path: p, nome: path.basename(p), pasta: path.dirname(p), tamanho: s.isDirectory() ? null : s.size, quando: s.mtimeMs, dir: s.isDirectory() }; })).filter(Boolean);
  const alvo = String(o.q || '').toLowerCase();
  const peso = (x) => (alvo && x.nome.toLowerCase().startsWith(alvo) ? 0 : 1);
  st.sort(o.ordem === 'tamanho' ? (a, b) => (b.tamanho || 0) - (a.tamanho || 0) : (a, b) => peso(a) - peso(b) || b.quando - a.quando);
  return { itens: st.slice(0, 200), total: l.length, estourou: r.timedOut };
}

// ------------------------------------------------------------ duplicados
const PULA = new Set(['node_modules', '.git', '.next', '.Trash', '.venv', 'venv', '__pycache__', 'Library', '.npm', '.cache', '.cargo', '.rustup', '.nvm']);
const PACOTE = /\.(app|photoslibrary|musiclibrary|tvlibrary|bundle|framework|xcodeproj|fcpbundle|logicx|sparsebundle)$/i;
async function resumo(p, tam, inteiro) {
  const h = crypto.createHash('sha1'), f = await fs.open(p);
  try {
    if (!inteiro) { const b = Buffer.alloc(65536); for (const pos of [0, Math.max(0, tam - 65536)]) { const { bytesRead } = await f.read(b, 0, 65536, pos); h.update(b.subarray(0, bytesRead)); } } else for await (const c of f.createReadStream({ autoClose: false, highWaterMark: 1 << 20 })) h.update(c);
  } finally { await f.close(); }
  return h.digest('hex');
}
export async function acharDuplicados(raiz, min, estado = {}) {
  const porTam = new Map(), vistos = new Set(); estado.lidos = 0; estado.fase = 'Listando arquivos';
  const fila = [raiz];
  while (fila.length && !estado.parar) {
    const d = fila.pop();
    for (const e of await fs.readdir(d, { withFileTypes: true }).catch(() => [])) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) { if (!PULA.has(e.name) && !PACOTE.test(e.name)) fila.push(p); continue; }
      if (!e.isFile()) continue;
      const s = await fs.lstat(p).catch(() => null); estado.lidos++;
      // blocks 0: o arquivo está só no iCloud, ler baixaria. ino repetido: é o mesmo arquivo com dois nomes
      if (!s || s.size < min || !s.blocks || vistos.has(`${s.dev}:${s.ino}`)) continue;
      vistos.add(`${s.dev}:${s.ino}`);
      porTam.has(s.size) ? porTam.get(s.size).push({ path: p, quando: s.mtimeMs }) : porTam.set(s.size, [{ path: p, quando: s.mtimeMs }]);
    }
  }
  const cand = [...porTam].filter(([, l]) => l.length > 1).sort((a, b) => b[0] - a[0]);
  estado.fase = 'Comparando conteúdo'; estado.total = cand.length; estado.feitos = 0;
  const grupos = [];
  for (const [tam, l] of cand) {
    if (estado.parar) break;
    const parte = async (x, inteiro) => { const m = new Map(); for (const a of x) { const k = await resumo(a.path, tam, inteiro).catch(() => null); if (k) m.has(k) ? m.get(k).push(a) : m.set(k, [a]); } return [...m.values()].filter((g) => g.length > 1); };
    for (const g of await parte(l, false)) for (const h of tam > 131072 ? await parte(g, true) : [g]) grupos.push({ tamanho: tam, arquivos: h.sort((a, b) => a.quando - b.quando) });
    estado.feitos++;
  }
  grupos.sort((a, b) => b.tamanho * (b.arquivos.length - 1) - a.tamanho * (a.arquivos.length - 1));
  return { grupos: grupos.slice(0, 200), total: grupos.length, sobra: grupos.reduce((s, g) => s + g.tamanho * (g.arquivos.length - 1), 0), lidos: estado.lidos };
}

// ------------------------------------------------------------ projetos git
const FORA = new Set(['Library', 'Applications', 'Music', 'Movies', 'Pictures', 'Public', 'node_modules', 'go', 'Backups']);
export function lerStatus(txt) {
  const l = txt.split('\n').filter(Boolean), c = l[0]?.startsWith('## ') ? l.shift().slice(3) : '';
  const [ramo, remoto] = c.replace(/ \[.*$/, '').replace(/^No commits yet on /, '').split('...');
  return { ramo, remoto: remoto || null, frente: Number(c.match(/ahead (\d+)/)?.[1] || 0), atras: Number(c.match(/behind (\d+)/)?.[1] || 0), mudados: l.filter((x) => !x.startsWith('??')).length, novos: l.filter((x) => x.startsWith('??')).length };
}
export async function projetos() {
  const achou = [];
  const anda = async (d, n) => {
    const e = await fs.readdir(d, { withFileTypes: true }).catch(() => []);
    if (e.some((x) => x.name === '.git' && x.isDirectory())) achou.push(d);
    if (n) for (const x of e) if (x.isDirectory() && !x.name.startsWith('.') && !FORA.has(x.name)) await anda(path.join(d, x.name), n - 1);
  };
  await anda(HOME, 4);
  // fsmonitor e hooks do repositório ficam desligados: olhar não pode executar nada dele
  const git = (d, a) => run('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-c', 'core.hooksPath=/dev/null', '-C', d, ...a], { timeout: 15000 });
  return (await emLotes(achou.slice(0, 200), 6, async (d) => {
    const [s, l, r] = await Promise.all([git(d, ['status', '--porcelain', '-b', '--ignore-submodules']), git(d, ['log', '-1', '--format=%ct%x1f%s']), git(d, ['remote', 'get-url', 'origin'])]);
    if (!s.stdout) return { path: d, nome: path.basename(d), erro: s.timedOut ? 'demorou demais' : 'git não leu' };
    const [q, assunto] = l.stdout.trim().split('\x1f');
    const url = r.stdout.trim().replace(/^git@([^:]+):/, 'https://$1/').replace(/\/\/[^@/]+@/, '//').replace(/\.git$/, '');
    return { path: d, nome: path.basename(d), ...lerStatus(s.stdout), quando: Number(q) * 1000 || null, assunto: assunto || '', url: /^https:\/\//.test(url) ? url : null };
  })).sort((a, b) => (b.quando || 0) - (a.quando || 0));
}

// ------------------------------------------------------------ docker
const DOCKER = 'docker';
const linhas = (s) => s.trim().split('\n').filter(Boolean).map((l) => json(l, null)).filter(Boolean);
export async function docker() {
  const ps = await run(DOCKER, ['ps', '-a', '--format', '{{json .}}'], { timeout: 6000 });
  if (ps.code !== 0) return { ligado: false, motivo: ps.code === 'ENOENT' ? 'O Docker não está instalado.' : ps.timedOut ? 'O Docker não respondeu em 6 segundos.' : 'O Docker está instalado, mas fechado.' };
  const [df, im, st] = await Promise.all([run(DOCKER, ['system', 'df', '--format', '{{json .}}'], { timeout: 20000 }), run(DOCKER, ['images', '--format', '{{json .}}'], { timeout: 10000 }), run(DOCKER, ['stats', '--no-stream', '--format', '{{json .}}'], { timeout: 12000 })]);
  const uso = Object.fromEntries(linhas(st.stdout).map((x) => [x.Name, x]));
  return {
    ligado: true,
    conteineres: linhas(ps.stdout).map((c) => ({ id: c.ID, nome: c.Names, imagem: c.Image, estado: c.State, status: c.Status, portas: c.Ports, cpu: uso[c.Names]?.CPUPerc || null, mem: uso[c.Names]?.MemUsage?.split(' / ')[0] || null })),
    imagens: linhas(im.stdout).map((i) => ({ id: i.ID, nome: i.Repository, etiqueta: i.Tag, tamanho: i.Size, criada: i.CreatedSince })),
    espaco: linhas(df.stdout).map((x) => ({ tipo: { Images: 'Imagens', Containers: 'Contêineres', 'Local Volumes': 'Volumes', 'Build Cache': 'Cache de montagem' }[x.Type] || x.Type, total: x.TotalCount, ativos: x.Active, tamanho: x.Size, recuperavel: x.Reclaimable })),
  };
}
export async function agirDocker(acao, id) {
  if (!['start', 'stop', 'restart'].includes(acao) || !/^[a-f0-9]{12,64}$/.test(id)) return { erro: 'Pedido inválido.' };
  const r = await run(DOCKER, [acao, id], { timeout: 60000 });
  return r.code === 0 ? { ok: true } : { erro: r.stderr.trim().slice(0, 300) || 'O Docker recusou.' };
}

// ------------------------------------------------------------ serviços do usuário
const PASTA_LA = path.join(HOME, 'Library', 'LaunchAgents');
const lerPlist = async (p) => {
  const d = json((await run('/usr/bin/plutil', ['-convert', 'json', '-o', '-', p], { timeout: 5000 })).stdout, null); if (d) return d;
  // data ou binário dentro do plist não cabe em JSON: lê só o nome e o programa
  const um = async (k) => { const r = await run('/usr/bin/plutil', ['-extract', k, 'raw', '-o', '-', p], { timeout: 5000 }); return r.code === 0 ? r.stdout.trim() : null; };
  const Label = await um('Label'); return Label ? { Label, Program: (await um('Program')) || (await um('ProgramArguments.0')) } : null;
};
export async function servicos() {
  const [arqs, lista] = await Promise.all([fs.readdir(PASTA_LA).catch(() => []), run('launchctl', ['list'], { timeout: 8000 })]);
  const vivos = new Map(lista.stdout.split('\n').slice(1).map((l) => { const [pid, cod, nome] = l.split('\t'); return [nome, { pid: Number(pid) || null, cod: Number(cod) }]; }));
  return (await emLotes(arqs.filter((f) => f.endsWith('.plist') && !f.startsWith('.')), 8, async (f) => {
    const p = await lerPlist(path.join(PASTA_LA, f)); if (!p?.Label) return { nome: f.replace(/\.plist$/, ''), arquivo: f, estado: 'ilegivel' };
    const v = vivos.get(p.Label), hora = p.StartCalendarInterval && [].concat(p.StartCalendarInterval);
    const logs = [p.StandardOutPath, p.StandardErrorPath].filter(Boolean);
    return {
      nome: p.Label, arquivo: f, programa: p.Program || (p.ProgramArguments || []).find((a, i) => i === 0) || '', script: path.basename((p.ProgramArguments || []).slice(1).find((a) => a.startsWith('/')) || ''),
      pid: v?.pid || null, codigo: v ? v.cod : null, estado: !v ? 'desligado' : v.pid ? 'rodando' : v.cod ? 'falhou' : 'esperando',
      quando: p.KeepAlive ? 'sempre ligado' : p.StartInterval ? `a cada ${p.StartInterval >= 3600 ? `${+(p.StartInterval / 3600).toFixed(1)} h` : p.StartInterval >= 60 ? `${Math.round(p.StartInterval / 60)} min` : `${p.StartInterval} s`}` : hora ? hora.slice(0, 3).map((h) => `${h.Hour === undefined ? 'toda hora' : `${String(h.Hour).padStart(2, '0')}h`}${h.Minute === undefined ? '' : String(h.Minute).padStart(2, '0')}`).join(', ') : p.WatchPaths ? 'quando um arquivo muda' : p.RunAtLoad ? 'ao entrar no Mac' : 'sob pedido',
      temLog: logs.length > 0, nosso: p.Label.startsWith('com.centraldomac.'),
    };
  })).sort((a, b) => ({ falhou: 0, ilegivel: 1, rodando: 2, esperando: 3, desligado: 4 }[a.estado] - { falhou: 0, ilegivel: 1, rodando: 2, esperando: 3, desligado: 4 }[b.estado]) || a.nome.localeCompare(b.nome));
}
async function acharServico(nome) {
  for (const f of await fs.readdir(PASTA_LA).catch(() => [])) { if (!f.endsWith('.plist')) continue; const p = await lerPlist(path.join(PASTA_LA, f)); if (p?.Label === nome) return p; }
  return null;
}
export async function logDoServico(nome) {
  const p = await acharServico(nome); if (!p) return null;
  const r = [];
  for (const [k, rot] of [['StandardErrorPath', 'Erros'], ['StandardOutPath', 'Saída']]) {
    if (!p[k] || r.some((x) => x.caminho === p[k])) continue;
    const f = await fs.open(p[k]).catch(() => null); if (!f) { r.push({ rotulo: rot, caminho: p[k], texto: '' }); continue; }
    try { const s = await f.stat(), n = Math.min(s.size, 24000), b = Buffer.alloc(n); await f.read(b, 0, n, s.size - n); r.push({ rotulo: rot, caminho: p[k], quando: s.mtimeMs, tamanho: s.size, texto: semSegredo(b.toString('utf8')).split('\n').slice(n < s.size ? 1 : 0).slice(-150).join('\n') }); } finally { await f.close(); }
  }
  return r;
}
export async function agirServico(acao, nome) {
  const p = await acharServico(nome); if (!p) return { erro: 'Serviço não encontrado.' };
  if (nome.startsWith('com.centraldomac.') && acao === 'parar') return { erro: 'Este serviço mantém a Central no ar. Dá para reiniciar, não para parar.' };
  const alvo = `gui/${UID}/${nome}`;
  const args = { iniciar: ['kickstart', alvo], reiniciar: ['kickstart', '-k', alvo], parar: ['kill', 'SIGTERM', alvo] }[acao];
  if (!args) return { erro: 'Ação desconhecida.' };
  const r = await run('launchctl', args, { timeout: 15000 });
  return r.code === 0 ? { ok: true, volta: acao === 'parar' && !!p.KeepAlive } : { erro: r.stderr.trim().slice(0, 200) || 'O macOS recusou.' };
}

// ------------------------------------------------------------ falhas
const SINAIS = { SIGSEGV: 'acessou memória que não era dele', SIGABRT: 'parou sozinho por um erro interno', SIGKILL: 'foi encerrado à força pelo sistema', SIGTRAP: 'parou numa verificação interna', SIGBUS: 'leu um arquivo ou memória que sumiu', SIGILL: 'instrução inválida', SIGTERM: 'recebeu ordem para fechar' };
/** "reboot time   Sun Dec 28 17:11": o last não diz o ano, então vale o mais recente que já passou. */
export function dataDoLast(l, agora = Date.now()) {
  const m = l.match(/([A-Z][a-z]{2})\s+(\d{1,2})\s+(\d\d):(\d\d)/), mes = m && ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[1]);
  if (!m || mes < 0) return null;
  const d = new Date(new Date(agora).getFullYear(), mes, +m[2], +m[3], +m[4]);
  if (d.getTime() > agora + 864e5) d.setFullYear(d.getFullYear() - 1);
  return d.getTime();
}
export async function falhas() {
  const l = [];
  for (const d of [path.join(HOME, 'Library/Logs/DiagnosticReports'), '/Library/Logs/DiagnosticReports']) for (const f of await fs.readdir(d).catch(() => [])) {
    if (!/\.(ips|panic)$/.test(f)) continue;
    const p = path.join(d, f), s = await fs.stat(p).catch(() => null); if (s && s.size < 20e6) l.push({ p, f, q: s.mtimeMs });
  }
  l.sort((a, b) => b.q - a.q);
  const itens = (await emLotes(l.slice(0, 80), 8, async ({ p, f, q }) => {
    const t = await fs.readFile(p, 'utf8').catch(() => null); if (!t) return null;
    const i = t.indexOf('\n'), c = json(t.slice(0, i), {}), b = json(t.slice(i + 1), {});
    const sinal = b.exception?.signal || b.termination?.indicator || '';
    const tipo = /panic/i.test(f) || c.bug_type === '210' ? 'panico' : /^(JetsamEvent)/.test(f) ? 'memoria' : b.exception ? 'fechou' : /hang|spin/i.test(f) ? 'travou' : 'registro';
    return { nome: c.app_name || c.name || b.procName || f.split(/[-_]\d{4}/)[0], versao: c.app_version || '', quando: Date.parse(String(c.timestamp || '').replace(/^(\S+) (\S+) ([+-]\d\d)(\d\d)$/, '$1T$2$3:$4')) || q, tipo, sinal: sinal.slice(0, 60), motivo: tipo === 'panico' ? 'o Mac inteiro reiniciou por um erro do sistema' : tipo === 'memoria' ? `faltou memória; o maior era ${b.largestProcess || 'desconhecido'}` : SINAIS[sinal] || sinal || '', modulo: b.threads?.[b.faultingThread]?.frames?.map((x) => b.usedImages?.[x.imageIndex]?.name).find((x) => x && !/^(libsystem|libobjc|libc\+\+|dyld)/.test(x)) || '', path: p };
  })).filter(Boolean);
  const re = await run('/usr/bin/last', ['reboot'], { timeout: 8000 });
  return { itens, partidas: re.stdout.split('\n').filter((x) => /^reboot/.test(x)).slice(0, 12).map((x) => dataDoLast(x)).filter(Boolean) };
}
export async function errosAgora(min) {
  const r = await run('/usr/bin/log', ['show', '--last', `${min}m`, '--style', 'ndjson', '--predicate', 'messageType == fault || messageType == error'], { timeout: 45000 });
  const m = new Map(); let total = 0;
  for (const x of r.stdout.split('\n')) {
    const o = json(x, null); if (!o?.eventMessage) continue; total++;
    const nome = path.basename(o.processImagePath || '?'), msg = semSegredo(o.eventMessage).slice(0, 220), k = `${nome}|${msg.replace(/0x[\da-f]+|\d+/gi, '#').slice(0, 90)}`;
    const e = m.get(k); if (e) { e.n++; e.ultimo = o.timestamp; } else m.set(k, { nome, msg, n: 1, grave: o.messageType === 'Fault', ultimo: o.timestamp });
  }
  return { total, estourou: r.timedOut, itens: [...m.values()].sort((a, b) => b.n - a.n).slice(0, 60) };
}

// ------------------------------------------------------------ controles
const apenasTexto = (s, n) => String(s || '').replace(/[\0-\x08\x0b-\x1f]/g, ' ').slice(0, n);
/** Texto dentro de AppleScript: só barra e aspas precisam de escape. */
export const aspas = (s) => `"${String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const oas = (...l) => run('osascript', l.flatMap((x) => ['-e', x]), { timeout: 10000 });
export async function controles() {
  const [v, tema, bat, up] = await Promise.all([oas('get volume settings'), run('/usr/bin/defaults', ['read', '-g', 'AppleInterfaceStyle'], { timeout: 4000 }), run('pmset', ['-g', 'batt'], { timeout: 6000 }), oas('tell application "System Events" to get name of first process whose frontmost is true')]);
  const a = globalThis.__acordado;
  return { volume: Number(v.stdout.match(/output volume:(\d+)/)?.[1] ?? NaN) || 0, mudo: /output muted:true/.test(v.stdout), escuro: /Dark/.test(tema.stdout), bateria: Number(bat.stdout.match(/(\d+)%/)?.[1]) || null, tomada: /AC Power/.test(bat.stdout), acordadoAte: a && a.exitCode === null ? a.ate : null, frente: up.stdout.trim() || null };
}
export async function apps() {
  const l = [];
  for (const d of ['/Applications', '/Applications/Utilities', path.join(HOME, 'Applications'), '/System/Applications', '/System/Applications/Utilities']) for (const f of await fs.readdir(d).catch(() => [])) if (f.endsWith('.app')) l.push({ nome: f.slice(0, -4), path: path.join(d, f) });
  return l.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
export async function controlar(b) {
  const ok = (r, erro = 'O macOS recusou.') => (r.code === 0 ? { ok: true } : { erro: /not allowed|-1743|-25211/.test(r.stderr) ? 'O macOS pede permissão: Ajustes do Sistema, Privacidade e Segurança, Automação.' : erro });
  switch (b.acao) {
    case 'volume': return ok(await oas(`set volume output volume ${Math.max(0, Math.min(100, Math.round(Number(b.valor) || 0)))}`));
    case 'mudo': return ok(await oas(`set volume output muted ${!!b.valor}`));
    case 'escuro': return ok(await oas(`tell application "System Events" to tell appearance preferences to set dark mode to ${!!b.valor}`));
    case 'apagarTela': return ok(await run('pmset', ['displaysleepnow'], { timeout: 6000 }));
    case 'acordado': {
      globalThis.__acordado?.kill(); globalThis.__acordado = null;
      const min = Math.min(720, Math.round(Number(b.valor) || 0));
      if (min > 0) { const p = spawn('/usr/bin/caffeinate', ['-di', '-w', String(process.pid), '-t', String(min * 60)], { stdio: 'ignore' }); p.on('error', () => {}); p.ate = Date.now() + min * 60000; globalThis.__acordado = p; }
      return { ok: true };
    }
    case 'falar': { const t = apenasTexto(b.texto, 400).trim(); if (!t) return { erro: 'Escreva o que falar.' }; const p = spawn('/usr/bin/say', ['--', t], { stdio: 'ignore' }); p.on('error', () => {}); return { ok: true }; }
    case 'aviso': { const t = apenasTexto(b.texto, 300).trim(); return t ? ok(await oas(`display notification ${aspas(t)} with title "Central do Mac"`)) : { erro: 'Escreva o aviso.' }; }
    case 'copiar': {
      const t = String(b.texto || '').slice(0, 100000); if (!t) return { erro: 'Não há texto.' };
      return new Promise((r) => { const p = spawn('/usr/bin/pbcopy', [], { env: { ...process.env, LANG: 'pt_BR.UTF-8' } }); p.on('error', () => r({ erro: 'Não consegui copiar.' })); p.on('close', () => r({ ok: true })); p.stdin.end(t); });
    }
    case 'abrirSite': { let u; try { u = new URL(String(b.texto).includes('://') ? b.texto : `https://${b.texto}`); } catch { return { erro: 'Endereço inválido.' }; } return /^https?:$/.test(u.protocol) ? ok(await run('open', [u.href], { timeout: 10000 })) : { erro: 'Só endereços http e https.' }; }
    case 'abrirApp': { const a = (await apps()).find((x) => x.path === b.valor); return a ? ok(await run('open', ['-a', a.path], { timeout: 15000 })) : { erro: 'Programa não encontrado.' }; }
    case 'mostrar': { const p = path.resolve(String(b.texto || '')); if (!p.startsWith(`${HOME}/`) || !(await fs.lstat(p).catch(() => null))) return { erro: 'Arquivo não encontrado.' }; return ok(await run('open', ['-R', p], { timeout: 10000 })); }
    default: return { erro: 'Ação desconhecida.' };
  }
}

// ------------------------------------------------------------ segurança
export async function seguranca() {
  const FW = '/usr/libexec/ApplicationFirewall/socketfilterfw', D = '/usr/bin/defaults', T = { timeout: 8000 };
  const porta = (p) => run('/usr/bin/nc', ['-z', '-G', '1', '127.0.0.1', String(p)], { timeout: 3000 }).then((r) => r.code === 0);
  const [fv, sip, gk, fw, inv, tela, auto, crit, ssh, smb, vnc, xp, vis, tm] = await Promise.all([
    run('/usr/bin/fdesetup', ['status'], T), run('csrutil', ['status'], T), run('/usr/sbin/spctl', ['--status'], T), run(FW, ['--getglobalstate'], T), run(FW, ['--getstealthmode'], T),
    run('sysadminctl', ['-screenLock', 'status'], T), run(D, ['read', '/Library/Preferences/com.apple.SoftwareUpdate', 'AutomaticallyInstallMacOSUpdates'], T), run(D, ['read', '/Library/Preferences/com.apple.SoftwareUpdate', 'CriticalUpdateInstall'], T),
    porta(22), porta(445), porta(5900), run(D, ['read', '/Library/Apple/System/Library/CoreServices/XProtect.bundle/Contents/Info', 'CFBundleShortVersionString'], T), run(D, ['read', '/Library/Preferences/com.apple.loginwindow', 'GuestEnabled'], T), run('tmutil', ['destinationinfo'], T),
  ]);
  const x = (id, nome, bom, peso, detalhe, como) => ({ id, nome, bom, peso, detalhe, como });
  const tl = tela.stdout + tela.stderr, txt = (r) => r.stdout + r.stderr;
  const l = [
    x('filevault', 'Disco cifrado (FileVault)', /is On/i.test(fv.stdout), 3, /is On/i.test(fv.stdout) ? 'Quem levar o Mac não lê os arquivos.' : 'Quem levar o Mac lê os arquivos.', 'Ajustes do Sistema, Privacidade e Segurança, FileVault.'),
    x('sip', 'Integridade do sistema (SIP)', /enabled/i.test(sip.stdout), 3, /enabled/i.test(sip.stdout) ? 'O sistema não pode ser alterado.' : 'Programas podem alterar o sistema.', 'Ligue o Mac em Recuperação, abra o Terminal e rode csrutil enable.'),
    x('gatekeeper', 'Conferência de programas (Gatekeeper)', /enabled/i.test(txt(gk)), 2, 'Barra programa sem assinatura conhecida.', 'No Terminal: sudo spctl --global-enable'),
    x('firewall', 'Firewall', !/disabled|State = 0/i.test(txt(fw)) && /enabled|State = [12]/i.test(txt(fw)), 2, 'Controla quem da rede alcança este Mac.', 'Ajustes do Sistema, Rede, Firewall.'),
    x('invisivel', 'Modo invisível na rede', /is on|enabled/i.test(txt(inv)), 1, 'O Mac não responde a sondagens.', 'Ajustes do Sistema, Rede, Firewall, Opções.'),
    /delay|immediate|off/i.test(tl) && x('tela', 'Senha ao voltar da tela apagada', /immediate|delay is ([0-5]?\d) seconds/i.test(tl), 2, tl.match(/screenLock.*$/im)?.[0]?.replace(/^.*screenLock /i, '').replace('delay is immediate', 'Pede na hora.').replace(/delay is (\d+) seconds/, 'Pede depois de $1 segundos.').replace(/is off/i, 'Não pede senha.') || '', 'Ajustes do Sistema, Tela Bloqueada.'),
    x('correcoes', 'Correções de segurança automáticas', crit.stdout.trim() !== '0', 2, 'Respostas rápidas e dados do sistema.', 'Ajustes do Sistema, Geral, Atualização de Software.'),
    x('atualiza', 'Atualizações do macOS automáticas', auto.stdout.trim() === '1', 1, 'Instala versões novas sozinho.', 'Ajustes do Sistema, Geral, Atualização de Software.'),
    x('ssh', 'Acesso remoto por SSH desligado', !ssh, 1, ssh ? 'Outro computador pode abrir um terminal aqui, com a sua senha ou chave.' : 'Ninguém abre terminal de fora.', 'Ajustes do Sistema, Geral, Compartilhamento, Sessão Remota.'),
    x('smb', 'Compartilhamento de arquivos desligado', !smb, 1, smb ? 'As pastas compartilhadas aparecem na rede.' : 'Nenhuma pasta aparece na rede.', 'Ajustes do Sistema, Geral, Compartilhamento.'),
    x('vnc', 'Compartilhamento de tela desligado', !vnc, 1, vnc ? 'A tela pode ser vista e controlada pela rede.' : 'A tela não é vista de fora.', 'Ajustes do Sistema, Geral, Compartilhamento.'),
    x('visitante', 'Conta de visitante desligada', vis.stdout.trim() !== '1', 1, '', 'Ajustes do Sistema, Usuários e Grupos.'),
    x('backup', 'Time Machine configurado', /Name\s*:/.test(tm.stdout), 2, /Name\s*:/.test(tm.stdout) ? `Destino: ${tm.stdout.match(/Name\s*:\s*(.+)/)?.[1]}` : 'Se o disco falhar, não há cópia do Mac inteiro.', 'Ajustes do Sistema, Geral, Time Machine.'),
  ].filter(Boolean);
  const tot = l.reduce((s, i) => s + i.peso, 0);
  return { itens: l, nota: Math.round((l.filter((i) => i.bom).reduce((s, i) => s + i.peso, 0) / tot) * 100), xprotect: xp.stdout.trim() || null };
}
