import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { run } from '@/lib/sh';
import { ler, salvar, CONDICOES, ACOES } from '@/lib/regras';
import { record } from '@/lib/audit';
import { listar as listarTarefas } from '@/lib/tarefas';
import { assertDeletable, homedir } from '@/lib/safety';
import { FIXOS, PRESETS } from '@/app/api/scan/route';
import { tamanhoTotal, esvaziar, finderEsvaziar } from '@/lib/lixeira';
import { formatarValor } from '@/lib/agente-formato';

/**
 * Motor do agente. Roda no servidor, com ou sem aba aberta:
 *   sinais()   le a maquina
 *   avaliar()  compara com as regras
 *   ciclo()    dispara, executa o que foi autorizado, notifica e registra
 */

const HOME = homedir();
const HISTORICO_MAX = 150;

export async function sinais() {
  const [df, vm, ioreg, therm, portas, swap, lixeira] = await Promise.all([
    run('df', ['-k', '/System/Volumes/Data'], { timeout: 10000 }),
    run('vm_stat', [], { timeout: 8000 }),
    run('ioreg', ['-r', '-c', 'AppleSmartBattery'], { timeout: 15000 }),
    run('pmset', ['-g', 'therm'], { timeout: 8000 }),
    run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN'], { timeout: 20000 }),
    run('sysctl', ['-n', 'vm.swapusage'], { timeout: 5000 }),
    tamanhoTotal().catch(() => null),
  ]);

  const d = df.stdout.trim().split('\n')[1]?.split(/\s+/) || [];
  const total = Number(d[1]) * 1024, usado = Number(d[2]) * 1024, livre = Number(d[3]) * 1024;

  const pag = {};
  for (const l of vm.stdout.split('\n')) {
    const m = l.match(/^(.+?):\s+(\d+)\.?$/);
    if (m) pag[m[1].trim()] = Number(m[2]) * (Number(vm.stdout.match(/page size of (\d+)/)?.[1]) || 4096);
  }
  const swUsado = Number((swap.stdout.match(/used = ([\d.]+)M/) || [])[1] || 0) * 1048576;
  const comprimida = pag['Pages occupied by compressor'] || 0;

  const num = (k) => Number((ioreg.stdout.match(new RegExp(`"${k}"\\s*=\\s*(\\d+)`)) || [])[1] || 0);
  const projeto = num('DesignCapacity'), atual = num('AppleRawMaxCapacity');

  const expostas = portas.stdout.trim().split('\n').slice(1)
    .filter((l) => { const e = l.trim().split(/\s+/)[8] || ''; return e.includes(':') && !e.startsWith('127.0.0.1') && !e.startsWith('[::1]'); }).length;

  let cacheTotal = 0;
  for (const f of FIXOS.filter((x) => x.risco === 'baixo')) {
    const r = await run('du', ['-sk', '-x', f.path], { timeout: 30000 });
    cacheTotal += (Number(r.stdout.split('\t')[0]) || 0) * 1024;
  }

  const tarefas = await listarTarefas(50);
  const ultimoBackup = tarefas.filter((t) => t.tipo === 'backup' && t.estado === 'concluida')[0];

  return {
    // mesma conta do df/Finder: o espaco do sistema fica fora do total util
    discoUso: usado + livre ? usado / (usado + livre) : 0,
    discoLivre: livre,
    pressaoMem: (comprimida + swUsado) / os.totalmem(),
    bateriaSaude: projeto ? Math.round((atual / projeto) * 100) : 0,
    termico: Number((therm.stdout.match(/CPU_Speed_Limit\s*=\s*(\d+)/) || [])[1] || 100),
    portasExpostas: expostas,
    uptimeDias: Math.floor(os.uptime() / 86400),
    cacheTotal,
    diasSemBackup: ultimoBackup ? Math.floor((Date.now() - ultimoBackup.criada) / 86400000) : 999,
    lixeiraTamanho: lixeira,
  };
}

export function avaliar(cfg, s, agora = Date.now()) {
  return cfg.regras.map((r) => {
    const c = CONDICOES[r.condicao];
    if (!c) return { ...r, valida: false };
    const valor = s[c.campo];
    const semDado = valor === null || valor === undefined;
    const ultimo = cfg.estado?.[r.id]?.ultimo || 0;
    const liberaEm = ultimo ? ultimo + r.esperaHoras * 3600000 : 0;
    return {
      ...r, valida: true, valor, semDado,
      valorTxt: formatarValor(r.condicao, valor),
      disparou: r.ligada && !semDado && c.comparar(valor, r.alvo),
      descricao: `${c.rotulo} ${r.alvo}${c.unidade ? ` ${c.unidade}` : ''}`,
      acaoRotulo: ACOES[r.acao]?.rotulo || r.acao,
      destrutiva: ACOES[r.acao]?.destrutiva || false,
      ultimoDisparo: ultimo || null,
      emEspera: liberaEm > agora ? liberaEm : null,
    };
  });
}

