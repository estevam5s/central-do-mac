'use client';
import { useState } from 'react';
import { Copy, Check } from 'lucide-react';

export function bytes(n) {
  const v = Number(n) || 0;
  if (v <= 0) return '0 B';
  if (v < 1024) return `${v} B`;
  const u = ['KB', 'MB', 'GB', 'TB'];
  let i = -1, x = v;
  do { x /= 1024; i++; } while (x >= 1024 && i < u.length - 1);
  return `${x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2)} ${u[i]}`;
}

export function tempo(ms) {
  if (!ms) return '--';
  const d = new Date(ms);
  return d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
}

export function curto(p, home) {
  if (!p) return '';
  return home && p.startsWith(home) ? '~' + p.slice(home.length) : p;
}

export function Bar({ frac, cor }) {
  const pct = Math.max(0, Math.min(100, (frac || 0) * 100));
  return <div className="bar"><i style={{ width: `${pct}%`, background: cor || 'var(--accent)' }} /></div>;
}

export function Copiar({ texto, rotulo = 'Copiar' }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      className="btn sm ghost"
      onClick={async () => {
        try { await navigator.clipboard.writeText(texto); setOk(true); setTimeout(() => setOk(false), 1400); } catch {}
      }}
    >
      {ok ? <Check size={13} className="ok" /> : <Copy size={13} />}
      {ok ? 'Copiado' : rotulo}
    </button>
  );
}

export function Vazio({ children }) { return <div className="empty">{children}</div>; }

export function Carregando({ texto = 'Lendo o disco...' }) {
  return <div className="empty"><span className="spin" /> <span style={{ marginLeft: 8 }}>{texto}</span></div>;
}

export function Cabecalho({ titulo, sub, acao }) {
  return (
    <div className="head spread">
      <div>
        <h1 className="h1">{titulo}</h1>
        <p className="sub">{sub}</p>
      </div>
      {acao}
    </div>
  );
}
