import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';

/**
 * Ferramentas do proprio macOS sao chamadas pelo caminho absoluto. Sem isso,
 * qualquer CLI no PATH com o mesmo nome toma o lugar delas: um "df" de outra
 * ferramenta em ~/.dataforge/bin fazia o painel ler o disco como 0 B.
 */
const SISTEMA = [
  'df', 'du', 'find', 'ls', 'lsof', 'ps', 'vm_stat', 'sysctl', 'ioreg', 'pmset', 'top', 'kill',
  'chflags', 'mv', 'netstat', 'launchctl', 'sw_vers', 'system_profiler', 'mdls', 'stat', 'open',
  'osascript', 'uptime', 'xattr', 'nettop', 'scutil', 'diskutil', 'tmutil', 'sysadminctl', 'csrutil',
];
const DIRS = ['/bin', '/usr/bin', '/usr/sbin', '/sbin'];
const resolvidos = new Map();

function resolver(bin) {
  if (bin.includes('/') || !SISTEMA.includes(bin)) return bin;
  if (!resolvidos.has(bin)) {
    resolvidos.set(bin, DIRS.map((d) => `${d}/${bin}`).find((p) => existsSync(p)) || bin);
  }
  return resolvidos.get(bin);
}

/**
 * Executa um binario sem shell (sem interpolacao, sem injecao possivel).
 * Retorna sempre { ok, stdout, stderr, code } e nunca lanca por exit != 0.
 */
export function run(bin, args = [], opts = {}) {
  const { timeout = 120000, maxBuffer = 64 * 1024 * 1024, cwd } = opts;
  return new Promise((resolve) => {
    execFile(resolver(bin), args, { timeout, maxBuffer, cwd, encoding: 'utf8' }, (err, stdout, stderr) => {
      resolve({
        ok: !err || (err.code !== undefined && stdout.length > 0),
        stdout: stdout || '',
        stderr: stderr || '',
        code: err?.code ?? 0,
        timedOut: err?.killed === true,
      });
    });
  });
}

export function bytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  const u = ['KB', 'MB', 'GB', 'TB', 'PB'];
  let i = -1, x = v;
  do { x /= 1024; i++; } while (x >= 1024 && i < u.length - 1);
  return `${x >= 100 ? x.toFixed(0) : x.toFixed(1)} ${u[i]}`;
}
