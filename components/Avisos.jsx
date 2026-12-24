'use client';
import { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import {
  CircleCheck, CircleX, Info, TriangleAlert, X, Trash2, Upload,
  CircleStop, PackagePlus, Sparkles, Bell,
} from 'lucide-react';

const Ctx = createContext({ avisar: () => {}, atualizar: () => {}, fechar: () => {} });
export const useAviso = () => useContext(Ctx);

const ICONES = {
  sucesso: CircleCheck, erro: CircleX, info: Info, alerta: TriangleAlert,
  exclusao: Trash2, envio: Upload, processo: CircleStop, instalacao: PackagePlus, limpeza: Sparkles,
};
const CORES = {
  sucesso: 'var(--ok)', erro: 'var(--danger)', alerta: 'var(--warn)',
  info: 'var(--accent)', exclusao: 'var(--danger)', envio: 'var(--accent)',
  processo: 'var(--warn)', instalacao: 'var(--accent)', limpeza: 'var(--ok)',
};

let seq = 0;

export function ProvedorAvisos({ children }) {
  const [avisos, setAvisos] = useState([]);
  const timers = useRef(new Map());

  const fechar = useCallback((id) => {
    setAvisos((a) => a.map((x) => x.id === id ? { ...x, saindo: true } : x));
    setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 260);
    const t = timers.current.get(id);
    if (t) { clearTimeout(t); timers.current.delete(id); }
  }, []);

  const agendar = useCallback((id, ms) => {
    const antigo = timers.current.get(id);
    if (antigo) clearTimeout(antigo);
    if (ms > 0) timers.current.set(id, setTimeout(() => fechar(id), ms));
  }, [fechar]);

  /** avisar({ tipo, titulo, texto, duracao, progresso }) devolve o id. */
  const avisar = useCallback((opcoes) => {
    const id = ++seq;
    const a = { id, tipo: 'info', duracao: 5000, criado: Date.now(), ...opcoes };
    setAvisos((lista) => [...lista.slice(-5), a]);
    agendar(id, a.progresso !== undefined ? 0 : a.duracao);
    return id;
  }, [agendar]);

  /** Atualiza um aviso vivo, util para progresso de transferencia. */
  const atualizar = useCallback((id, mudanca) => {
    setAvisos((lista) => lista.map((x) => x.id === id ? { ...x, ...mudanca } : x));
    if (mudanca.duracao !== undefined) agendar(id, mudanca.duracao);
  }, [agendar]);

  useEffect(() => () => { for (const t of timers.current.values()) clearTimeout(t); }, []);

  return (
    <Ctx.Provider value={{ avisar, atualizar, fechar }}>
      {children}
      <div className="avisos" role="status" aria-live="polite">
        {avisos.map((a) => {
          const I = ICONES[a.tipo] || Info;
          const cor = CORES[a.tipo] || 'var(--accent)';
          return (
            <div key={a.id} className={`aviso${a.saindo ? ' saindo' : ''}`} style={{ '--aviso-cor': cor }}>
              <span className="aviso-icone"><I size={15} /></span>
              <div className="aviso-corpo">
                <div className="aviso-titulo">{a.titulo}</div>
                {a.texto && <div className="aviso-texto">{a.texto}</div>}
                {a.progresso !== undefined && (
                  <div className="aviso-barra">
                    <i style={{ width: `${Math.min(100, Math.max(0, a.progresso))}%` }} />
                  </div>
                )}
                {a.detalhe && <div className="aviso-detalhe">{a.detalhe}</div>}
              </div>
              <button className="aviso-x" onClick={() => fechar(a.id)} aria-label="Fechar"><X size={13} /></button>
              {a.duracao > 0 && a.progresso === undefined && (
                <span className="aviso-tempo" style={{ animationDuration: `${a.duracao}ms` }} />
              )}
            </div>
          );
        })}
      </div>
    </Ctx.Provider>
  );
}

/** Atalhos para os casos mais comuns. */
export function usarAvisos() {
  const { avisar, atualizar, fechar } = useAviso();
  return {
    avisar, atualizar, fechar,
    ok: (titulo, texto) => avisar({ tipo: 'sucesso', titulo, texto }),
    erro: (titulo, texto) => avisar({ tipo: 'erro', titulo, texto, duracao: 9000 }),
    info: (titulo, texto) => avisar({ tipo: 'info', titulo, texto }),
  };
}
