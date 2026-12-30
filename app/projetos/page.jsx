'use client';
import { useState } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, GitBranch } from 'lucide-react';
import { Cabecalho, Carregando, Copiar } from '@/components/ui';
import { Pilulas, Tile } from '@/components/Bento';
import { Falha, Reler } from '@/components/Pecas';
import { faz, usar } from '@/lib/usar';

const solto = (x) => (x.mudados || 0) + (x.novos || 0);
export default function Projetos() {
  const r = usar('/api/projetos'); const [f, setF] = useState('todos'); const [q, setQ] = useState('');
  const l = r.d?.itens || [], falta = { gravar: l.filter(solto), enviar: l.filter((x) => x.frente > 0), sem: l.filter((x) => !x.remoto && !x.erro) };
  const v = (f === 'todos' ? l : falta[f]).filter((x) => `${x.nome} ${x.path}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="fade">
      <Cabecalho titulo="Projetos" sub="Os repositórios Git da sua pasta pessoal. A Central só olha: gravar e enviar continuam com você." acao={<Reler r={r} />} />
      {r.erro && <Falha erro={r.erro} />}
      {!r.d ? <Carregando texto="Procurando repositórios..." /> : <>
        <div className="bento"><Tile titulo="Repositórios"><strong className="tile-v">{l.length}</strong><p>{l.filter((x) => x.quando > Date.now() - 6048e5).length} com gravação nesta semana</p></Tile><Tile titulo="Por gravar"><strong className="tile-v">{falta.gravar.length}</strong><p>com arquivos mudados ou novos</p></Tile><Tile titulo="Por enviar"><strong className="tile-v">{falta.enviar.length}</strong><p>com gravações que só existem aqui</p></Tile><Tile titulo="Sem cópia remota"><strong className="tile-v">{falta.sem.length}</strong><p>o ramo atual não segue nenhum servidor</p></Tile></div>
        <div className="spread" style={{ margin: '18px 0 12px', gap: 12, flexWrap: 'wrap' }}><Pilulas rotulo="Filtro" valor={f} aoMudar={setF} opcoes={[['todos', 'Todos'], ['gravar', 'Por gravar'], ['enviar', 'Por enviar'], ['sem', 'Sem remoto']]} /><input type="text" aria-label="Filtrar" placeholder="nome ou pasta" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 240 }} /></div>
        <div className="grupos">{v.map((x) => <section className="tile" key={x.path}><header className="tile-h"><h2>{x.nome}</h2><span className="mini dim">{faz(x.quando)}</span></header><p className="path solto">{x.path.replace(/^\/Users\/[^/]+/, '~')}</p>{x.erro ? <p className="bad">{x.erro}</p> : <><p>{x.assunto}</p><div className="row"><span className="tag"><GitBranch size={11} /> {x.ramo}</span>{solto(x) > 0 && <span className="tag medio">{solto(x)} por gravar</span>}{x.frente > 0 && <span className="tag medio"><ArrowUp size={11} /> {x.frente} por enviar</span>}{x.atras > 0 && <span className="tag accent"><ArrowDown size={11} /> {x.atras} para trazer</span>}{!x.remoto && <span className="tag">sem remoto</span>}{!solto(x) && !x.frente && x.remoto && <span className="tag baixo">em dia</span>}</div></>}<div className="row">{x.url && <a className="btn sm" href={x.url} target="_blank" rel="noreferrer"><ExternalLink size={13} /> GitHub</a>}<Copiar texto={`cd ${JSON.stringify(x.path)}`} rotulo="Copiar cd" /></div></section>)}</div>
        {!v.length && <div className="tile vazio-bom"><p>Nenhum projeto aqui.</p></div>}
        <p className="mini dim" style={{ marginTop: 14 }}>Procura até quatro pastas de profundidade. Discos externos e a pasta Backups ficam de fora. "Por enviar" compara com a última vez que o Git falou com o servidor.</p>
      </>}
    </div>
  );
}
