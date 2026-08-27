import { COMMAND_CATALOG, SAFE_COMMANDS } from '@/lib/commands';
import { PROTECTED_LIST } from '@/lib/safety';
export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({
    catalogo: COMMAND_CATALOG,
    seguros: Object.keys(SAFE_COMMANDS),
    protegidos: PROTECTED_LIST,
  });
}
