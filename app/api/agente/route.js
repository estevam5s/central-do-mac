import os from 'node:os';
import { tokenPath } from '@/lib/token';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({
    agente: 'central-do-mac',
    versao: '2.0.0',
    host: os.hostname(),
    usuario: os.userInfo().username,
    macos: os.release(),
    arch: os.arch(),
    desde: Math.round(process.uptime()),
    tokenEm: tokenPath(),
  });
}
