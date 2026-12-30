import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { run } from '@/lib/sh';

const HOME = os.homedir();
const ALIAS = 'mac-control-vps';
const CHAVE = path.join(HOME, '.ssh', 'mac-control-vps');

/**
 * Le a configuracao da VPS. Ordem de preferencia:
 *   1. ~/.mac-control/vps.json  (se voce quiser sobrescrever)
 *   2. dados-vps.md do projeto  (fonte da verdade do usuario)
 * Nunca guarda senha: o acesso é sempre por chave.
 */
export async function config() {
  try {
    const j = JSON.parse(await fs.readFile(path.join(HOME, '.mac-control', 'vps.json'), 'utf8'));
    if (j.host) return { ...j, origem: 'vps.json' };
  } catch { /* tenta o md */ }

  for (const p of [
    path.join(process.cwd(), 'dados-vps.md'),
    path.join(HOME, 'Documents', 'mac-control', 'dados-vps.md'),
    path.join(HOME, 'Documents', 'construir-saas', 'dados-vps.md'),
  ]) {
    try {
      const txt = await fs.readFile(p, 'utf8');
      const ip = txt.match(/IP Address:\s*([\d.]+)/i)?.[1];
      if (!ip) continue;
      return {
        host: ip,
        usuario: txt.match(/Root Username:\s*(\S+)/i)?.[1] || 'root',
        porta: Number(txt.match(/Port SSH:\s*(\d+)/i)?.[1]) || 22,
        nome: txt.match(/VPS Name:\s*(\S+)/i)?.[1] || null,
        so: txt.match(/^OS:\s*(.+)$/im)?.[1]?.trim() || null,
        disco: txt.match(/Disk Space:\s*(.+)/i)?.[1]?.trim() || null,
        ram: txt.match(/RAM:\s*(.+)/i)?.[1]?.trim() || null,
        cpus: txt.match(/CPU cores:\s*(\d+)/i)?.[1] || null,
        origem: path.basename(p),
      };
    } catch { /* proximo */ }
  }
  return null;
}

export function chavePath() { return CHAVE; }

export async function temChave() {
  try { await fs.access(CHAVE); return true; } catch { return false; }
}

export async function chavePublica() {
  try { return (await fs.readFile(CHAVE + '.pub', 'utf8')).trim(); } catch { return null; }
}

/** Argumentos comuns do ssh: sempre chave, nunca senha, nunca interativo. */
export function sshArgs(cfg, extra = []) {
  return [
    '-o', 'BatchMode=yes',
    '-o', 'StrictHostKeyChecking=accept-new',
    '-o', 'ConnectTimeout=15',
    '-o', 'IdentitiesOnly=yes',
    '-i', CHAVE,
    '-p', String(cfg.porta || 22),
    ...extra,
    `${cfg.usuario}@${cfg.host}`,
  ];
}

/** Executa um comando na VPS. Retorna { ok, stdout, stderr, motivo }. */
export async function remoto(cfg, comando, timeout = 60000) {
  const r = await run('ssh', [...sshArgs(cfg), comando], { timeout });
  if (r.code !== 0) {
    const e = (r.stderr || '').toLowerCase();
    const motivo = e.includes('permission denied') ? 'chave-nao-autorizada'
      : e.includes('could not resolve') || e.includes('connection refused') || e.includes('timed out') ? 'inalcancavel'
      : 'erro';
    return { ok: false, motivo, stdout: r.stdout, stderr: r.stderr.trim() };
  }
  return { ok: true, stdout: r.stdout, stderr: r.stderr };
}

export function pastaRemota(cfg, carimbo) {
  return `/backups/${os.hostname().replace(/\.local$/, '')}/${carimbo}`;
}
