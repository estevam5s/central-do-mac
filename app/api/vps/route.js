import os from 'node:os';
import { config, temChave, chavePublica, chavePath, remoto } from '@/lib/vps';

export const dynamic = 'force-dynamic';

export async function GET(req) {
  const acao = new URL(req.url).searchParams.get('acao') || 'estado';
  const cfg = await config();

  if (!cfg) {
    return Response.json({
      pronto: false, motivo: 'sem-config',
      detalhe: 'Não achei o dados-vps.md nem o ~/.mac-control/vps.json.',
    });
  }

  const chave = await temChave();
  const pub = await chavePublica();
  const base = {
    vps: { ...cfg }, chave: { existe: chave, caminho: chavePath(), publica: pub },
    maquina: os.hostname().replace(/\.local$/, ''),
  };

  if (!chave) {
    return Response.json({ ...base, pronto: false, motivo: 'sem-chave' });
  }

  // testa a conexao e ja traz o estado do disco remoto
  const r = await remoto(cfg, [
    'echo "---host"; hostname',
    'echo "---so"; uname -sr',
    'echo "---uptime"; uptime -p 2>/dev/null || uptime',
    'echo "---disco"; df -B1 / | tail -1',
    'echo "---rsync"; command -v rsync >/dev/null && echo sim || echo nao',
    'echo "---backups"; ls -1 /backups 2>/dev/null | head -30',
  ].join('; '), 30000);

  if (!r.ok) {
    return Response.json({
      ...base, pronto: false, motivo: r.motivo,
      detalhe: r.motivo === 'chave-nao-autorizada'
        ? 'A VPS respondeu, mas não aceita esta chave. Autorize com ssh-copy-id.'
        : r.stderr.slice(0, 200),
    });
  }

  const bloco = (n) => (r.stdout.split(`---${n}\n`)[1] || '').split('---')[0].trim();
  const d = bloco('disco').split(/\s+/);

  const remotoInfo = {
    host: bloco('host'), so: bloco('so'), uptime: bloco('uptime'),
    rsync: bloco('rsync') === 'sim',
    disco: d.length > 3 ? { total: Number(d[1]), usado: Number(d[2]), livre: Number(d[3]) } : null,
    pastas: bloco('backups').split('\n').filter(Boolean),
  };

  if (acao === 'listar') {
    const l = await remoto(cfg, `find /backups -mindepth 2 -maxdepth 2 -type d -printf '%p\\t%T@\\n' 2>/dev/null | sort -k2 -rn | head -50`, 30000);
    const itens = [];
    for (const linha of l.stdout.trim().split('\n').filter(Boolean)) {
      const [caminho, ts] = linha.split('\t');
      itens.push({ caminho, quando: Number(ts) * 1000 });
    }
    // tamanho de cada um
    if (itens.length) {
      const du = await remoto(cfg, `du -sb ${itens.map((i) => `'${i.caminho}'`).join(' ')} 2>/dev/null`, 60000);
      const tam = {};
      for (const l2 of du.stdout.trim().split('\n')) {
        const [b, p] = l2.split('\t'); if (p) tam[p] = Number(b);
      }
      itens.forEach((i) => { i.tamanho = tam[i.caminho] || 0; });
    }
    return Response.json({ ...base, pronto: true, remoto: remotoInfo, backups: itens });
  }

  return Response.json({ ...base, pronto: true, remoto: remotoInfo });
}
