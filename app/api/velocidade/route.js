import { run } from '@/lib/sh';
export const dynamic = 'force-dynamic';
export async function POST() {
  if (globalThis.__vel) return Response.json({ error: 'ocupado', detalhe: 'Já existe uma medição em andamento.' }, { status: 409 });
  globalThis.__vel = true;
  try {
    const r = await run('/usr/bin/networkQuality', ['-c'], { timeout: 60000 }); let d;
    try { d = JSON.parse(r.stdout); } catch { return Response.json({ error: 'rede', detalhe: 'O macOS não conseguiu medir agora.' }, { status: 502 }); }
    return Response.json({ baixa: d.dl_throughput, sobe: d.ul_throughput, resposta: d.responsiveness, atraso: d.base_rtt, quando: Date.now() });
  } finally { globalThis.__vel = false; }
}
