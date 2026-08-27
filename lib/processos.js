/**
 * Regras para encerrar processos.
 * O painel nao roda com sudo, entao processos de root ja falham sozinhos.
 * Esta lista existe para evitar que voce derrube a propria sessao por engano.
 */

/** Nunca encerrar: derruba a sessao grafica ou o nucleo do sistema. */
const NUNCA = new Set([
  'kernel_task', 'launchd', 'WindowServer', 'loginwindow', 'logind',
  'opendirectoryd', 'securityd', 'syslogd', 'powerd', 'watchdogd',
  'configd', 'diskarbitrationd', 'notifyd', 'distnoted', 'cfprefsd',
  'coreaudiod', 'hidd', 'universalaccessd', 'amfid', 'trustd',
  'mds', 'mds_stores', 'mdworker_shared', 'nsurlsessiond',
]);

/** Encerrar funciona, mas atrapalha bastante. Pede confirmacao extra. */
const CUIDADO = new Set([
  'Finder', 'Dock', 'SystemUIServer', 'ControlCenter', 'NotificationCenter',
  'Spotlight', 'TextInputMenuAgent', 'universalAccessAuthWarn', 'Terminal',
  'iTerm2', 'Ghostty', 'Alacritty', 'WindowManager',
]);

export function avaliarProcesso(nome, pid, usuario) {
  const base = String(nome || '').split('/').pop();

  if (!pid || Number(pid) <= 1) {
    return { permitido: false, motivo: 'PID 0 e 1 sao do nucleo do sistema.' };
  }
  if (Number(pid) === process.pid) {
    return { permitido: false, motivo: 'Esse e o proprio painel. Use ./parar.sh para encerra-lo.' };
  }
  if (NUNCA.has(base)) {
    return { permitido: false, motivo: `${base} sustenta a sessao do macOS. Encerrar derruba a interface.` };
  }
  if (usuario === 'root') {
    return {
      permitido: true, aviso: true,
      motivo: 'Processo de root: o painel nao usa sudo, entao o encerramento provavelmente sera negado.',
    };
  }
  if (CUIDADO.has(base)) {
    return {
      permitido: true, aviso: true,
      motivo: `${base} faz parte da interface. O macOS costuma reabrir sozinho, mas voce vai notar.`,
    };
  }
  return { permitido: true };
}

export const LISTAS = { nunca: [...NUNCA].sort(), cuidado: [...CUIDADO].sort() };
