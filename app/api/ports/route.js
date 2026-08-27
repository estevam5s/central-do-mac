import { run } from '@/lib/sh';
import { avaliarProcesso } from '@/lib/processos';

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

  const lista = [...mapa.values()].map((p) => ({
    ...p,
    ...avaliarProcesso(p.comando, p.pid, p.usuario),
  })).sort((a, b) => a.porta - b.porta);

  return Response.json({
    portas: lista,
    total: lista.length,
    locais: lista.filter((p) => p.local).length,
    expostas: lista.filter((p) => !p.local && p.proto === 'TCP').length,
  });
}
