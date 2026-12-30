import { run } from '@/lib/sh';
import { homedir } from '@/lib/safety';

export const dynamic = 'force-dynamic';
const HOME = homedir();

/** O lsof escreve espaco como \\x20 e corta o nome em 9 letras. */
const nome = (t) => t.replace(/\\x([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).trim();

export async function GET(req) {
  const horas = Math.min(168, Math.max(1, Number(new URL(req.url).searchParams.get('horas')) || 24));

  const [recentes, portas, agentes, login, conexoes, discos, wifi, usuarios, dns] = await Promise.all([
    run('find', [
      `${HOME}/Documents`, `${HOME}/Desktop`, `${HOME}/Downloads`,
      '-type', 'f', '-mmin', `-${horas * 60}`, '-size', '+1M',
      '-not', '-path', '*/node_modules/*', '-not', '-path', '*/.next/*', '-not', '-path', '*/.git/*',
      '-print',
    ], { timeout: 120000 }),
    run('lsof', ['+c0', '-nP', '-iTCP', '-sTCP:LISTEN'], { timeout: 20000 }),
    run('launchctl', ['list'], { timeout: 10000 }),
    run('osascript', ['-e', 'tell application "System Events" to get the name of every login item'], { timeout: 10000 }),
    run('lsof', ['+c0', '-nP', '-iTCP', '-sTCP:ESTABLISHED'], { timeout: 20000 }),
    run('df', ['-h'], { timeout: 10000 }),
    run('networksetup', ['-getairportnetwork', 'en0'], { timeout: 8000 }),
    run('who', [], { timeout: 8000 }),
    run('scutil', ['--dns'], { timeout: 8000 }),
  ]);

  // conexoes de saida ativas, agrupadas por processo e destino
  const saidas = new Map();
  for (const l of conexoes.stdout.trim().split('\n').slice(1)) {
    const c = l.trim().split(/\s+/);
    if (c.length < 9) continue;
    const alvo = (c[8] || '').split('->')[1];
    if (!alvo) continue;
    // a porta vem depois do ultimo dois-pontos: IPv6 tem varios
    const corte = alvo.lastIndexOf(':'), destino = alvo.slice(0, corte).replace(/^\[|\]$/g, '');
    const chave = `${c[0]}|${destino}`;
    if (!saidas.has(chave)) saidas.set(chave, { processo: nome(c[0]), pid: c[1], destino, portas: new Set() });
    saidas.get(chave).portas.add(alvo.slice(corte + 1));
  }

  // volumes montados
  const volumes = discos.stdout.trim().split('\n').slice(1).map((l) => {
    const c = l.trim().split(/\s+/);
    const ponto = c.slice(8).join(' ');
    return { fs: c[0], tamanho: c[1], usado: c[2], livre: c[3], uso: c[4], ponto };
  }).filter((v) => v.ponto && !v.ponto.startsWith('/System/Volumes/') && v.fs !== 'devfs' && v.fs !== 'map');

  const arquivos = recentes.stdout.trim().split('\n').filter(Boolean).slice(0, 60);

  const escutando = portas.stdout.trim().split('\n').slice(1).map((l) => {
    const c = l.trim().split(/\s+/);
    return { processo: nome(c[0]), pid: c[1], usuario: c[2], endereco: c[8] };
  }).filter((p) => p.endereco);

  const carregados = agentes.stdout.trim().split('\n').slice(1).map((l) => {
    const c = l.trim().split(/\s+/);
    return { pid: c[0] === '-' ? null : c[0], status: c[1], label: c.slice(2).join(' ') };
  }).filter((a) => a.label && !a.label.startsWith('com.apple.'));

  return Response.json({
    horas,
    arquivos,
    escutando,
    agentes: carregados.slice(0, 80),
    loginItems: login.stdout.trim() ? login.stdout.trim().split(', ') : [],
    conexoes: [...saidas.values()]
      .map((s2) => ({ ...s2, portas: [...s2.portas] }))
      .sort((a, b) => b.portas.length - a.portas.length)
      .slice(0, 40),
    volumes,
    wifi: (wifi.stdout.match(/Current Wi-Fi Network:\s*(.+)/) || [])[1]?.trim() || null,
    sessoes: usuarios.stdout.trim().split('\n').filter(Boolean).map((l) => l.trim().replace(/\s+/g, ' ')),
    dnsServidores: [...new Set((dns.stdout.match(/nameserver\[\d\] : (\S+)/g) || []).map((m) => m.split(': ')[1]))],
  });
}
