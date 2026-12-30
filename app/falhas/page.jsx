'use client';
import { useState } from 'react';
import { ScanSearch } from 'lucide-react';
import { tempo, Cabecalho, Carregando, Copiar } from '@/components/ui';
import { Partes, Pilulas, Tile } from '@/components/Bento';
import { Falha, Reler } from '@/components/Pecas';
import { faz, usar } from '@/lib/usar';

const TIPO = { fechou: ['medio', 'fechou sozinho'], panico: ['alto', 'reiniciou o Mac'], memoria: ['alto', 'faltou memória'], travou: ['medio', 'travou'], registro: ['', 'registro'] };
const CORES = ['var(--accent)', 'var(--lilas)', '#7fb8a4', '#c9b27a', 'var(--panel-3)'];
export default function Falhas() {
  const r = usar('/api/registros'); const [min, setMin] = useState(5); const [rota, setRota] = useState(null); const e = usar(rota);
  const l = r.d?.itens || [], c = Object.entries(l.reduce((m, x) => ({ ...m, [x.nome]: (m[x.nome] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
  const fat = [...c.slice(0, 4), ...(c.length > 4 ? [['Outros', c.slice(4).reduce((s, x) => s + x[1], 0)]] : [])].map(([nome, valor], i) => ({ nome, valor, cor: CORES[i] })), semana = l.filter((x) => x.quando > Date.now() - 6048e5);
  return (
    <div className="fade">
      <Cabecalho titulo="Falhas" sub="O que fechou, travou ou reiniciou, segundo os registros do próprio macOS." acao={<Reler r={r} />} />
      {r.erro && <Falha erro={r.erro} />}
      {!r.d ? <Carregando texto="Lendo os registros..." /> : <div className="bento">
        <Tile titulo="Nesta semana"><strong className="tile-v">{semana.length}</strong><p>{semana.length ? `a última foi ${semana[0].nome}, ${faz(semana[0].quando)}` : 'nenhuma falha registrada'}</p></Tile>
        {fat.length > 0 ? <Partes titulo="Quem mais falha" total={`${l.length} registros`} itens={fat} fmt={(v) => `${v} registros`} /> : <Tile titulo="Quem mais falha"><p>Ninguém.</p></Tile>}
        <Tile className="t2" titulo="Quando o Mac ligou"><ul className="lista-s">{r.d.partidas.slice(0, 5).map((x, i) => <li key={i}>{new Date(x).toLocaleString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', hour: '2-digit', minute: '2-digit' })}</li>)}</ul>{!r.d.partidas.length && <p>Sem registro.</p>}</Tile>
        <Tile className="t4" titulo="Últimas falhas">{!l.length ? <p>Nenhum programa fechou sozinho. Bom sinal.</p> : <div className="tw"><table><thead><tr><th>Programa</th><th>O que houve</th><th>Quando</th><th /></tr></thead><tbody>{l.map((x) => <tr key={x.path}><td className="name">{x.nome} <span className="dim">{x.versao}</span>{x.modulo && x.modulo !== x.nome && <div className="path">na parte {x.modulo}</div>}</td><td><span className={`tag ${TIPO[x.tipo][0]}`}>{TIPO[x.tipo][1]}</span>{x.motivo && <div className="mini dim">{x.motivo}</div>}</td><td className="nowrap dim" title={tempo(x.quando)}>{faz(x.quando)}</td><td><Copiar texto={x.path} rotulo="Caminho" /></td></tr>)}</tbody></table></div>}</Tile>
        <Tile className="t4" titulo="Erros do sistema agora" acao={<div className="row"><Pilulas rotulo="Período" valor={min} aoMudar={setMin} opcoes={[[1, '1 min'], [5, '5 min'], [15, '15 min']]} /><button className="btn sm" disabled={rota && e.lendo} onClick={() => { const n = `/api/registros?min=${min}`; n === rota ? e.ler() : setRota(n); }}>{rota && e.lendo ? <span className="spin" /> : <ScanSearch size={13} />} Procurar</button></div>}>
          {!rota ? <p>O macOS anota centenas de erros por minuto e quase todos são normais. Use logo depois de um problema e olhe os que mais se repetem.</p> : e.erro ? <p className="bad">{e.erro}</p> : !e.d ? <Carregando texto="Lendo o registro do sistema, pode levar meio minuto..." /> : <><p>{e.d.total.toLocaleString('pt-BR')} erros, juntados por mensagem parecida.</p><div className="tw rola"><table><thead><tr><th className="num">Vezes</th><th>Quem</th><th>Mensagem</th></tr></thead><tbody>{e.d.itens.map((x, i) => <tr key={i}><td className="num">{x.n}</td><td className="name">{x.nome}{x.grave && <span className="tag alto" style={{ marginLeft: 6 }}>grave</span>}</td><td className="path solto">{x.msg}</td></tr>)}</tbody></table></div></>}
        </Tile></div>}
    </div>
  );
}
