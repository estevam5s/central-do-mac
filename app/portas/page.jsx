'use client';
import { useEffect, useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import {
  Radio, RefreshCw, CircleStop, Globe, Lock, ExternalLink, TriangleAlert,
  Boxes, Network, Activity, Package, Cable, Eye,
} from 'lucide-react';
import { api, base, getToken, ehLocal } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, Copiar, Bar } from '@/components/ui';
import Encerrar from '@/components/Encerrar';

const Portas3D = dynamic(() => import('@/components/Portas3D'), {
  ssr: false,
  loading: () => <div className="cena3d"><div className="cena3d-tela" style={{ display: 'grid', placeItems: 'center' }}><span className="spin" /></div></div>,
});

export default function Portas() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [filtro, setFiltro] = useState('todas');
  const [auto, setAuto] = useState(true);
  const [foco, setFoco] = useState(null);

  const carregar = useCallback(() => {
    setCarregando(true);
    api('/api/ports').then(setD).finally(() => setCarregando(false));
  }, []);
  useEffect(() => {
    carregar();
    if (!auto) return;
    const t = setInterval(carregar, 15000);
    return () => clearInterval(t);
  }, [auto, carregar]);

  const lista = (d?.portas || []).filter((p) =>
    filtro === 'todas' ? true : filtro === 'locais' ? p.local : filtro === 'expostas' ? !p.local : p.proto === 'TCP'
  );

  return (
    <div className="fade">
      <Cabecalho
        titulo="Portas"
        sub="Quem escuta em qual porta, com quanto consome, quantas conexões tem abertas e se está visível para a rede."
        acao={
          <div className="row">
            <button className={`btn sm${auto ? ' primary' : ''}`} onClick={() => setAuto((v) => !v)}>
              {auto ? 'Auto 15s' : 'Pausado'}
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
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Portas em escuta</div><div className="stat-v">{d.total}</div><div className="stat-s">{d.tcp} TCP · {d.udp} UDP</div></div>
            <div className="stat">
              <div className="stat-k">Só no seu Mac</div><div className="stat-v ok">{d.locais}</div>
              <div className="stat-s">inacessíveis pela rede</div>
              <div style={{ marginTop: 8 }}><Bar frac={d.total ? d.locais / d.total : 0} cor="var(--ok)" /></div>
            </div>
            <div className="stat">
              <div className="stat-k">Visíveis na rede</div>
              <div className="stat-v" style={{ color: d.expostas ? 'var(--warn)' : 'var(--ok)' }}>{d.expostas}</div>
              <div className="stat-s">outros aparelhos do Wi-Fi alcançam</div>
              <div style={{ marginTop: 8 }}><Bar frac={d.total ? d.expostas / d.total : 0} cor="var(--warn)" /></div>
            </div>
            <div className="stat"><div className="stat-k">Conexões ativas</div><div className="stat-v">{d.conexoesTotais}</div><div className="stat-s">estabelecidas agora</div></div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Network size={15} /> Mapa da rede local</span>
              <span className="mini dim">{d.host} no centro · {d.processos.length} processos em órbita</span>
            </div>
            <Portas3D processos={d.processos} portas={d.portas} aoSelecionar={setFoco} />
            {foco && (
              <div className="note" style={{ marginTop: 12 }}>
                {foco.tipo === 'porta'
                  ? <><strong>Porta {foco.porta}</strong> pertence a <strong>{foco.dados.comando}</strong> (pid {foco.dados.pids.join(', ')}).</>
                  : <><strong>{foco.dados.comando}</strong> escuta em {foco.dados.portas.join(', ')} · {bytes(foco.dados.rss)} de memória · {foco.dados.conexoes} conexão(oes) ativa(s).</>}
              </div>
            )}
          </div>

          <div className="grid g2">
            <div className="card">
              <div className="card-h"><span className="card-t"><Boxes size={15} /> Portas por processo</span></div>
              {d.processos.map((p) => {
                const max = Math.max(...d.processos.map((x) => x.portas.length));
                return (
                  <div key={p.comando} className="barra-proc">
                    <div className="row" style={{ gap: 9, flexWrap: 'nowrap', minWidth: 0 }}>
                      <Icone bundle={p.bundle} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="spread">
                          <span className="name" style={{ fontSize: 12.5 }}>{p.comando}</span>
                          <span className="mini dim">{p.portas.length}</span>
                        </div>
                        <div className="bar" style={{ marginTop: 5 }}>
                          <i style={{ width: `${(p.portas.length / max) * 100}%`, background: p.expostas ? 'var(--warn)' : 'var(--ok)', transition: 'width .5s ease' }} />
                        </div>
                        <div className="mini dim" style={{ marginTop: 4 }}>
                          {p.portas.slice(0, 6).join(', ')}{p.portas.length > 6 ? ` e mais ${p.portas.length - 6}` : ''}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="card">
              <div className="card-h"><span className="card-t"><Activity size={15} /> Memória de quem escuta</span></div>
              {[...d.processos].sort((a, b) => b.rss - a.rss).map((p) => {
                const max = Math.max(...d.processos.map((x) => x.rss || 1));
                return (
                  <div key={p.comando} className="barra-proc">
                    <div className="row" style={{ gap: 9, flexWrap: 'nowrap', minWidth: 0 }}>
                      <Icone bundle={p.bundle} />
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="spread">
                          <span className="name" style={{ fontSize: 12.5 }}>{p.comando}</span>
                          <span className="mini dim">{bytes(p.rss)}</span>
                        </div>
                        <div className="bar" style={{ marginTop: 5 }}>
                          <i style={{ width: `${(p.rss / max) * 100}%`, transition: 'width .5s ease' }} />
                        </div>
                        <div className="mini dim" style={{ marginTop: 4 }}>
                          {p.cpu?.toFixed(1)}% CPU · {p.conexoes} conexão(oes)
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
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
                    <th style={{ width: 30 }} /><th className="num">Porta</th><th>Processo</th>
                    <th>Alcance</th><th className="num">Memória</th><th className="num">CPU</th>
                    <th className="num">Conexões</th><th className="num">Ativo há</th><th />
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={`${p.pid}-${p.porta}-${p.proto}`}>
                      <td>
                        <input type="checkbox" disabled={!p.permitido} checked={sel.includes(p.pid)}
                          onChange={() => setSel((s) => s.includes(p.pid) ? s.filter((x) => x !== p.pid) : [...s, p.pid])} />
                      </td>
                      <td className="num"><strong>{p.porta}</strong><div className="mini dim">{p.proto}</div></td>
                      <td>
                        <div className="row" style={{ gap: 9, flexWrap: 'nowrap' }}>
                          <Icone bundle={p.bundle} />
                          <div style={{ minWidth: 0 }}>
                            <div className="name">{p.comando}</div>
                            <div className="mini dim">pid {p.pid} · {p.usuario}{p.servico ? ` · ${p.servico}` : ''}</div>
                            <div className="path">{p.enderecos?.slice(0, 2).join('  ')}</div>
                          </div>
                        </div>
                      </td>
                      <td>{p.local ? <span className="tag baixo"><Lock size={10} /> só local</span> : <span className="tag medio"><Globe size={10} /> exposta</span>}</td>
                      <td className="num">{p.rss ? bytes(p.rss) : '--'}</td>
                      <td className="num">{p.cpu !== undefined ? `${p.cpu.toFixed(1)}%` : '--'}</td>
                      <td className="num">{p.conexoesAtivas || 0}</td>
                      <td className="num dim">{p.tempo || '--'}</td>
                      <td style={{ width: 1 }}>
                        <div className="row" style={{ flexWrap: 'nowrap', gap: 4 }}>
                          {p.proto === 'TCP' && p.local && (
                            <a className="btn sm ghost" href={`http://127.0.0.1:${p.porta}`} target="_blank" rel="noreferrer" title="Abrir"><ExternalLink size={13} /></a>
                          )}
                          {p.permitido
                            ? <button className="btn sm ghost" onClick={() => { setSel([p.pid]); setDialogo(true); }} title="Encerrar"><CircleStop size={13} /></button>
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
              <span className="card-t"><Cable size={15} /> Os mesmos dados no terminal</span>
              <Copiar texto={`lsof -nP -iTCP -sTCP:LISTEN\nlsof -nP -i :3000\nlsof -nP -iTCP -sTCP:ESTABLISHED\nkill -TERM <pid>`} />
            </div>
            <pre className="code">{`lsof -nP -iTCP -sTCP:LISTEN        # quem escuta
lsof -nP -i :3000                  # quem ocupa a porta 3000
lsof -nP -iTCP -sTCP:ESTABLISHED   # conexoes abertas
lsof -p <pid>                      # tudo que um processo mantem aberto
kill -TERM <pid>                   # pedir para encerrar`}</pre>
          </div>
        </>
      )}

      <Encerrar pids={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); setTimeout(carregar, 700); }}
        titulo={`Encerrar ${sel.length} processo(s)`} />
    </div>
  );
}

/** Icone real do app, quando o processo pertence a um bundle. */
function Icone({ bundle }) {
  const [falhou, setFalhou] = useState(false);
  if (!bundle || falhou) {
    return <span className="appicon ph sm"><Package size={13} /></span>;
  }
  const url = `${base()}/api/appicon?app=${encodeURIComponent(bundle)}` + (ehLocal() ? '' : `&token=${encodeURIComponent(getToken())}`);
  return <img className="appicon sm" src={url} alt="" loading="lazy" onError={() => setFalhou(true)} />;
}
