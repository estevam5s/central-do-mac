import { lerSerie, preverDisco, resumir } from '@/lib/serie';
export const dynamic = 'force-dynamic';
export async function GET(req) {
  const h = Math.max(1, Math.min(744, Number(new URL(req.url).searchParams.get('h')) || 24));
  const l = await lerSerie(h), semana = h >= 168 ? l.filter((x) => x.t > Date.now() - 6048e5) : await lerSerie(168);
  const cpus = l.map((x) => x.cpu).sort((a, b) => a - b);
  return Response.json({ pontos: resumir(l), leituras: l.length, desde: semana[0]?.t || null, disco: preverDisco(semana), cpu95: cpus[Math.floor(cpus.length * 0.95)] ?? null, recebido: l.reduce((s, x) => s + x.rx * 60, 0), enviado: l.reduce((s, x) => s + x.tx * 60, 0) });
}
