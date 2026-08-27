'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Gauge, HardDrive, FolderTree, Sparkles, Package, Terminal, Activity,
  ScrollText, ShieldCheck, Cpu, Radio, PanelLeftClose, PanelLeft,
  Rocket, Files, Download, Menu, X,
} from 'lucide-react';
import { Selo } from '@/components/Conexao';
import { ehLocal } from '@/lib/cliente';

const GRUPOS = [
  {
    label: 'Monitorar',
    itens: [
      { href: '/', icon: Gauge, txt: 'Visao geral' },
      { href: '/armazenamento', icon: HardDrive, txt: 'Armazenamento' },
      { href: '/processos', icon: Cpu, txt: 'Processos' },
      { href: '/portas', icon: Radio, txt: 'Portas' },
      { href: '/atividade', icon: Activity, txt: 'Atividade' },
    ],
  },
  {
    label: 'Agir',
    itens: [
      { href: '/explorador', icon: FolderTree, txt: 'Explorador' },
      { href: '/grandes', icon: Files, txt: 'Maiores arquivos' },
      { href: '/limpeza', icon: Sparkles, txt: 'Limpeza' },
      { href: '/programas', icon: Package, txt: 'Programas' },
      { href: '/inicializacao', icon: Rocket, txt: 'Inicializacao' },
    ],
  },
  {
    label: 'Transparencia',
    itens: [
      { href: '/comandos', icon: Terminal, txt: 'Comandos' },
      { href: '/historico', icon: ScrollText, txt: 'Historico' },
      { href: '/protecoes', icon: ShieldCheck, txt: 'Protecoes' },
      { href: '/instalar', icon: Download, txt: 'Instalar' },
    ],
  },
];

export default function Nav() {
  const p = usePathname();
  const [fechado, setFechado] = useState(false);
  const [aberto, setAberto] = useState(false);   // gaveta no celular
  const [montado, setMontado] = useState(false);

  useEffect(() => {
    setMontado(true);
    try { setFechado(localStorage.getItem('mac-control:sidebar') === 'fechado'); } catch {}
  }, []);
  useEffect(() => { setAberto(false); }, [p]);

  const alternar = () => {
    setFechado((v) => {
      const n = !v;
      try { localStorage.setItem('mac-control:sidebar', n ? 'fechado' : 'aberto'); } catch {}
      return n;
    });
  };

  return (
    <>
      {/* barra superior, so no mobile */}
      <header className="topo">
        <button className="icone-btn" onClick={() => setAberto((v) => !v)} aria-label="Menu">
          {aberto ? <X size={18} /> : <Menu size={18} />}
        </button>
        <span className="row" style={{ gap: 8 }}>
          <span className="brand-mark sm"><Cpu size={13} /></span>
          <strong style={{ fontSize: 13 }}>Central do Mac</strong>
        </span>
        <Selo />
      </header>

      {aberto && <div className="veu" onClick={() => setAberto(false)} />}

      <nav className={`side${fechado ? ' fechado' : ''}${aberto ? ' aberto' : ''}`}>
        <div className="side-topo">
          <Link href="/" className="brand">
            <span className="brand-mark"><Cpu size={16} /></span>
            {!fechado && (
              <span className="brand-txt">
                <span className="brand-name">Central do Mac</span>
                {montado && <span className="brand-sub">{ehLocal() ? 'agente local' : 'via nuvem'}</span>}
              </span>
            )}
          </Link>
          <button className="icone-btn recolher" onClick={alternar}
            title={fechado ? 'Expandir menu' : 'Recolher menu'} aria-label="Recolher menu">
            {fechado ? <PanelLeft size={15} /> : <PanelLeftClose size={15} />}
          </button>
        </div>

        <div className="side-rolagem">
          {GRUPOS.map((g) => (
            <div key={g.label} className="navgrupo">
              {!fechado && <div className="navlabel">{g.label}</div>}
              {fechado && <div className="navdiv" />}
              {g.itens.map(({ href, icon: I, txt }) => (
                <Link key={href} href={href} className={`navitem${p === href ? ' on' : ''}`} title={fechado ? txt : undefined}>
                  <I size={16} className="navicon" />
                  {!fechado && <span className="navtxt">{txt}</span>}
                </Link>
              ))}
            </div>
          ))}
        </div>

        {!fechado && <div className="side-rodape"><Selo /></div>}
      </nav>
    </>
  );
}
