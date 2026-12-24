/**
 * Impede o bug de "X is not defined": confere que todo identificador usado
 * a partir de @/lib/cliente e @/components/ui esta realmente importado.
 * Roda antes do build, sem dependencia nenhuma.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MODULOS = {
  '@/lib/cliente': ['api', 'base', 'ehLocal', 'getToken', 'setPareamento', 'limparPareamento', 'porta', 'verificar', 'ErroAgente'],
  '@/components/ui': ['bytes', 'tempo', 'curto', 'Bar', 'Copiar', 'Vazio', 'Carregando', 'Cabecalho'],
  '@/lib/diagnostico': ['diagnosticar', 'navegador', 'precisaPermissaoRedeLocal'],
};

function arquivos(dir, saida = []) {
  for (const n of readdirSync(dir)) {
    if (['node_modules', '.next', '.git', 'build'].includes(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) arquivos(p, saida);
    else if (/\.(jsx|js)$/.test(n)) saida.push(p);
  }
  return saida;
}

const problemas = [];
for (const arq of [...arquivos('app'), ...arquivos('components')]) {
  const src = readFileSync(arq, 'utf8');
  const importados = new Set();
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"]/g)) {
    if (!MODULOS[m[2]]) continue;
    for (const nome of m[1].split(',')) importados.add(nome.trim().split(/\s+as\s+/).pop().trim());
  }
  // Fora de analise: comentarios, strings e texto solto de JSX.
  // Sem isso, uma frase como "3 porta(s)" vira falso positivo de chamada.
  const codigo = src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''")
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/[>}][^<>{}]*[<{]/g, '><');

  // nomes definidos ou declarados no proprio arquivo nao precisam de import
  const locais = new Set();
  for (const m of codigo.matchAll(/(?:export\s+)?(?:async\s+)?function\s+(\w+)/g)) locais.add(m[1]);
  for (const m of codigo.matchAll(/(?:export\s+)?(?:const|let|var|class)\s+(\w+)/g)) locais.add(m[1]);
  for (const m of codigo.matchAll(/const\s*\{([^}]+)\}\s*=/g)) {
    for (const n of m[1].split(',')) locais.add(n.trim().split(':').pop().trim());
  }
  for (const [, nomes] of Object.entries(MODULOS)) {
    for (const nome of nomes) {
      if (importados.has(nome) || locais.has(nome)) continue;
      // parentese colado ao nome: "navegador (PWA)" numa frase nao e chamada
      const usa = new RegExp(`(^|[^\\w.'"\`])${nome}\\(`).test(codigo)
        || new RegExp(`<${nome}[\\s/>]`).test(codigo);
      if (usa) problemas.push(`${arq}: usa "${nome}" sem importar`);
    }
  }
}

if (problemas.length) {
  console.error('\nImports faltando:\n' + problemas.map((p) => '  ' + p).join('\n') + '\n');
  process.exit(1);
}
console.log(`imports conferidos: ${[...arquivos('app'), ...arquivos('components')].length} arquivos, tudo certo`);
