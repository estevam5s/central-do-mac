'use client';
import { useEffect, useMemo, useState } from 'react';
import {
  Trash, Trash2, RefreshCw, FolderOpen, ShieldAlert, Settings, Search, X, Check,
  TriangleAlert, GitBranch, Clock, HardDrive, Layers, Eye, Usb,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Cabecalho, Carregando } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

const ORDENS = [
  ['tamanho', 'Maiores'],
  ['dias', 'Mais antigos'],
  ['recentes', 'Mais recentes'],
  ['nome', 'Nome'],
];

const idade = (d) => (d === 0 ? 'hoje' : d === 1 ? 'há 1 dia' : `há ${d} dias`);

export default function Lixeira() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [sel, setSel] = useState([]);
  const [busca, setBusca] = useState('');
  const [cat, setCat] = useState('');
  const [faixa, setFaixa] = useState('');
  const [ordem, setOrdem] = useState('tamanho');
  const [dialogo, setDialogo] = useState(null);   // { tipo: 'itens' | 'antigos' | 'tudo', ... }
  const [finder, setFinder] = useState(null);
  const [lendoFinder, setLendoFinder] = useState(false);
  const { avisar } = usarAvisos();

  const carregar = () => {
    setCarregando(true); setErro('');
    api('/api/lixeira')
      .then((j) => { setD(j); setSel((s) => s.filter((p) => j.itens.some((i) => i.path === p))); })
      .catch((e) => setErro(e.detalhe))
      .finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const acao = (corpo) => api('/api/lixeira', { method: 'POST', body: JSON.stringify(corpo) })
    .catch((e) => avisar({ tipo: 'erro', titulo: 'Falhou', texto: e.detalhe }));

  const lerFinder = () => {
    setLendoFinder(true);
    api('/api/lixeira?modo=finder')
      .then(setFinder)
      .catch((e) => avisar({
        tipo: 'erro', titulo: 'O Finder não respondeu',
        texto: e.detalhe === 'automacao-negada'
          ? 'Permissão de Automação negada. Libere em Ajustes > Privacidade > Automação.'
          : e.detalhe,
        duracao: 9000,
      }))
      .finally(() => setLendoFinder(false));
  };

  const itens = d?.itens || [];
  const visiveis = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const l = itens.filter((i) => (!q || i.nome.toLowerCase().includes(q))
      && (!cat || i.categoria === cat) && (!faixa || i.faixa === faixa));
    const cmp = {
      tamanho: (a, b) => b.tamanho - a.tamanho,
      dias: (a, b) => b.dias - a.dias,
      recentes: (a, b) => a.dias - b.dias,
      nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
    }[ordem];
    return [...l].sort(cmp);
  }, [itens, busca, cat, faixa, ordem]);

  const selItens = itens.filter((i) => sel.includes(i.path));
  const selTotal = selItens.reduce((s, i) => s + i.tamanho, 0);
  const todosVisiveis = visiveis.length > 0 && visiveis.every((i) => sel.includes(i.path));
  const antigos30 = itens.filter((i) => i.dias > 30);

  if (!d && carregando) return <><Cabecalho titulo="Lixeira" sub="Análise e exclusão definitiva do que está na Lixeira." /><Carregando texto="Medindo a Lixeira..." /></>;

  const r = d?.resumo;
  const externos = (d?.locais || []).filter((l) => !l.interno);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Lixeira"
        sub="O que está na Lixeira, quanto ocupa, de que tipo e há quanto tempo. Aqui a exclusão é definitiva: não há uma segunda Lixeira."
        acao={
          <div className="row">
            <button className="btn" onClick={() => acao({ acao: 'abrir-finder' })}><FolderOpen size={14} /> Abrir no Finder</button>
            <button className="btn" onClick={carregar} disabled={carregando}>
              {carregando ? <span className="spin" /> : <RefreshCw size={14} />}
            </button>
          </div>
        }
      />

      {erro && <div className="note perigo" style={{ marginBottom: 14 }}>{erro}</div>}

      {d && !d.acesso && (
        <SemAcesso acao={acao} finder={finder} lendoFinder={lendoFinder} lerFinder={lerFinder}
          esvaziarFinder={() => setDialogo({ tipo: 'finder' })} />
      )}

      {d && (d.acesso || itens.length > 0) && (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="stat">
              <div className="stat-k">Ocupando</div>
              <div className="stat-v contador">{bytes(r.tamanho)}</div>
              <div className="stat-s">{externos.length ? `em ${d.locais.filter((l) => l.acesso).length} lixeiras` : 'espaço preso até esvaziar'}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Itens</div>
              <div className="stat-v">{r.quantidade}</div>
              <div className="stat-s">{r.arquivos !== null ? `${r.arquivos.toLocaleString('pt-BR')} arquivos dentro` : 'contagem demorou demais'}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Mais antigo</div>
              <div className="stat-v">{r.quantidade ? `${r.maisAntigoDias} d` : '--'}</div>
              <div className="stat-s">na Lixeira (aproximado)</div>
            </div>
            <div className="stat">
              <div className="stat-k">Há mais de 30 dias</div>
              <div className="stat-v" style={{ color: antigos30.length ? 'var(--warn)' : undefined }}>
                {bytes(antigos30.reduce((s, i) => s + i.tamanho, 0))}
              </div>
              <div className="stat-s">{antigos30.length} itens esquecidos</div>
            </div>
          </div>

          {r.quantidade > 0 && (
            <div className="grid g2" style={{ marginBottom: 14 }}>
              <div className="card" style={{ margin: 0 }}>
                <div className="card-h"><span className="card-t"><Layers size={15} /> Por tipo</span>
                  {cat && <button className="btn sm ghost" onClick={() => setCat('')}><X size={12} /> {cat}</button>}
                </div>
                {r.porCategoria.map((g) => (
                  <Distribuicao key={g.chave} rotulo={g.chave} g={g} total={r.tamanho}
                    ativo={cat === g.chave} onClick={() => setCat(cat === g.chave ? '' : g.chave)} />
                ))}
              </div>
              <div className="card" style={{ margin: 0 }}>
                <div className="card-h"><span className="card-t"><Clock size={15} /> Há quanto tempo está lá</span>
                  {faixa && <button className="btn sm ghost" onClick={() => setFaixa('')}><X size={12} /> limpar filtro</button>}
                </div>
                {r.porIdade.map((g) => (
                  <Distribuicao key={g.chave} rotulo={g.rotulo} g={g} total={r.tamanho}
                    cor={g.chave === 'antigo' ? 'var(--warn)' : undefined}
                    ativo={faixa === g.chave} onClick={() => setFaixa(faixa === g.chave ? '' : g.chave)} />
                ))}
                {d.locais.length > 1 && (
                  <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
                    {d.locais.map((l) => (
                      <div key={l.path} className="spread mini" style={{ marginBottom: 4 }}>
                        <span className="row" style={{ gap: 6 }}>
                          {l.interno ? <HardDrive size={12} /> : <Usb size={12} />} {l.volume}
                          {!l.acesso && <span className="tag alto">sem acesso</span>}
                        </span>
                        <span className="dim">{l.acesso ? `${l.quantidade} itens · ${bytes(l.tamanho)}` : l.erro}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {r.comGit > 0 && (
            <div className="note perigo" style={{ marginBottom: 14 }}>
              <strong><GitBranch size={13} style={{ verticalAlign: -2 }} /> {r.comGit} item(ns) contêm um repositório git.</strong>{' '}
              Se o projeto não estiver no GitHub, apagar aqui perde o histórico de vez. Estão marcados na tabela.
            </div>
          )}

          <div className="card">
            <div className="spread" style={{ marginBottom: 12 }}>
              <div className="row">
                <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                  <Search size={13} className="dim" />
                  <input type="text" placeholder="Filtrar por nome" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ width: 200 }} />
                </div>
                {ORDENS.map(([k, t]) => (
                  <button key={k} className={`btn sm${ordem === k ? ' primary' : ''}`} onClick={() => setOrdem(k)}>{t}</button>
                ))}
              </div>
              <div className="row">
                {sel.length > 0 && <span className="mini" style={{ color: 'var(--accent)' }}>{sel.length} selecionados · {bytes(selTotal)}</span>}
                <button className="btn danger" disabled={!sel.length} onClick={() => setDialogo({ tipo: 'itens', paths: sel })}>
                  <Trash2 size={14} /> Apagar selecionados
                </button>
              </div>
            </div>

            <div className="row" style={{ marginBottom: 14 }}>
              <button className="btn sm" disabled={!antigos30.length} onClick={() => setDialogo({ tipo: 'antigos', dias: 30 })}>
                <Clock size={12} /> Apagar o que está lá há mais de 30 dias ({antigos30.length})
              </button>
              <button className="btn sm danger" disabled={!r.quantidade} onClick={() => setDialogo({ tipo: 'tudo' })}>
                <Trash size={12} /> Esvaziar tudo
              </button>
            </div>

            {r.quantidade === 0 ? (
              <div className="empty"><Check size={14} className="ok" style={{ verticalAlign: -2 }} /> A Lixeira está vazia.</div>
            ) : (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 30 }}>
                        <input type="checkbox" checked={todosVisiveis} onChange={(e) => {
                          const vs = visiveis.map((i) => i.path);
                          setSel((s) => e.target.checked ? [...new Set([...s, ...vs])] : s.filter((p) => !vs.includes(p)));
                        }} />
                      </th>
                      <th>Item</th><th>Tipo</th><th className="num">Arquivos</th><th>Na Lixeira</th><th className="num">Tamanho</th><th style={{ width: 34 }} />
                    </tr>
                  </thead>
                  <tbody>
                    {visiveis.map((i) => (
                      <tr key={i.path}>
                        <td><input type="checkbox" checked={sel.includes(i.path)}
                          onChange={() => setSel((s) => s.includes(i.path) ? s.filter((x) => x !== i.path) : [...s, i.path])} /></td>
                        <td>
                          <div className="name">
                            {i.nome}
                            {i.temGit && <span className="tag alto" style={{ marginLeft: 6 }}>git</span>}
                            {i.temEnv && <span className="tag alto" style={{ marginLeft: 6 }}>.env</span>}
                            {i.isSymlink && <span className="tag" style={{ marginLeft: 6 }}>link</span>}
                          </div>
                          {!i.volume.startsWith('Este') && <div className="path">{i.volume}</div>}
                        </td>
                        <td><span className="mini muted">{i.categoria}</span></td>
                        <td className="num">{i.arquivos ?? '--'}</td>
                        <td><span className={`mini${i.dias > 30 ? '' : ' dim'}`} style={i.dias > 30 ? { color: 'var(--warn)' } : undefined}>{idade(i.dias)}</span></td>
                        <td className="num">{bytes(i.tamanho)}</td>
                        <td>
                          <button className="icone-btn" title="Mostrar no Finder" onClick={() => acao({ acao: 'mostrar', path: i.path })}>
                            <Eye size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {visiveis.length === 0 && <div className="empty">Nenhum item com esse filtro.</div>}
              </div>
            )}
            <div className="mini dim" style={{ marginTop: 12 }}>
              A data "na Lixeira" vem do horário em que o item foi movido (ctime) e pode adiantar se ele for alterado lá dentro.
            </div>
          </div>
        </>
      )}

      {dialogo && (
        <Confirmar dialogo={dialogo} aoFechar={() => setDialogo(null)}
          aoConcluir={() => { setSel([]); carregar(); if (finder) lerFinder(); }} />
      )}
    </div>
  );
}

function Distribuicao({ rotulo, g, total, cor, ativo, onClick }) {
  return (
    <button className="dist-linha" onClick={onClick} disabled={!g.quantidade}
      style={{ all: 'unset', display: 'block', width: '100%', cursor: g.quantidade ? 'pointer' : 'default', marginBottom: 10, opacity: g.quantidade ? 1 : 0.45 }}>
      <div className="spread mini" style={{ marginBottom: 4 }}>
        <span style={{ color: ativo ? 'var(--accent)' : undefined, fontWeight: ativo ? 600 : 400 }}>{rotulo}</span>
        <span className="dim">{g.quantidade} · {bytes(g.tamanho)}</span>
      </div>
      <Bar frac={total ? g.tamanho / total : 0} cor={cor} />
    </button>
  );
}

function SemAcesso({ acao, finder, lendoFinder, lerFinder, esvaziarFinder }) {
  return (
    <>
      <div className="card" style={{ borderColor: 'rgba(217,164,65,.45)' }}>
        <div className="card-h"><span className="card-t"><ShieldAlert size={15} style={{ color: 'var(--warn)' }} /> O macOS não deixa o painel ler a Lixeira</span></div>
        <p className="mini muted" style={{ margin: '0 0 10px', lineHeight: 1.6 }}>
          A pasta <code>~/.Trash</code> e protegida. Para analisar item a item e apagar só o que você escolher, o servidor precisa de
          <strong> Acesso Total ao Disco</strong>. Libere para o <strong>Central do Mac.app</strong> (se você abre pelo app) ou para o
          Terminal onde roda <code>./iniciar.sh</code>, e depois reinicie o servidor.
        </p>
        <div className="row">
          <button className="btn primary" onClick={() => acao({ acao: 'abrir-ajustes' })}><Settings size={14} /> Abrir Acesso Total ao Disco</button>
          <button className="btn" onClick={() => acao({ acao: 'mostrar-app' })}><Eye size={14} /> Mostrar o app no Finder</button>
        </div>
        <div className="mini dim" style={{ marginTop: 10 }}>Na lista dos Ajustes, clique em +, escolha o app e ative a chave. Depois: <code>./parar.sh && ./iniciar.sh</code>.</div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><FolderOpen size={15} /> Enquanto isso: pelo Finder</span>
          <div className="row">
            <button className="btn sm" onClick={lerFinder} disabled={lendoFinder}>
              {lendoFinder ? <span className="spin" /> : <Search size={12} />} Listar pelo Finder
            </button>
            <button className="btn sm danger" onClick={esvaziarFinder}><Trash size={12} /> Esvaziar pelo Finder</button>
          </div>
        </div>
        <p className="mini dim" style={{ margin: '0 0 10px' }}>
          O Finder consegue listar e esvaziar a Lixeira inteira, mas não apaga item a item. Na primeira vez o macOS pede permissão de Automação.
        </p>
        {finder?.ok && (
          finder.itens.length === 0 ? <div className="empty">A Lixeira está vazia.</div> : (
            <div className="tw">
              <table>
                <thead><tr><th>Item</th><th>Tipo</th><th>Modificado</th><th className="num">Tamanho</th></tr></thead>
                <tbody>
                  {finder.itens.map((i) => (
                    <tr key={i.nome}>
                      <td className="name">{i.nome}</td>
                      <td className="mini muted">{i.tipo}</td>
                      <td className="mini dim">{i.modificado ? new Date(i.modificado).toLocaleDateString('pt-BR') : '--'}</td>
                      <td className="num">{i.tamanho !== null ? bytes(i.tamanho) : '--'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mini dim" style={{ marginTop: 8 }}>{finder.itens.length} itens · {bytes(finder.tamanho)} (pastas sem tamanho calculado pelo Finder aparecem como --)</div>
            </div>
          )
        )}
      </div>
    </>
  );
}

/**
 * Mesmo padrao do resto do painel: primeiro simula no servidor e mostra
 * exatamente o que sai, depois libera o botao.
 */
function Confirmar({ dialogo, aoFechar, aoConcluir }) {
  const [sim, setSim] = useState(null);
  const [res, setRes] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [ok, setOk] = useState(false);
  const { avisar } = usarAvisos();
  const viaFinder = dialogo.tipo === 'finder';

  const corpo = (dryRun) => dialogo.tipo === 'itens'
    ? { acao: 'apagar', paths: dialogo.paths, dryRun }
    : { acao: 'esvaziar', antigosDias: dialogo.tipo === 'antigos' ? dialogo.dias : 0, dryRun };

  useEffect(() => {
    if (viaFinder) return;
    setOcupado(true);
    api('/api/lixeira', { method: 'POST', body: JSON.stringify(corpo(true)) })
      .then(setSim)
      .catch((e) => avisar({ tipo: 'erro', titulo: 'Simulação falhou', texto: e.detalhe }))
      .finally(() => setOcupado(false));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  const executar = async () => {
    setOcupado(true);
    try {
      if (viaFinder) {
        await api('/api/lixeira', { method: 'POST', body: JSON.stringify({ acao: 'esvaziar-finder', confirmado: true }) });
        avisar({ tipo: 'exclusao', titulo: 'Lixeira esvaziada', texto: 'Esvaziada pelo Finder, inclusive de discos externos.' });
        aoConcluir(); aoFechar();
        return;
      }
      const r = await api('/api/lixeira', { method: 'POST', body: JSON.stringify(corpo(false)) });
      setRes(r); aoConcluir();
      const n = r.resultados.filter((x) => x.status === 'removido').length;
      const falhas = r.resultados.filter((x) => ['erro', 'bloqueado'].includes(x.status)).length;
      avisar({
        tipo: n ? 'exclusao' : 'erro',
        titulo: n ? `${n} item(ns) apagados` : 'Nada foi apagado',
        texto: `${bytes(r.liberado)} liberados${falhas ? ` · ${falhas} falharam` : ''}`,
        duracao: 7000,
      });
    } catch (e) {
      avisar({ tipo: 'erro', titulo: 'Não consegui apagar', texto: e.detalhe });
    } finally { setOcupado(false); }
  };

  const titulo = {
    itens: `Apagar ${dialogo.paths?.length} item(ns) em definitivo`,
    antigos: `Apagar o que está na Lixeira há mais de ${dialogo.dias} dias`,
    tudo: 'Esvaziar a Lixeira',
    finder: 'Esvaziar a Lixeira pelo Finder',
  }[dialogo.tipo];

  const alvos = sim?.resultados?.filter((r) => r.status === 'simulado' && !r.path.endsWith('/.DS_Store')) || [];
  const bloqueados = sim?.resultados?.filter((r) => r.status === 'bloqueado') || [];
  const pronto = viaFinder || (sim && alvos.length > 0);

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="modal">
        <div className="spread" style={{ marginBottom: 16 }}>
          <span className="card-t"><Trash2 size={16} /> {titulo}</span>
          <button className="btn sm ghost" onClick={aoFechar}><X size={14} /></button>
        </div>

        {!res && (
          <>
            <div className="note perigo" style={{ marginBottom: 14 }}>
              <strong><TriangleAlert size={13} style={{ verticalAlign: -2 }} /> Sem volta.</strong> O que sai da Lixeira não pode ser restaurado pelo Finder.
              {viaFinder && ' O Finder esvazia todas as lixeiras, inclusive de discos externos conectados.'}
            </div>

            {!viaFinder && ocupado && !sim && <Carregando texto="Simulando e medindo..." />}

            {sim && (
              <>
                <div className="grid g3" style={{ marginBottom: 14 }}>
                  <div className="stat"><div className="stat-k">Itens</div><div className="stat-v">{alvos.length}</div></div>
                  <div className="stat"><div className="stat-k">Libera</div><div className="stat-v">{bytes(sim.liberado)}</div></div>
                  <div className="stat"><div className="stat-k">Recusados</div><div className="stat-v">{bloqueados.length}</div></div>
                </div>
                {bloqueados.length > 0 && (
                  <div className="note" style={{ marginBottom: 12 }}>
                    {bloqueados.slice(0, 5).map((b) => <div key={b.path} className="path">{b.path.split('/').pop()}: {b.detalhe}</div>)}
                  </div>
                )}
                <div className="scrollbox" style={{ marginBottom: 14 }}>
                  <table>
                    <thead><tr><th>Item</th><th className="num">Tamanho</th></tr></thead>
                    <tbody>
                      {alvos.map((r) => (
                        <tr key={r.path}><td className="path">{r.path.split('/').pop()}</td><td className="num">{bytes(r.tamanho)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {pronto && (
              <>
                <label className="row" style={{ gap: 8, marginBottom: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
                  <span className="mini">{viaFinder ? 'Entendo que a Lixeira inteira será apagada em definitivo.' : `Conferi a lista e quero apagar os ${alvos.length} itens em definitivo.`}</span>
                </label>
                <div className="row">
                  <button className="btn danger" disabled={!ok || ocupado} onClick={executar}>
                    {ocupado ? <span className="spin" /> : <Trash2 size={14} />} Apagar em definitivo
                  </button>
                  <button className="btn" onClick={aoFechar}>Cancelar</button>
                </div>
              </>
            )}
            {sim && !alvos.length && <div className="empty">Nada para apagar.</div>}
          </>
        )}

        {res && (
          <>
            <div className="note" style={{ marginBottom: 14 }}>
              <strong><Check size={13} style={{ verticalAlign: -2 }} className="ok" /> Concluído.</strong> {bytes(res.liberado)} liberados no disco.
            </div>
            <div className="scrollbox">
              <table>
                <thead><tr><th>Item</th><th>Status</th><th className="num">Tamanho</th></tr></thead>
                <tbody>
                  {res.resultados.filter((r) => !r.path.endsWith('/.DS_Store')).map((r) => (
                    <tr key={r.path}>
                      <td className="path">{r.path.split('/').pop()}</td>
                      <td><span className={`tag ${r.status === 'removido' ? 'baixo' : 'alto'}`}>{r.status}</span> {r.detalhe && <span className="mini dim">{r.detalhe}</span>}</td>
                      <td className="num">{bytes(r.tamanho)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button className="btn primary" style={{ marginTop: 14 }} onClick={aoFechar}>Fechar</button>
          </>
        )}
      </div>
    </div>
  );
}
