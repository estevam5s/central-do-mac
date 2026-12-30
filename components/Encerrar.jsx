'use client';
import { useState, useEffect } from 'react';
import { CircleStop, X, Check, TriangleAlert, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

/** Mesmo fluxo da exclusao: simula, mostra, so entao executa. */
export default function Encerrar({ pids, aberto, aoFechar, aoConcluir, titulo = 'Encerrar processos' }) {
  const [sinal, setSinal] = useState('TERM');
  const [sim, setSim] = useState(null);
  const [res, setRes] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [confirmado, setConfirmado] = useState(false);
  const [motivo, setMotivo] = useState('');
  const { avisar } = usarAvisos();

  useEffect(() => {
    if (!aberto) { setSim(null); setRes(null); setConfirmado(false); setMotivo(''); return; }
    setOcupado(true);
    api('/api/kill', { method: 'POST', body: JSON.stringify({ pids, sinal, dryRun: true }) }).then(setSim).finally(() => setOcupado(false));
  }, [aberto, pids, sinal]);

  if (!aberto) return null;

  const bloqueados = sim?.resultados?.filter((r) => r.status === 'bloqueado') || [];
  const sumidos = sim?.resultados?.filter((r) => r.status === 'inexistente') || [];
  const alvos = sim?.resultados?.filter((r) => r.status === 'simulado') || [];
  const avisados = alvos.filter((r) => r.aviso);

  const executar = async () => {
    setOcupado(true);
    const r = await api('/api/kill', { method: 'POST', body: JSON.stringify({ pids: alvos.map((a) => a.pid), sinal, dryRun: false, motivo }) });
    setRes(r); setOcupado(false); aoConcluir?.(r);
    const mortos = r.resultados.filter((x) => x.status === 'encerrado');
    const resistiu = r.resultados.filter((x) => x.status === 'resistiu').length;
    avisar({
      tipo: mortos.length ? 'processo' : 'erro',
      titulo: mortos.length ? `${mortos.length} processo(s) encerrado(s)` : 'Nenhum processo encerrou',
      texto: mortos.slice(0, 3).map((x) => x.comando?.split('/').pop()).join(', ')
        + (resistiu ? ` · ${resistiu} resistiu ao SIG${sinal}` : ''),
      duracao: 7000,
    });
  };

  const cmd = alvos.length ? `kill -${sinal} ${alvos.map((a) => a.pid).join(' ')}` : '';

  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && aoFechar()}>
      <div className="modal">
        <div className="spread" style={{ marginBottom: 16 }}>
          <span className="card-t"><CircleStop size={16} /> {titulo}</span>
          <button className="btn sm ghost" onClick={aoFechar}><X size={14} /></button>
        </div>

        {!res && (
          <>
            <div className="row" style={{ marginBottom: 14 }}>
              {[
                ['TERM', 'Pedir para sair', 'O processo salva o que precisa e fecha. Sempre comece por aqui.'],
                ['INT', 'Interromper', 'Como apertar Ctrl+C. Bom para servidor de desenvolvimento.'],
                ['KILL', 'Forcar', 'Morte imediata, sem chance de salvar nada. Só se o TERM falhar.'],
              ].map(([s, rot]) => (
                <button key={s} className={`btn sm${sinal === s ? (s === 'KILL' ? ' danger' : ' primary') : ''}`} onClick={() => setSinal(s)}>
                  {rot}
                </button>
              ))}
            </div>
            <div className="mini dim" style={{ marginBottom: 14 }}>
              {sinal === 'TERM' && 'SIGTERM: o processo é avisado e encerra por conta própria.'}
              {sinal === 'INT' && 'SIGINT: equivale a Ctrl+C no terminal.'}
              {sinal === 'KILL' && 'SIGKILL: o núcleo mata na hora. Dados não salvos se perdem.'}
            </div>

            {ocupado && !sim && <div className="empty"><span className="spin" /> <span style={{ marginLeft: 8 }}>Conferindo os processos...</span></div>}

            {sim && (
              <>
                {avisados.length > 0 && (
                  <div className="note perigo" style={{ marginBottom: 12 }}>
                    <strong><TriangleAlert size={13} style={{ verticalAlign: -2 }} /> Atenção</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {avisados.map((a) => <li key={a.pid} className="mini">{a.comando}: {a.detalhe}</li>)}
                    </ul>
                  </div>
                )}
                {bloqueados.length > 0 && (
                  <div className="note" style={{ marginBottom: 12 }}>
                    <strong><ShieldAlert size={13} style={{ verticalAlign: -2 }} /> Recusados</strong>
                    <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                      {bloqueados.map((b) => <li key={b.pid} className="mini">{b.pid} {b.comando}: {b.detalhe}</li>)}
                    </ul>
                  </div>
                )}
                {sumidos.length > 0 && (
                  <div className="mini dim" style={{ marginBottom: 12 }}>{sumidos.length} processo(s) já tinham encerrado sozinhos.</div>
                )}

                <div className="scrollbox" style={{ marginBottom: 14 }}>
                  <table>
                    <thead><tr><th className="num">PID</th><th>Processo</th><th className="num">CPU</th><th className="num">Memória</th><th className="num">Ativo há</th></tr></thead>
                    <tbody>
                      {alvos.map((a) => (
                        <tr key={a.pid}>
                          <td className="num dim">{a.pid}</td>
                          <td className="name">{a.comando?.split('/').pop()} {a.aviso && <span className="tag medio" style={{ marginLeft: 4 }}>cuidado</span>}</td>
                          <td className="num">{a.cpu?.toFixed(1)}%</td>
                          <td className="num">{bytes(a.rss)}</td>
                          <td className="num dim">{a.tempo}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {cmd && (
                  <>
                    <div className="spread" style={{ marginBottom: 6 }}>
                      <span className="mini dim">Equivalente no terminal</span>
                      <Copiar texto={cmd} />
                    </div>
                    <pre className="code" style={{ marginBottom: 14 }}>{cmd}</pre>
                  </>
                )}

                <input type="text" placeholder="Motivo (opcional, vai para o histórico)"
                  value={motivo} onChange={(e) => setMotivo(e.target.value)} style={{ marginBottom: 12 }} />

                <label className="row" style={{ gap: 8, marginBottom: 14, cursor: 'pointer' }}>
                  <input type="checkbox" checked={confirmado} onChange={(e) => setConfirmado(e.target.checked)} />
                  <span className="mini">Autorizo enviar SIG{sinal} para os {alvos.length} processos acima.</span>
                </label>

                <div className="row">
                  <button className={`btn ${sinal === 'KILL' ? 'danger' : 'primary'}`}
                    disabled={!confirmado || ocupado || alvos.length === 0} onClick={executar}>
                    {ocupado ? <span className="spin" /> : <CircleStop size={14} />} Enviar SIG{sinal}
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
              <strong><Check size={13} style={{ verticalAlign: -2 }} className="ok" /> Concluído.</strong>{' '}
              {res.resultados.filter((r) => r.status === 'encerrado').length} encerrado(s).
            </div>
            <table>
              <thead><tr><th className="num">PID</th><th>Processo</th><th>Status</th></tr></thead>
              <tbody>
                {res.resultados.map((r) => (
                  <tr key={r.pid}>
                    <td className="num dim">{r.pid}</td>
                    <td className="path">{r.comando?.split('/').pop()}</td>
                    <td>
                      <span className={`tag ${r.status === 'encerrado' ? 'baixo' : 'alto'}`}>{r.status}</span>
                      {r.detalhe && <div className="mini dim">{r.detalhe}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn primary" style={{ marginTop: 14 }} onClick={aoFechar}>Fechar</button>
          </>
        )}
      </div>
    </div>
  );
}
