import { projetos } from '@/lib/mac';
import { homedir } from '@/lib/safety';
export const dynamic = 'force-dynamic';
export async function GET() { return Response.json({ itens: await projetos(), home: homedir() }); }
