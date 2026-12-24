import os from 'node:os';
import { run } from '@/lib/sh';

export const dynamic = 'force-dynamic';

/** Nomes comerciais do macOS por versao maior, para nao mostrar so o numero. */
const NOMES = {
  26: 'Tahoe', 15: 'Sequoia', 14: 'Sonoma', 13: 'Ventura',
  12: 'Monterey', 11: 'Big Sur', 10: 'Catalina ou anterior',
};

export async function GET() {
  const [sw, hw, uname, arch, rosetta, disco, atualiza, mem] = await Promise.all([
    run('sw_vers', [], { timeout: 8000 }),
    run('system_profiler', ['-json', 'SPHardwareDataType'], { timeout: 25000 }),
    run('uname', ['-a'], { timeout: 5000 }),
    run('sysctl', ['-n', 'hw.optional.arm64'], { timeout: 5000 }),
    run('pkgutil', ['--pkg-info', 'com.apple.pkg.RosettaUpdateAuto'], { timeout: 8000 }),
    run('df', ['-h', '/System/Volumes/Data'], { timeout: 8000 }),
    run('softwareupdate', ['--list'], { timeout: 45000 }),
    run('sysctl', ['-n', 'hw.memsize'], { timeout: 5000 }),
  ]);

  const campo = (k) => (sw.stdout.match(new RegExp(`${k}:\\s*(.+)`)) || [])[1]?.trim();
  const versao = campo('ProductVersion') || os.release();
  const maior = Number(versao.split('.')[0]);

  let hardware = {};
  try { hardware = (JSON.parse(hw.stdout)['SPHardwareDataType'] || [])[0] || {}; } catch {}

  const pendentes = atualiza.stdout.includes('No new software available')
    ? []
    : [...atualiza.stdout.matchAll(/\*\s+Label:\s*(.+)/g)].map((m) => m[1].trim());

  const d = disco.stdout.trim().split('\n')[1]?.split(/\s+/) || [];

  return Response.json({
    so: {
      nome: campo('ProductName') || 'macOS',
      versao, apelido: NOMES[maior] || null,
      build: campo('BuildVersion'),
      kernel: uname.stdout.trim(),
      arch: os.arch(),
      appleSilicon: arch.stdout.trim() === '1',
      rosetta: rosetta.code === 0,
      atualizacoesPendentes: pendentes,
    },
    hardware: {
      modelo: hardware.machine_model || null,
      nome: hardware.machine_name || null,
      chip: hardware.chip_type || hardware.cpu_type || null,
      nucleos: hardware.number_processors || `${os.cpus().length}`,
      memoria: hardware.physical_memory || `${Math.round(Number(mem.stdout.trim()) / 1024 ** 3)} GB`,
    },
    disco: { total: d[1], usado: d[2], livre: d[3], uso: d[4] },
    // o que faz sentido instalar nesta arquitetura
    recomendacoes: {
      homebrewPrefix: os.arch() === 'arm64' ? '/opt/homebrew' : '/usr/local',
      avisoIntel: os.arch() !== 'arm64',
      avisoRosetta: os.arch() === 'arm64' && !(rosetta.code === 0),
    },
  });
}
