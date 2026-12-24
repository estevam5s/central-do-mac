'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Bot, Play, Pause, Plus, Trash2, Save, TriangleAlert, CircleCheck, Activity, Zap,
  RefreshCw, Bell, BellOff, History, PlayCircle, CircleX, Hourglass, Server, Cpu,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, tempo } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';
import { formatarValor, relativo } from '@/lib/agente-formato';

const ESPERAS = [0, 1, 6, 24, 72, 168];
const rotuloEspera = (h) => (h === 0 ? 'sempre' : h < 24 ? `${h} h` : `${h / 24} d`);

export default function Agente() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [regras, setRegras] = useState([]);
  const [ativo, setAtivo] = useState(false);
  const [intervalo, setIntervalo] = useState(30);
  const [notificar, setNotificar] = useState(true);
  const [sujo, setSujo] = useState(false);
  const [rodando, setRodando] = useState(false);
  const [confirmando, setConfirmando] = useState(null);
  const [executando, setExecutando] = useState(null);
  const [, setRelogio] = useState(0);
  const { avisar } = usarAvisos();
  const vistos = useRef(null);

  const aplicar = (j) => {
    setD(j); setRegras(j.regras); setAtivo(j.ativo); setIntervalo(j.intervaloMin);
    setNotificar(j.notificarMac); setSujo(false);
    if (!vistos.current) vistos.current = new Set(j.historico.map((e) => e.id));
  };

  const carregar = useCallback(() => {
    setCarregando(true);
    return api('/api/agent').then(aplicar)
      .catch((e) => avisar({ tipo: 'erro', titulo: 'Nao consegui ler o agente', texto: e.detalhe }))
      .finally(() => setCarregando(false));
  }, [avisar]);
  useEffect(() => { carregar(); }, [carregar]);

  // O motor roda no servidor. A pagina so acompanha o historico e mostra os
  // disparos novos como notificacao enquanto estiver aberta.
  useEffect(() => {
    const t = setInterval(async () => {
      setRelogio((x) => x + 1);
      try {
        const j = await api('/api/agent?leve=1');
        const novos = j.historico.filter((e) => vistos.current && !vistos.current.has(e.id));
        if (!novos.length) { setD((x) => x && { ...x, ...j }); return; }
        novos.forEach((e) => vistos.current.add(e.id));
        for (const e of novos.slice(0, 3)) {
          avisar({
            tipo: e.executada ? (e.ok ? 'sucesso' : 'erro') : 'alerta',
            titulo: e.nome, texto: e.resumo,
            detalhe: e.liberado ? `${bytes(e.liberado)} liberados` : e.acaoRotulo, duracao: 12000,
          });
        }
        if (!sujo) carregar();
      } catch { /* silencioso */ }
    }, 30000);
    return () => clearInterval(t);
  }, [avisar, carregar, sujo]);

  const mudar = (i, campo, valor) => {
    setRegras((rs) => rs.map((r, j) => j === i ? { ...r, [campo]: valor } : r));
    setSujo(true);
  };

  const salvar = async (extra = {}) => {
    try {
      const corpo = { regras, ativo, intervaloMin: intervalo, notificarMac: notificar, ...extra };
      await api('/api/agent', { method: 'POST', body: JSON.stringify(corpo) });
      const auto = corpo.regras.filter((r) => r.ligada && r.executar && d.catalogo.acoes[r.acao]?.destrutiva).length;
      avisar({
        tipo: 'sucesso', titulo: corpo.ativo ? 'Agente vigiando' : 'Agente salvo',
        texto: `${corpo.regras.filter((r) => r.ligada).length} regras ligadas · a cada ${corpo.intervaloMin} min${auto ? ` · ${auto} agem sozinhas` : ''}`,
      });
      await carregar();
    } catch (e) { avisar({ tipo: 'erro', titulo: 'Nao consegui salvar', texto: e.detalhe }); }
  };

  const alternar = () => {
    const novo = !ativo;
    setAtivo(novo);
    salvar({ ativo: novo });
  };

  const rodarAgora = async () => {
    setRodando(true);
    try {
      const r = await api('/api/agent', { method: 'POST', body: JSON.stringify({ acao: 'rodar' }) });
      r.eventos.forEach((e) => vistos.current?.add(e.id));
      avisar({
        tipo: r.eventos.length ? 'alerta' : 'sucesso',
        titulo: r.eventos.length ? `${r.eventos.length} regra(s) dispararam` : 'Tudo dentro do esperado',
        texto: r.eventos.length ? r.eventos.map((e) => e.nome).join(', ') : 'Nenhuma regra ligada disparou nesta rodada.',
      });
      await carregar();
    } catch (e) { avisar({ tipo: 'erro', titulo: 'A rodada falhou', texto: e.detalhe }); }
    finally { setRodando(false); }
  };

  const executar = async (r) => {
    setExecutando(r.id); setConfirmando(null);
    try {
      const { evento } = await api('/api/agent', { method: 'POST', body: JSON.stringify({ acao: 'executar', regra: r.id, confirmado: true }) });
      vistos.current?.add(evento.id);
      avisar({
        tipo: evento.ok ? 'exclusao' : 'erro', titulo: r.acaoRotulo, texto: evento.resumo,
        detalhe: evento.liberado ? `${bytes(evento.liberado)} liberados` : undefined, duracao: 8000,
      });
      await carregar();
    } catch (e) { avisar({ tipo: 'erro', titulo: 'Nao consegui executar', texto: e.detalhe }); }
    finally { setExecutando(null); }
  };

  const adicionar = () => {
    setRegras((rs) => [...rs, {
      id: `r${Date.now().toString(36)}`, nome: 'Nova regra',
      condicao: 'discoAcima', alvo: 85, acao: 'avisar', ligada: false, executar: false, esperaHoras: 6,
    }]);
    setSujo(true);
  };

  if (!d) return <><Cabecalho titulo="Agente" sub="Vigia a maquina por voce." /><Carregando texto="Lendo os sinais..." /></>;

  const s = d.sinais;
  const disparadas = regras.filter((r) => r.disparou);
  const automaticas = regras.filter((r) => r.ligada && r.executar && d.catalogo.acoes[r.acao]?.destrutiva);
  const semana = d.historico.filter((e) => e.quando > Date.now() - 7 * 86400000);
  const liberadoSemana = semana.reduce((t, e) => t + (e.liberado || 0), 0);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Agente"
        sub="Regras do tipo quando X, faca Y. Roda no servidor do painel, com ou sem esta aba aberta. Acao que apaga algo so acontece sozinha na regra em que voce marcar isso."
        acao={
          <div className="row">
            <button className="btn" onClick={rodarAgora} disabled={rodando}>
              {rodando ? <span className="spin" /> : <PlayCircle size={14} />} Rodar agora
            </button>
            <button className={`btn${ativo ? ' primary' : ''}`} onClick={alternar}>
              {ativo ? <Pause size={14} /> : <Play size={14} />} {ativo ? 'Vigiando' : 'Parado'}
            </button>
            <button className="btn" onClick={carregar} disabled={carregando} title="Reler os sinais">
              {carregando ? <span className="spin" /> : <RefreshCw size={14} />}
            </button>
          </div>
        }
      />

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="stat">
          <div className="stat-k">Estado</div>
          <div className="stat-v" style={{ color: ativo ? 'var(--ok)' : 'var(--dim)', fontSize: 19 }}>
            {ativo ? 'Vigiando' : 'Parado'}
          </div>
          <div className="stat-s">
            {ativo ? `proxima ${relativo(d.proximaChecagem)}` : 'ligue para comecar'}
            {' · '}ultima {relativo(d.ultimaChecagem)}
          </div>
        </div>
        <div className="stat">
          <div className="stat-k">Regras ligadas</div>
          <div className="stat-v">{regras.filter((r) => r.ligada).length}<span className="dim" style={{ fontSize: 14 }}> / {regras.length}</span></div>
          <div className="stat-s">{automaticas.length ? `${automaticas.length} agem sozinhas` : 'todas so avisam'}</div>
        </div>
        <div className="stat">
          <div className="stat-k">Disparando agora</div>
          <div className="stat-v" style={{ color: disparadas.length ? 'var(--warn)' : 'var(--ok)' }}>{disparadas.length}</div>
          <div className="stat-s">{disparadas.length ? 'precisam de atencao' : 'tudo dentro do esperado'}</div>
        </div>
        <div className="stat">
          <div className="stat-k">Ultimos 7 dias</div>
          <div className="stat-v">{semana.length}<span className="dim" style={{ fontSize: 14 }}> disparos</span></div>
          <div className="stat-s">{liberadoSemana ? `${bytes(liberadoSemana)} liberados pelo agente` : `${semana.filter((e) => e.executada).length} acoes executadas`}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-h"><span className="card-t"><Server size={15} /> Como ele roda</span>
          <span className={`tag ${d.vigia.rodando ? 'baixo' : 'alto'}`}>
            {d.vigia.rodando ? <><CircleCheck size={10} /> vigia no servidor</> : 'vigia desligado'}
          </span>
        </div>
        <div className="regra-linha" style={{ gap: 14 }}>
          <span className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
            <span className="mini dim">checar a cada</span>
            <select value={intervalo} onChange={(e) => { setIntervalo(Number(e.target.value)); setSujo(true); }} style={{ minWidth: 110 }}>
              {[5, 10, 15, 30, 60, 120, 360, 720, 1440].map((m) => <option key={m} value={m}>{m < 60 ? `${m} min` : `${m / 60} h`}</option>)}
            </select>
          </span>
          <label className="row" style={{ gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={notificar} onChange={(e) => { setNotificar(e.target.checked); setSujo(true); }} />
            {notificar ? <Bell size={13} /> : <BellOff size={13} className="dim" />}
            <span className="mini">Notificacao do macOS quando disparar</span>
          </label>
          <button className="btn sm ghost" onClick={() => api('/api/agent', { method: 'POST', body: JSON.stringify({ acao: 'testarNotificacao' }) })}>
            Testar notificacao
          </button>
        </div>
        <div className="mini dim" style={{ marginTop: 10, lineHeight: 1.6 }}>
          O vigia sobe junto com o servidor e confere a cada minuto se ja passou o intervalo. Ele para quando o servidor para
          (<code>./parar.sh</code>). Cada regra espera um tempo entre disparos para nao repetir o mesmo aviso.
          {!d.vigia.rodando && ' O vigia nao esta rodando: reinicie o servidor para ele subir.'}
        </div>
      </div>

      {disparadas.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(217,164,65,.45)' }}>
          <div className="card-h"><span className="card-t"><TriangleAlert size={15} style={{ color: 'var(--warn)' }} /> Disparando agora</span></div>
          {disparadas.map((r) => (
            <div key={r.id} className="spread" style={{ gap: 12, marginBottom: 12, alignItems: 'flex-start' }}>
              <div className="row" style={{ gap: 9, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                <Zap size={14} style={{ color: 'var(--warn)', marginTop: 2, flex: '0 0 14px' }} />
                <div>
                  <div className="name">{r.nome}</div>
                  <div className="mini dim">{r.descricao} · agora: <strong>{r.valorTxt}</strong></div>
                  <div className="mini" style={{ color: 'var(--accent)', marginTop: 2 }}>
                    {r.acaoRotulo}{r.destrutiva && (r.executar ? ' · executa sozinha' : ' · so avisa')}
                    {r.emEspera && <span className="dim"> · proximo disparo {relativo(r.emEspera)}</span>}
                  </div>
                </div>
              </div>
              {r.acao === 'backupVps' && <Link href="/backup" className="btn sm">Abrir Backup</Link>}
              {r.destrutiva && (
                confirmando === r.id ? (
                  <div className="row">
                    <button className="btn sm danger" onClick={() => executar(r)}>Confirmar</button>
                    <button className="btn sm ghost" onClick={() => setConfirmando(null)}>Cancelar</button>
                  </div>
                ) : (
                  <button className="btn sm" disabled={executando === r.id} onClick={() => setConfirmando(r.id)}>
                    {executando === r.id ? <span className="spin" /> : <Play size={12} />} Executar agora
                  </button>
                )
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Bot size={15} /> Regras</span>
          <div className="row">
            <button className="btn sm" onClick={adicionar}><Plus size={13} /> Nova</button>
            <button className={`btn sm${sujo ? ' primary' : ''}`} onClick={() => salvar()} disabled={!sujo}>
              <Save size={13} /> Salvar
            </button>
          </div>
        </div>

        <div className="grid g2" style={{ gap: 10 }}>
          {regras.map((r, i) => {
            const destrutiva = d.catalogo.acoes[r.acao]?.destrutiva;
            return (
              <div key={r.id} className="regra" style={{ borderColor: r.disparou ? 'rgba(217,164,65,.5)' : undefined, opacity: r.ligada ? 1 : 0.7 }}>
                <div className="spread" style={{ marginBottom: 10 }}>
                  <label className="row" style={{ gap: 8, cursor: 'pointer', flex: 1, flexWrap: 'nowrap' }}>
                    <input type="checkbox" checked={r.ligada} onChange={(e) => mudar(i, 'ligada', e.target.checked)} />
                    <input type="text" value={r.nome} onChange={(e) => mudar(i, 'nome', e.target.value)}
                      style={{ fontFamily: 'var(--sans)', border: 0, background: 'transparent', fontWeight: 600, fontSize: 13, padding: 0 }} />
                  </label>
                  <div className="row">
                    {r.disparou && <span className="tag medio">disparando</span>}
                    {!r.disparou && r.ligada && !r.semDado && <span className="tag baixo"><CircleCheck size={10} /> ok</span>}
                    {r.ligada && r.semDado && <span className="tag">sem dado</span>}
                    {r.ligada && destrutiva && r.executar && <span className="tag alto">automatica</span>}
                    <button className="icone-btn" title="Remover regra" onClick={() => { setRegras((rs) => rs.filter((_, j) => j !== i)); setSujo(true); }}>
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>

                <div className="regra-linha">
                  <span className="mini dim">quando</span>
                  <select value={r.condicao} onChange={(e) => mudar(i, 'condicao', e.target.value)}>
                    {Object.entries(d.catalogo.condicoes).map(([k, c]) => <option key={k} value={k}>{c.rotulo}</option>)}
                  </select>
                  <input type="text" value={r.alvo} style={{ width: 70 }}
                    onChange={(e) => mudar(i, 'alvo', Number(e.target.value.replace(/[^\d.]/g, '')) || 0)} />
                  <span className="mini dim">{d.catalogo.condicoes[r.condicao]?.unidade}</span>
                </div>
                <div className="regra-linha" style={{ marginTop: 8 }}>
                  <span className="mini dim">entao</span>
                  <select value={r.acao} onChange={(e) => mudar(i, 'acao', e.target.value)}>
                    {Object.entries(d.catalogo.acoes).map(([k, a]) => <option key={k} value={k}>{a.rotulo}</option>)}
                  </select>
                  <span className="mini dim">repetir no maximo a cada</span>
                  <select value={r.esperaHoras} onChange={(e) => mudar(i, 'esperaHoras', Number(e.target.value))} style={{ minWidth: 90 }}>
                    {ESPERAS.map((h) => <option key={h} value={h}>{rotuloEspera(h)}</option>)}
                  </select>
                </div>

                {destrutiva && (
                  <label className="row" style={{ gap: 8, marginTop: 10, cursor: 'pointer', flexWrap: 'nowrap' }}>
                    <input type="checkbox" checked={r.executar} onChange={(e) => mudar(i, 'executar', e.target.checked)} />
                    <span className="mini" style={{ color: r.executar ? 'var(--warn)' : 'var(--dim)' }}>
                      Executar sozinho, sem me perguntar. Sem isto marcado, o agente so avisa.
                    </span>
                  </label>
                )}

                <div className="mini dim" style={{ marginTop: 8 }}>
                  agora: <strong>{r.valorTxt ?? formatarValor(r.condicao, r.valor)}</strong>
                  {r.ultimoDisparo && <> · ultimo disparo {relativo(r.ultimoDisparo)}</>}
                  {r.emEspera && <> · <Hourglass size={10} style={{ verticalAlign: -1 }} /> pausada ate {tempo(r.emEspera)}</>}
                </div>
              </div>
            );
          })}
        </div>
        {sujo && <div className="mini" style={{ marginTop: 12, color: 'var(--warn)' }}>Ha mudancas nao salvas.</div>}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><History size={15} /> Historico do agente</span>
          {d.historico.length > 0 && (
            <button className="btn sm ghost" onClick={async () => {
              await api('/api/agent', { method: 'POST', body: JSON.stringify({ acao: 'limparHistorico' }) });
              carregar();
            }}>Limpar</button>
          )}
        </div>
        {d.historico.length === 0 ? (
          <div className="empty">Nenhum disparo ainda. Ligue o agente ou clique em Rodar agora.</div>
        ) : (
          <div className="tw scrollbox" style={{ maxHeight: 420 }}>
            <table>
              <thead><tr><th>Quando</th><th>Regra</th><th>Valor</th><th>Resultado</th><th>Origem</th><th className="num">Liberado</th></tr></thead>
              <tbody>
                {d.historico.map((e) => (
                  <tr key={e.id}>
                    <td className="mini" title={tempo(e.quando)}>{relativo(e.quando)}</td>
                    <td><div className="name">{e.nome}</div><div className="mini dim">{e.acaoRotulo}</div></td>
                    <td className="mini">{e.valorTxt ?? '--'}</td>
                    <td>
                      {e.executada
                        ? <span className={`tag ${e.ok ? 'baixo' : 'alto'}`}>{e.ok ? <CircleCheck size={10} /> : <CircleX size={10} />} {e.ok ? 'executou' : 'falhou'}</span>
                        : <span className="tag medio">avisou</span>}
                      <div className="mini dim" style={{ marginTop: 3 }}>{e.resumo}</div>
                    </td>
                    <td className="mini muted">{e.origem}</td>
                    <td className="num">{e.liberado ? bytes(e.liberado) : '--'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-h"><span className="card-t"><Activity size={15} /> Sinais que o agente le</span></div>
        <div className="grid g3" style={{ gap: 10 }}>
          <Sinal k="Disco em uso" v={`${(s.discoUso * 100).toFixed(0)}%`} />
          <Sinal k="Espaco livre" v={bytes(s.discoLivre)} />
          <Sinal k="Pressao de memoria" v={`${(s.pressaoMem * 100).toFixed(0)}%`} />
          <Sinal k="Caches recuperaveis" v={bytes(s.cacheTotal)} />
          <Sinal k="Lixeira" v={s.lixeiraTamanho === null ? 'sem acesso' : bytes(s.lixeiraTamanho)}
            link={<Link href="/lixeira" style={{ color: 'var(--accent)' }}>abrir</Link>} />
          <Sinal k="Saude da bateria" v={`${s.bateriaSaude}%`} />
          <Sinal k="Limite termico" v={`${s.termico}%`} />
          <Sinal k="Portas expostas" v={s.portasExpostas} />
          <Sinal k="Dias sem reiniciar" v={s.uptimeDias} />
          <Sinal k="Dias sem backup na VPS" v={s.diasSemBackup > 900 ? 'nunca' : s.diasSemBackup} />
        </div>
        <div className="mini dim" style={{ marginTop: 12 }}>
          <Cpu size={11} style={{ verticalAlign: -1 }} /> Configuracao em <code>{d.arquivo}</code>. Cada disparo e execucao tambem vai para o <Link href="/historico" style={{ color: 'var(--accent)' }}>Historico</Link> geral.
        </div>
      </div>
    </div>
  );
}

function Sinal({ k, v, link }) {
  return (
    <div className="spread" style={{ padding: '8px 12px', border: '1px solid var(--line)', borderRadius: 8 }}>
      <span className="mini muted">{k} {link && <span style={{ marginLeft: 4 }}>{link}</span>}</span>
      <span className="num" style={{ fontFamily: 'var(--mono)', fontSize: 13 }}>{v}</span>
    </div>
  );
}
