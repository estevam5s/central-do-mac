'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  Gauge, HardDrive, FolderTree, Sparkles, Package, Terminal, Activity,
  ScrollText, ShieldCheck, Cpu, Radio, PanelLeftClose, PanelLeft,
  Rocket, Files, Download, Menu, X, BatteryMedium, Info, Server, PackagePlus,
  Bot, Smartphone, Layers, History, Search, Trash, ArrowLeft,
} from 'lucide-react';
import { Selo } from '@/components/Conexao';
import { ehLocal } from '@/lib/cliente';
import { BUILD } from '@/lib/build';

const GRUPOS = [
  {
    label: 'Monitorar',
    itens: [
      { href: '/', icon: Gauge, txt: 'Visao geral' },
      { href: '/armazenamento', icon: HardDrive, txt: 'Armazenamento' },
      { href: '/processos', icon: Cpu, txt: 'Processos' },
      { href: '/portas', icon: Radio, txt: 'Portas' },
      { href: '/atividade', icon: Activity, txt: 'Atividade' },
      { href: '/bateria', icon: BatteryMedium, txt: 'Bateria' },
      { href: '/sistema', icon: Info, txt: 'Sistema' },
    ],
  },
  {
    label: 'Agir',
    itens: [
      { href: '/explorador', icon: FolderTree, txt: 'Explorador' },
      { href: '/grandes', icon: Files, txt: 'Maiores arquivos' },
      { href: '/lixeira', icon: Trash, txt: 'Lixeira' },
      { href: '/limpeza', icon: Sparkles, txt: 'Limpeza' },
      { href: '/programas', icon: Package, txt: 'Programas' },
      { href: '/inicializacao', icon: Rocket, txt: 'Inicializacao' },
      { href: '/instalar-pacotes', icon: Download, txt: 'Instalar' },
      { href: '/backup', icon: Server, txt: 'Backup na VPS' },
      { href: '/posinstall', icon: PackagePlus, txt: 'Pos-instalacao' },
    ],
  },
  {
    label: 'Automatizar',
    itens: [
      { href: '/agente', icon: Bot, txt: 'Agente' },
    ],
  },
  {
    label: 'Transparencia',
    itens: [
      { href: '/comandos', icon: Terminal, txt: 'Comandos' },
      { href: '/historico', icon: ScrollText, txt: 'Historico' },
      { href: '/protecoes', icon: ShieldCheck, txt: 'Protecoes' },
      { href: '/tecnologias', icon: Layers, txt: 'Tecnologias' },
      { href: '/changelog', icon: History, txt: 'Changelog' },
      { href: '/instalar', icon: Smartphone, txt: 'Apps e PWA' },
    ],
  },
];

export default function Nav() {
  const p = usePathname();
  const [fechado, setFechado] = useState(false);
  const [aberto, setAberto] = useState(false);   // gaveta no celular
  const [montado, setMontado] = useState(false);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    setMontado(true);
    try { setFechado(localStorage.getItem('mac-control:sidebar') === 'fechado'); } catch {}
  }, []);
  useEffect(() => { setAberto(false); setBusca(''); }, [p]);

  // atalho: barra de espaco com command foca a busca
  useEffect(() => {
    const h = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setFechado(false);
        document.getElementById('nav-busca')?.focus();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const casa = (txt) => !busca || semAcento(txt).includes(semAcento(busca));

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

        {!fechado && (
          <div className="nav-busca">
            <Search size={13} />
            <input id="nav-busca" type="text" placeholder="buscar rota" value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setBusca(''); }} />
            {busca
              ? <button className="icone-btn" onClick={() => setBusca('')} aria-label="Limpar"><X size={12} /></button>
              : <kbd className="nav-atalho">⌘K</kbd>}
          </div>
        )}

        <div className="side-rolagem">
          {GRUPOS.map((g) => {
            const itens = g.itens.filter((i) => casa(i.txt) || casa(g.label));
            if (!itens.length) return null;
            return (
              <div key={g.label} className="navgrupo">
                {!fechado && <div className="navlabel">{g.label}<span className="navlabel-n">{itens.length}</span></div>}
                {fechado && <div className="navdiv" />}
                {itens.map(({ href, icon: I, txt }) => (
                  <Link key={href} href={href} className={`navitem${p === href ? ' on' : ''}`} data-nome={txt}>
                    <I size={16} className="navicon" />
                    {!fechado && <span className="navtxt">{txt}</span>}
                  </Link>
                ))}
              </div>
            );
          })}
          {busca && !GRUPOS.some((g) => g.itens.some((i) => casa(i.txt) || casa(g.label))) && (
            <div className="empty" style={{ padding: '18px 8px', fontSize: 12 }}>Nada com esse nome.</div>
          )}
        </div>

        {/* na nuvem, o site publico mora em /conhecer; no agente local ele nao existe */}
        {montado && !ehLocal() && (
          <a href="/conhecer" className="navitem voltar-site" title="Voltar ao site">
            <ArrowLeft size={16} className="navicon" />
            {!fechado && <span className="navtxt">Voltar ao site</span>}
          </a>
        )}

        {!fechado && (
          <div className="side-rodape">
            <Selo />
            <Link href="/changelog" className="nav-versao" title="Ver o changelog">v{BUILD.versao}</Link>
          </div>
        )}
      </nav>
    </>
  );
}
