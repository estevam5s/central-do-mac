import { execFile } from 'node:child_process';

/**
 * Executa um binario sem shell (sem interpolacao, sem injecao possivel).
 * Retorna sempre { ok, stdout, stderr, code } e nunca lanca por exit != 0.
 */
export function run(bin, args = [], opts = {}) {
  const { timeout = 120000, maxBuffer = 64 * 1024 * 1024, cwd } = opts;
  return new Promise((resolve) => {
    execFile(bin, args, { timeout, maxBuffer, cwd, encoding: 'utf8' }, (err, stdout, stderr) => {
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
