'use client';
import { useState } from 'react';
import { HardDrive, Cpu, ArrowDownUp } from 'lucide-react';
import { bytes, Cabecalho, Carregando } from '@/components/ui';
import { Bloco, Pilulas, Tile } from '@/components/Bento';
import { Falha, Reler } from '@/components/Pecas';
import { usar } from '@/lib/usar';

const pct = (v) => (v === null ? 'sem dado' : `${Math.round(v)}%`);
const quando = (t, h) => new Date(t).toLocaleString('pt-BR', h > 48 ? { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' } : { hour: '2-digit', minute: '2-digit' });

/** Área no tempo. Lacuna (Mac desligado ou dormindo) aparece como vazio, não como linha reta. */
function Grafico({ titulo, pontos, k, cor, fmt, h, topo, segunda, className = 't2' }) {
  const [i, setI] = useState(null);
  const p = pontos.filter((x) => x[k] !== null && x[k] !== undefined);
  if (p.length < 2) return <Tile titulo={titulo} className={className}><div className="linha-vazia">{p.length ? 'Juntando leituras' : 'Sem leituras neste período'}</div></Tile>;
  const W = 600, H = 170, t0 = p[0].t, dt = p[p.length - 1].t - t0 || 1, max = topo || Math.max(1, ...p.flatMap((x) => [x[k], segunda ? x[segunda.k] || 0 : 0])) * 1.1, min = k === 'livre' ? Math.min(...p.map((x) => x[k])) * 0.96 : 0;
  const passo = [...p.slice(1).map((x, j) => x.t - p[j].t)].sort((a, b) => a - b)[Math.floor(p.length / 2)] || 60000;
  const X = (x) => ((x.t - t0) / dt) * W, Y = (v) => H - 6 - ((v - min) / (max - min || 1)) * (H - 14);
  const partes = p.reduce((l, x, j) => { if (!j || x.t - p[j - 1].t > Math.max(passo * 4, 3e5)) l.push([]); l[l.length - 1].push(x); return l; }, []);
  const lin = (l, c) => l.map((x, j) => `${j ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(x[c] || 0).toFixed(1)}`).join('');
  const at = p[i ?? p.length - 1], id = `g-${k}`;
  return (
    <Tile titulo={titulo} className={`${className} linha`} acao={<span className="mini dim">{quando(at.t, h)}</span>}>
      <div className="linha-leg"><div><small><i style={{ background: cor }} />{segunda ? 'Média' : 'Leitura'}</small><strong>{fmt(at[k])}</strong></div>{segunda && <div><small><i style={{ background: segunda.cor }} />{segunda.nome}</small><strong className="dim">{fmt(at[segunda.k])}</strong></div>}</div>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${titulo}: ${fmt(at[k])}`} onPointerLeave={() => setI(null)}
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), t = t0 + ((e.clientX - r.left) / r.width) * dt; let m = 0; p.forEach((x, j) => { if (Math.abs(x.t - t) < Math.abs(p[m].t - t)) m = j; }); setI(m); }}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={cor} stopOpacity=".32" /><stop offset="1" stopColor={cor} stopOpacity="0" /></linearGradient></defs>
        {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2={W} y1={H * y} y2={H * y} stroke="var(--line)" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />)}
        {partes.map((l) => <g key={l[0].t}><path d={`${lin(l, k)}L${X(l[l.length - 1])} ${H}L${X(l[0])} ${H}Z`} fill={`url(#${id})`} />{segunda && <path d={lin(l, segunda.k)} fill="none" stroke={segunda.cor} strokeWidth="1.2" opacity=".7" vectorEffect="non-scaling-stroke" />}<path d={lin(l, k)} fill="none" stroke={cor} strokeWidth="2.2" vectorEffect="non-scaling-stroke" /></g>)}
        {i !== null && <line x1={X(at)} x2={X(at)} y1="0" y2={H} stroke="var(--muted)" vectorEffect="non-scaling-stroke" />}
      </svg>
      <div className="faixa-leg"><span>{quando(t0, h)}</span><span>{quando(p[p.length - 1].t, h)}</span></div>
    </Tile>
  );
}

export default function Tendencias() {
  const [h, setH] = useState(24); const r = usar(`/api/serie?h=${h}`, 60000), d = r.d;
  const p = d?.pontos || [], disco = d?.disco;
  return (
    <div className="fade">
      <Cabecalho titulo="Tendências" sub={d?.desde ? `Uma leitura por minuto, guardada por 31 dias neste Mac. Começou em ${new Date(d.desde).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })} ou antes.` : 'Uma leitura por minuto, guardada por 31 dias neste Mac.'} acao={<div className="row"><Pilulas rotulo="Período" valor={h} aoMudar={setH} opcoes={[[1, '1 hora'], [24, '24 horas'], [168, '7 dias'], [720, '30 dias']]} /><Reler r={r} /></div>} />
      {r.erro && <Falha erro={r.erro} />}
      {!d ? <Carregando texto="Lendo o histórico..." /> : p.length < 2 ? <div className="tile"><p>A Central acabou de começar a gravar. Em alguns minutos os gráficos aparecem aqui, e a previsão do disco sai depois de 12 horas.</p></div> : (
        <div className="bento">
          <Bloco titulo="Disco" href="/limpeza" chamada="Liberar espaço" valor={disco.pouco ? bytes(p[p.length - 1].livre) : disco.dias !== null ? `${disco.dias} dias` : 'Estável'} texto={disco.pouco ? 'livres agora. A previsão precisa de 12 horas de leituras.' : disco.dias !== null ? `até encher, perdendo ${bytes(-disco.porDia)} por dia.` : `${bytes(disco.livre)} livres e sem queda na semana.`} />
          <Tile titulo="Processador"><Cpu size={20} className="warn" /><strong className="tile-v">{pct(d.cpu95)}</strong><p>é o teto de 95% do tempo no período</p></Tile>
          <Tile titulo="Internet no período"><ArrowDownUp size={20} style={{ color: 'var(--lilas)' }} /><strong className="tile-v">{bytes(d.recebido)}</strong><p>recebidos e {bytes(d.enviado)} enviados</p></Tile>
          <Tile titulo="Leituras"><HardDrive size={20} className="dim" /><strong className="tile-v">{d.leituras.toLocaleString('pt-BR')}</strong><p>espaço vazio no gráfico é o Mac dormindo ou desligado</p></Tile>
          <Grafico titulo="Processador" pontos={p} k="cpu" cor="var(--accent)" fmt={pct} h={h} topo={100} segunda={{ k: 'pico', nome: 'Pico', cor: 'var(--lilas)' }} />
          <Grafico titulo="Memória em uso" pontos={p} k="mem" cor="var(--lilas)" fmt={pct} h={h} topo={100} />
          <Grafico titulo="Espaço livre no disco" pontos={p} k="livre" cor="#7fb8a4" fmt={bytes} h={h} />
          <Grafico titulo="Swap" pontos={p} k="swap" cor="#c9b27a" fmt={(v) => bytes((v || 0) * 1048576)} h={h} />
          <Grafico titulo="Internet" pontos={p} k="rx" cor="var(--accent)" fmt={(v) => `${bytes(v)}/s`} h={h} segunda={{ k: 'tx', nome: 'Enviando', cor: 'var(--lilas)' }} />
          <Grafico titulo="Bateria" pontos={p} k="bat" cor="#7fb8a4" fmt={pct} h={h} topo={100} />
        </div>
      )}
    </div>
  );
}
