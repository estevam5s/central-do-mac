import { spawn } from 'node:child_process';
import os from 'node:os';
import { config, sshArgs, chavePath, remoto, pastaRemota } from '@/lib/vps';
import { assertReadable } from '@/lib/safety';
import { criar, ler, listar, atualizarSync } from '@/lib/tarefas';
import { record } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const t = await ler(id);
    return t ? Response.json(t) : Response.json({ error: 'Tarefa não encontrada.' }, { status: 404 });
  }
  return Response.json({ tarefas: await listar(20) });
}

export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: 'JSON inválido.' }, { status: 400 }); }

  const { caminhos = [], rotulo = '', dryRun = false, comprimir = true, excluirCaches = true } = body;
  if (!Array.isArray(caminhos) || !caminhos.length) {
    return Response.json({ error: 'Nenhum caminho selecionado.' }, { status: 400 });
  }
  if (caminhos.length > 500) return Response.json({ error: 'Seleção grande demais (limite 500).' }, { status: 400 });

  const cfg = await config();
  if (!cfg) return Response.json({ error: 'VPS não configurada.' }, { status: 400 });

  // valida cada caminho antes de qualquer coisa
  const validos = [];
  for (const c of caminhos) {
    const chk = assertReadable(c);
    if (!chk.ok) return Response.json({ error: `Caminho inválido: ${c}` }, { status: 400 });
    validos.push(chk.path);
  }

  const carimbo = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const destino = pastaRemota(cfg, rotulo ? `${carimbo}_${rotulo.replace(/[^\w-]/g, '-').slice(0, 40)}` : carimbo);

  // cria a pasta remota antes de mandar qualquer byte
  if (!dryRun) {
    const mk = await remoto(cfg, `mkdir -p '${destino}' && echo ok`, 30000);
    if (!mk.ok) {
      return Response.json({ error: `Não consegui criar ${destino} na VPS: ${mk.motivo}` }, { status: 502 });
    }
  }

  const tarefa = await criar('backup', {
    destino, caminhos: validos, rotulo, dryRun,
    maquina: os.hostname().replace(/\.local$/, ''),
    vps: `${cfg.usuario}@${cfg.host}`,
  });

  const excluir = excluirCaches
    ? ['node_modules', '.next', '.turbo', '__pycache__', '.venv', 'target', '.git/objects/pack/tmp*',
       '.DS_Store', '._*', 'Caches', 'DerivedData', '*.sock']
    : ['.DS_Store', '._*'];

  const args = [
    '-a', '--info=progress2', '--no-inc-recursive', '--human-readable',
    ...(comprimir ? ['-z'] : []),
    ...(dryRun ? ['--dry-run', '--stats'] : []),
    ...excluir.flatMap((e) => ['--exclude', e]),
    '-e', `ssh ${sshArgs(cfg, []).slice(0, -1).join(' ')}`,
    ...validos,
    `${cfg.usuario}@${cfg.host}:${destino}/`,
  ];

  const p = spawn('rsync', args, { detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
  atualizarSync(tarefa.id, { estado: 'rodando', pid: p.pid, comando: `rsync ${args.slice(0, 6).join(' ')} ...` });

  let buffer = '';
  const consumir = (chunk) => {
    buffer += chunk.toString();
    const partes = buffer.split(/[\r\n]/);
    buffer = partes.pop() || '';
    for (const linha of partes) {
      const l = linha.trim();
      if (!l) continue;
      // 1,234,567  45%   12.34MB/s    0:00:12 (xfr#3, to-chk=10/42)
      const m = l.match(/^([\d,.]+)\s+(\d+)%\s+([\d.]+\S+\/s)\s+(\S+)(?:\s+\(xfr#(\d+),\s*to-chk=(\d+)\/(\d+)\))?/);
      if (m) {
        atualizarSync(tarefa.id, {
          enviado: Number(m[1].replace(/[,.]/g, '')),
          progresso: Number(m[2]),
          velocidade: m[3],
          decorrido: m[4],
          arquivos: m[5] ? Number(m[5]) : undefined,
          restantes: m[6] ? Number(m[6]) : undefined,
          totalArquivos: m[7] ? Number(m[7]) : undefined,
        });
      } else if (l.length < 200) {
        atualizarSync(tarefa.id, { linha: l });
      }
    }
  };
  p.stdout.on('data', consumir);
  p.stderr.on('data', (c) => atualizarSync(tarefa.id, { linha: c.toString().trim().slice(0, 200) }));

  p.on('close', async (code) => {
    const fim = { estado: code === 0 ? 'concluida' : 'falhou', codigo: code, progresso: code === 0 ? 100 : undefined };
    if (code === 0 && !dryRun) {
      const du = await remoto(cfg, `du -sb '${destino}' 2>/dev/null | cut -f1`, 60000);
      fim.tamanhoRemoto = Number(du.stdout.trim()) || 0;
    }
    atualizarSync(tarefa.id, fim);
    await record({
      action: dryRun ? 'vps:simulacao' : 'vps:backup',
      destino, itens: validos.length, codigo: code,
      tamanho: fim.tamanhoRemoto || 0, alvos: validos.slice(0, 50),
    });
  });
  p.unref();

  return Response.json({ tarefa: await ler(tarefa.id) });
}
