import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { run } from './sh.js';

/** Uma leitura por minuto, guardada em ~/.mac-control/serie por 31 dias. É o que dá memória ao painel. */
const DIR = path.join(os.homedir(), '.mac-control', 'serie');
const GUARDA_DIAS = 31;
const dia = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const arq = (t) => path.join(DIR, `${dia(t)}.jsonl`);

export function somaCpu(cpus) {
  let total = 0, parado = 0;
  for (const c of cpus) { for (const v of Object.values(c.times)) total += v; parado += c.times.idle; }
  return { total, parado };
}

/** Bytes da interface que mais trafegou. */
export function lerRede(txt) {
  let m = null;
  for (const l of txt.split('\n')) {
    const c = l.trim().split(/\s+/);
    if (!c[0]?.startsWith('en') || c.length < 11 || !c[2]?.startsWith('<Link')) continue;
    const e = Number(c[6]), s = Number(c[9]);
    if (e >= 0 && (!m || e > m.e)) m = { e, s };
  }
  return m;
}

async function leitura(ant) {
  const cpu = somaCpu(os.cpus());
  const [vm, sw, bat, rede, disco] = await Promise.all([
    run('vm_stat', [], { timeout: 8000 }), run('sysctl', ['-n', 'vm.swapusage'], { timeout: 5000 }),
    run('pmset', ['-g', 'batt'], { timeout: 8000 }), run('netstat', ['-ibn'], { timeout: 8000 }),
    fs.statfs('/System/Volumes/Data').catch(() => null),
  ]);
  const pag = Number(vm.stdout.match(/page size of (\d+)/)?.[1]) || 4096;
  const p = (k) => Number(vm.stdout.match(new RegExp(`${k}:\\s+(\\d+)`))?.[1] || 0) * pag;
  const r = lerRede(rede.stdout), t = Date.now(), dt = ant ? (t - ant.t) / 1000 : 0;
  // depois de dormir, a diferença cobre horas: não vale como leitura do minuto
  const vale = ant && dt > 0 && dt < 300;
  const difT = vale ? cpu.total - ant.cpu.total : 0;
  return {
    guarda: { t, cpu, r },
    linha: vale ? {
      t,
      cpu: difT > 0 ? Math.round((1 - (cpu.parado - ant.cpu.parado) / difT) * 1000) / 10 : 0,
      mem: Math.round(((p('Pages active') + p('Pages wired down') + p('Pages occupied by compressor')) / os.totalmem()) * 1000) / 10,
      swap: Math.round(Number(sw.stdout.match(/used = ([\d.]+)M/)?.[1] || 0)),
      livre: disco ? disco.bavail * disco.bsize : null,
      bat: Number(bat.stdout.match(/(\d+)%/)?.[1]) || null,
      tomada: /AC Power/.test(bat.stdout),
      rx: r && ant.r && r.e >= ant.r.e ? Math.round((r.e - ant.r.e) / dt) : 0,
      tx: r && ant.r && r.s >= ant.r.s ? Math.round((r.s - ant.r.s) / dt) : 0,
    } : null,
  };
}

export function iniciarSerie() {
  if (globalThis.__serie) return;
  let ant = null, n = 0, lendo = false;
  const tick = async () => {
    if (lendo) return;
    lendo = true;
    try {
      const { guarda, linha } = await leitura(ant); ant = guarda;
      if (!linha) return;
      await fs.mkdir(DIR, { recursive: true });
      await fs.appendFile(arq(linha.t), JSON.stringify(linha) + '\n');
      if (n++ % 720 === 0) {
        const corte = dia(Date.now() - GUARDA_DIAS * 864e5);
        for (const f of await fs.readdir(DIR)) if (/^\d{4}-\d\d-\d\d\.jsonl$/.test(f) && f.slice(0, 10) < corte) await fs.unlink(path.join(DIR, f));
      }
    } catch { /* a próxima leitura tenta de novo */ } finally { lendo = false; }
  };
  globalThis.__serie = setInterval(tick, 60000); tick();
}

export async function lerSerie(horas) {
  const ini = Date.now() - horas * 36e5, l = [];
  for (let t = ini; dia(t) <= dia(Date.now()); t += 864e5) {
    const txt = await fs.readFile(arq(t), 'utf8').catch(() => '');
    for (const x of txt.split('\n')) if (x) try { const o = JSON.parse(x); if (o.t >= ini) l.push(o); } catch { /* linha cortada por desligamento */ }
  }
  return l;
}

/** Junta em até n pontos: média de tudo e pico do processador. */
export function resumir(l, n = 240) {
  if (!l.length) return [];
  const passo = Math.max(60000, (l[l.length - 1].t - l[0].t) / n), g = new Map();
  for (const x of l) { const k = Math.floor((x.t - l[0].t) / passo); g.has(k) ? g.get(k).push(x) : g.set(k, [x]); }
  const med = (a, k) => { const v = a.map((x) => x[k]).filter((x) => x !== null && x !== undefined); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };
  return [...g.values()].map((a) => ({ t: Math.round(med(a, 't')), cpu: med(a, 'cpu'), pico: Math.max(...a.map((x) => x.cpu)), mem: med(a, 'mem'), swap: med(a, 'swap'), livre: med(a, 'livre'), bat: med(a, 'bat'), rx: med(a, 'rx'), tx: med(a, 'tx') }));
}

/** Reta sobre o espaço livre. Só responde com 12 h de dados e queda clara. */
export function preverDisco(l) {
  const p = l.filter((x) => x.livre);
  if (p.length < 60 || p[p.length - 1].t - p[0].t < 12 * 36e5) return { pouco: true };
  const t0 = p[0].t, n = p.length, mx = p.reduce((s, x) => s + (x.t - t0), 0) / n, my = p.reduce((s, x) => s + x.livre, 0) / n;
  let a = 0, b = 0;
  for (const x of p) { a += (x.t - t0 - mx) * (x.livre - my); b += (x.t - t0 - mx) ** 2; }
  const porDia = b ? (a / b) * 864e5 : 0, livre = p[p.length - 1].livre;
  return { porDia: Math.round(porDia), livre, dias: porDia < -50e6 ? Math.floor(livre / -porDia) : null };
}
