'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Search, Pin, PinOff, Menu, X, ArrowLeft, Cpu } from 'lucide-react';
import { useConexao, Selo } from '@/components/Conexao';
import Paleta, { abrirPaleta } from '@/components/Paleta';
import { ehLocal } from '@/lib/cliente';
import { GRUPOS } from '@/lib/rotas';
import { BUILD } from '@/lib/build';

const FIXA = 'mac-control:fixa';

/** Menu que abre ao passar o mouse, fecha ao sair e fica aberto quando fixado. O conteúdo encolhe junto. */
export default function Nav() {
  const p = usePathname();
  const { agente } = useConexao();
  const [fixa, setFixa] = useState(false);
  const [perto, setPerto] = useState(false);
  const [gaveta, setGaveta] = useState(false);
  const [montado, setMontado] = useState(false);
  const [alertas, setAlertas] = useState(0);
  const relogio = useRef();

  useEffect(() => {
    setMontado(true);
    try { setFixa(localStorage.getItem(FIXA) === '1'); } catch {}
    const conta = () => { try { setAlertas(Number(localStorage.getItem('mac-control:alertas')) || 0); } catch {} };
    conta();
    window.addEventListener('mac-alertas', conta);
    return () => { window.removeEventListener('mac-alertas', conta); clearTimeout(relogio.current); };
  }, []);
  useEffect(() => { setGaveta(false); }, [p]);

  const mudar = (v, ms) => { clearTimeout(relogio.current); relogio.current = setTimeout(() => setPerto(v), ms); };
  const alternar = () => setFixa((v) => { try { localStorage.setItem(FIXA, v ? '0' : '1'); } catch {} return !v; });

  useEffect(() => {
    const h = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') { e.preventDefault(); alternar(); }
      if (e.key === 'Escape') { setPerto(false); setGaveta(false); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const aberta = fixa || perto || gaveta;
  const host = (agente?.host || '').replace(/\.local$/, '');

  return (
    <>
      <header className="topo">
        <button className="icone-btn" onClick={() => setGaveta(true)} aria-label="Abrir o menu"><Menu size={19} /></button>
        <Link href="/" className="topo-marca"><span className="brand-mark sm"><Cpu size={14} /></span> Central do Mac</Link>
        <button className="icone-btn" onClick={abrirPaleta} aria-label="Buscar"><Search size={18} /></button>
      </header>
      {gaveta && <div className="veu" onClick={() => setGaveta(false)} />}

      <nav
        className={`side${aberta ? '' : ' fina'}${gaveta ? ' aberto' : ''}`} aria-label="Menu"
        onPointerEnter={(e) => e.pointerType === 'mouse' && mudar(true, 70)}
        onPointerLeave={(e) => e.pointerType === 'mouse' && mudar(false, 160)}
        onFocus={(e) => e.target.matches(':focus-visible') && mudar(true, 0)}
        onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) mudar(false, 0); }}
      >
        <div className="side-topo">
          <Link href="/" className="brand" title="Visão geral">
            <span className="brand-mark"><Cpu size={17} /></span>
            <span className="brand-txt rot">
              <span className="brand-name">Central do Mac</span>
              <span className="brand-sub">{montado ? (ehLocal() ? 'neste Mac' : 'pela VPS') : ''}</span>
            </span>
          </Link>
          <button className={`icone-btn rot fixar${fixa ? ' on' : ''}`} onClick={alternar} aria-pressed={fixa} tabIndex={aberta ? 0 : -1}
            title={fixa ? 'Soltar o menu (⌘B)' : 'Fixar o menu aberto (⌘B)'} aria-label={fixa ? 'Soltar o menu' : 'Fixar o menu aberto'}>
            {fixa ? <PinOff size={15} /> : <Pin size={15} />}
          </button>
          <button className="icone-btn fechar" onClick={() => setGaveta(false)} aria-label="Fechar o menu"><X size={18} /></button>
        </div>

        <div className="side-busca">
          <button onClick={abrirPaleta} title="Buscar (⌘K)" aria-label="Buscar"><Search size={16} /><span className="rot">Buscar tela ou ação</span><kbd className="rot">⌘K</kbd></button>
        </div>

        <div className="side-rolagem">
          {GRUPOS.map((g) => (
            <div key={g.label} className="navgrupo">
              <div className="navlabel"><span className="rot">{g.label}</span></div>
              {g.itens.map(({ href, icon: I, txt }) => (
                <Link key={href} href={href} className={`navitem${p === href ? ' on' : ''}`} title={aberta ? undefined : txt} aria-current={p === href ? 'page' : undefined}>
                  <I size={17} className="navicon" />
                  <span className="rot navtxt">{txt}</span>
                  {href === '/alertas' && alertas > 0 && <span className="navconta">{alertas}</span>}
                </Link>
              ))}
            </div>
          ))}
        </div>

        <div className="side-rodape">
          {/* na nuvem, o site publico mora em /conhecer; no agente local ele nao existe */}
          {montado && !ehLocal() && (
            <a href="/conhecer" className="navitem" title="Voltar ao site"><ArrowLeft size={17} className="navicon" /><span className="rot navtxt">Voltar ao site</span></a>
          )}
          <Link href="/instalar" className="side-mac" title={host ? `Conectado a ${host}` : 'Conexão'}>
            <span className={`side-ponto${agente ? ' vivo' : ''}`} />
            <span className="rot side-mac-txt"><strong>{host || 'Sem conexão'}</strong><small>{agente ? 'conectado' : <Selo />}</small></span>
            <span className="rot nav-versao">v{BUILD.versao}</span>
          </Link>
        </div>
      </nav>
      <Paleta />
    </>
  );
}