// ---------------------------------------------------------------- acoes

async function tamanho(p) {
  const r = await run('du', ['-sk', '-x', p], { timeout: 120000 });
  return (Number((r.stdout.split('\t')[0] || '0').trim()) || 0) * 1024;
}

/** Remove as pastas de cache de risco baixo que as protecoes liberam. */
async function limparCaches() {
  let liberado = 0, ok = 0, pulados = 0;
  for (const f of FIXOS.filter((x) => x.risco === 'baixo')) {
    const chk = await assertDeletable(f.path);
    if (!chk.ok) { pulados++; continue; }
    const t = await tamanho(chk.path);
    if (!t) continue;
    try { await fs.rm(chk.path, { recursive: true, force: true, maxRetries: 2 }); liberado += t; ok++; }
    catch { pulados++; }
  }
  return { ok: true, liberado, resumo: `${ok} caches removidos${pulados ? `, ${pulados} pulados` : ''}` };
}

/**
 * Apaga .next e .turbo dos projetos. Nunca o do proprio painel (foi assim
 * que o servidor ficou servindo 400) nem de projetos mexidos nos ultimos 3 dias.
 */
async function limparBuilds() {
  const PODAR = ['.nvm', '.volta', '.bun', '.npm', 'Library'].flatMap((d) => ['-not', '-path', `${HOME}/${d}/*`]);
  const f = await run('find', [HOME, ...PODAR, ...PRESETS.next.find, '-print'], { timeout: 300000 });
  const proprio = process.cwd();
  const corte = Date.now() - 3 * 86400000;
  let liberado = 0, ok = 0, ativos = 0;
  for (const p of f.stdout.split('\n').filter(Boolean)) {
    if (p.startsWith(proprio + '/')) continue;
    try { if ((await fs.stat(path.dirname(p))).mtimeMs > corte) { ativos++; continue; } } catch { continue; }
    const chk = await assertDeletable(p);
    if (!chk.ok) continue;
    const t = await tamanho(p);
    try { await fs.rm(p, { recursive: true, force: true, maxRetries: 2 }); liberado += t; ok++; } catch {}
  }
  return { ok: true, liberado, resumo: `${ok} pastas de build removidas${ativos ? `, ${ativos} de projetos ativos preservadas` : ''}` };
}

async function lixeira(antigosDias) {
  const r = await esvaziar({ antigosDias, dryRun: false });
  if (r.semAcesso) {
    if (antigosDias) return { ok: false, liberado: 0, resumo: 'Sem Acesso Total ao Disco: não dá para filtrar por idade.' };
    const f = await finderEsvaziar();
    return { ok: f.ok, liberado: 0, resumo: f.ok ? 'Esvaziada pelo Finder' : `Finder recusou: ${f.motivo}` };
  }
  const n = r.resultados.filter((x) => x.status === 'removido' && !x.path.endsWith('/.DS_Store')).length;
  const falhas = r.resultados.filter((x) => x.status === 'erro').length;
  return { ok: !falhas || n > 0, liberado: r.liberado, resumo: `${n} itens apagados${falhas ? `, ${falhas} falharam` : ''}` };
}

export async function executarAcao(acao) {
  switch (acao) {
    case 'limparCaches': return limparCaches();
    case 'limparBuilds': return limparBuilds();
    case 'esvaziarLixo': return lixeira(0);
    case 'esvaziarLixoAntigo': return lixeira(30);
    case 'backupVps': return { ok: true, liberado: 0, resumo: 'Lembrete enviado. O backup em si e iniciado na rota Backup na VPS.' };
    default: return { ok: true, liberado: 0, resumo: 'Aviso enviado' };
  }
}

export async function notificarMac(titulo, texto, subtitulo = '') {
  const q = (t) => JSON.stringify(String(t).slice(0, 200));
  await run('/usr/bin/osascript', ['-e',
    `display notification ${q(texto)} with title ${q(titulo)}${subtitulo ? ` subtitle ${q(subtitulo)}` : ''}`,
  ], { timeout: 10000 });
}

// ---------------------------------------------------------------- ciclo

