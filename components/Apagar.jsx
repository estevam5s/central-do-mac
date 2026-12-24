'use client';
import { useState, useEffect } from 'react';
import { Trash2, ShieldAlert, X, Check, TriangleAlert, FlaskConical } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

/**
 * Fluxo em duas etapas, sempre:
 *   1. simula (dryRun) e mostra exatamente o que sera tocado
 *   2. so entao libera o botao de executar
 */
export default function Apagar({ alvos, aberto, aoFechar, aoConcluir, titulo = 'Remover selecionados' }) {
  const [modo, setModo] = useState('trash');
  const [sim, setSim] = useState(null);
  const [res, setRes] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [motivo, setMotivo] = useState('');
  const { avisar } = usarAvisos();

  useEffect(() => {
    if (!aberto) { setSim(null); setRes(null); setConfirmado(false); setMotivo(''); return; }
    setOcupado(true);
    api('/api/delete', { method: 'POST', body: JSON.stringify({ paths: alvos, mode: modo, dryRun: true }) }).then(setSim).finally(() => setOcupado(false));
  }, [aberto, alvos, modo]);

  if (!aberto) return null;

  const bloqueados = sim?.resultados?.filter((r) => r.status === 'bloqueado') || [];
  const liberaveis = sim?.resultados?.filter((r) => r.status === 'simulado') || [];
  const sensiveis = liberaveis.filter((r) => r.sensitive);

  const executar = async () => {
    setOcupado(true);
    const r = await api('/api/delete', { method: 'POST', body: JSON.stringify({ paths: liberaveis.map((x) => x.path), mode: modo, dryRun: false, motivo }) });
    setRes(r); setOcupado(false); aoConcluir?.(r);
    const ok = r.resultados.filter((x) => ['removido', 'na lixeira'].includes(x.status)).length;
    const falhas = r.resultados.filter((x) => ['erro', 'bloqueado'].includes(x.status)).length;
    avisar({
      tipo: falhas && !ok ? 'erro' : 'exclusao',
      titulo: ok ? `${ok} item(ns) ${modo === 'trash' ? 'na Lixeira' : 'removidos'}` : 'Nada foi removido',
      texto: ok ? `${bytes(r.liberado)} liberados${falhas ? ` · ${falhas} recusado(s)` : ''}` : 'Tudo foi bloqueado pelas protecoes.',
      duracao: 7000,
    });
  };

  const cmd = liberaveis.length
    ? (modo === 'trash'
        ? liberaveis.map((r) => `mv ${JSON.stringify(r.path)} ~/.Trash/`).join('\n')
        : `rm -rf \\\n  ${liberaveis.map((r) => JSON.stringify(r.path)).join(' \\\n  ')}`)
    : '';

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="modal">
        <div className="spread" style={{ marginBottom: 16 }}>
          <span className="card-t"><Trash2 size={16} /> {titulo}</span>
          <button className="btn sm ghost" onClick={aoFechar}><X size={14} /></button>
        </div>

        {!res && (
          <>
            <div className="row" style={{ marginBottom: 14 }}>
              <button className={`btn sm${modo === 'trash' ? ' primary' : ''}`} onClick={() => setModo('trash')}>
                Mover para a Lixeira
              </button>
              <button className={`btn sm${modo === 'permanent' ? ' danger' : ''}`} onClick={() => setModo('permanent')}>
                Apagar em definitivo
              </button>
              <span className="mini dim">
                {modo === 'trash' ? 'Reversivel: da para restaurar pelo Finder.' : 'Sem volta. Nao passa pela Lixeira.'}
              </span>
            </div>

            {ocupado && !sim && <div className="empty"><span className="spin" /> <span style={{ marginLeft: 8 }}>Simulando e medindo...</span></div>}

            {sim && (
              <>
                <div className="grid g3" style={{ marginBottom: 14 }}>
                  <div className="stat"><div className="stat-k">Itens</div><div className="stat-v">{liberaveis.length}</div></div>
                  <div className="stat"><div className="stat-k">Libera</div><div className="stat-v">{bytes(sim.liberado)}</div></div>
                  <div className="stat"><div className="stat-k">Bloqueados</div><div className="stat-v">{bloqueados.length}</div></div>
                </div>

                {sensiveis.length > 0 && (
                  <div className="note perigo" style={{ marginBottom: 12 }}>
                    <strong><TriangleAlert size={13} style={{ verticalAlign: -2 }} /> {sensiveis.length} item(ns) com indicio de dado unico</strong> (repositorio git, .env, credencial).
                    Confira um por um antes de seguir.
                  </div>
                )}

                {bloqueados.length > 0 && (
                  <div className="note" style={{ marginBottom: 12 }}>
                    <strong><ShieldAlert size={13} style={{ verticalAlign: -2 }} /> Recusados pelas protecoes:</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {bloqueados.slice(0, 6).map((b) => (
                        <li key={b.path} className="path">{b.path} <span className="dim">— {b.detalhe}</span></li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="scrollbox" style={{ marginBottom: 14 }}>
                  <table>
                    <thead><tr><th>Caminho</th><th className="num">Tamanho</th></tr></thead>
                    <tbody>
                      {liberaveis.map((r) => (
                        <tr key={r.path}>
                          <td className="path">{r.sensitive && <span className="tag alto" style={{ marginRight: 6 }}>sensivel</span>}{r.path}</td>
                          <td className="num">{bytes(r.size)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {cmd && (
                  <>
                    <div className="spread" style={{ marginBottom: 6 }}>
                      <span className="mini dim"><FlaskConical size={12} style={{ verticalAlign: -2 }} /> Equivalente no terminal</span>
                      <Copiar texto={cmd} />
                    </div>
                    <pre className="code" style={{ maxHeight: 150, marginBottom: 14 }}>{cmd}</pre>
                  </>
                )}

                <input
                  type="text" placeholder="Motivo (opcional, vai para o historico)"
                  value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  style={{ marginBottom: 12 }}
                />

                <label className="row" style={{ gap: 8, marginBottom: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
                  <span className="mini">
                    Li a lista acima e autorizo {modo === 'trash' ? 'mover' : 'apagar em definitivo'} os {liberaveis.length} itens.
                  </span>
                </label>

                <div className="row">
                  <button
                    className={`btn ${modo === 'permanent' ? 'danger' : 'primary'}`}
                    disabled={!confirmado || ocupado || liberaveis.length === 0}
                    onClick={executar}
                  >
                    {ocupado ? <span className="spin" /> : <Trash2 size={14} />}
                    {modo === 'trash' ? 'Mover para a Lixeira' : 'Apagar em definitivo'}
                  </button>
                  <button className="btn" onClick={aoFechar}>Cancelar</button>
                </div>
              </>
            )}
          </>
        )}

        {res && (
          <>
            <div className="note" style={{ marginBottom: 14 }}>
              <strong><Check size={13} style={{ verticalAlign: -2 }} className="ok" /> Concluido.</strong> {bytes(res.liberado)} liberados
              {modo === 'trash' ? ' (estao na Lixeira, ainda ocupando espaco ate voce esvaziar).' : ' em definitivo.'}
            </div>
            <div className="scrollbox">
              <table>
                <thead><tr><th>Caminho</th><th>Status</th><th className="num">Tamanho</th></tr></thead>
                <tbody>
                  {res.resultados.map((r) => (
                    <tr key={r.path}>
                      <td className="path">{r.path}</td>
                      <td><span className={`tag ${r.status === 'erro' || r.status === 'bloqueado' ? 'alto' : 'baixo'}`}>{r.status}</span> {r.detalhe && <span className="mini dim">{r.detalhe}</span>}</td>
                      <td className="num">{bytes(r.size)}</td>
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
