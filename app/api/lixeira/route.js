import {
  analisar, apagar, esvaziar, validarItem, finderListar, finderEsvaziar,
  finderAbrir, mostrarNoFinder, abrirAjustesPrivacidade, mostrarApp,
} from '@/lib/lixeira';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const modo = new URL(req.url).searchParams.get('modo');
  if (modo === 'finder') {
    const f = await finderListar();
    await record({ action: 'lixeira:listar-finder', ok: f.ok, quantidade: f.itens?.length || 0 });
    return Response.json(f, { status: f.ok ? 200 : 502 });
  }
  const t0 = Date.now();
  const a = await analisar();
  await record({ action: 'lixeira:analisar', acesso: a.acesso, quantidade: a.resumo.quantidade, tamanho: a.resumo.tamanho, ms: Date.now() - t0 });
  return Response.json(a);
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON invalido.' }, { status: 400 }); }
  const { acao, dryRun = true } = body;

  if (acao === 'apagar') {
    const paths = body.paths;
    if (!Array.isArray(paths) || !paths.length) return Response.json({ error: 'Nenhum item selecionado.' }, { status: 400 });
    if (paths.length > 5000) return Response.json({ error: 'Lote grande demais (limite 5000).' }, { status: 400 });
    const r = await apagar(paths, { dryRun });
    if (!dryRun) await registrar('lixeira:apagar', r);
    return Response.json(r);
  }

  if (acao === 'esvaziar') {
    const antigosDias = Math.max(0, Math.min(3650, Number(body.antigosDias) || 0));
    const r = await esvaziar({ antigosDias, dryRun });
    if (r.semAcesso) {
      return Response.json({ error: 'sem-acesso', detalhe: 'Sem Acesso Total ao Disco. Use "Esvaziar pelo Finder".' }, { status: 403 });
    }
    if (!dryRun) await registrar(antigosDias ? `lixeira:esvaziar-${antigosDias}d` : 'lixeira:esvaziar', r);
    return Response.json({ ...r, antigosDias });
  }

  if (acao === 'esvaziar-finder') {
    if (body.confirmado !== true) return Response.json({ error: 'Confirmacao ausente.' }, { status: 400 });
    const r = await finderEsvaziar();
    await record({ action: 'lixeira:esvaziar-finder', ok: r.ok, motivo: r.motivo });
    return r.ok ? Response.json(r) : Response.json({ error: 'finder', detalhe: r.motivo || 'O Finder recusou.' }, { status: 502 });
  }

  if (acao === 'mostrar') {
    const v = await validarItem(body.path);
    if (!v.ok) return Response.json({ error: 'invalido', detalhe: v.motivo }, { status: 400 });
    await mostrarNoFinder(v.path);
    return Response.json({ ok: true });
  }
  if (acao === 'abrir-finder') { await finderAbrir(); return Response.json({ ok: true }); }
  if (acao === 'abrir-ajustes') { await abrirAjustesPrivacidade(); return Response.json({ ok: true }); }
  if (acao === 'mostrar-app') return Response.json({ ok: await mostrarApp() });

  return Response.json({ error: 'Acao desconhecida.' }, { status: 400 });
}

async function registrar(action, r) {
  await record({
    action,
    liberado: r.liberado,
    ok: r.resultados.filter((x) => x.status === 'removido').length,
    falhas: r.resultados.filter((x) => ['erro', 'bloqueado'].includes(x.status)).length,
    alvos: r.resultados.map((x) => x.path).slice(0, 200),
  });
}
