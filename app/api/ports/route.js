import { run } from '@/lib/sh';
import { avaliarProcesso } from '@/lib/processos';
import os from 'node:os';

export const dynamic = 'force-dynamic';

/** Portas conhecidas: ajuda a reconhecer o que e o que. */
const CONHECIDAS = {
  3000: 'Next.js / React (padrao)', 3001: 'Next.js (alternativa)',
  4177: 'Central do Mac', 5173: 'Vite', 5432: 'PostgreSQL',
  5555: 'Prisma Studio', 6379: 'Redis', 8000: 'Django / Python',
  8080: 'HTTP alternativo', 8888: 'Jupyter', 9000: 'PHP-FPM / SonarQube',
  27017: 'MongoDB', 3306: 'MySQL / MariaDB', 11434: 'Ollama',
  5900: 'VNC', 7000: 'AirPlay', 49152: 'efemera',
};

/** Do executavel ate o bundle .app, para conseguir o icone real. */
function bundleDe(caminho) {
  const m = String(caminho || '').match(/^(\/.*?\.app)\/Contents\//);
  return m ? m[1] : null;
}

export async function GET() {
  const [tcp, udp] = await Promise.all([
    run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-FpcnuLT'], { timeout: 25000 }),
    run('lsof', ['-nP', '-iUDP', '-Fpcnu'], { timeout: 25000 }),
  ]);

  const parse = (saida, proto) => {
    const linhas = saida.trim().split('\n');
    const itens = [];
    let atual = {};
    for (const l of linhas) {
      const tipo = l[0], valor = l.slice(1);
      if (tipo === 'p') { atual = { pid: Number(valor) }; }
      else if (tipo === 'c') { atual.comando = valor; }
      else if (tipo === 'L') { atual.usuario = valor; }
      else if (tipo === 'n') {
        const endereco = valor;
        const m = endereco.match(/:(\d+)$/);
        if (!m) continue;
        const porta = Number(m[1]);
        const host = endereco.slice(0, endereco.lastIndexOf(':'));
        itens.push({
          ...atual, proto, porta, endereco, host,
          local: host === '127.0.0.1' || host === '[::1]' || host === 'localhost',
          servico: CONHECIDAS[porta] || '',
        });
      }
    }
    return itens;
  };

  const todas = [...parse(tcp.stdout, 'TCP'), ...parse(udp.stdout, 'UDP')];

  // agrupa por pid+porta para nao repetir IPv4/IPv6 do mesmo servidor
  const mapa = new Map();
  for (const p of todas) {
    const chave = `${p.pid}:${p.porta}:${p.proto}`;
    if (!mapa.has(chave)) mapa.set(chave, { ...p, enderecos: [p.endereco] });
    else mapa.get(chave).enderecos.push(p.endereco);
  }

  const pids = [...new Set([...mapa.values()].map((p) => p.pid))];

  // detalhes de cada processo numa chamada so
  const detalhes = new Map();
  if (pids.length) {
    const ps = await run('ps', ['-o', 'pid=,ppid=,user=,pcpu=,pmem=,rss=,etime=,lstart=,comm=', '-p', pids.join(',')], { timeout: 15000 });
    for (const l of ps.stdout.trim().split('\n')) {
      const c = l.trim().split(/\s+/);
      if (c.length < 9) continue;
      const pid = Number(c[0]);
      const caminho = c.slice(12).join(' ');
      detalhes.set(pid, {
        ppid: Number(c[1]), usuario: c[2], cpu: Number(c[3]), mem: Number(c[4]),
        rss: Number(c[5]) * 1024, tempo: c[6],
        desde: c.slice(7, 12).join(' '),
        caminho, bundle: bundleDe(caminho),
      });
    }
  }

  // conexoes estabelecidas por processo, para saber quem esta ativo
  const estab = await run('lsof', ['-nP', '-iTCP', '-sTCP:ESTABLISHED', '-Fpn'], { timeout: 20000 });
  const conexoes = new Map();
  let atualPid = null;
  for (const l of estab.stdout.split('\n')) {
    if (l[0] === 'p') atualPid = Number(l.slice(1));
    else if (l[0] === 'n' && atualPid) conexoes.set(atualPid, (conexoes.get(atualPid) || 0) + 1);
  }

  const lista = [...mapa.values()].map((p) => {
    const d = detalhes.get(p.pid) || {};
    return {
      ...p, ...d,
      conexoesAtivas: conexoes.get(p.pid) || 0,
      ...avaliarProcesso(p.comando, p.pid, p.usuario || d.usuario),
    };
  }).sort((a, b) => a.porta - b.porta);

  // agrupa por processo, para o grafico
  const porProcesso = {};
  for (const p of lista) {
    const k = p.comando;
    porProcesso[k] ||= { comando: k, portas: [], pids: new Set(), rss: 0, cpu: 0, bundle: p.bundle, expostas: 0, conexoes: 0 };
    const g = porProcesso[k];
    g.portas.push(p.porta);
    g.pids.add(p.pid);
    g.rss = Math.max(g.rss, p.rss || 0);
    g.cpu = Math.max(g.cpu, p.cpu || 0);
    g.bundle ||= p.bundle;
    if (!p.local) g.expostas++;
    g.conexoes = Math.max(g.conexoes, p.conexoesAtivas || 0);
  }

  return Response.json({
    portas: lista,
    processos: Object.values(porProcesso)
      .map((g) => ({ ...g, pids: [...g.pids] }))
      .sort((a, b) => b.portas.length - a.portas.length),
    total: lista.length,
    locais: lista.filter((p) => p.local).length,
    expostas: lista.filter((p) => !p.local && p.proto === 'TCP').length,
    tcp: lista.filter((p) => p.proto === 'TCP').length,
    udp: lista.filter((p) => p.proto === 'UDP').length,
    conexoesTotais: [...conexoes.values()].reduce((a, b) => a + b, 0),
    host: os.hostname().replace(/\.local$/, ''),
  });
}
