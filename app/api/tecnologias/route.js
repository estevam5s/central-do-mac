import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { run } from '@/lib/sh';

export const dynamic = 'force-dynamic';

/**
 * O que este sistema usa, lido do proprio projeto: package.json, contagem de
 * linhas por linguagem e as ferramentas do macOS que o backend chama.
 */
export async function GET() {
  const raiz = process.cwd();

  let pkg = {};
  try { pkg = JSON.parse(await fs.readFile(path.join(raiz, 'package.json'), 'utf8')); } catch {}

  // versoes reais instaladas, nao as declaradas
  const versoes = {};
  for (const nome of Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })) {
    try {
      const p = JSON.parse(await fs.readFile(path.join(raiz, 'node_modules', nome, 'package.json'), 'utf8'));
      versoes[nome] = p.version;
    } catch { versoes[nome] = null; }
  }

  // tamanho do codigo por extensao, ignorando o que nao e nosso
  const contar = async (dir, acc = {}) => {
    let itens = [];
    try { itens = await fs.readdir(dir, { withFileTypes: true }); } catch { return acc; }
    for (const i of itens) {
      if (['node_modules', '.next', '.git', 'build', 'public'].includes(i.name)) continue;
      const p = path.join(dir, i.name);
      if (i.isDirectory()) { await contar(p, acc); continue; }
      const ext = path.extname(i.name) || i.name;
      try {
        const txt = await fs.readFile(p, 'utf8');
        acc[ext] ||= { arquivos: 0, linhas: 0, bytes: 0 };
        acc[ext].arquivos++;
        acc[ext].linhas += txt.split('\n').length;
        acc[ext].bytes += Buffer.byteLength(txt);
      } catch { /* binario */ }
    }
    return acc;
  };
  const porExtensao = await contar(raiz);

  const rotas = await fs.readdir(path.join(raiz, 'app')).catch(() => []);
  const apis = await fs.readdir(path.join(raiz, 'app', 'api')).catch(() => []);

  const [swift, node] = await Promise.all([
    run('swift', ['--version'], { timeout: 15000 }),
    run(process.execPath, ['-v'], { timeout: 5000 }),
  ]);

  return Response.json({
    projeto: {
      nome: pkg.name, versao: pkg.version, descricao: pkg.description,
      rotas: rotas.filter((r) => !r.includes('.')).length,
      apis: apis.length,
      node: node.stdout.trim() || process.version,
      swift: (swift.stdout || swift.stderr).split('\n')[0]?.trim() || null,
      plataforma: `${os.type()} ${os.release()} (${os.arch()})`,
    },
    dependencias: Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })
      .map(([nome, faixa]) => ({ nome, faixa, instalada: versoes[nome] })),
    porExtensao: Object.entries(porExtensao)
      .map(([ext, v]) => ({ ext, ...v }))
      .sort((a, b) => b.linhas - a.linhas),
  });
}
