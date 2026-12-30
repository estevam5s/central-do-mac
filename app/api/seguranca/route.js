import { seguranca } from '@/lib/mac';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json(await seguranca()); }
