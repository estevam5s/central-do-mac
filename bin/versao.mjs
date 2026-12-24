/**
 * Grava a identidade deste build em dois lugares:
 *   lib/build.js      entra no bundle (o que o navegador carregou)
 *   public/versao.json fica estatico (o que o servidor tem agora)
 * A interface compara os dois e avisa quando estao diferentes.
 */
import { writeFileSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
// Na VPS o build roda sem o .git, entao o commit vem do .buildinfo que
// deploy/publicar-vps.sh deixa junto dos fontes.
let commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || null;
if (!commit) { try { commit = readFileSync('.buildinfo', 'utf8').trim() || null; } catch {} }
if (!commit) { try { commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(); } catch {} }

const info = {
  versao: pkg.version,
  build: `${pkg.version}-${Date.now().toString(36)}`,
  commit,
  data: new Date().toISOString(),
};

writeFileSync('public/versao.json', JSON.stringify(info, null, 2) + '\n');
writeFileSync('lib/build.js',
  '// Gerado por bin/versao.mjs a cada build. Nao edite.\n' +
  `export const BUILD = ${JSON.stringify(info, null, 2)};\n`);

console.log(`build ${info.build}${commit ? ` (${commit})` : ''}`);
