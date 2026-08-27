export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({
    hospedado: Boolean(process.env.VERCEL),
    regiao: process.env.VERCEL_REGION || null,
    aviso: 'Esta e a casca hospedada. Os dados vem do agente que roda no seu Mac.',
  });
}
