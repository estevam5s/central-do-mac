'use client';
import { useState } from 'react';
import { Play, RotateCw, Square } from 'lucide-react';
import { Cabecalho, Carregando, Copiar } from '@/components/ui';
import { Tile } from '@/components/Bento';
import { Agir, Falha, Reler } from '@/components/Pecas';
import { usar } from '@/lib/usar';

export default function Docker() {
  const r = usar('/api/docker', 15000), d = r.d; const [q, setQ] = useState('');
  const c = [...(d?.conteineres || [])].sort((a, b) => (b.estado === 'running') - (a.estado === 'running')), im = (d?.imagens || []).filter((x) => `${x.nome}:${x.etiqueta}`.includes(q.toLowerCase()));
  return (
    <div className="fade">
      <Cabecalho titulo="Docker" sub="Contêineres, imagens e o espaço que ocupam neste Mac." acao={<Reler r={r} />} />
      {r.erro && <Falha erro={r.erro} />}
      {!d ? <Carregando texto="Falando com o Docker..." /> : !d.ligado ? <Tile><p>{d.motivo}</p><div className="row"><Agir rota="/api/controles" corpo={{ acao: 'abrirApp', valor: '/Applications/Docker.app' }} titulo="Docker abrindo" depois={r.ler}><Play size={13} /> Abrir o Docker</Agir></div></Tile> : (
        <div className="bento">
          {d.espaco.map((x) => <Tile key={x.tipo} titulo={x.tipo}><strong className="tile-v">{x.tamanho}</strong><p>{x.total} no total, {x.ativos} em uso. Dá para recuperar {x.recuperavel}.</p></Tile>)}
          <Tile className="t4" titulo={`Contêineres, ${c.filter((x) => x.estado === 'running').length} rodando de ${c.length}`}>{!c.length ? <p>Nenhum contêiner.</p> : <div className="tw"><table><thead><tr><th>Nome</th><th>Estado</th><th className="num">CPU</th><th className="num">Memória</th><th>Portas</th><th /></tr></thead><tbody>{c.map((x) => { const on = x.estado === 'running'; return (
            <tr key={x.id}><td className="name"><i className={`side-ponto${on ? ' vivo' : ''}`} /> {x.nome}<div className="path">{x.imagem}</div></td><td className="dim">{x.status}</td><td className="num">{x.cpu || ''}</td><td className="num">{x.mem || ''}</td><td className="path">{[...new Set((x.portas || '').split(', ').map((p) => p.match(/:(\d+)->/)?.[1]).filter(Boolean))].join(', ')}</td><td className="nowrap">{on ? <><Agir rota="/api/docker" corpo={{ acao: 'restart', id: x.id }} certeza="Reiniciar?" titulo={`Reiniciar ${x.nome}`} depois={r.ler}><RotateCw size={13} /></Agir> <Agir rota="/api/docker" corpo={{ acao: 'stop', id: x.id }} certeza="Parar?" titulo={`Parar ${x.nome}`} depois={r.ler}><Square size={13} /></Agir></> : <Agir rota="/api/docker" corpo={{ acao: 'start', id: x.id }} titulo={`Ligar ${x.nome}`} depois={r.ler}><Play size={13} /></Agir>}</td></tr>); })}</tbody></table></div>}</Tile>
          <Tile className="t4" titulo={`Imagens, ${im.length}`} acao={<input type="text" aria-label="Filtrar imagens" placeholder="nome da imagem" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 220 }} />}><div className="tw rola"><table><thead><tr><th>Imagem</th><th className="num">Tamanho</th><th>Criada</th></tr></thead><tbody>{im.map((x, i) => <tr key={i}><td className="name">{x.nome}<span className="dim">:{x.etiqueta}</span></td><td className="num">{x.tamanho}</td><td className="dim">{x.criada}</td></tr>)}</tbody></table></div></Tile>
          <Tile className="t4" titulo="Recuperar espaço"><p>A Central não apaga nada do Docker sozinha, porque volume apagado não volta. Este comando tira só o cache de montagem, que o Docker refaz:</p><div className="cmdline"><code>docker builder prune</code> <Copiar texto="docker builder prune" /></div></Tile>
        </div>)}
    </div>
  );
}
