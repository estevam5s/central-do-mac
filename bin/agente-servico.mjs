#!/usr/bin/env node
/**
 * Roda o agente em primeiro plano, para o launchd (com.centraldomac.agente).
 * E em Node, e nao em bash, porque o macOS so deixa o launchd abrir o disco
 * externo (/Volumes/...) com binarios que ja tem a permissao de "Volumes
 * Removiveis"; o node tem, o /bin/bash nao.
 * Faz o mesmo que bin/ambiente.sh: token de pareamento e origens no ambiente.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PROJETO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = path.join(os.homedir(), '.mac-control');
const PORTA = process.env.PORT || '4177';
process.chdir(PROJETO);
fs.mkdirSync(BASE, { recursive: true });

const arqToken = path.join(BASE, 'pareamento.txt');
if (!fs.existsSync(arqToken) || fs.readFileSync(arqToken, 'utf8').trim().length < 32) {
  fs.writeFileSync(arqToken, crypto.randomBytes(24).toString('hex') + '\n', { mode: 0o600 });
}
const arqOrigens = path.join(BASE, 'origens.txt');
if (!fs.existsSync(arqOrigens)) fs.writeFileSync(arqOrigens, '# Uma origem por linha\n', { mode: 0o600 });

const env = {
  ...process.env,
  MAC_CONTROL_TOKEN: fs.readFileSync(arqToken, 'utf8').trim(),
  MAC_CONTROL_ORIGENS: fs.readFileSync(arqOrigens, 'utf8').split('\n').map((s) => s.trim()).filter((s) => s && !s.startsWith('#')).join(','),
  PATH: `${path.dirname(process.execPath)}:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
};

const NEXT = path.join(PROJETO, 'node_modules/next/dist/bin/next');
if (!fs.existsSync(NEXT)) {
  const r = spawnSync(path.join(path.dirname(process.execPath), 'npm'), ['install', '--no-audit', '--no-fund'], { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(1);
}
if (!fs.existsSync(path.join(PROJETO, '.next/BUILD_ID'))) {
  const r = spawnSync(process.execPath, [NEXT, 'build'], { stdio: 'inherit', env });
  if (r.status !== 0) process.exit(1);
}

console.log(`[${new Date().toISOString()}] agente subindo em 127.0.0.1:${PORTA}`);
const filho = spawn(process.execPath, [NEXT, 'start', '-H', '127.0.0.1', '-p', PORTA], { stdio: 'inherit', env });
for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => filho.kill(s));
filho.on('exit', (code, sinal) => process.exit(code ?? (sinal ? 1 : 0)));
