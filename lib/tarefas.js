import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';

const DIR = path.join(os.homedir(), '.mac-control', 'tarefas');

/**
 * Tarefas longas (rsync de gigabytes) nao cabem numa requisicao HTTP.
 * Cada uma vira um arquivo de estado que a interface consulta.
 */
export async function criar(tipo, dados = {}) {
  const id = crypto.randomBytes(8).toString('hex');
  const t = {
    id, tipo, estado: 'preparando', criada: Date.now(), atualizada: Date.now(),
    progresso: 0, enviado: 0, total: 0, velocidade: null, arquivo: null,
    linhas: [], erro: null, ...dados,
  };
  await fs.mkdir(DIR, { recursive: true });
  await fs.writeFile(caminho(id), JSON.stringify(t, null, 2));
  return t;
}

export function caminho(id) { return path.join(DIR, `${id}.json`); }

export function atualizarSync(id, mudanca) {
  try {
    const atual = JSON.parse(fsSync.readFileSync(caminho(id), 'utf8'));
    const novo = { ...atual, ...mudanca, atualizada: Date.now() };
    if (mudanca.linha) {
      novo.linhas = [...(atual.linhas || []), mudanca.linha].slice(-60);
      delete novo.linha;
    }
    fsSync.writeFileSync(caminho(id), JSON.stringify(novo, null, 2));
    return novo;
  } catch { return null; }
}

export async function ler(id) {
  try { return JSON.parse(await fs.readFile(caminho(id), 'utf8')); } catch { return null; }
}

export async function listar(limite = 20) {
  try {
    const itens = await fs.readdir(DIR);
    const t = [];
    for (const n of itens) {
      if (!n.endsWith('.json')) continue;
      const x = await ler(n.replace('.json', ''));
      if (x) t.push(x);
    }
    return t.sort((a, b) => b.criada - a.criada).slice(0, limite);
  } catch { return []; }
}

export async function limpar(dias = 7) {
  const corte = Date.now() - dias * 86400000;
  for (const t of await listar(200)) {
    if (t.criada < corte && t.estado !== 'rodando') {
      try { await fs.unlink(caminho(t.id)); } catch {}
    }
  }
}
