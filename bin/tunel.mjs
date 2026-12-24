#!/usr/bin/env node
/**
 * Liga este Mac a VPS para a Central hospedada em mac.estevamsouza.com.br.
 *
 * Duas pecas no mesmo processo (roda como LaunchAgent com.centraldomac.tunel):
 *
 *  1. PORTAO em 127.0.0.1:4178. E o unico ponto onde o tunel desemboca.
 *     Confere o token de pareamento (tempo constante) antes de repassar ao
 *     agente em 127.0.0.1:4177. Sem token valido, nada chega ao agente.
 *     Recusa /api/pareamento (a rota que mostra o token) e tudo fora de /api/.
 *
 *  2. TUNEL: ssh -R <bind na VPS>:14177 -> 127.0.0.1:4178, com usuario
 *     restrito na VPS (so pode abrir esse encaminhamento, sem shell).
 *     Cai, volta sozinho, com espera crescente de 2 s ate 60 s.
 *
 * Configuracao em ~/.mac-control/tunel.json (criado por bin/instalar-mac.sh).
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const BASE = path.join(os.homedir(), '.mac-control');
const LOG = path.join(BASE, 'tunel.log');
const CONF = path.join(BASE, 'tunel.json');
const TOKEN_ARQ = path.join(BASE, 'pareamento.txt');

const padrao = {
  vps: '77.216.203.35',
  usuario: 'centraltunel',
  chave: path.join(BASE, 'tunel_ed25519'),
  bindRemoto: '172.17.0.1',
  portaRemota: 14177,
  portaPortao: 4178,
  portaAgente: Number(process.env.PORT) || 4177,
};
let conf = { ...padrao };
try { conf = { ...padrao, ...JSON.parse(fs.readFileSync(CONF, 'utf8')) }; } catch { /* usa o padrao */ }

function log(...a) {
  const linha = `[${new Date().toISOString()}] ${a.join(' ')}\n`;
  process.stdout.write(linha);
  try {
    // gira o log em 1 MB para nao crescer para sempre
    if (fs.existsSync(LOG) && fs.statSync(LOG).size > 1_000_000) fs.renameSync(LOG, LOG + '.1');
    fs.appendFileSync(LOG, linha);
  } catch { /* sem log em disco */ }
}

/* ---------------- token ---------------- */
let tokenCache = { valor: '', mtime: 0 };
function tokenAtual() {
  try {
    const st = fs.statSync(TOKEN_ARQ);
    if (st.mtimeMs !== tokenCache.mtime) tokenCache = { valor: fs.readFileSync(TOKEN_ARQ, 'utf8').trim(), mtime: st.mtimeMs };
  } catch { tokenCache = { valor: '', mtime: 0 }; }
  return tokenCache.valor;
}
function tokenValido(recebido) {
  const bom = tokenAtual();
  if (!bom || bom.length < 32 || typeof recebido !== 'string') return false;
  const a = Buffer.from(bom); const b = Buffer.from(recebido);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* ---------------- portao ---------------- */
const inicio = Date.now();
let tunelNoAr = false;

function json(res, status, corpo) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

function agenteNoAr() {
  return new Promise((ok) => {
    const r = http.get({ host: '127.0.0.1', port: conf.portaAgente, path: '/api/agente', timeout: 2000 }, (v) => { v.resume(); ok(v.statusCode === 200); });
    r.on('timeout', () => r.destroy());
    r.on('error', () => ok(false));
  });
}

const portao = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://portao');

  // saude sem token: so diz se esta vivo, nada sobre a maquina
  if (url.pathname === '/__tunel/saude') {
    return json(res, 200, { ok: true, agente: await agenteNoAr(), desde: Math.round((Date.now() - inicio) / 1000) });
  }
  if (!url.pathname.startsWith('/api/')) return json(res, 404, { error: 'nao-encontrado' });
  if (url.pathname === '/api/pareamento') {
    return json(res, 403, { error: 'proibido', detalhe: 'O token so pode ser lido na propria maquina.' });
  }

  const recebido = req.headers['x-mac-control-token'] || url.searchParams.get('token');
  if (!tokenValido(recebido)) {
    log('recusado', req.method, url.pathname, 'token invalido');
    return json(res, 401, { error: 'token-invalido', detalhe: 'Token de pareamento ausente ou incorreto.' });
  }

  const cab = { ...req.headers };
  delete cab.origin; delete cab.referer; delete cab.cookie; delete cab.connection;
  cab.host = `127.0.0.1:${conf.portaAgente}`;
  cab['x-central-via'] = 'tunel';

  const ida = http.request({ host: '127.0.0.1', port: conf.portaAgente, method: req.method, path: req.url, headers: cab }, (volta) => {
    res.writeHead(volta.statusCode || 502, volta.headers);
    volta.pipe(res);
  });
  ida.on('error', () => {
    if (res.headersSent) return res.destroy();
    json(res, 502, { error: 'agente-offline', detalhe: 'O tunel esta de pe, mas o agente do Mac nao respondeu. Abra o app Central do Mac.' });
  });
  req.pipe(ida);
});

