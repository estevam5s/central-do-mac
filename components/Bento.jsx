'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';

const calma = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número que sobe até o valor e, depois, desliza de um valor ao outro. */
export function Conta({ v, casas = 0, sufixo = '' }) {
  const [x, setX] = useState(0);
  const de = useRef(0);
  useEffect(() => {
    if (calma()) { setX(v); de.current = v; return; }
    let raf; const t0 = performance.now(), ini = de.current;
    const passo = (t) => { const p = Math.min(1, (t - t0) / 900); const n = ini + (v - ini) * (1 - (1 - p) ** 4); de.current = n; setX(n); if (p < 1) raf = requestAnimationFrame(passo); };
    raf = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(raf);
  }, [v]);
  return <>{x.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas })}{sufixo}</>;
}

export function Tile({ titulo, acao, className = '', children }) {
  return (
    <section className={`tile ${className}`}>
      {(titulo || acao) && <header className="tile-h"><h2>{titulo}</h2>{acao}</header>}
      {children}
    </section>
  );
}
export const Mais = ({ href, children = 'Ver tudo' }) => <Link className="mais" href={href}>{children} <ArrowUpRight size={13} /></Link>;

export function Pilulas({ valor, opcoes, aoMudar, rotulo }) {
  return (
    <div role="radiogroup" aria-label={rotulo} className="pilulas">
      {opcoes.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={k === valor} onClick={() => aoMudar(k)}>{t}</button>)}
    </div>
  );
}

/** Saudação, número grande e faixa das últimas 30 leituras. */
export function Heroi({ nome, frase, rotulo, valor, casas, sufixo, nota, boa, serie, legenda, acoes }) {
  const [hora, setHora] = useState(null);
  const [sel, setSel] = useState(null);
  useEffect(() => setHora(new Date().getHours()), []);
  const ola = hora === null ? 'Olá' : hora < 5 ? 'Boa madrugada' : hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';
  const faixa = [...Array(Math.max(0, 30 - serie.length)).fill(null), ...serie.slice(-30)];
  const max = Math.max(20, ...faixa.map((x) => x?.v || 0));
  return (
    <Tile className="t2 heroi">
      <div className="heroi-topo">
        <div><h1>{ola}, <span>{nome}</span></h1><p>{frase}</p></div>
        <div className="heroi-num"><small>{sel?.quando || rotulo}</small><strong>{sel ? `${sel.v.toFixed(casas ?? 0)}${sufixo}` : <Conta v={valor} casas={casas} sufixo={sufixo} />}</strong><em className={boa ? 'ok' : 'warn'}>{sel ? '' : nota}</em></div>
      </div>
      <div className="faixa" onMouseLeave={() => setSel(null)}>
        {faixa.map((x, i) => <i key={i} onMouseEnter={() => x && setSel(x)} className={x ? (x.v > 80 ? 'alta' : x.v > 50 ? 'media' : '') : 'nada'} style={{ height: x ? `${Math.max(8, (x.v / max) * 100)}%` : '8%', animationDelay: `${i * 16}ms` }} />)}
      </div>
      <div className="faixa-leg"><span>{legenda}</span><span>agora</span></div>
      {acoes && <div className="heroi-acoes">{acoes}</div>}
    </Tile>
  );
}

/** Cartões em leque: o da frente mostra os detalhes; clicar em outro traz ele para a frente. */
export function Leque({ titulo, itens, acao }) {
  const [frente, setFrente] = useState(0);
  const ordem = [...itens.slice(frente + 1), ...itens.slice(0, frente + 1)];
  const atual = itens[frente] || itens[0];
  return (
    <Tile titulo={titulo} acao={acao} className="leque">
      <div className="leque-pilha">
        {ordem.map((x, i) => {
          const fundo = ordem.length - 1 - i;
          return <button key={x.nome} type="button" onClick={() => setFrente(itens.indexOf(x))} className={`leque-c c${itens.indexOf(x) % 4}`} style={{ top: `${i * 32}px`, insetInline: `${fundo * 9}px`, zIndex: i }}><span>{x.nome}</span><b>{x.curto}</b></button>;
        })}
      </div>
      {atual && <Link href={atual.href} className="leque-pe"><span><strong>{atual.nome}</strong><small>{atual.detalhe}</small></span><b>{atual.valor}</b></Link>}
    </Tile>
  );
}

