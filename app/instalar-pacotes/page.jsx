'use client';
import { useEffect, useState, useRef } from 'react';
import {
  PackagePlus, Download, Check, Terminal, RefreshCw, Search,
  CircleCheck, CircleX, Boxes, Laptop, Cpu, TriangleAlert, HardDrive, ArrowUpCircle,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Carregando, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

export default function InstalarPacotes() {
  const [d, setD] = useState(null);
  const [so, setSo] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [sel, setSel] = useState({});          // { gerenciador: [nomes] }
  const [tarefa, setTarefa] = useState(null);
  const [busca, setBusca] = useState('');
  const [manual, setManual] = useState('');
  const [gerManual, setGerManual] = useState('brew');
  const { avisar, atualizar } = usarAvisos();
  const relogio = useRef(null);
  const avisoRef = useRef(null);

  const carregar = () => {
    setCarregando(true);
    api('/api/instalar').then(setD).finally(() => setCarregando(false));
    api('/api/so').then(setSo).catch(() => {});
  };
  useEffect(carregar, []);

  useEffect(() => {
    if (!tarefa || ['concluida', 'falhou'].includes(tarefa.estado)) {
      clearInterval(relogio.current);
      if (tarefa && avisoRef.current) {
        const ok = tarefa.estado === 'concluida';
        atualizar(avisoRef.current, {
          tipo: ok ? 'sucesso' : 'erro',
          titulo: ok ? 'Instalação concluída' : 'A instalação falhou',
          texto: `${tarefa.rotulo}: ${tarefa.pacotes?.join(', ')}`,
          progresso: undefined, duracao: ok ? 6000 : 12000,
        });
        avisoRef.current = null;
        setTimeout(carregar, 800);
      }
      return;
    }
    relogio.current = setInterval(() => {
      api(`/api/instalar?id=${tarefa.id}`).then(setTarefa).catch(() => {});
    }, 1200);
    return () => clearInterval(relogio.current);
  }, [tarefa?.id, tarefa?.estado]);

  const alternar = (ger, nome) => setSel((s) => {
    const atual = s[ger] || [];
    return { ...s, [ger]: atual.includes(nome) ? atual.filter((x) => x !== nome) : [...atual, nome] };
  });

  const instalar = async (ger, pacotes) => {
    if (!pacotes?.length) return;
    avisoRef.current = avisar({
      tipo: 'instalacao', titulo: `Instalando com ${d.gerenciadores[ger]?.rotulo || ger}`,
      texto: pacotes.join(', '), progresso: 0,
    });
    try {
      const r = await api('/api/instalar', { method: 'POST', body: JSON.stringify({ gerenciador: ger, pacotes }) });
      setTarefa(r.tarefa);
      setSel((s) => ({ ...s, [ger]: [] }));
    } catch (e) {
      atualizar(avisoRef.current, { tipo: 'erro', titulo: 'Não consegui iniciar', texto: e.detalhe, progresso: undefined, duracao: 9000 });
      avisoRef.current = null;
    }
  };

  if (!d) return <><Cabecalho titulo="Instalar" sub="Bibliotecas, ferramentas e runtimes." /><Carregando texto="Vendo o que já está instalado..." /></>;

  const totalSel = Object.values(sel).reduce((s, v) => s + v.length, 0);
  const filtro = (i) => !busca || i.nome.toLowerCase().includes(busca.toLowerCase()) || i.desc.toLowerCase().includes(busca.toLowerCase());

  return (
    <div className="fade">
      <Cabecalho
        titulo="Instalar"
        sub="Bibliotecas de linha de comando, runtimes, containers e pacotes globais de Node e Python. O nome vai como argumento separado, nunca concatenado num shell."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reler</button>}
      />

      {so && (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="stat">
              <div className="stat-k">Sistema</div>
              <div className="stat-v" style={{ fontSize: 17 }}>{so.so.nome} {so.so.versao}</div>
              <div className="stat-s">{so.so.apelido ? `${so.so.apelido} · ` : ''}build {so.so.build}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Arquitetura</div>
              <div className="stat-v" style={{ fontSize: 17 }}>{so.hardware.chip || so.so.arch}</div>
              <div className="stat-s">{so.so.appleSilicon ? 'Apple Silicon (arm64)' : 'Intel (x86_64)'}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Máquina</div>
              <div className="stat-v" style={{ fontSize: 17 }}>{so.hardware.modelo || '--'}</div>
              <div className="stat-s">{so.hardware.nucleos} · {so.hardware.memoria}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Espaço livre</div>
              <div className="stat-v">{so.disco.livre}</div>
              <div className="stat-s">de {so.disco.total} · {so.disco.uso} ocupado</div>
            </div>
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><Laptop size={15} /> Compatibilidade detectada</span></div>
            <table>
              <tbody>
                <tr>
                  <td className="muted">Prefixo do Homebrew</td>
                  <td className="num">{so.recomendacoes.homebrewPrefix}</td>
                </tr>
                <tr>
                  <td className="muted">Rosetta 2 (apps Intel)</td>
                  <td className="num">{so.so.rosetta ? <span className="ok">instalada</span> : <span className="warn">ausente</span>}</td>
                </tr>
                <tr>
                  <td className="muted">Kernel</td>
                  <td className="path">{so.so.kernel}</td>
                </tr>
                <tr>
                  <td className="muted">Atualizações do macOS</td>
                  <td className="num">
                    {so.so.atualizacoesPendentes.length
                      ? <span className="warn">{so.so.atualizacoesPendentes.length} pendente(s)</span>
                      : <span className="ok">em dia</span>}
                  </td>
                </tr>
              </tbody>
            </table>
            {so.recomendacoes.avisoRosetta && (
              <div className="note" style={{ marginTop: 12 }}>
                <TriangleAlert size={13} style={{ verticalAlign: -2 }} /> Sem Rosetta 2, apps compilados
                só para Intel não abrem. Instale com <code className="inline">softwareupdate --install-rosetta</code>.
              </div>
            )}
            {so.so.atualizacoesPendentes.length > 0 && (
              <div className="note perigo" style={{ marginTop: 12 }}>
                <ArrowUpCircle size={13} style={{ verticalAlign: -2 }} /> <strong>Atualizações pendentes:</strong>
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {so.so.atualizacoesPendentes.map((a) => <li key={a} className="mini">{a}</li>)}
                </ul>
                <div className="mini dim" style={{ marginTop: 6 }}>
                  <code className="inline">softwareupdate --install --all</code>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Boxes size={15} /> Gerenciadores disponíveis</span>
          <div style={{ width: 220, maxWidth: '100%' }}>
            <input type="text" placeholder="filtrar pacotes" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
        </div>
        <div className="row">
          {Object.entries(d.gerenciadores).map(([k, g]) => (
            <span key={k} className={`tag ${g.bin ? 'baixo' : ''}`}>
              {g.bin ? <CircleCheck size={10} /> : <CircleX size={10} />} {g.rotulo}
            </span>
          ))}
        </div>
      </div>

      {tarefa && <Andamento t={tarefa} aoFechar={() => setTarefa(null)} />}

      {d.catalogo.map((g) => {
        const itens = g.itens.filter(filtro);
        if (!itens.length) return null;
        return (
          <div className="card" key={g.grupo}>
            <div className="card-h">
              <span className="card-t"><PackagePlus size={15} /> {g.grupo}</span>
              <span className="mini dim">{itens.filter((i) => i.instalado).length} de {itens.length} já instalados</span>
            </div>
            <div className="limpeza-grade">
              {itens.map((i) => {
                const marcado = (sel[i.ger] || []).includes(i.nome);
                const semGer = !d.gerenciadores[i.ger]?.bin;
                return (
                  <button key={i.nome + i.ger}
                    className={`limpeza-cartao${marcado ? ' marcado' : ''}`}
                    disabled={i.instalado || semGer}
                    style={i.instalado ? { opacity: .55, cursor: 'default' } : semGer ? { opacity: .4, cursor: 'not-allowed' } : undefined}
                    onClick={() => alternar(i.ger, i.nome)}>
                    <span className="spread">
                      <span className="name" style={{ fontSize: 13 }}>{i.nome}</span>
                      {i.instalado ? <Check size={13} className="ok" /> : marcado ? <Check size={13} style={{ color: 'var(--accent)' }} /> : null}
                    </span>
                    <span className="mini dim" style={{ marginTop: 5, display: 'block' }}>{i.desc}</span>
                    <span className="row" style={{ marginTop: 8, gap: 5 }}>
                      <span className="tag">{d.gerenciadores[i.ger]?.rotulo || i.ger}</span>
                      {i.instalado && <span className="tag baixo">instalado</span>}
                      {semGer && <span className="tag alto">gerenciador ausente</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}

      {totalSel > 0 && (
        <div className="barra-fixa">
          <span className="mini"><strong>{totalSel}</strong> pacote(s) selecionado(s)</span>
          <div className="row">
            <button className="btn sm ghost" onClick={() => setSel({})}>Limpar</button>
            {Object.entries(sel).filter(([, v]) => v.length).map(([ger, v]) => (
              <button key={ger} className="btn primary sm" onClick={() => instalar(ger, v)} disabled={tarefa?.estado === 'rodando'}>
                <Download size={13} /> Instalar {v.length} com {d.gerenciadores[ger]?.rotulo || ger}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-h"><span className="card-t"><Terminal size={15} /> Instalar algo fora do catálogo</span></div>
        <div className="row" style={{ flexWrap: 'nowrap' }}>
          <select value={gerManual} onChange={(e) => setGerManual(e.target.value)} style={{ width: 170 }}>
            {Object.entries(d.gerenciadores).filter(([, g]) => g.bin).map(([k, g]) => (
              <option key={k} value={k}>{g.rotulo}</option>
            ))}
          </select>
          <input type="text" placeholder="nome do pacote" value={manual}
            onChange={(e) => setManual(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && manual.trim()) { instalar(gerManual, [manual.trim()]); setManual(''); } }} />
          <button className="btn primary" disabled={!manual.trim()} onClick={() => { instalar(gerManual, [manual.trim()]); setManual(''); }}>
            <Download size={14} /> Instalar
          </button>
        </div>
        <div className="mini dim" style={{ marginTop: 10 }}>
          Nomes passam por validação: só letras, números e <code className="inline">. @ / + - _</code>. Nada de espaço,
          aspas ou ponto e vírgula, então não há como injetar comando.
        </div>
      </div>
    </div>
  );
}

function Andamento({ t, aoFechar }) {
  const fim = ['concluida', 'falhou'].includes(t.estado);
  const cor = t.estado === 'falhou' ? 'var(--danger)' : t.estado === 'concluida' ? 'var(--ok)' : 'var(--accent)';
  return (
    <div className="card" style={{ borderColor: cor + '55' }}>
      <div className="card-h">
        <span className="card-t">
          {!fim && <span className="spin" />} {t.rotulo} · {t.estado}
        </span>
        {fim && <button className="btn sm" onClick={aoFechar}>Fechar</button>}
      </div>
      <div className="row" style={{ marginBottom: 10 }}>
        {t.pacotes?.map((p) => <span key={p} className="tag accent">{p}</span>)}
      </div>
      {!fim && <div className="bar wide indeterminada"><i /></div>}
      {t.linhas?.length > 0 && (
        <pre className="code" style={{ marginTop: 12, maxHeight: 220, fontSize: 11 }}>{t.linhas.slice(-18).join('\n')}</pre>
      )}
    </div>
  );
}
