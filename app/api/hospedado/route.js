export const dynamic = 'force-dynamic';

/**
 * So existe na copia hospedada (VPS). Diz se a interface esta na nuvem e se
 * o tunel do Mac esta de pe, sem precisar de token: nao revela nada do Mac
 * alem de "alcancavel ou nao".
 */
export async function GET() {
  const hospedado = process.env.CENTRAL_HOSPEDADO === '1' || Boolean(process.env.VERCEL);
  let tunel = { online: false };
  if (hospedado) {
    const relay = process.env.CENTRAL_RELAY || 'http://host.docker.internal:14177';
    try {
      const r = await fetch(`${relay}/__tunel/saude`, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
      tunel = r.ok ? { online: true, ...(await r.json()) } : { online: false };
    } catch { /* tunel caido */ }
  }
  return Response.json({
    hospedado,
    onde: hospedado ? 'vps' : 'local',
    relay: hospedado,
    tunel,
    aviso: 'A interface vem da VPS. Os dados vem do agente que roda no seu Mac, pelo tunel.',
  }, { headers: { 'cache-control': 'no-store' } });
}