/** Medidor de ponteiro com escolha da medida. */
export function Medidor({ titulo, medidas, acao }) {
  const [k, setK] = useState(medidas[0].id);
  const m = medidas.find((x) => x.id === k) || medidas[0];
  const p = Math.max(0, Math.min(1, m.parte));
  const L = Math.PI * 74, a = Math.PI * (1 - p);
  const cor = p > 0.9 ? 'var(--danger)' : p > 0.75 ? 'var(--warn)' : 'var(--accent)';
  return (
    <Tile titulo={titulo} acao={acao} className="medidor">
      <svg viewBox="0 0 180 104" aria-hidden="true">
        <path d="M16 92 A74 74 0 0 1 164 92" fill="none" stroke="var(--panel-3)" strokeWidth="13" strokeLinecap="round" />
        <path d="M16 92 A74 74 0 0 1 164 92" fill="none" stroke={cor} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${Math.max(0.01, p) * L} ${L}`} className="medidor-arco" />
        <g className="medidor-ponteiro" style={{ transform: `rotate(${p * 180 - 90}deg)` }}><line x1="90" y1="92" x2="90" y2="42" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" /></g>
        <circle cx="90" cy="92" r="6" fill="var(--ink)" />
      </svg>
      <strong className="medidor-v">{m.valor}</strong><p>{m.texto}</p>
      <Pilulas rotulo="Medida" valor={k} aoMudar={setK} opcoes={medidas.map((x) => [x.id, x.nome])} />
    </Tile>
  );
}

const curva = (pts) => pts.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = pts[i - 1], m = (px + x) / 2; return `C${m} ${py} ${m} ${y} ${x} ${y}`; }).join(' ');

/** Duas séries no tempo, com leitura ao passar o mouse. */
export function Linha({ titulo, serie, a, b, fmt, periodos, className = 't2 r2' }) {
  const [n, setN] = useState(periodos[periodos.length - 1][0]);
  const [i, setI] = useState(null);
  const d = serie.slice(-n);
  const max = Math.max(a.max || 1, ...d.flatMap((x) => [x[a.k] || 0, x[b.k] || 0]));
  const W = 600, H = 240;
  const pts = (k) => d.map((x, j) => [(j / Math.max(1, d.length - 1)) * W, H - 8 - ((x[k] || 0) / max) * (H - 24)]);
  const pa = pts(a.k), pb = pts(b.k), at = d[i ?? d.length - 1];
  return (
    <Tile titulo={titulo} acao={<Pilulas rotulo="Período" valor={n} aoMudar={(v) => { setN(v); setI(null); }} opcoes={periodos} />} className={`${className} linha`}>
      <div className="linha-leg">
        <div><small><i style={{ background: a.cor }} />{a.nome}</small><strong>{fmt(at?.[a.k] || 0)}</strong></div>
        <div><small><i style={{ background: b.cor }} />{b.nome}</small><strong className="dim">{fmt(at?.[b.k] || 0)}</strong></div>
        <span className="mini dim">{at?.quando ? new Date(at.quando).toLocaleTimeString('pt-BR') : ''}</span>
      </div>
      {d.length < 2 ? <div className="linha-vazia"><span className="spin" /> Juntando as primeiras leituras</div> : (
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setI(Math.max(0, Math.min(d.length - 1, Math.round(((e.clientX - r.left) / r.width) * (d.length - 1))))); }} onPointerLeave={() => setI(null)}>
          <defs><linearGradient id="lin-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a.cor} stopOpacity=".3" /><stop offset="1" stopColor={a.cor} stopOpacity="0" /></linearGradient></defs>
          {[0.25, 0.5, 0.75].map((y) => <line key={y} x1="0" x2={W} y1={H * y} y2={H * y} stroke="var(--line)" strokeDasharray="2 6" vectorEffect="non-scaling-stroke" />)}
          <path d={`${curva(pa)} L${W} ${H} L0 ${H}Z`} fill="url(#lin-a)" />
          <path d={curva(pb)} fill="none" stroke={b.cor} strokeWidth="1.6" strokeDasharray="4 4" vectorEffect="non-scaling-stroke" />
          <path d={curva(pa)} fill="none" stroke={a.cor} strokeWidth="2.4" vectorEffect="non-scaling-stroke" />
          {i !== null && <line x1={pa[i][0]} x2={pa[i][0]} y1="0" y2={H} stroke="var(--muted)" vectorEffect="non-scaling-stroke" />}
        </svg>
      )}
    </Tile>
  );
}

/** Um todo repartido em blocos e a lista com cada parte. */
export function Partes({ titulo, total, itens, fmt, acao, className = '' }) {
  const [em, setEm] = useState(null);
  const s = itens.reduce((t, x) => t + x.valor, 0) || 1;
  return (
    <Tile titulo={titulo} acao={acao} className={`partes ${className}`}>
      <strong className="tile-v">{em !== null ? fmt(itens[em].valor) : total}</strong>
      <div className="partes-b">{itens.map((x, i) => <i key={x.nome} onMouseEnter={() => setEm(i)} onMouseLeave={() => setEm(null)} title={x.nome} style={{ flexGrow: Math.max(x.valor / s, 0.03), background: x.cor, opacity: em === null || em === i ? 1 : 0.35 }} />)}</div>
      <ul>{itens.map((x, i) => <li key={x.nome} onMouseEnter={() => setEm(i)} onMouseLeave={() => setEm(null)}><i style={{ background: x.cor }} />{x.nome}<b>{Math.round((x.valor / s) * 100)}%</b></li>)}</ul>
    </Tile>
  );
}

/** Bloco cheio na cor da marca, com uma ação só. */
export function Bloco({ titulo, valor, texto, href, chamada, tom = 'a' }) {
  return <Link href={href} className={`tile bloco ${tom}`}><span>{titulo}</span><strong>{valor}</strong><p>{texto}</p><em>{chamada} <ArrowUpRight size={14} /></em></Link>;
}
