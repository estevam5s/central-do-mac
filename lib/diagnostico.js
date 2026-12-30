'use client';
import { base, getToken, porta, modo, preferenciaModo, ehLocal } from '@/lib/cliente';

/** Identifica o navegador, porque cada um bloqueia localhost de um jeito. */
export function navegador() {
  if (typeof navigator === 'undefined') return { nome: 'desconhecido' };
  const ua = navigator.userAgent;
  if (typeof navigator.brave !== 'undefined') return { nome: 'Brave', motor: 'chromium', pedePermissao: true };
  if (/Firefox\//.test(ua)) return { nome: 'Firefox', motor: 'gecko' };
  if (/Edg\//.test(ua)) return { nome: 'Edge', motor: 'chromium', pedePermissao: true };
  if (/Chrome\//.test(ua)) return { nome: 'Chrome', motor: 'chromium', pedePermissao: true };
  if (/Safari\//.test(ua)) return { nome: 'Safari', motor: 'webkit', bloqueiaSempre: true };
  return { nome: 'desconhecido' };
}

/** A pagina está em https e o alvo e loopback? Entao vale a regra de rede local. */
export function precisaPermissaoRedeLocal() {
  if (typeof window === 'undefined') return false;
  return window.location.protocol === 'https:' && !ehLocal();
}

/**
 * Diagnostico completo. Pela VPS, primeiro olha o tunel; se ele estiver de pe,
 * testa o token pelo proprio tunel. Se cair (e o modo permitir), sonda o
 * agente direto em 127.0.0.1, que so funciona com o navegador no proprio Mac.
 */
export async function diagnosticar() {
  if (ehLocal() || preferenciaModo() === 'direto') return diagnosticarDireto();
  const nav = navegador();
  const passos = [];

  let vps = null;
  try {
    const r = await fetch('/api/hospedado', { cache: 'no-store' });
    vps = r.ok ? await r.json() : null;
  } catch { /* sem internet */ }
  if (!vps) {
    passos.push({ ok: false, titulo: 'A VPS não respondeu', detalhe: 'Confira a sua conexão com a internet.', causa: 'vps' });
    return { passos, causa: 'vps', nav, alcancavel: false };
  }
  passos.push({ ok: true, titulo: 'VPS no ar', detalhe: `${location.host} respondeu.` });

  if (vps.tunel?.online) {
    passos.push({ ok: true, titulo: 'Túnel do Mac conectado', detalhe: vps.tunel.host ? `O Mac ${vps.tunel.host} está ligado à VPS.` : 'O seu Mac está ligado à VPS.' });
    const tok = getToken();
    if (!tok) {
      passos.push({ ok: false, titulo: 'Sem token neste navegador', detalhe: 'Cole o token de pareamento abaixo, ou abra o link pareado pelo app Central do Mac.', causa: 'token' });
      return { passos, causa: 'token', nav, alcancavel: true };
    }
    const r = await fetch('/api/agente', { cache: 'no-store', headers: { 'x-mac-control-token': tok } });
    if (r.ok) {
      const a = await r.json();
      passos.push({ ok: true, titulo: 'Pareado', detalhe: `Conectado a ${a.host} pelo túnel.` });
      return { passos, causa: null, nav, alcancavel: true, agente: a };
    }
    let corpo = {}; try { corpo = await r.json(); } catch {}
    const causa = r.status === 401 ? 'token' : r.status === 429 ? 'bloqueio' : 'outro';
    passos.push({ ok: false, titulo: r.status === 401 ? 'Token recusado pelo Mac' : `O Mac respondeu ${r.status}`, detalhe: corpo.detalhe || '', causa });
    return { passos, causa, nav, alcancavel: true };
  }

  passos.push({
    ok: false, titulo: 'Túnel do Mac fora do ar',
    detalhe: 'O Mac não está ligado à VPS agora. Abra o app Central do Mac (ele religa o túnel) ou confira se o Mac está ligado e com internet.',
    causa: 'tunel',
  });
  if (preferenciaModo() === 'relay') return { passos, causa: 'tunel', nav, alcancavel: false };

  const d = await diagnosticarDireto();
  const todos = [...passos, ...d.passos.map((p) => ({ ...p, titulo: `Direto: ${p.titulo}` }))];
  return { ...d, passos: todos, causa: d.causa ? 'tunel' : null };
}

/**
 * Sonda direta em tres etapas para separar as causas possiveis:
 *  1. no-cors: a conexao TCP com 127.0.0.1 acontece?
 *  2. cors sem token: o agente responde e o CORS passa?
 *  3. cors com token: o pareamento vale?
 */
async function diagnosticarDireto() {
  const url = `${base(ehLocal() ? 'local' : 'direto')}/api/agente`;
  const passos = [];
  const nav = navegador();

  // 1
  let alcancavel = false;
  try {
    await fetch(url, { mode: 'no-cors', cache: 'no-store' });
    alcancavel = true;
    passos.push({ ok: true, titulo: `Alcancei 127.0.0.1:${porta()}`, detalhe: 'O agente aceitou a conexão.' });
  } catch {
    const lna = precisaPermissaoRedeLocal();
    if (nav.bloqueiaSempre) {
      passos.push({
        ok: false, titulo: `O ${nav.nome} bloqueia isto de vez`,
        detalhe: 'O WebKit não permite que uma página https fale com o seu localhost, e não há ajuste para liberar. Use o Chrome ou a versão local.',
        causa: 'navegador',
      });
      return { passos, causa: 'navegador', nav, alcancavel };
    }
    if (lna) {
      passos.push({
        ok: false, titulo: 'Acesso a rede local negado pelo navegador',
        detalhe: `O ${nav.nome} exige a sua permissão para um site público falar com 127.0.0.1. O aviso aparece na barra de endereço. Se você recusou antes, precisa reativar em Configurações do site.`,
        causa: 'permissao',
      });
      return { passos, causa: 'permissao', nav, alcancavel };
    }
    passos.push({
      ok: false, titulo: `Não alcancei 127.0.0.1:${porta()}`,
      detalhe: 'O agente pode estar parado. Abra o app Central do Mac no seu Mac.',
      causa: 'agente',
    });
    return { passos, causa: 'agente', nav, alcancavel };
  }

  // 2
  let semToken;
  try {
    semToken = await fetch(url, { mode: 'cors', cache: 'no-store' });
    passos.push({ ok: true, titulo: 'CORS liberado', detalhe: `O agente reconhece a origem ${location.origin}.` });
  } catch {
    passos.push({
      ok: false, titulo: 'CORS recusado',
      detalhe: 'O agente respondeu, mas o navegador barrou a leitura. Quase sempre e origem não autorizada, ou o agente não foi reiniciado depois do parear.sh.',
      causa: 'cors',
    });
    return { passos, causa: 'cors', nav, alcancavel };
  }

  if (semToken.status === 403) {
    let corpo = {}; try { corpo = await semToken.json(); } catch {}
    passos.push({ ok: false, titulo: 'Origem não autorizada', detalhe: corpo.detalhe || '', causa: 'origem' });
    return { passos, causa: 'origem', nav, alcancavel };
  }

  // 3
  const tok = getToken();
  if (!tok) {
    passos.push({ ok: false, titulo: 'Sem token neste navegador', detalhe: 'Cole o token de pareamento abaixo.', causa: 'token' });
    return { passos, causa: 'token', nav, alcancavel };
  }
  const r = await fetch(url, { mode: 'cors', cache: 'no-store', headers: { 'x-mac-control-token': tok } });
  if (r.ok) {
    const a = await r.json();
    passos.push({ ok: true, titulo: 'Pareado', detalhe: `Conectado a ${a.host}.` });
    return { passos, causa: null, nav, alcancavel, agente: a };
  }
  let corpo = {}; try { corpo = await r.json(); } catch {}
  passos.push({
    ok: false,
    titulo: r.status === 401 ? 'Token recusado' : `Agente respondeu ${r.status}`,
    detalhe: corpo.detalhe || 'Confira se o token é o mesmo mostrado por ./parear.sh e se o agente foi reiniciado depois.',
    causa: r.status === 401 ? 'token' : 'outro',
  });
  return { passos, causa: r.status === 401 ? 'token' : 'outro', nav, alcancavel };
}
