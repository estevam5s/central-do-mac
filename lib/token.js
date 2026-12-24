import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const DIR = path.join(os.homedir(), '.mac-control');
const ARQ = path.join(DIR, 'pareamento.txt');

let cache = null;

/** Token de pareamento: gerado uma vez, guardado com permissao 600. */
export function token() {
  if (cache) return cache;
  try {
    cache = fs.readFileSync(ARQ, 'utf8').trim();
    if (cache.length >= 32) return cache;
  } catch { /* gera abaixo */ }
  cache = crypto.randomBytes(24).toString('hex');
  try {
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(ARQ, cache + '\n', { mode: 0o600 });
  } catch { /* segue em memoria */ }
  return cache;
}

export function tokenPath() { return ARQ; }

/** Comparacao em tempo constante, para nao vazar o token por timing. */
export function tokenValido(recebido) {
  if (typeof recebido !== 'string') return false;
  const bom = Buffer.from(token());
  const teste = Buffer.from(recebido);
  if (bom.length !== teste.length) return false;
  return crypto.timingSafeEqual(bom, teste);
}

/** Origens externas autorizadas a falar com o agente. */
export function origensPermitidas() {
  const extra = (process.env.MAC_CONTROL_ORIGENS || '')
    .split(',').map((s) => s.trim()).filter(Boolean);
  let arquivo = [];
  try {
    arquivo = fs.readFileSync(path.join(DIR, 'origens.txt'), 'utf8')
      .split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#'));
  } catch { /* sem arquivo */ }
  return [...new Set([...extra, ...arquivo])];
}
