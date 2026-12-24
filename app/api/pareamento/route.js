import { token, tokenPath, origensPermitidas } from '@/lib/token';

export const dynamic = 'force-dynamic';

/**
 * Mostra o token para o proprio usuario, na propria maquina.
 * Uma pagina de outra origem nunca chega aqui: o middleware exige o token
 * justamente para isso, entao quem ja tem nao ganha nada, e quem nao tem
 * nao consegue ler.
 */
export async function GET(req) {
  const origem = req.headers.get('origin');
  const host = (req.headers.get('host') || '').split(':')[0];
  const local = ['127.0.0.1', 'localhost', '::1'].includes(host);
  if (!local || (origem && !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:|$)/.test(origem))) {
    return Response.json({ error: 'Esta rota so responde na propria maquina.' }, { status: 403 });
  }

  const porta = Number((req.headers.get('host') || '').split(':')[1]) || 4177;
  const t = token();
  return Response.json({
    token: t,
    arquivo: tokenPath(),
    porta,
    origens: origensPermitidas(),
  });
}
