import { ler, salvar, CONDICOES, ACOES, arquivo, normalizarRegra } from '@/lib/regras';
import { record } from '@/lib/audit';
import { sinais, avaliar, ciclo, executarRegra, notificarMac, estadoVigia } from '@/lib/agente';

export const dynamic = 'force-dynamic';

function proxima(cfg) {
  if (!cfg.ativo) return null;
  return (cfg.ultimaChecagem || Date.now()) + Math.max(5, cfg.intervaloMin) * 60000;
}

export async function GET(req) {
  const cfg = await ler();
  const base = {
    ativo: cfg.ativo, intervaloMin: cfg.intervaloMin, notificarMac: cfg.notificarMac,
    ultimaChecagem: cfg.ultimaChecagem, proximaChecagem: proxima(cfg),
    historico: cfg.historico, vigia: estadoVigia(), arquivo: arquivo(),
  };
  // leve: so estado e historico, sem ler a maquina (para o polling da pagina)
  if (new URL(req.url).searchParams.get('leve') === '1') return Response.json(base);

  const s = await sinais();
  const regras = avaliar(cfg, s);
  return Response.json({
    ...base, sinais: s, regras,
    disparadas: regras.filter((r) => r.disparou).length,
    catalogo: { condicoes: CONDICOES, acoes: ACOES },
  });
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON inválido.' }, { status: 400 }); }

  if (body.acao === 'rodar') {
    const r = await ciclo({ origem: 'manual', forcar: true });
    if (r.ocupado) return Response.json({ error: 'ocupado', detalhe: 'O agente já está no meio de uma rodada.' }, { status: 409 });
    return Response.json({ eventos: r.eventos });
  }
  if (body.acao === 'executar') {
    if (body.confirmado !== true) return Response.json({ error: 'Confirmação ausente.' }, { status: 400 });
    const r = await executarRegra(String(body.regra || ''));
    return r.error ? Response.json({ error: r.error }, { status: 404 }) : Response.json(r);
  }
  if (body.acao === 'testarNotificacao') {
    await notificarMac('Agente da Central do Mac', 'As notificacoes do agente vao aparecer assim.', 'Teste');
    return Response.json({ ok: true });
  }
  if (body.acao === 'limparHistorico') {
    const cfg = await ler();
    cfg.historico = [];
    await salvar(cfg);
    await record({ action: 'agente:limpar-historico' });
    return Response.json({ ok: true });
  }

  const cfg = await ler();
  if (body.regras) cfg.regras = body.regras.slice(0, 40).map(normalizarRegra);
  if (body.ativo !== undefined) {
    // ao ligar, a primeira checagem acontece no proximo minuto
    if (body.ativo && !cfg.ativo) cfg.ultimaChecagem = 0;
    cfg.ativo = Boolean(body.ativo);
  }
  if (body.intervaloMin !== undefined) cfg.intervaloMin = Math.max(5, Math.min(1440, Number(body.intervaloMin) || 30));
  if (body.notificarMac !== undefined) cfg.notificarMac = Boolean(body.notificarMac);

  await salvar(cfg);
  await record({
    action: 'agente:config', ativo: cfg.ativo, intervaloMin: cfg.intervaloMin,
    regras: cfg.regras.filter((r) => r.ligada).length,
    automaticas: cfg.regras.filter((r) => r.ligada && r.executar && ACOES[r.acao]?.destrutiva).map((r) => r.nome),
  });
  return Response.json({ ok: true });
}