/** Grava eventos sem atropelar o que a interface salvou no meio do ciclo. */
async function registrarEventos(eventos, { checagem } = {}) {
  const cfg = await ler();
  for (const e of eventos) cfg.estado[e.regra] = { ultimo: e.quando };
  cfg.historico = [...eventos, ...cfg.historico].slice(0, HISTORICO_MAX);
  if (checagem) cfg.ultimaChecagem = checagem;
  await salvar(cfg);
  return cfg;
}

function evento(r, origem, extra = {}) {
  return {
    id: crypto.randomBytes(5).toString('hex'),
    quando: Date.now(), origem,
    regra: r.id, nome: r.nome, condicao: r.condicao,
    valorTxt: r.valorTxt, acao: r.acao, acaoRotulo: r.acaoRotulo,
    executada: false, ok: true, liberado: 0, resumo: 'Aviso enviado',
    ...extra,
  };
}

/**
 * Uma rodada completa. `forcar` ignora a espera entre disparos (uso manual).
 * Acoes destrutivas so rodam se a regra tiver "executar" marcado.
 */
export async function ciclo({ origem = 'automatico', forcar = false } = {}) {
  if (globalThis.__agenteOcupado) return { ocupado: true };
  globalThis.__agenteOcupado = true;
  try {
    const cfg = await ler();
    const s = await sinais();
    const regras = avaliar(cfg, s);
    const eventos = [];

    for (const r of regras.filter((x) => x.disparou)) {
      if (!forcar && r.emEspera) continue;
      let ev;
      if (r.destrutiva && r.executar) {
        const res = await executarAcao(r.acao).catch((e) => ({ ok: false, liberado: 0, resumo: e.message }));
        ev = evento(r, origem, { executada: true, ok: res.ok, liberado: res.liberado, resumo: res.resumo });
      } else {
        ev = evento(r, origem, { resumo: r.destrutiva ? 'Aviso enviado (execução automática desligada)' : 'Aviso enviado' });
      }
      eventos.push(ev);
      if (cfg.notificarMac) {
        await notificarMac(r.nome, ev.executada ? `${r.acaoRotulo}: ${ev.resumo}` : `${r.descricao} (agora ${r.valorTxt})`, 'Central do Mac · Agente');
      }
    }

    await registrarEventos(eventos, { checagem: Date.now() });
    if (eventos.length) {
      await record({
        action: `agente:${origem}`,
        disparos: eventos.map((e) => ({ regra: e.nome, acao: e.acao, executada: e.executada, ok: e.ok, liberado: e.liberado })),
      });
    }
    return { sinais: s, regras: avaliar(await ler(), s), eventos };
  } finally {
    globalThis.__agenteOcupado = false;
  }
}

/** Executa a acao de uma regra agora, a pedido do usuario, sem olhar a condicao. */
export async function executarRegra(id) {
  const cfg = await ler();
  const r = cfg.regras.find((x) => x.id === id);
  if (!r) return { error: 'Regra não encontrada.' };
  const res = await executarAcao(r.acao).catch((e) => ({ ok: false, liberado: 0, resumo: e.message }));
  const ev = evento({ ...r, acaoRotulo: ACOES[r.acao]?.rotulo || r.acao, valorTxt: null }, 'manual', {
    executada: true, ok: res.ok, liberado: res.liberado, resumo: res.resumo,
  });
  await registrarEventos([ev]);
  await record({ action: 'agente:executar', regra: r.nome, acao: r.acao, ok: res.ok, liberado: res.liberado });
  return { evento: ev };
}

// ---------------------------------------------------------------- vigia

/**
 * Relogio em segundo plano, ligado pelo instrumentation.js quando o servidor
 * sobe. Confere a cada minuto se ja deu o intervalo configurado.
 */
export function iniciarVigia() {
  if (globalThis.__agenteVigia) return;
  const tick = async () => {
    try {
      const cfg = await ler();
      globalThis.__agenteVigia.ultimoTick = Date.now();
      if (!cfg.ativo) return;
      const devido = (cfg.ultimaChecagem || 0) + Math.max(5, cfg.intervaloMin) * 60000;
      if (Date.now() >= devido) await ciclo({ origem: 'automatico' });
    } catch (e) {
      await record({ action: 'agente:erro', erro: e.message });
    }
  };
  globalThis.__agenteVigia = { desde: Date.now(), ultimoTick: null, timer: setInterval(tick, 60000) };
  setTimeout(tick, 20000);
}

export function estadoVigia() {
  const v = globalThis.__agenteVigia;
  return v ? { rodando: true, desde: v.desde, ultimoTick: v.ultimoTick } : { rodando: false };
}
