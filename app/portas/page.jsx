'use client';
import { useEffect, useState } from 'react';
import { Radio, RefreshCw, CircleStop, Globe, Lock, ExternalLink, TriangleAlert } from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Carregando, Copiar } from '@/components/ui';
import Encerrar from '@/components/Encerrar';

export default function Portas() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [filtro, setFiltro] = useState('todas');
  const [auto, setAuto] = useState(true);

  const carregar = () => {
    setCarregando(true);
    api('/api/ports').then(setD).finally(() => setCarregando(false));
  };
  useEffect(() => {
    carregar();
    if (!auto) return;
    const t = setInterval(carregar, 10000);
    return () => clearInterval(t);
  }, [auto]);

  const lista = (d?.portas || []).filter((p) =>
    filtro === 'todas' ? true : filtro === 'locais' ? p.local : filtro === 'expostas' ? !p.local : p.proto === 'TCP'
  );

  return (
    <div className="fade">
      <Cabecalho
        titulo="Portas"
        sub="Quem esta escutando em qual porta desta maquina. Servidores de desenvolvimento esquecidos aparecem aqui, e voce encerra sem abrir o terminal."
        acao={
          <div className="row">
            <button className={`btn sm${auto ? ' primary' : ''}`} onClick={() => setAuto((v) => !v)}>
              {auto ? 'Atualizando a cada 10s' : 'Atualizacao pausada'}
            </button>
            <button className="btn" onClick={carregar} disabled={carregando}>
              {carregando ? <span className="spin" /> : <RefreshCw size={14} />} Atualizar
            </button>
          </div>
        }
      />

      {carregando && !d && <Carregando texto="Consultando lsof..." />}

      {d && (
        <>
          <div className="grid g3" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Portas em escuta</div><div className="stat-v">{d.total}</div></div>
            <div className="stat">
              <div className="stat-k">So no seu Mac</div>
              <div className="stat-v ok">{d.locais}</div>
              <div className="stat-s">127.0.0.1, inacessiveis pela rede</div>
            </div>
            <div className="stat">
              <div className="stat-k">Visiveis na rede</div>
              <div className="stat-v" style={{ color: d.expostas > 0 ? 'var(--warn)' : 'var(--ok)' }}>{d.expostas}</div>
              <div className="stat-s">alcancaveis por outros aparelhos do Wi-Fi</div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Radio size={15} /> Em escuta agora</span>
              <div className="row">
                {[['todas', 'Todas'], ['locais', 'Locais'], ['expostas', 'Expostas'], ['tcp', 'So TCP']].map(([k, l]) => (
                  <button key={k} className={`btn sm${filtro === k ? ' primary' : ''}`} onClick={() => setFiltro(k)}>{l}</button>
                ))}
              </div>
            </div>

            {sel.length > 0 && (
              <div className="spread" style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '9px 12px', marginBottom: 12 }}>
                <span className="mini"><strong>{sel.length}</strong> processo(s) selecionado(s)</span>
                <div className="row">
                  <button className="btn sm ghost" onClick={() => setSel([])}>Limpar</button>
                  <button className="btn sm danger" onClick={() => setDialogo(true)}><CircleStop size={13} /> Encerrar</button>
                </div>
              </div>
            )}

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 30 }} />
                    <th className="num">Porta</th>
                    <th>Processo</th>
                    <th>Alcance</th>
                    <th>Servico</th>
                    <th className="num">PID</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={`${p.pid}-${p.porta}-${p.proto}`}>
                      <td>
                        <input type="checkbox" disabled={!p.permitido} checked={sel.includes(p.pid)}
                          onChange={() => setSel((s) => s.includes(p.pid) ? s.filter((x) => x !== p.pid) : [...s, p.pid])} />
                      </td>
                      <td className="num">
                        <strong>{p.porta}</strong>
                        <div className="mini dim">{p.proto}</div>
                      </td>
                      <td>
                        <div className="name">{p.comando}</div>
                        <div className="mini dim">{p.enderecos.slice(0, 2).join('  ')}</div>
                      </td>
                      <td>
                        {p.local
                          ? <span className="tag baixo"><Lock size={10} /> so local</span>
                          : <span className="tag medio"><Globe size={10} /> exposta</span>}
                      </td>
                      <td className="mini muted">{p.servico || '--'}</td>
                      <td className="num dim">{p.pid}</td>
                      <td style={{ width: 1 }}>
                        <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                          {p.proto === 'TCP' && p.local && (
                            <a className="btn sm ghost" href={`http://127.0.0.1:${p.porta}`} target="_blank" rel="noreferrer" title="Abrir no navegador">
                              <ExternalLink size={13} />
                            </a>
                          )}
                          {p.permitido
                            ? <button className="btn sm ghost" onClick={() => { setSel([p.pid]); setDialogo(true); }} title="Encerrar">
                                <CircleStop size={13} />
                              </button>
                            : <span title={p.motivo}><TriangleAlert size={13} style={{ color: 'var(--dim)' }} /></span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {lista.length === 0 && <div className="empty">Nenhuma porta neste filtro.</div>}
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Radio size={15} /> Os mesmos dados no terminal</span>
              <Copiar texto={`lsof -nP -iTCP -sTCP:LISTEN\nlsof -nP -i :3000\nkill -TERM <pid>`} />
            </div>
            <pre className="code">{`lsof -nP -iTCP -sTCP:LISTEN   # tudo que escuta
lsof -nP -i :3000             # quem esta na porta 3000
kill -TERM <pid>              # pedir para encerrar
kill -KILL <pid>              # forcar (ultimo recurso)`}</pre>
          </div>
        </>
      )}

      <Encerrar pids={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); setTimeout(carregar, 600); }}
        titulo={`Encerrar ${sel.length} processo(s)`} />
    </div>
  );
}
