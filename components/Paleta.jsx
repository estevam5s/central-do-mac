'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, CornerDownLeft, RefreshCw, Copy, Pin, Terminal } from 'lucide-react';
import { api } from '@/lib/cliente';
import { TELAS, semAcento } from '@/lib/rotas';
import { usarAvisos } from '@/components/Avisos';

export const abrirPaleta = () => window.dispatchEvent(new Event('mac-paleta'));

/** Busca de telas, comandos do catálogo e ações rápidas (⌘K). */
export default function Paleta() {
  const router = useRouter();
  const { avisar } = usarAvisos();
  const [aberta, setAberta] = useState(false);
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const [cmds, setCmds] = useState([]);
  const campo = useRef(null);
  const lista = useRef(null);

  useEffect(() => {
    const abre = () => { setQ(''); setI(0); setAberta(true); };
    const h = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAberta((v) => { if (!v) { setQ(''); setI(0); } return !v; }); }
      if (e.key === 'Escape') setAberta(false);
    };
    window.addEventListener('keydown', h); window.addEventListener('mac-paleta', abre);
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('mac-paleta', abre); };
  }, []);
  useEffect(() => {
    if (!aberta) return;
    campo.current?.focus();
    if (!cmds.length) api('/api/commands').then((r) => setCmds((r.catalogo || []).flatMap((g) => g.items || []).filter((c) => c?.cmd))).catch(() => {});
  }, [aberta]);

  const copiar = async (texto, titulo) => {
    try { await navigator.clipboard.writeText(texto); avisar({ tipo: 'sucesso', titulo }); } catch { avisar({ tipo: 'erro', titulo: 'O navegador não deixou copiar' }); }
  };
  const itens = useMemo(() => {
    const t = semAcento(q.trim());
    const casa = (s) => t.split(/\s+/).every((w) => semAcento(s).includes(w));
    const acoes = [
      { id: 'a1', g: 'Ações', icon: RefreshCw, txt: 'Recarregar os dados desta tela', faz: () => location.reload() },
      { id: 'a2', g: 'Ações', icon: Pin, txt: 'Fixar ou soltar o menu', faz: () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', metaKey: true })) },
      { id: 'a3', g: 'Ações', icon: Copy, txt: 'Copiar resumo do Mac', faz: async () => { const d = await api('/api/overview'); copiar(`${d.host}\nmacOS ${d.macos} (${d.build})\n${d.cpuModel}, ${d.cpus} núcleos\nDisco: ${d.disk.used} de ${d.disk.size}, ${d.disk.avail} livres`, 'Resumo copiado'); } },
    ];
    return [
      ...TELAS.map((r) => ({ id: r.href, g: 'Telas', icon: r.icon, txt: r.txt, nota: r.grupo, busca: r.chaves, faz: () => router.push(r.href) })),
      ...acoes,
      ...(t.length > 1 ? cmds.map((c, k) => ({ id: `c${k}`, g: 'Copiar comando', icon: Terminal, txt: c.cmd, nota: c.desc, mono: true, faz: () => copiar(c.cmd, 'Comando copiado') })) : []),
    ].filter((x) => !t || casa(`${x.txt} ${x.busca || ''} ${x.nota || ''}`)).slice(0, 40);
  }, [q, cmds]);
  useEffect(() => { lista.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [i]);

  if (!aberta) return null;
  const roda = (x) => { if (!x) return; setAberta(false); x.faz(); };
  return (
    <div className="paleta-fundo" onClick={() => setAberta(false)}>
      <div className="paleta" role="dialog" aria-modal="true" aria-label="Buscar" onClick={(e) => e.stopPropagation()}>
        <label className="paleta-campo"><Search size={17} />
          <input ref={campo} value={q} placeholder="Tela, ação ou comando do terminal" onChange={(e) => { setQ(e.target.value); setI(0); }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI((v) => Math.min(v + 1, itens.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setI((v) => Math.max(v - 1, 0)); }
              else if (e.key === 'Enter') { e.preventDefault(); roda(itens[i]); }
            }} />
          <kbd>esc</kbd>
        </label>
        <div className="paleta-lista" ref={lista} role="listbox">
          {itens.map((x, k) => (
            <div key={x.id}>
              {(k === 0 || itens[k - 1].g !== x.g) && <div className="paleta-g">{x.g}</div>}
              <button role="option" aria-selected={k === i} onMouseMove={() => setI(k)} onClick={() => roda(x)}>
                <x.icon size={16} /><span className={x.mono ? 'mono' : ''}>{x.txt}</span>{x.nota && <small>{x.nota}</small>}{k === i && <CornerDownLeft size={13} />}
              </button>
            </div>
          ))}
          {!itens.length && <div className="empty">Nada com esse nome.</div>}
        </div>
      </div>
    </div>
  );
}
