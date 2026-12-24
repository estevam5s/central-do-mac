import { NextResponse } from 'next/server';

const LOCAIS = ['127.0.0.1', 'localhost', '::1', '[::1]', '0.0.0.0'];

function ehLocal(origem) {
  if (!origem) return false;
  try {
    const u = new URL(origem);
    return LOCAIS.includes(u.hostname);
  } catch { return false; }
}

/**
 * Tres regras, nesta ordem:
 *  1. Na VPS, as rotas de API nao existem: elas so fazem sentido no agente
 *     local, que le o Mac de verdade. Devolvem 501 explicando.
 *  2. Requisicao vinda da propria maquina passa direto.
 *  3. Requisicao de outra origem (o site na VPS, no modo direto) precisa estar na lista de
 *     origens autorizadas E trazer o token de pareamento.
 */
export function middleware(req) {
  const url = new URL(req.url);
  const origem = req.headers.get('origin');
  const host = (req.headers.get('host') || '').split(':')[0];
  const ehApi = url.pathname.startsWith('/api/');

  // 1. hospedado (VPS): serve a interface, mas nao tem maquina para ler.
  //    O server.mjs ja repassa /api/* ao Mac antes de chegar aqui; se algo
  //    escapar, responde 501 em vez de executar no servidor.
  if (process.env.CENTRAL_HOSPEDADO === '1' || process.env.VERCEL) {
    if (ehApi && url.pathname !== '/api/hospedado') {
      return NextResponse.json({
        error: 'agente-ausente',
        detalhe: 'Esta rota so existe no agente local, que roda no seu Mac. A VPS apenas desenha a interface e repassa pelo tunel.',
      }, { status: 501 });
    }
    return NextResponse.next();
  }

  const cors = (resp) => {
    if (origem) {
      resp.headers.set('Access-Control-Allow-Origin', origem);
      resp.headers.set('Access-Control-Allow-Credentials', 'false');
      resp.headers.set('Access-Control-Allow-Headers', 'content-type, x-mac-control-token');
      resp.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      resp.headers.set('Access-Control-Max-Age', '600');
      // Chrome exige isto para deixar uma pagina publica falar com a rede local
      if (req.headers.get('access-control-request-private-network')) {
        resp.headers.set('Access-Control-Allow-Private-Network', 'true');
      }
      resp.headers.set('Vary', 'Origin');
    }
    return resp;
  };

  if (req.method === 'OPTIONS') return cors(new NextResponse(null, { status: 204 }));

  // 2. uso local direto
  const mesmaMaquina = LOCAIS.includes(host);
  if (mesmaMaquina && (!origem || ehLocal(origem))) return NextResponse.next();
  if (!mesmaMaquina) {
    return new NextResponse('Agente restrito a 127.0.0.1', { status: 403 });
  }

  // 3. origem externa: precisa de autorizacao explicita
  const permitidas = (process.env.MAC_CONTROL_ORIGENS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!permitidas.includes(origem) && !permitidas.includes('*')) {
    return cors(NextResponse.json({
      error: 'origem-nao-autorizada',
      detalhe: `A origem ${origem} nao esta liberada neste agente. Rode ./parear.sh <origem> para autorizar.`,
    }, { status: 403 }));
  }

  const recebido = req.headers.get('x-mac-control-token') || url.searchParams.get('token');
  if (!recebido || recebido !== process.env.MAC_CONTROL_TOKEN) {
    return cors(NextResponse.json({
      error: 'token-invalido',
      detalhe: 'Token de pareamento ausente ou incorreto.',
    }, { status: 401 }));
  }

  return cors(NextResponse.next());
}

export const config = { matcher: '/:path*' };
