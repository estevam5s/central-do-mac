import fs from 'node:fs/promises';
import { acharDuplicados } from '@/lib/mac';
import { homedir, normalize } from '@/lib/safety';
export const dynamic = 'force-dynamic';
const g = globalThis;
const ver = () => { const e = g.__dup; return e ? { fase: e.fase, lidos: e.lidos, feitos: e.feitos, total: e.total, rodando: e.rodando, pasta: e.pasta, erro: e.erro, resultado: e.resultado } : { rodando: false }; };
export async function GET() { return Response.json(ver()); }
export async function POST(req) {
  const b = await req.json().catch(() => ({}));
  if (b.parar) { if (g.__dup) g.__dup.parar = true; return Response.json(ver()); }
  if (g.__dup?.rodando) return Response.json({ error: 'ocupado', detalhe: 'Já existe uma busca em andamento.' }, { status: 409 });
  const p = normalize(b.pasta || '~'), h = homedir();
  if (!p || (p !== h && !p.startsWith(`${h}/`)) || !(await fs.stat(p).catch(() => null))?.isDirectory()) return Response.json({ error: 'pasta', detalhe: 'Escolha uma pasta sua que exista.' }, { status: 400 });
  const e = (g.__dup = { rodando: true, pasta: p });
  acharDuplicados(p, Math.max(0.01, Number(b.minMB) || 1) * 1048576, e).then((r) => { e.resultado = { ...r, parou: !!e.parar }; }).catch((x) => { e.erro = x.message; }).finally(() => { e.rodando = false; });
  return Response.json(ver());
}
