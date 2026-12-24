'use client';

/**
 * Todo fetch do painel passa por aqui. Tres situacoes:
 *
 *  local   pagina servida pelo proprio agente (127.0.0.1:4177): mesma origem, sem token.
 *  relay   pagina servida pela VPS (mac.estevamsouza.com.br): fala com a PROPRIA
 *          origem e a VPS repassa ao Mac pelo tunel. Funciona de qualquer
 *          lugar (celular, outro computador) e nao pede "acesso a rede local".
 *  direto  pagina da VPS, mas falando com http://127.0.0.1:4177 no Mac onde o
 *          navegador esta. Recuo automatico quando o tunel cai.
 *
 * O token de pareamento vai no cabecalho x-mac-control-token nos modos relay
 * e direto; quem confere e o Mac (portao do tunel e middleware do agente).
 */

const CHAVE_TOKEN = 'mac-control:token';
const CHAVE_PORTA = 'mac-control:porta';
const CHAVE_MODO = 'mac-control:modo'; // 'auto' | 'relay' | 'direto'

let modoEmUso = null; // decidido na primeira conexao bem sucedida

export function ehLocal() {
  if (typeof window === 'undefined') return true;
  return ['127.0.0.1', 'localhost', '::1'].includes(window.location.hostname);
}

export function porta() {
  if (typeof window === 'undefined') return 4177;
  if (ehLocal()) return Number(window.location.port) || 4177;
  try { return Number(localStorage.getItem(CHAVE_PORTA)) || 4177; } catch { return 4177; }
}

export function preferenciaModo() {
  if (typeof window === 'undefined') return 'auto';
  try { return localStorage.getItem(CHAVE_MODO) || 'auto'; } catch { return 'auto'; }
}

export function setPreferenciaModo(m) {
  try { localStorage.setItem(CHAVE_MODO, m); } catch {}
  modoEmUso = null;
}

/** Modo efetivo agora: local, relay ou direto. */
export function modo() {
  if (ehLocal()) return 'local';
  if (modoEmUso) return modoEmUso;
  const p = preferenciaModo();
  return p === 'direto' ? 'direto' : 'relay';
}

export function base(m = modo()) {
  if (typeof window === 'undefined') return '';
  return m === 'direto' ? `http://127.0.0.1:${porta()}` : '';
}

/** Descricao curta de para onde as chamadas estao indo. */
export function destino() {
  const m = modo();
  if (m === 'local') return 'agente local';
  if (m === 'relay') return 'seu Mac, pelo tunel da VPS';
  return `127.0.0.1:${porta()}`;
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

async function tentar(m, rota, opcoes) {
  const cabecalhos = { ...(opcoes.headers || {}) };
  if (opcoes.body) cabecalhos['content-type'] = 'application/json';
  if (m !== 'local') {
    const t = getToken();
    if (!t) throw new ErroAgente('sem-token', 'Este navegador ainda nao foi pareado com o seu Mac.');
    cabecalhos['x-mac-control-token'] = t;
  }

  let r;
  try {
    r = await fetch(base(m) + rota, { ...opcoes, headers: cabecalhos, mode: m === 'direto' ? 'cors' : 'same-origin', cache: 'no-store' });
  } catch {
    throw new ErroAgente(
      'agente-offline',
      m === 'local' ? 'O agente parou de responder.'
        : m === 'relay' ? 'Nao consegui falar com a VPS. Confira a sua internet.'
          : `Nao consegui falar com o agente em 127.0.0.1:${porta()}. Ele esta rodando neste Mac?`
    );
  }

  if (!r.ok) {
    let corpo = {};
    try { corpo = await r.json(); } catch {}
    throw new ErroAgente(corpo.error || 'erro', corpo.detalhe || `HTTP ${r.status}`, r.status);
  }
  return r.json();
}

/**
 * fetch com base, token e erros tipados. No modo automatico, se o tunel
 * estiver fora (502 agente-offline), tenta o agente direto em 127.0.0.1:
 * funciona quando o navegador esta no proprio Mac.
 */
export async function api(rota, opcoes = {}) {
  const m = modo();
  try {
    const r = await tentar(m, rota, opcoes);
    if (!ehLocal()) modoEmUso = m;
    return r;
  } catch (e) {
    if (m === 'relay' && e.tipo === 'agente-offline' && preferenciaModo() === 'auto') {
      const r = await tentar('direto', rota, opcoes);
      modoEmUso = 'direto';
      return r;
    }
    throw e;
  }
}

/** Testa a conexao e devolve a identidade do agente. */
export async function verificar() {
  modoEmUso = null;
  return api('/api/agente');
}

/** Estado da VPS e do tunel (sem token). So faz sentido fora do local. */
export async function estadoVps() {
  if (ehLocal()) return null;
  try {
    const r = await fetch('/api/hospedado', { cache: 'no-store' });
    return r.ok ? r.json() : null;
  } catch { return null; }
}
