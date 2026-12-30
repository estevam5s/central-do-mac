import os from 'node:os';
import { run } from '@/lib/sh';

export const dynamic = 'force-dynamic';

function parseDf(out) {
  return out.trim().split('\n').slice(1).map((l) => {
    const c = l.trim().split(/\s+/);
    const mount = c.slice(8).join(' ') || c[c.length - 1];
    return { fs: c[0], size: c[1], used: c[2], avail: c[3], capacity: c[4], mount };
  });
}

function parseVmStat(out) {
  // 16 KB nos chips da Apple, 4 KB nos Intel: o vm_stat diz qual
  const page = Number(out.match(/page size of (\d+)/)?.[1]) || 4096;
  const m = {};
  for (const line of out.split('\n')) {
    const mt = line.match(/^(.+?):\s+(\d+)\.?$/);
    if (mt) m[mt[1].trim()] = Number(mt[2]) * page;
  }
  return {
    livre: (m['Pages free'] || 0) + (m['Pages speculative'] || 0),
    ativa: m['Pages active'] || 0,
    inativa: m['Pages inactive'] || 0,
    comprimida: m['Pages occupied by compressor'] || 0,
    wired: m['Pages wired down'] || 0,
  };
}

function parseTop(out) {
  const cpu = out.match(/CPU usage:\s*([\d.]+)% user,\s*([\d.]+)% sys,\s*([\d.]+)% idle/);
  const disco = out.match(/Disks:\s*(\d+)\/(\S+) read,\s*(\d+)\/(\S+) written/);
  const rede = out.match(/Networks:\s*packets:\s*\d+\/(\S+) in,\s*\d+\/(\S+) out/);
  return {
    cpu: cpu ? { user: +cpu[1], sys: +cpu[2], idle: +cpu[3] } : null,
    disco: disco ? { lido: disco[2], escrito: disco[4] } : null,
    rede: rede ? { entrada: rede[1], saida: rede[2] } : null,
  };
}

export async function GET() {
  const [df, vm, sw, batt, up, snaps, top] = await Promise.all([
    run('df', ['-k', '/', '/System/Volumes/Data']),
    run('vm_stat', []),
    run('sw_vers', []),
    run('pmset', ['-g', 'batt'], { timeout: 8000 }),
    run('uptime', []),
    run('tmutil', ['listlocalsnapshots', '/'], { timeout: 15000 }),
    run('ps', ['-Ao', 'pid,pcpu,pmem,rss,comm', '-r'], { timeout: 15000 }),
  ]);

  const [dfh, topRaw, portas, swap, termo, rede] = await Promise.all([
    run('df', ['-h', '/System/Volumes/Data']),
    run('top', ['-l', '1', '-n', '0'], { timeout: 15000 }),
    run('lsof', ['-nP', '-iTCP', '-sTCP:LISTEN', '-t'], { timeout: 15000 }),
    run('sysctl', ['-n', 'vm.swapusage'], { timeout: 8000 }),
    run('pmset', ['-g', 'therm'], { timeout: 8000 }),
    run('netstat', ['-ib'], { timeout: 10000 }),
  ]);

  const metricas = parseTop(topRaw.stdout);

  // trafego acumulado da interface ativa
  let trafego = null;
  for (const l of rede.stdout.split('\n')) {
    const c = l.trim().split(/\s+/);
    if (c[0]?.startsWith('en') && c[2]?.includes('.') === false && c.length > 9) {
      const entrada = Number(c[6]), saida = Number(c[9]);
      if (entrada > 0 && (!trafego || entrada > trafego.entrada)) {
        trafego = { interface: c[0], entrada, saida };
      }
    }
  }

  const sw2 = swap.stdout.match(/total = ([\d.]+)M\s+used = ([\d.]+)M\s+free = ([\d.]+)M/);

  const processes = top.stdout.trim().split('\n').slice(1, 13).map((l) => {
    const c = l.trim().split(/\s+/);
    return {
      pid: c[0], cpu: Number(c[1]), mem: Number(c[2]),
      rss: Number(c[3]) * 1024,
      name: c.slice(4).join(' ').split('/').pop(),
    };
  });

  const dataRow = parseDf(dfh.stdout)[0] || {};
  const kb = parseDf(df.stdout).find((r) => r.mount === '/System/Volumes/Data') || {};

  return Response.json({
    host: os.hostname(),
    macos: (sw.stdout.match(/ProductVersion:\s*(\S+)/) || [])[1] || '',
    build: (sw.stdout.match(/BuildVersion:\s*(\S+)/) || [])[1] || '',
    arch: os.arch(),
    cpus: os.cpus().length,
    cpuModel: os.cpus()[0]?.model || '',
    uptime: up.stdout.trim(),
    totalMem: os.totalmem(),
    memory: parseVmStat(vm.stdout),
    battery: batt.stdout.trim().split('\n').slice(1).join(' ').trim(),
    snapshots: snaps.stdout.trim().split('\n').filter((l) => l.includes('com.apple')).length,
    disk: {
      size: dataRow.size, used: dataRow.used, avail: dataRow.avail, capacity: dataRow.capacity,
      usedBytes: Number(kb.used || 0) * 1024,
      sizeBytes: Number(kb.size || 0) * 1024,
      availBytes: Number(kb.avail || 0) * 1024,
    },
    processes,
    loadavg: os.loadavg(),
    cpuDetalhe: metricas.cpu,
    io: metricas.disco,
    portasAbertas: portas.stdout.trim().split('\n').filter(Boolean).length,
    swap: sw2 ? { total: +sw2[1] * 1048576, usado: +sw2[2] * 1048576, livre: +sw2[3] * 1048576 } : null,
    termico: (termo.stdout.match(/CPU_Speed_Limit\s*=\s*(\d+)/) || [])[1] || null,
    trafego,
    usuario: os.userInfo().username,
    node: process.version,
  });
}
