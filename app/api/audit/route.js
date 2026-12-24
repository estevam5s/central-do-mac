import { readLog, auditPath } from '@/lib/audit';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({ arquivo: auditPath(), entradas: await readLog(500) });
}