portao.on('error', (e) => { log('portao: erro', e.code || e.message); process.exit(1); });
portao.listen(conf.portaPortao, '127.0.0.1', () => log(`portao em 127.0.0.1:${conf.portaPortao} -> agente :${conf.portaAgente}`));

/* ---------------- tunel ssh ---------------- */
let espera = 2000;
let filho = null;
let encerrando = false;

function abrirTunel() {
  if (encerrando) return;
  if (!fs.existsSync(conf.chave)) {
    log(`chave ${conf.chave} ausente; rode bin/instalar-mac.sh`);
    return setTimeout(abrirTunel, 60_000);
  }
  const args = [
    '-N', '-T',
    '-o', 'ExitOnForwardFailure=yes',
    '-o', 'ServerAliveInterval=15',
    '-o', 'ServerAliveCountMax=3',
    '-o', 'ConnectTimeout=15',
    '-o', 'BatchMode=yes',
    '-o', 'IdentitiesOnly=yes',
    '-o', 'StrictHostKeyChecking=accept-new',
    '-o', `UserKnownHostsFile=${path.join(BASE, 'tunel_known_hosts')}`,
    '-i', conf.chave,
    '-R', `${conf.bindRemoto}:${conf.portaRemota}:127.0.0.1:${conf.portaPortao}`,
    `${conf.usuario}@${conf.vps}`,
  ];
  const t0 = Date.now();
  log(`abrindo tunel ${conf.usuario}@${conf.vps} ${conf.bindRemoto}:${conf.portaRemota} -> :${conf.portaPortao}`);
  filho = spawn('/usr/bin/ssh', args, { stdio: ['ignore', 'ignore', 'pipe'] });
  // considera no ar se o ssh sobreviver 5 s (ExitOnForwardFailure derruba antes se falhar)
  const marca = setTimeout(() => { tunelNoAr = true; espera = 2000; log('tunel no ar'); }, 5000);
  filho.stderr.on('data', (d) => String(d).split('\n').filter(Boolean).forEach((l) => log('ssh:', l)));
  filho.on('exit', (code, sinal) => {
    clearTimeout(marca);
    tunelNoAr = false;
    filho = null;
    if (encerrando) return;
    const durou = Math.round((Date.now() - t0) / 1000);
    log(`tunel caiu (codigo ${code ?? sinal}, durou ${durou}s); nova tentativa em ${espera / 1000}s`);
    setTimeout(abrirTunel, espera);
    espera = Math.min(espera * 2, 60_000);
  });
}

function sair() {
  encerrando = true;
  log('encerrando');
  if (filho) filho.kill('SIGTERM');
  portao.close();
  setTimeout(() => process.exit(0), 500);
}
process.on('SIGTERM', sair);
process.on('SIGINT', sair);

// rede voltou depois de dormir: o ServerAlive derruba o ssh velho e o laco religa
abrirTunel();
