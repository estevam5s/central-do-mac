'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BellOff, CircleCheck, RefreshCw, RotateCcw } from 'lucide-react';
import { api } from '@/lib/cliente';
import { montarAlertas, adiados, adiar, contar } from '@/lib/alertas';
import { Cabecalho, Carregando } from '@/components/ui';
import { Conta, Pilulas } from '@/components/Bento';

const PESO = { alto: 'Resolver logo', medio: 'Ficar de olho', baixo: 'Quando der' };

export default function Alertas() {
  const [lista, setLista] = useState(null);
  const [falhas, setFalhas] = useState([]);
  const [fora, setFora] = useState({});
  const [filtro, setFiltro] = useState('todos');
  const [lendo, setLendo] = useState(false);
  const [quando, setQuando] = useState(null);

  const ler = async () => {
    setLendo(true); setFora(adiados());
    const partes = [['geral', 'Visão geral', '/api/overview'], ['bateria', 'Bateria', '/api/bateria'], ['portas', 'Portas', '/api/ports'], ['inicio', 'Inicialização', '/api/inicializacao'], ['vps', 'Backup', '/api/vps'], ['limpeza', 'Limpeza', '/api/scan?tipo=fixos']];
    const juntos = {}, erros = [];
    await Promise.all(partes.map(async ([k, nome, rota]) => {
      try { const r = await api(rota); juntos[k] = k === 'limpeza' ? r.itens?.reduce((s, x) => s + x.size, 0) : r; setLista(montarAlertas(juntos)); } catch { erros.push(nome); }
    }));
    const l = montarAlertas(juntos);
    setLista(l); contar(l); setFalhas(erros); setQuando(new Date()); setLendo(false);
  };
  useEffect(() => { ler(); }, []);

  const ativos = (lista || []).filter((x) => !fora[x.id]);
  const vistos = filtro === 'adiados' ? (lista || []).filter((x) => fora[x.id]) : ativos.filter((x) => filtro === 'todos' || x.peso === filtro);
  const n = (p) => ativos.filter((x) => x.peso === p).length;
  const muda = (id, dias) => { setFora(adiar(id, dias)); contar(lista); };

  return (
    <div className="fade">
      <Cabecalho titulo="Alertas" sub="Disco, memória, calor, bateria, portas e backup conferidos de uma vez." acao={
        <div className="row"><span className="mini dim">{quando && `lido às ${quando.toLocaleTimeString('pt-BR')}`}</span><button className="btn" onClick={ler} disabled={lendo}>{lendo ? <span className="spin" /> : <RefreshCw size={14} />} Conferir de novo</button></div>
      } />
      <div className="grid g3">
        {['alto', 'medio', 'baixo'].map((p) => (
          <button key={p} className={`stat clicavel p-${p}${filtro === p ? ' on' : ''}`} onClick={() => setFiltro(filtro === p ? 'todos' : p)} aria-pressed={filtro === p}>
            <div className="stat-k">{PESO[p]}</div><div className="stat-v"><Conta v={n(p)} /></div>
          </button>
        ))}
      </div>
      <div className="row" style={{ margin: '4px 0 14px' }}>
        <Pilulas rotulo="Filtro" valor={filtro} aoMudar={setFiltro} opcoes={[['todos', 'Todos'], ['alto', 'Graves'], ['medio', 'Médios'], ['baixo', 'Leves'], ['adiados', `Adiados ${Object.keys(fora).length || ''}`]]} />
      </div>
      {!lista && <Carregando texto="Conferindo o Mac..." />}
      <div className="alertas">
        {vistos.map((x, i) => (
          <article key={x.id} className={`tile alerta p-${x.peso}`} style={{ animationDelay: `${i * 45}ms` }}>
            <span className="alerta-p" title={PESO[x.peso]} />
            <div><h2>{x.titulo}</h2><p>{x.texto}</p></div>
            <div className="row">
              {fora[x.id]
                ? <button className="btn sm" onClick={() => muda(x.id, 0)}><RotateCcw size={13} /> Voltar a avisar</button>
                : <button className="btn sm ghost" onClick={() => muda(x.id, 7)} title="Some por 7 dias"><BellOff size={13} /> Adiar 7 dias</button>}
              <Link className="btn sm primary" href={x.href}>{x.chamada} <ArrowUpRight size={13} /></Link>
            </div>
          </article>
        ))}
      </div>
      {lista && !lendo && !vistos.length && <div className="tile vazio-bom"><CircleCheck size={30} /><strong>{filtro === 'adiados' ? 'Nada adiado' : 'Nada pedindo atenção aqui'}</strong></div>}
      {falhas.length > 0 && <div className="note" style={{ marginTop: 14 }}>Não deu para ler: {falhas.join(', ')}.</div>}
    </div>
  );
}
