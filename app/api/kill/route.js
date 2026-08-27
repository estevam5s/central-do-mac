import { run } from '@/lib/sh';
import { avaliarProcesso } from '@/lib/processos';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

async function detalhes(pid) {
  const r = await run('ps', ['-o', 'pid=,ppid=,user=,pcpu=,pmem=,rss=,etime=,comm=', '-p', String(pid)], { timeout: 8000 });
  const l = r.stdout.trim();
  if (!l) return null;
  const c = l.split(/\s+/);
  return {
    pid: Number(c[0]), ppid: Number(c[1]), usuario: c[2],
    cpu: Number(c[3]), mem: Number(c[4]), rss: Number(c[5]) * 1024,
    tempo: c[6], comando: c.slice(7).join(' '),
  };
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON invalido.' }, { status: 400 }); }

  const { pids = [], sinal = 'TERM', dryRun = true, motivo = '' } = body;
  if (!Array.isArray(pids) || pids.length === 0) {
    return Response.json({ error: 'Nenhum PID informado.' }, { status: 400 });
  }
  if (pids.length > 200) return Response.json({ error: 'Lote grande demais.' }, { status: 400 });
  if (!['TERM', 'KILL', 'INT', 'HUP'].includes(sinal)) {
    return Response.json({ error: 'Sinal invalido.' }, { status: 400 });
  }

  const resultados = [];
  for (const bruto of pids) {
    const pid = Number(bruto);
    if (!Number.isInteger(pid) || pid <= 0) {
      resultados.push({ pid: bruto, status: 'invalido', detalhe: 'PID nao numerico.' });
      continue;
    }

    const info = await detalhes(pid);
    if (!info) {
      resultados.push({ pid, status: 'inexistente', detalhe: 'Processo ja nao esta rodando.' });
      continue;
    }

    const juizo = avaliarProcesso(info.comando, pid, info.usuario);
    if (!juizo.permitido) {
      resultados.push({ pid, ...info, status: 'bloqueado', detalhe: juizo.motivo });
      continue;
    }

    if (dryRun) {
      resultados.push({ pid, ...info, status: 'simulado', aviso: juizo.aviso, detalhe: juizo.motivo || '' });
      continue;
    }

    const r = await run('kill', [`-${sinal}`, String(pid)], { timeout: 8000 });
    if (r.code === 0) {
      // confirma que saiu de fato
      await new Promise((s) => setTimeout(s, 350));
      const ainda = await detalhes(pid);
      resultados.push({
        pid, ...info,
        status: ainda ? 'resistiu' : 'encerrado',
        detalhe: ainda ? `Recebeu SIG${sinal} mas continua vivo. Tente KILL.` : '',
      });
    } else {
      resultados.push({
        pid, ...info, status: 'erro',
        detalhe: (r.stderr || '').trim() || 'kill falhou. Processo de outro usuario exige sudo.',
      });
    }
  }

  await record({
    action: dryRun ? 'kill:simulacao' : `kill:${sinal}`,
    motivo, quantidade: pids.length,
    encerrados: resultados.filter((r) => r.status === 'encerrado').length,
    bloqueados: resultados.filter((r) => r.status === 'bloqueado').map((r) => `${r.pid} ${r.comando}`),
    alvos: resultados.map((r) => `${r.pid} ${r.comando || ''}`.trim()).slice(0, 100),
  });

  return Response.json({ dryRun, sinal, resultados });
}
