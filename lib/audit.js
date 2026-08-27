import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';

const DIR = path.join(os.homedir(), '.mac-control');
const FILE = path.join(DIR, 'audit.jsonl');

export function auditPath() { return FILE; }

export async function record(entry) {
  const line = JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n';
  try {
    await fs.mkdir(DIR, { recursive: true });
    await fs.appendFile(FILE, line, 'utf8');
  } catch {
    /* nunca derruba a acao por causa do log */
  }
}

export async function readLog(limit = 400) {
  try {
    const raw = await fs.readFile(FILE, 'utf8');
    const lines = raw.split('\n').filter(Boolean);
    return lines
      .slice(-limit)
      .map((l) => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean)
      .reverse();
  } catch {
    return [];
  }
}
