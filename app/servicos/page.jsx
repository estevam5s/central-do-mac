'use client';
import { useState } from 'react';
import { FileText, Play, RotateCw, Square, X } from 'lucide-react';
import { bytes, Cabecalho, Carregando, Copiar } from '@/components/ui';
import { Pilulas, Tile } from '@/components/Bento';
import { Agir, Falha, Reler } from '@/components/Pecas';
import { faz, usar } from '@/lib/usar';

const EST = { rodando: ['baixo', 'rodando'], esperando: ['', 'esperando a hora'], falhou: ['alto', 'última vez falhou'], desligado: ['', 'desligado'], ilegivel: ['medio', 'arquivo com erro'] };
function Registro({ nome, fechar }) {
  const r = usar(`/api/servicos?log=${encodeURIComponent(nome)}`);
  return <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && fechar()} onKeyDown={(e) => e.key === 'Escape' && fechar()}><div className="modal largo" role="dialog" aria-label={`Registro de ${nome}`}><div className="spread"><span className="card-t"><FileText size={16} /> {nome}</span><button autoFocus className="btn sm ghost" onClick={fechar} aria-label="Fechar"><X size={14} /></button></div>
    {r.erro ? <Falha erro={r.erro} /> : !r.d ? <Carregando texto="Lendo o registro..." /> : r.d.logs.map((l) => <div key={l.caminho}><div className="spread" style={{ margin: '14px 0 6px' }}><span className="mini dim">{l.rotulo}{l.quando ? `, ${faz(l.quando)}, ${bytes(l.tamanho)}` : ''}</span><Copiar texto={l.caminho} rotulo="Caminho" /></div><pre className="registro">{l.texto || 'Vazio'}</pre></div>)}
    <p className="mini dim">Senhas, chaves e tokens reconhecidos são escondidos antes de sair do Mac.</p></div></div>;
}
export default function Servicos() {
  const r = usar('/api/servicos', 20000), l = r.d?.itens || []; const [f, setF] = useState('todos'); const [ver, setVer] = useState(null);
  const n = (k) => l.filter((x) => x.estado === k).length, v = f === 'todos' ? l : l.filter((x) => x.estado === f);
  return (
    <div className="fade">
      <Cabecalho titulo="Serviços" sub="Programas que o macOS mantém rodando na sua conta, sem janela." acao={<Reler r={r} />} />
      {r.erro && <Falha erro={r.erro} />}
      {!r.d ? <Carregando texto="Perguntando ao macOS..." /> : <>
        <Pilulas rotulo="Estado" valor={f} aoMudar={setF} opcoes={[['todos', `Todos ${l.length}`], ['rodando', `Rodando ${n('rodando')}`], ['falhou', `Falharam ${n('falhou')}`], ['esperando', `Esperando ${n('esperando')}`], ['desligado', `Desligados ${n('desligado')}`]]} />
        <Tile className="solto"><div className="tw"><table><thead><tr><th>Serviço</th><th>Estado</th><th>Quando roda</th><th /></tr></thead><tbody>{v.map((x) => <tr key={x.arquivo}><td className="name">{x.nome}{x.nosso && <span className="tag accent" style={{ marginLeft: 8 }}>desta Central</span>}<div className="path">{x.script || x.programa?.split('/').pop()}{x.pid ? `, pid ${x.pid}` : ''}</div></td><td><span className={`tag ${EST[x.estado][0]}`}>{EST[x.estado][1]}{x.estado === 'falhou' ? ` (código ${x.codigo})` : ''}</span></td><td className="dim">{x.quando}</td><td className="nowrap">
          {x.temLog && <button className="btn sm" onClick={() => setVer(x.nome)}><FileText size={13} /> Registro</button>} {x.estado === 'rodando' ? <><Agir rota="/api/servicos" corpo={{ acao: 'reiniciar', nome: x.nome }} certeza="Reiniciar?" titulo={`Reiniciar ${x.nome}`} depois={r.ler}><RotateCw size={13} /></Agir>{!x.nosso && <> <Agir rota="/api/servicos" corpo={{ acao: 'parar', nome: x.nome }} certeza="Parar?" titulo={`Parar ${x.nome}`} depois={r.ler}><Square size={13} /></Agir></>}</> : ['esperando', 'falhou'].includes(x.estado) && <Agir rota="/api/servicos" corpo={{ acao: 'iniciar', nome: x.nome }} certeza="Rodar agora?" titulo={`Rodar ${x.nome}`} depois={r.ler}><Play size={13} /></Agir>}</td></tr>)}</tbody></table></div>{!v.length && <p>Nenhum serviço nesse estado.</p>}</Tile>
        <p className="mini dim">Um serviço "sempre ligado" volta sozinho depois de parado. Para tirar de vez, use Inicialização.</p>
      </>}
      {ver && <Registro nome={ver} fechar={() => setVer(null)} />}
    </div>
  );
}
