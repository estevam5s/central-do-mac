import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs/promises';

const HOME = os.homedir();

/** Caminhos que nunca podem ser apagados (nem seus pais). */
const LOCKED_EXACT = new Set([
  '/', '/System', '/Library', '/usr', '/bin', '/sbin', '/etc', '/var', '/tmp',
  '/private', '/opt', '/Applications', '/Users', '/Volumes', '/cores', '/dev',
  '/opt/homebrew', '/opt/anaconda3', '/Library/Developer',
  HOME,
  path.join(HOME, 'Library'),
  path.join(HOME, 'Documents'),
  path.join(HOME, 'Desktop'),
  path.join(HOME, 'Downloads'),
  path.join(HOME, 'Pictures'),
  path.join(HOME, 'Movies'),
  path.join(HOME, 'Music'),
  path.join(HOME, 'Public'),
  path.join(HOME, 'Applications'),
  path.join(HOME, '.Trash'),
  path.join(HOME, 'Library', 'Containers'),
  path.join(HOME, 'Library', 'Application Support'),
  path.join(HOME, 'Library', 'Caches'),
  path.join(HOME, 'Library', 'Preferences'),
  path.join(HOME, 'Library', 'Keychains'),
]);

/** Prefixos intocaveis: nada dentro deles pode ser removido. */
const LOCKED_PREFIX = [
  '/System', '/usr', '/bin', '/sbin', '/dev', '/Volumes/Macintosh HD',
  '/private/var/db', '/private/var/folders/zz',
  path.join(HOME, '.ssh'),
  path.join(HOME, '.gnupg'),
  path.join(HOME, '.nvm'),
  path.join(HOME, '.volta'),
  path.join(HOME, '.bun', 'install'),
  '/opt/homebrew/lib/node_modules',
  '/usr/local/lib/node_modules',
  path.join(HOME, 'Library', 'Keychains'),
  path.join(HOME, 'Library', 'Application Support', 'com.apple.TCC'),
];

/** Nomes que exigem confirmacao redobrada (credenciais / fontes unicas). */
const SENSITIVE_HINTS = [
  '.git', '.env', 'credentials', 'id_rsa', 'id_ed25519', '.aws', 'CREDENCIAIS',
  'keychain', 'Photos Library', 'Mail', '.pem', '.p12', 'config.json',
];

export function homedir() { return HOME; }

export function normalize(p) {
  if (typeof p !== 'string' || !p.trim()) return null;
  let out = p.trim();
  if (out.startsWith('~')) out = path.join(HOME, out.slice(1));
  if (!path.isAbsolute(out)) return null;
  out = path.resolve(out);
  if (out.length > 1 && out.endsWith('/')) out = out.slice(0, -1);
  return out;
}

function isInside(child, parent) {
  return child === parent || child.startsWith(parent.endsWith('/') ? parent : parent + '/');
}

/**
 * Valida se um caminho pode ser lido. Bloqueia travessia para fora
 * do que faz sentido inspecionar.
 */
export function assertReadable(raw) {
  const p = normalize(raw);
  if (!p) return { ok: false, reason: 'Caminho invalido ou relativo.' };
  if (p.includes('\0')) return { ok: false, reason: 'Caminho invalido.' };
  return { ok: true, path: p };
}

/**
 * Valida se um caminho pode ser apagado / movido para o lixo.
 * Regras, em ordem:
 *  1. absoluto e existente
 *  2. nao está na lista de travados exatos
 *  3. nao está dentro de um prefixo travado
 *  4. tem profundidade minima (evita apagar raizes)
 *  5. nao e o proprio home nem ancestral dele
 */
export async function assertDeletable(raw) {
  const p = normalize(raw);
  if (!p) return { ok: false, reason: 'Caminho invalido ou relativo.' };

  if (LOCKED_EXACT.has(p)) {
    return { ok: false, reason: `Diretorio protegido pelo painel: ${p}` };
  }
  for (const pre of LOCKED_PREFIX) {
    if (isInside(p, pre)) {
      return { ok: false, reason: `Dentro de area protegida do sistema: ${pre}` };
    }
  }
  if (isInside(HOME, p) && p !== HOME) {
    return { ok: false, reason: 'Esse caminho e ancestral da sua pasta pessoal.' };
  }

  // Um "lib/node_modules" nao e dependencia de projeto: e a instalacao global
  // de ferramentas (npm, pnpm, CLIs). Apagar isso quebra o ambiente inteiro.
  if (p.includes('/lib/node_modules')) {
    return {
      ok: false,
      reason: 'Instalacao global de ferramentas (lib/node_modules). Apagar isso remove o npm e as CLIs globais.',
    };
  }

  const depth = p.split('/').filter(Boolean).length;
  const inApps = isInside(p, '/Applications') || isInside(p, path.join(HOME, 'Applications'));
  if (depth < 3 && !inApps) {
    return { ok: false, reason: 'Caminho raso demais. Selecione algo mais especifico.' };
  }

  let st;
  try {
    st = await fs.lstat(p);
  } catch {
    return { ok: false, reason: 'Caminho nao existe (ou sem permissao de leitura).' };
  }

  const base = path.basename(p);
  const sensitive = SENSITIVE_HINTS.some(
    (h) => base.toLowerCase().includes(h.toLowerCase()) || p.toLowerCase().includes('/' + h.toLowerCase() + '/')
  );

  return {
    ok: true,
    path: p,
    isDir: st.isDirectory(),
    isSymlink: st.isSymbolicLink(),
    sensitive,
  };
}

export const PROTECTED_LIST = {
  exact: [...LOCKED_EXACT].sort(),
  prefix: [...LOCKED_PREFIX].sort(),
  sensitive: SENSITIVE_HINTS,
  padroes: ['*/lib/node_modules/*  (instalacao global de ferramentas)'],
};
