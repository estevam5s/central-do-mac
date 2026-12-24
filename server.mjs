/**
 * Servidor da Central do Mac hospedada na VPS (mac.estevamsouza.com.br).
 *
 * A VPS nao le nada da propria maquina. Ela faz duas coisas:
 *   1. serve a interface (Next.js)
 *   2. repassa /api/* para o agente do seu Mac, pelo tunel SSH reverso que o
 *      Mac abre ate aqui (bin/tunel.mjs). O tunel chega no "portao" do Mac,
 *      que exige o token de pareamento antes de tocar no agente.
 *
 *   navegador ──https──> Traefik ──> este servidor ──/api/*──> tunel ──> portao (Mac :4178) ──> agente (:4177)
 *
 * Variaveis:
 *   PORT              porta HTTP (padrao 3000)
 *   CENTRAL_RELAY     onde o tunel aparece dentro do conteiner (padrao http://host.docker.internal:14177)
 */
import http from 'node:http';
import { parse } from 'node:url';
import next from 'next';

const PORTA = Number(process.env.PORT) || 3000;
const RELAY = new URL(process.env.CENTRAL_RELAY || 'http://host.docker.internal:14177');
process.env.CENTRAL_HOSPEDADO = '1';

// rotas que existem na propria VPS (nao vao para o Mac)
const LOCAIS_VPS = new Set(['/api/hospedado']);
// cabecalhos que nunca atravessam o tunel
const BLOQUEADOS = new Set(['cookie', 'authorization', 'x-forwarded-for', 'x-real-ip', 'forwarded', 'host', 'connection', 'upgrade', 'proxy-connection', 'keep-alive', 'te', 'trailer', 'transfer-encoding']);

/* ---------- limite de tentativas com token errado, por IP ---------- */
const falhas = new Map(); // ip -> { n, ate }
const JANELA = 15 * 60_000;
const MAX_FALHAS = 20;
function bloqueado(ip) {
  const f = falhas.get(ip);
  if (!f) return false;
  if (Date.now() > f.ate) { falhas.delete(ip); return false; }
  return f.n >= MAX_FALHAS;
}
function registrarFalha(ip) {
  const f = falhas.get(ip) || { n: 0, ate: Date.now() + JANELA };
  f.n += 1;
  falhas.set(ip, f);
}
setInterval(() => { const t = Date.now(); for (const [k, v] of falhas) if (t > v.ate) falhas.delete(k); }, 60_000).unref();

function ipDe(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
}

function json(res, status, corpo) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(corpo));
}

/* ---------- relay /api/* -> Mac ---------- */
function repassar(req, res) {
  const ip = ipDe(req);
  if (bloqueado(ip)) {
    return json(res, 429, { error: 'muitas-tentativas', detalhe: 'Tokens incorretos demais deste IP. Tente de novo em 15 minutos.' });
  }
  // <img src="/api/appicon?...&token="> nao manda cabecalho: aceita pela query
  if (!req.headers['x-mac-control-token']) {
    const q = new URL(req.url, 'http://x').searchParams.get('token');
    if (q) req.headers['x-mac-control-token'] = q;
  }
  if (!req.headers['x-mac-control-token']) {
    return json(res, 401, { error: 'sem-token', detalhe: 'Este navegador ainda nao foi pareado com o seu Mac.' });
  }

  const cab = {};
  for (const [k, v] of Object.entries(req.headers)) if (!BLOQUEADOS.has(k)) cab[k] = v;
  cab.host = RELAY.host;
  cab['x-central-via'] = 'vps';

  const ida = http.request({
    hostname: RELAY.hostname,
    port: RELAY.port,
    method: req.method,
    path: req.url,
    headers: cab,
    timeout: 120_000,
  }, (volta) => {
    if (volta.statusCode === 401) registrarFalha(ip);
    const h = { ...volta.headers, 'cache-control': 'no-store' };
    delete h.connection; delete h['keep-alive'];
    res.writeHead(volta.statusCode || 502, h);
    volta.pipe(res);
  });

  ida.on('timeout', () => ida.destroy(new Error('timeout')));
  ida.on('error', (e) => {
    if (res.headersSent) return res.destroy();
    json(res, 502, {
      error: 'agente-offline',
      detalhe: e.message === 'timeout'
        ? 'O seu Mac demorou demais para responder.'
        : 'O seu Mac nao esta conectado a VPS agora. Abra o app Central do Mac (ele religa o tunel) ou confira se o Mac esta ligado e com internet.',
    });
  });
  req.pipe(ida);
}

/* ---------- Next ---------- */
const app = next({ dev: false, hostname: '0.0.0.0', port: PORTA });
const handle = app.getRequestHandler();
await app.prepare();

http.createServer((req, res) => {
  const url = parse(req.url, true);
  if (url.pathname === '/healthz') return json(res, 200, { ok: true });
  if (url.pathname.startsWith('/api/') && !LOCAIS_VPS.has(url.pathname)) return repassar(req, res);
  handle(req, res, url);
}).listen(PORTA, '0.0.0.0', () => {
  console.log(`Central do Mac (VPS) em :${PORTA}, relay -> ${RELAY.href}`);
});
