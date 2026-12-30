/** Formatacao dos valores do agente. Sem dependencias de Node: roda no navegador e no servidor. */

function bytes(n) {
  const v = Number(n) || 0;
  if (v <= 0) return '0 B';
  if (v < 1024) return `${v} B`;
  const u = ['KB', 'MB', 'GB', 'TB'];
  let i = -1, x = v;
  do { x /= 1024; i++; } while (x >= 1024 && i < u.length - 1);
  return `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)} ${u[i]}`;
}

export function formatarValor(condicao, v) {
  if (v === undefined || v === null) return 'sem dado';
  if (['discoAcima', 'memoriaAcima'].includes(condicao)) return `${(v * 100).toFixed(0)}%`;
  if (['livreAbaixo', 'cacheAcima', 'lixeiraAcima'].includes(condicao)) return bytes(v);
  if (['bateriaAbaixo', 'termico'].includes(condicao)) return `${v}%`;
  if (condicao === 'semBackup' && v > 900) return 'nunca';
  if (['uptimeAcima', 'semBackup'].includes(condicao)) return `${v} dias`;
  return String(v);
}

export function relativo(ms, agora = Date.now()) {
  if (!ms) return 'nunca';
  const s = Math.round((agora - ms) / 1000);
  const futuro = s < 0;
  const a = Math.abs(s);
  const t = a < 60 ? `${a}s` : a < 3600 ? `${Math.round(a / 60)} min` : a < 86400 ? `${Math.round(a / 3600)} h` : `${Math.round(a / 86400)} d`;
  return futuro ? `em ${t}` : `há ${t}`;
}
