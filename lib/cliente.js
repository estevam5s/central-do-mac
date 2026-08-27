'use client';

/**
 * Todo fetch do painel passa por aqui.
 * Servido de 127.0.0.1  -> fala com a propria origem, sem token.
 * Servido da Vercel     -> fala com http://127.0.0.1:4177 no SEU Mac, com token.
 *
 * O navegador roda na sua maquina, entao "localhost" continua sendo o seu Mac
 * mesmo quando a pagina veio da nuvem.
 */

const CHAVE_TOKEN = 'mac-control:token';
const CHAVE_PORTA = 'mac-control:porta';

export function ehLocal() {
  if (typeof window === 'undefined') return true;
  return ['127.0.0.1', 'localhost', '::1'].includes(window.location.hostname);
}

export function porta() {
  if (typeof window === 'undefined') return 4177;
  if (ehLocal()) return Number(window.location.port) || 4177;
  try { return Number(localStorage.getItem(CHAVE_PORTA)) || 4177; } catch { return 4177; }
}

export function base() {
  if (typeof window === 'undefined') return '';
  return ehLocal() ? '' : `http://127.0.0.1:${porta()}`;
}

export function getToken() {
  if (typeof window === 'undefined') return '';
  try { return localStorage.getItem(CHAVE_TOKEN) || ''; } catch { return ''; }
}

export function setPareamento(tok, prt) {
  try {
    localStorage.setItem(CHAVE_TOKEN, (tok || '').trim());
    if (prt) localStorage.setItem(CHAVE_PORTA, String(prt));
  } catch { /* modo privado */ }
}

export function limparPareamento() {
  try { localStorage.removeItem(CHAVE_TOKEN); localStorage.removeItem(CHAVE_PORTA); } catch {}
}

export class ErroAgente extends Error {
  constructor(tipo, detalhe, status) {
    super(detalhe || tipo);
    this.tipo = tipo; this.detalhe = detalhe; this.status = status;
  }
}

/** fetch com base, token e erros tipados. */
export async function api(rota, opcoes = {}) {
  const cabecalhos = { ...(opcoes.headers || {}) };
  if (opcoes.body) cabecalhos['content-type'] = 'application/json';
  if (!ehLocal()) {
    const t = getToken();
    if (!t) throw new ErroAgente('sem-token', 'Este navegador ainda nao foi pareado com o seu Mac.');
    cabecalhos['x-mac-control-token'] = t;
  }

  let r;
  try {
    r = await fetch(base() + rota, { ...opcoes, headers: cabecalhos, mode: 'cors' });
  } catch {
    throw new ErroAgente(
      'agente-offline',
      ehLocal() ? 'O agente parou de responder.'
        : `Nao consegui falar com o agente em 127.0.0.1:${porta()}. Ele esta rodando no seu Mac?`
    );
  }

  if (!r.ok) {
    let corpo = {};
    try { corpo = await r.json(); } catch {}
    throw new ErroAgente(corpo.error || 'erro', corpo.detalhe || `HTTP ${r.status}`, r.status);
  }
  return r.json();
}

/** Testa a conexao e devolve a identidade do agente. */
export async function verificar() {
  return api('/api/agente');
}
