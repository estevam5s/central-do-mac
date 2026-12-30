'use client';
import { useEffect, useState } from 'react';
import { Activity, RefreshCw, FileClock, Radio, Rocket, Cog, ArrowUpRight, HardDrive, Wifi, Users, Globe } from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Carregando, Copiar } from '@/components/ui';

export default function Atividade() {
  const [horas, setHoras] = useState(24);
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const carregar = (h) => {
    setCarregando(true);
    api(`/api/activity?horas=${h}`).then(setD).finally(() => setCarregando(false));
  };
  useEffect(() => { carregar(horas); }, [horas]);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Atividade"
        sub="O que mudou e o que está rodando: arquivos grandes recém-alterados, portas abertas, agentes carregados e itens de inicialização."
        acao={<button className="btn" onClick={() => carregar(horas)} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Atualizar</button>}
      />

      <div className="card">
        <div className="card-h">
          <span className="card-t"><FileClock size={15} /> Arquivos acima de 1 MB alterados nas últimas {horas}h</span>
          <div className="row">
            {[6, 24, 72, 168].map((h) => (
              <button key={h} className={`btn sm${horas === h ? ' primary' : ''}`} onClick={() => setHoras(h)}>{h}h</button>
            ))}
          </div>
        </div>
        <p className="mini dim" style={{ marginTop: 0 }}>Em Documents, Desktop e Downloads. node_modules, .next e .git ficam de fora.</p>
        {carregando && <Carregando texto="Procurando..." />}
        {d && !carregando && (
          d.arquivos.length
            ? <pre className="code" style={{ maxHeight: 300 }}>{d.arquivos.join('\n')}</pre>
            : <div className="empty">Nenhum arquivo grande mexido nesse período.</div>
        )}
      </div>

      {d && (
        <>
          <div className="grid g2">
            <div className="card">
              <div className="card-h"><span className="card-t"><Radio size={15} /> Portas em escuta</span><span className="mini dim">{d.escutando.length}</span></div>
              <div className="tw scrollbox">
                <table>
                  <thead><tr><th>Processo</th><th className="num">PID</th><th>Endereço</th></tr></thead>
                  <tbody>
                    {d.escutando.map((p, i) => (
                      <tr key={i}><td className="name">{p.processo}</td><td className="num dim">{p.pid}</td><td className="path">{p.endereco}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {d.escutando.length === 0 && <div className="empty">Nada escutando.</div>}
            </div>

            <div className="card">
              <div className="card-h"><span className="card-t"><Rocket size={15} /> Abrem no login</span><span className="mini dim">{d.loginItems.length}</span></div>
              {d.loginItems.length
                ? <div className="row">{d.loginItems.map((l) => <span key={l} className="tag">{l}</span>)}</div>
                : <div className="empty">Nenhum item de login, ou o acesso a Automação não foi concedido.</div>}
              <div className="note" style={{ marginTop: 12 }}>
                Ajuste em Ajustes do Sistema, Geral, Itens de Inicialização.
              </div>
            </div>
          </div>

          <div className="grid g2">
            <div className="card">
              <div className="card-h"><span className="card-t"><ArrowUpRight size={15} /> Conexões de saída ativas</span><span className="mini dim">{d.conexoes?.length || 0}</span></div>
              <div className="tw scrollbox">
                <table>
                  <thead><tr><th>Processo</th><th>Destino</th><th className="num">Portas</th></tr></thead>
                  <tbody>
                    {(d.conexoes || []).map((c, i) => (
                      <tr key={i}>
                        <td className="name">{c.processo}<div className="mini dim">pid {c.pid}</div></td>
                        <td className="path">{c.destino}</td>
                        <td className="num dim">{c.portas.slice(0, 3).join(', ')}{c.portas.length > 3 && ` e mais ${c.portas.length - 3}`}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {(d.conexoes || []).length === 0 && <div className="empty">Nenhuma conexão estabelecida agora.</div>}
            </div>

            <div className="card">
              <div className="card-h"><span className="card-t"><HardDrive size={15} /> Volumes montados</span></div>
              <div className="tw">
                <table>
                  <thead><tr><th>Ponto</th><th className="num">Tamanho</th><th className="num">Livre</th><th className="num">Uso</th></tr></thead>
                  <tbody>
                    {(d.volumes || []).map((v, i) => (
                      <tr key={i}>
                        <td><div className="name">{v.ponto}</div><div className="path">{v.fs}</div></td>
                        <td className="num">{v.tamanho}</td>
                        <td className="num ok">{v.livre}</td>
                        <td className="num">{v.uso}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="grid g3">
            <div className="card">
              <div className="card-h"><span className="card-t"><Wifi size={15} /> Rede</span></div>
              <table><tbody>
                <tr><td className="muted">Wi-Fi</td><td className="num">{d.wifi || 'não conectado'}</td></tr>
                <tr><td className="muted">Servidores DNS</td><td className="num">{(d.dnsServidores || []).slice(0, 3).join(', ') || '--'}</td></tr>
              </tbody></table>
            </div>
            <div className="card">
              <div className="card-h"><span className="card-t"><Users size={15} /> Sessões abertas</span></div>
              {(d.sessoes || []).length
                ? <pre className="code" style={{ fontSize: 11 }}>{d.sessoes.join('\n')}</pre>
                : <div className="empty">Nenhuma.</div>}
            </div>
            <div className="card">
              <div className="card-h"><span className="card-t"><Globe size={15} /> Resumo</span></div>
              <table><tbody>
                <tr><td className="muted">Portas em escuta</td><td className="num">{d.escutando.length}</td></tr>
                <tr><td className="muted">Conexões de saída</td><td className="num">{(d.conexoes || []).length}</td></tr>
                <tr><td className="muted">Agentes de terceiros</td><td className="num">{d.agentes.length}</td></tr>
                <tr><td className="muted">Volumes</td><td className="num">{(d.volumes || []).length}</td></tr>
              </tbody></table>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Cog size={15} /> Agentes carregados que não são da Apple</span>
              <span className="row"><span className="mini dim">{d.agentes.length}</span><Copiar texto="launchctl list" /></span>
            </div>
            <div className="tw scrollbox">
              <table>
                <thead><tr><th className="num">PID</th><th className="num">Status</th><th>Label</th></tr></thead>
                <tbody>
                  {d.agentes.map((a, i) => (
                    <tr key={i}>
                      <td className="num dim">{a.pid || '--'}</td>
                      <td className="num">{a.status === '0' ? <span className="ok">ok</span> : <span className="warn">{a.status}</span>}</td>
                      <td className="path">{a.label}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
