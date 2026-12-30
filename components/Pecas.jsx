'use client';
import { useState } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { usarAvisos } from '@/components/Avisos';
import { mandar } from '@/lib/usar';

export const Reler = ({ r }) => <button className="btn" onClick={r.ler} disabled={r.lendo}><RefreshCw size={14} className={r.lendo ? 'gira' : ''} /> Ler de novo</button>;
export const Falha = ({ erro }) => <div className="note perigo" role="alert"><TriangleAlert size={15} style={{ verticalAlign: -3, marginRight: 6 }} />{erro}</div>;

/** Botão que pede um segundo toque antes de agir. */
export function Agir({ rota, corpo, children, certeza, depois, perigo, titulo, desligado }) {
  const [p, setP] = useState(0); const { avisar } = usarAvisos();
  const ir = async () => {
    if (certeza && p === 0) { setP(1); setTimeout(() => setP((x) => (x === 1 ? 0 : x)), 4000); return; }
    setP(2);
    try { await mandar(rota, { ...corpo, confirmado: true }); avisar({ tipo: 'sucesso', titulo: 'Feito', texto: titulo, duracao: 3000 }); setTimeout(() => depois?.(), 700); } catch (e) { avisar({ tipo: 'erro', titulo: 'Não deu certo', texto: e.message, duracao: 7000 }); }
    setP(0);
  };
  return <button className={`btn sm${p === 1 || perigo ? ' danger' : ''}`} onClick={ir} disabled={p === 2 || desligado} title={titulo}>{p === 2 ? <span className="spin" /> : p === 1 ? certeza : children}</button>;
}
