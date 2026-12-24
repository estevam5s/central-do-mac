'use client';
import { useEffect, useState } from 'react';
import { ScrollText, RefreshCw, FileClock } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, Copiar } from '@/components/ui';

const ROTULO = {
  'du': 'medicao de pasta',
  'ls': 'listagem',
  'scan': 'varredura',
  'exec': 'comando de leitura',
  'delete:simulacao': 'simulacao de exclusao',
  'delete:trash': 'movido para a lixeira',
  'delete:permanent': 'exclusao definitiva',
};

export default function Historico() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState('tudo');

  const carregar = () => {
    setCarregando(true);
    api('/api/audit').then(setD).finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const entradas = (d?.entradas || []).filter((e) =>
    filtro === 'tudo' ? true : filtro === 'destrutivo' ? e.action?.startsWith('delete:') && e.action !== 'delete:simulacao' : e.action?.startsWith(filtro)
  );

  const totalLiberado = (d?.entradas || [])
    .filter((e) => e.action === 'delete:trash' || e.action === 'delete:permanent')
    .reduce((s, e) => s + (e.liberado || 0), 0);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Historico"
        sub="Registro append-only de tudo que o painel fez nesta maquina. Escrito em disco, sobrevive a reinicios e nao pode ser editado pela interface."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Atualizar</button>}
      />

      {carregando && !d && <Carregando texto="Lendo o registro..." />}

      {d && (
        <>
          <div className="grid g3" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Eventos</div><div className="stat-v">{d.entradas.length}</div></div>
            <div className="stat"><div className="stat-k">Ja liberado</div><div className="stat-v">{bytes(totalLiberado)}</div></div>
            <div className="stat">
              <div className="stat-k">Arquivo</div>
              <div className="path" style={{ marginTop: 6, fontSize: 11 }}>{d.arquivo}</div>
              <div style={{ marginTop: 6 }}><Copiar texto={`tail -f ${d.arquivo}`} rotulo="Copiar tail -f" /></div>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><ScrollText size={15} /> Linha do tempo</span>
              <div className="row">
                {[['tudo', 'Tudo'], ['delete', 'Exclusoes'], ['destrutivo', 'So destrutivas'], ['scan', 'Varreduras'], ['exec', 'Comandos']].map(([k, l]) => (
                  <button key={k} className={`btn sm${filtro === k ? ' primary' : ''}`} onClick={() => setFiltro(k)}>{l}</button>
                ))}
              </div>
            </div>

            <div className="tw">
              <table>
                <thead><tr><th className="nowrap">Quando</th><th>Acao</th><th>Detalhe</th><th className="num">Volume</th></tr></thead>
                <tbody>
                  {entradas.map((e, i) => {
                    const destrutivo = e.action === 'delete:permanent';
                    return (
                      <tr key={i}>
                        <td className="num dim nowrap">{new Date(e.at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })}</td>
                        <td><span className={`tag ${destrutivo ? 'alto' : e.action?.startsWith('delete') ? 'medio' : 'leitura'}`}>{ROTULO[e.action] || e.action}</span></td>
                        <td className="mini muted" style={{ maxWidth: 460 }}>
                          {e.path && <div className="path">{e.path}</div>}
                          {e.cmd && <code className="inline">{e.cmd}</code>}
                          {e.tipo && <span>categoria {e.tipo}, {e.encontrados} achados</span>}
                          {e.motivo && <div><strong>motivo:</strong> {e.motivo}</div>}
                          {e.alvos && <div className="path" style={{ marginTop: 3 }}>{e.alvos.slice(0, 3).join(' · ')}{e.alvos.length > 3 ? ` e mais ${e.alvos.length - 3}` : ''}</div>}
                          {e.bloqueados?.length > 0 && <div className="bad">{e.bloqueados.length} bloqueado(s) pelas protecoes</div>}
                        </td>
                        <td className="num">{e.liberado ? bytes(e.liberado) : e.ms ? <span className="dim">{e.ms} ms</span> : ''}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {entradas.length === 0 && <div className="empty"><FileClock size={18} /><div>Nada registrado ainda nesta categoria.</div></div>}
          </div>
        </>
      )}
    </div>
  );
}
