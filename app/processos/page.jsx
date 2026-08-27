'use client';
import { useEffect, useState } from 'react';
import { Cpu, RefreshCw, CircleStop, Search, TriangleAlert, User } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Cabecalho, Carregando } from '@/components/ui';
import Encerrar from '@/components/Encerrar';

export default function Processos() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [ordem, setOrdem] = useState('cpu');
  const [filtro, setFiltro] = useState('');
  const [soMeus, setSoMeus] = useState(true);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [auto, setAuto] = useState(true);

  const carregar = () => {
    setCarregando(true);
    api(`/api/proclist?ordem=${ordem}`).then(setD).finally(() => setCarregando(false));
  };
  useEffect(() => {
    carregar();
    if (!auto) return;
    const t = setInterval(carregar, 8000);
    return () => clearInterval(t);
  }, [ordem, auto]);

  const lista = (d?.processos || [])
    .filter((p) => (soMeus ? p.usuario !== 'root' : true))
    .filter((p) => p.nome.toLowerCase().includes(filtro.toLowerCase()) || String(p.pid).includes(filtro))
    .slice(0, 200);

  const somaCpu = (d?.processos || []).reduce((s, p) => s + p.cpu, 0);
  const somaMem = (d?.processos || []).reduce((s, p) => s + p.rss, 0);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Processos"
        sub="Tudo que esta rodando, ordenavel por consumo. Selecione e encerre: o painel simula antes e recusa o que sustenta a sessao do macOS."
        acao={
          <div className="row">
            <button className={`btn sm${auto ? ' primary' : ''}`} onClick={() => setAuto((v) => !v)}>
              {auto ? 'Auto 8s' : 'Pausado'}
            </button>
            <button className="btn" onClick={carregar} disabled={carregando}>
              {carregando ? <span className="spin" /> : <RefreshCw size={14} />} Atualizar
            </button>
          </div>
        }
      />

      {carregando && !d && <Carregando texto="Lendo a tabela de processos..." />}

      {d && (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Processos</div><div className="stat-v">{d.total}</div><div className="stat-s">{d.meus} seus</div></div>
            <div className="stat">
              <div className="stat-k">CPU somada</div><div className="stat-v">{somaCpu.toFixed(0)}%</div>
              <div className="stat-s">de {d.cpus * 100}% disponiveis</div>
              <div style={{ marginTop: 8 }}><Bar frac={somaCpu / (d.cpus * 100)} /></div>
            </div>
            <div className="stat">
              <div className="stat-k">Memoria residente</div><div className="stat-v">{bytes(somaMem)}</div>
              <div className="stat-s">de {bytes(d.totalMem)}</div>
              <div style={{ marginTop: 8 }}><Bar frac={somaMem / d.totalMem} /></div>
            </div>
            <div className="stat">
              <div className="stat-k">Selecionados</div>
              <div className="stat-v" style={{ color: sel.length ? 'var(--accent)' : undefined }}>{sel.length}</div>
              {sel.length > 0 && (
                <button className="btn sm danger" style={{ marginTop: 8 }} onClick={() => setDialogo(true)}>
                  <CircleStop size={13} /> Encerrar
                </button>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Cpu size={15} /> Rodando agora</span>
              <div className="row">
                <button className={`btn sm${ordem === 'cpu' ? ' primary' : ''}`} onClick={() => setOrdem('cpu')}>Por CPU</button>
                <button className={`btn sm${ordem === 'mem' ? ' primary' : ''}`} onClick={() => setOrdem('mem')}>Por memoria</button>
                <button className={`btn sm${soMeus ? ' primary' : ''}`} onClick={() => setSoMeus((v) => !v)}>
                  <User size={12} /> {soMeus ? 'So os meus' : 'Todos, inclusive root'}
                </button>
                <div style={{ width: 170 }}>
                  <input type="text" placeholder="nome ou PID" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
                </div>
              </div>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 30 }} />
                    <th>Processo</th><th className="num">PID</th><th>Usuario</th>
                    <th className="num">CPU</th><th style={{ width: 90 }} /><th className="num">Memoria</th>
                    <th className="num">Ativo ha</th><th />
                  </tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.pid}>
                      <td>
                        <input type="checkbox" disabled={!p.permitido} checked={sel.includes(p.pid)}
                          onChange={() => setSel((s) => s.includes(p.pid) ? s.filter((x) => x !== p.pid) : [...s, p.pid])} />
                      </td>
                      <td>
                        <span className="name">{p.nome}</span>
                        {p.aviso && <span className="tag medio" style={{ marginLeft: 6 }}>cuidado</span>}
                        {!p.permitido && <span className="tag" style={{ marginLeft: 6 }} title={p.motivo}>protegido</span>}
                      </td>
                      <td className="num dim">{p.pid}</td>
                      <td className="mini muted">{p.usuario}</td>
                      <td className="num">{p.cpu.toFixed(1)}%</td>
                      <td><Bar frac={p.cpu / 100} cor={p.cpu > 50 ? 'var(--warn)' : 'var(--accent)'} /></td>
                      <td className="num">{bytes(p.rss)}</td>
                      <td className="num dim">{p.tempo}</td>
                      <td style={{ width: 1 }}>
                        {p.permitido
                          ? <button className="btn sm ghost" onClick={() => { setSel([p.pid]); setDialogo(true); }} title="Encerrar">
                              <CircleStop size={13} />
                            </button>
                          : <span title={p.motivo}><TriangleAlert size={13} style={{ color: 'var(--dim)' }} /></span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {lista.length === 0 && <div className="empty"><Search size={18} /><div>Nenhum processo com esse filtro.</div></div>}
            {(d?.processos || []).length > 200 && <div className="mini dim" style={{ marginTop: 10 }}>Mostrando os 200 primeiros. Use o filtro para achar o resto.</div>}
          </div>
        </>
      )}

      <Encerrar pids={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); setTimeout(carregar, 600); }}
        titulo={`Encerrar ${sel.length} processo(s)`} />
    </div>
  );
}
