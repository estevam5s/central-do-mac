import os from 'node:os';
import { run } from '@/lib/sh';
import { avaliarProcesso } from '@/lib/processos';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const url = new URL(req.url);
  const ordem = url.searchParams.get('ordem') === 'mem' ? 'm' : 'r';

  const r = await run('ps', ['-Aco', 'pid,ppid,user,pcpu,pmem,rss,etime,state,comm', `-${ordem}`], { timeout: 20000 });
  const linhas = r.stdout.trim().split('\n').slice(1);

  const processos = linhas.map((l) => {
    const c = l.trim().split(/\s+/);
    const nome = c.slice(8).join(' ');
    const pid = Number(c[0]);
    return {
      pid, ppid: Number(c[1]), usuario: c[2],
      cpu: Number(c[3]), mem: Number(c[4]), rss: Number(c[5]) * 1024,
      tempo: c[6], estado: c[7], nome,
      ...avaliarProcesso(nome, pid, c[2]),
    };
  }).filter((p) => p.pid);

  return Response.json({
    processos,
    total: processos.length,
    meus: processos.filter((p) => p.usuario === os.userInfo().username).length,
    totalMem: os.totalmem(),
    cpus: os.cpus().length,
  });
}
