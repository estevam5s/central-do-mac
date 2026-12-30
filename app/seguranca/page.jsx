'use client';
import { Check, TriangleAlert } from 'lucide-react';
import { Cabecalho, Carregando } from '@/components/ui';
import { Bloco, Conta, Tile } from '@/components/Bento';
import { Falha, Reler } from '@/components/Pecas';
import { usar } from '@/lib/usar';

const PESO = { 3: 'essencial', 2: 'importante', 1: 'cuidado extra' };
export default function Seguranca() {
  const r = usar('/api/seguranca'), d = r.d, ruins = (d?.itens || []).filter((x) => !x.bom).sort((a, b) => b.peso - a.peso), bons = (d?.itens || []).filter((x) => x.bom);
  return (
    <div className="fade">
      <Cabecalho titulo="Segurança" sub="Conferências do próprio macOS. A Central mostra o caminho, mas não muda nenhuma proteção." acao={<Reler r={r} />} />
      {r.erro && <Falha erro={r.erro} />}
      {!d ? <Carregando texto="Conferindo as proteções..." /> : <div className="bento">
        <Tile className="t2" titulo="Nota"><strong className="tile-v grande"><Conta v={d.nota} /></strong><div className="bar"><i style={{ width: `${d.nota}%`, background: d.nota > 80 ? 'var(--ok)' : d.nota > 55 ? 'var(--warn)' : 'var(--danger)' }} /></div><p>{bons.length} de {d.itens.length} conferências em ordem. As essenciais pesam mais.</p></Tile>
        <Bloco titulo="Portas abertas" valor="Rede" texto="Veja o que outros aparelhos alcançam." href="/portas" chamada="Abrir Portas" />
        <Tile titulo="Antivírus do macOS"><strong className="tile-v">{d.xprotect || 'sem dado'}</strong><p>versão das assinaturas do XProtect</p></Tile>
        {ruins.length > 0 && <Tile className="t4" titulo="Para arrumar"><ul className="prot">{ruins.map((x) => <li key={x.id}><TriangleAlert size={18} className={x.peso > 1 ? 'bad' : 'warn'} /><div><b>{x.nome}</b><span className={`tag ${x.peso === 3 ? 'alto' : x.peso === 2 ? 'medio' : ''}`}>{PESO[x.peso]}</span><p>{x.detalhe}</p><p className="dim">{x.como}</p></div></li>)}</ul></Tile>}
        <Tile className="t4" titulo="Em ordem"><ul className="prot duas">{bons.map((x) => <li key={x.id}><Check size={18} className="ok" /><div><b>{x.nome}</b><p>{x.detalhe}</p></div></li>)}</ul></Tile></div>}
    </div>
  );
}
