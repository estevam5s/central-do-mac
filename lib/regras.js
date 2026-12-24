import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const ARQ = path.join(os.homedir(), '.mac-control', 'agente.json');

/**
 * O agente e um conjunto de regras "quando X, faca Y".
 * Nada roda sozinho sem o usuario ligar a regra, e acoes destrutivas
 * so acontecem se ele marcar "executar", senao apenas avisa.
 */
export const CONDICOES = {
  discoAcima:      { rotulo: 'Disco acima de', unidade: '%', padrao: 85, campo: 'discoUso', comparar: (v, a) => v * 100 > a },
  livreAbaixo:     { rotulo: 'Espaco livre abaixo de', unidade: 'GB', padrao: 20, campo: 'discoLivre', comparar: (v, a) => v < a * 1024 ** 3 },
  memoriaAcima:    { rotulo: 'Pressao de memoria acima de', unidade: '%', padrao: 30, campo: 'pressaoMem', comparar: (v, a) => v * 100 > a },
  cacheAcima:      { rotulo: 'Caches recuperaveis acima de', unidade: 'GB', padrao: 5, campo: 'cacheTotal', comparar: (v, a) => v > a * 1024 ** 3 },
  bateriaAbaixo:   { rotulo: 'Saude da bateria abaixo de', unidade: '%', padrao: 80, campo: 'bateriaSaude', comparar: (v, a) => v > 0 && v < a },
  termico:         { rotulo: 'CPU limitada por calor abaixo de', unidade: '%', padrao: 100, campo: 'termico', comparar: (v, a) => v < a },
  portasExpostas:  { rotulo: 'Portas expostas na rede acima de', unidade: '', padrao: 3, campo: 'portasExpostas', comparar: (v, a) => v > a },
  uptimeAcima:     { rotulo: 'Ligado sem reiniciar ha mais de', unidade: 'dias', padrao: 10, campo: 'uptimeDias', comparar: (v, a) => v > a },
  semBackup:       { rotulo: 'Sem backup na VPS ha mais de', unidade: 'dias', padrao: 7, campo: 'diasSemBackup', comparar: (v, a) => v > a },
  lixeiraAcima:    { rotulo: 'Lixeira ocupando mais de', unidade: 'GB', padrao: 2, campo: 'lixeiraTamanho', comparar: (v, a) => v > a * 1024 ** 3 },
};

export const ACOES = {
  avisar:        { rotulo: 'So me avisar', destrutiva: false },
  limparCaches:  { rotulo: 'Limpar os caches de risco baixo', destrutiva: true },
  limparBuilds:  { rotulo: 'Limpar .next e caches de build', destrutiva: true },
  esvaziarLixo:  { rotulo: 'Esvaziar a Lixeira', destrutiva: true },
  esvaziarLixoAntigo: { rotulo: 'Apagar da Lixeira o que esta la ha mais de 30 dias', destrutiva: true },
  backupVps:     { rotulo: 'Lembrar de fazer backup na VPS', destrutiva: false },
};

/** Campos que cada regra aceita, com os limites aplicados no servidor. */
export function normalizarRegra(r, i = 0) {
  return {
    id: String(r.id || `r${i}`).slice(0, 20),
    nome: String(r.nome || 'sem nome').slice(0, 60),
    condicao: CONDICOES[r.condicao] ? r.condicao : 'discoAcima',
    alvo: Number(r.alvo) || 0,
    acao: ACOES[r.acao] ? r.acao : 'avisar',
    ligada: Boolean(r.ligada),
    executar: Boolean(r.executar),
    esperaHoras: Math.max(0, Math.min(720, Number(r.esperaHoras ?? 6) || 0)),
  };
}

const PADRAO = {
  ativo: false,
  intervaloMin: 30,
  notificarMac: true,
  ultimaChecagem: null,
  estado: {},
  regras: [
    { id: 'r1', nome: 'Disco enchendo', condicao: 'discoAcima', alvo: 85, acao: 'avisar', ligada: true, executar: false },
    { id: 'r2', nome: 'Caches acumulando', condicao: 'cacheAcima', alvo: 5, acao: 'limparCaches', ligada: true, executar: false },
    { id: 'r3', nome: 'Memoria sob pressao', condicao: 'memoriaAcima', alvo: 30, acao: 'avisar', ligada: true, executar: false },
    { id: 'r4', nome: 'Muito tempo sem reiniciar', condicao: 'uptimeAcima', alvo: 10, acao: 'avisar', ligada: true, executar: false },
    { id: 'r5', nome: 'Porta exposta demais', condicao: 'portasExpostas', alvo: 3, acao: 'avisar', ligada: false, executar: false },
    { id: 'r6', nome: 'Backup atrasado', condicao: 'semBackup', alvo: 7, acao: 'backupVps', ligada: false, executar: false },
    { id: 'r7', nome: 'Lixeira pesada', condicao: 'lixeiraAcima', alvo: 2, acao: 'esvaziarLixoAntigo', ligada: true, executar: false },
  ],
  historico: [],
};

export async function ler() {
  let cfg;
  try { cfg = { ...PADRAO, ...JSON.parse(await fs.readFile(ARQ, 'utf8')) }; }
  catch { cfg = structuredClone(PADRAO); }
  cfg.regras = cfg.regras.map(normalizarRegra);
  cfg.estado = cfg.estado || {};
  cfg.historico = cfg.historico || [];
  return cfg;
}

export async function salvar(cfg) {
  await fs.mkdir(path.dirname(ARQ), { recursive: true });
  await fs.writeFile(ARQ, JSON.stringify(cfg, null, 2));
  return cfg;
}

export function arquivo() { return ARQ; }
