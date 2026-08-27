'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  HardDrive, MemoryStick, Clock, BatteryMedium, RefreshCw, Cpu,
  Radio, ArrowDownUp, Layers, CircleStop, Gauge, Thermometer, ChevronRight,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Carregando, Cabecalho } from '@/components/ui';
import Encerrar from '@/components/Encerrar';

const AGORA = { hour: '2-digit', minute: '2-digit', second: '2-digit' };

export default function Visao() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [hist, setHist] = useState([]);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [atualizado, setAtualizado] = useState(null);

  const carregar = () => {
    setCarregando(true);
    api('/api/overview').then((j) => {
      setD(j);
      setAtualizado(new Date());
      setHist((h) => [...h, {
        cpu: j.cpuDetalhe ? 100 - j.cpuDetalhe.idle : 0,
        mem: (j.memory.ativa + j.memory.wired + j.memory.comprimida) / j.totalMem * 100,
      }].slice(-40));
    }).finally(() => setCarregando(false));
  };
  useEffect(() => { carregar(); const t = setInterval(carregar, 5000); return () => clearInterval(t); }, []);

  if (!d) return <><Cabecalho titulo="Visao geral" sub="Estado do MacBook agora." /><Carregando /></>;

  const usoDisco = d.disk.usedBytes / (d.disk.usedBytes + d.disk.availBytes || 1);
  const m = d.memory;
  const memUsada = m.ativa + m.wired + m.comprimida;
  const cpuUso = d.cpuDetalhe ? 100 - d.cpuDetalhe.idle : d.loadavg[0] / d.cpus * 100;
  const pressao = (m.comprimida + (d.swap?.usado || 0)) / d.totalMem;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Visao geral"
        sub={`${d.host} · macOS ${d.macos} (${d.build}) · ${d.cpuModel} · ${d.cpus} nucleos · usuario ${d.usuario}`}
        acao={
          <div className="row">
            <span className="mini dim">{atualizado && `atualizado ${atualizado.toLocaleTimeString('pt-BR', AGORA)}`}</span>
            <button className="btn" onClick={carregar} disabled={carregando}>
              {carregando ? <span className="spin" /> : <RefreshCw size={14} />} Atualizar
            </button>
          </div>
        }
      />

      {/* ---- quatro numeros principais ---- */}
      <div className="grid g4">
        <Painel
          icone={Cpu} rotulo="CPU"
          valor={`${cpuUso.toFixed(0)}%`}
          sub={d.cpuDetalhe ? `${d.cpuDetalhe.user.toFixed(0)}% seu · ${d.cpuDetalhe.sys.toFixed(0)}% sistema` : `load ${d.loadavg[0].toFixed(2)}`}
          frac={cpuUso / 100} serie={hist.map((h) => h.cpu)}
        />
        <Painel
          icone={MemoryStick} rotulo="Memoria"
          valor={bytes(memUsada)}
          sub={`de ${bytes(d.totalMem)} · ${((memUsada / d.totalMem) * 100).toFixed(0)}%`}
          frac={memUsada / d.totalMem} serie={hist.map((h) => h.mem)}
        />
        <Painel
          icone={HardDrive} rotulo="Disco"
          valor={d.disk.capacity}
          sub={`${bytes(d.disk.availBytes)} livres de ${bytes(d.disk.usedBytes + d.disk.availBytes)}`}
          frac={usoDisco}
          cor={usoDisco > 0.9 ? 'var(--danger)' : usoDisco > 0.75 ? 'var(--warn)' : 'var(--accent)'}
        />
        <Painel
          icone={Gauge} rotulo="Pressao de memoria"
          valor={pressao > 0.2 ? 'Alta' : pressao > 0.08 ? 'Media' : 'Baixa'}
          sub={`${bytes(m.comprimida)} comprimida${d.swap?.usado ? ` · ${bytes(d.swap.usado)} em swap` : ' · sem swap'}`}
          frac={Math.min(1, pressao * 4)}
          cor={pressao > 0.2 ? 'var(--danger)' : pressao > 0.08 ? 'var(--warn)' : 'var(--ok)'}
        />
      </div>

      {/* ---- atalhos de acao ---- */}
      <div className="card">
        <div className="card-h"><span className="card-t"><Layers size={15} /> Ir direto para</span></div>
        <div className="row">
          <Atalho href="/portas" icone={Radio} titulo="Portas em escuta" valor={d.portasAbertas} />
          <Atalho href="/processos" icone={Cpu} titulo="Processos" valor={d.processes.length + '+'} />
          <Atalho href="/armazenamento" icone={HardDrive} titulo="Onde esta o espaco" valor={bytes(d.disk.usedBytes)} />
          <Atalho href="/limpeza" icone={RefreshCw} titulo="Limpeza" valor="varrer" />
        </div>
      </div>

      {/* ---- processos com acao ---- */}
      <div className="card">
        <div className="card-h">
          <span className="card-t"><Cpu size={15} /> Consumindo mais agora</span>
          <div className="row">
            {sel.length > 0 && (
              <button className="btn sm danger" onClick={() => setDialogo(true)}>
                <CircleStop size={13} /> Encerrar {sel.length}
              </button>
            )}
            <Link className="btn sm ghost" href="/processos">ver todos <ChevronRight size={13} /></Link>
          </div>
        </div>
        <div className="tw">
          <table>
            <thead><tr><th style={{ width: 30 }} /><th>Processo</th><th className="num">PID</th><th className="num">CPU</th><th style={{ width: 100 }} /><th className="num">Memoria</th></tr></thead>
            <tbody>
              {d.processes.map((p) => (
                <tr key={p.pid}>
                  <td>
                    <input type="checkbox" checked={sel.includes(Number(p.pid))}
                      onChange={() => setSel((s) => s.includes(Number(p.pid)) ? s.filter((x) => x !== Number(p.pid)) : [...s, Number(p.pid)])} />
                  </td>
                  <td className="name">{p.name}</td>
                  <td className="num dim">{p.pid}</td>
                  <td className="num">{p.cpu.toFixed(1)}%</td>
                  <td><Bar frac={p.cpu / 100} cor={p.cpu > 50 ? 'var(--warn)' : 'var(--accent)'} /></td>
                  <td className="num">{bytes(p.rss)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><span className="card-t"><MemoryStick size={15} /> Reparticao da memoria</span></div>
          <div className="seg">
            {[['Ativa', m.ativa, '#e08a4c'], ['Wired', m.wired, '#c9713a'], ['Comprimida', m.comprimida, '#8f5a33'],
              ['Inativa', m.inativa, '#3d434c'], ['Livre', m.livre, '#22262d']].map(([k, v, c]) => (
              <i key={k} style={{ width: `${(v / d.totalMem) * 100}%`, background: c }} title={`${k}: ${bytes(v)}`} />
            ))}
          </div>
          <table style={{ marginTop: 12 }}>
            <tbody>
              {[['Ativa', m.ativa, '#e08a4c'], ['Wired (nucleo)', m.wired, '#c9713a'], ['Comprimida', m.comprimida, '#8f5a33'],
                ['Inativa (reaproveitavel)', m.inativa, '#3d434c'], ['Livre', m.livre, '#22262d']].map(([k, v, c]) => (
                <tr key={k}>
                  <td><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: 2, background: c, marginRight: 8 }} />{k}</td>
                  <td className="num">{bytes(v)}</td>
                  <td className="num dim">{((v / d.totalMem) * 100).toFixed(1)}%</td>
                </tr>
              ))}
              {d.swap && d.swap.total > 0 && (
                <tr><td className="warn">Swap em disco</td><td className="num">{bytes(d.swap.usado)}</td><td className="num dim">de {bytes(d.swap.total)}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><HardDrive size={15} /> Volume de dados</span></div>
          <div className="seg" style={{ marginBottom: 12 }}>
            <i style={{ width: `${usoDisco * 100}%`, background: usoDisco > 0.9 ? 'var(--danger)' : 'var(--accent)' }} />
            <i style={{ width: `${(1 - usoDisco) * 100}%`, background: '#22262d' }} />
          </div>
          <table>
            <tbody>
              <tr><td className="muted">Capacidade</td><td className="num">{d.disk.size}</td></tr>
              <tr><td className="muted">Usado</td><td className="num">{d.disk.used}</td></tr>
              <tr><td className="muted">Disponivel</td><td className="num ok">{d.disk.avail}</td></tr>
              <tr><td className="muted">Snapshots do Time Machine</td><td className="num">{d.snapshots}</td></tr>
              {d.io && <tr><td className="muted">E/S desde o boot</td><td className="num">{d.io.lido} lidos · {d.io.escrito} escritos</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid g3">
        <div className="card">
          <div className="card-h"><span className="card-t"><Clock size={15} /> Sessao</span></div>
          <pre className="code" style={{ fontSize: 11.5 }}>{d.uptime}</pre>
          <div className="mini dim" style={{ marginTop: 8 }}>Node {d.node}</div>
        </div>
        <div className="card">
          <div className="card-h"><span className="card-t"><BatteryMedium size={15} /> Energia</span></div>
          <pre className="code" style={{ fontSize: 11.5 }}>{d.battery || 'sem dados'}</pre>
          {d.termico && d.termico !== '100' && (
            <div className="note perigo" style={{ marginTop: 10 }}>
              <Thermometer size={12} style={{ verticalAlign: -2 }} /> CPU limitada a {d.termico}% por calor.
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-h"><span className="card-t"><ArrowDownUp size={15} /> Rede</span></div>
          {d.trafego ? (
            <table>
              <tbody>
                <tr><td className="muted">Interface</td><td className="num">{d.trafego.interface}</td></tr>
                <tr><td className="muted">Recebido</td><td className="num">{bytes(d.trafego.entrada)}</td></tr>
                <tr><td className="muted">Enviado</td><td className="num">{bytes(d.trafego.saida)}</td></tr>
                <tr><td className="muted">Portas em escuta</td><td className="num">{d.portasAbertas}</td></tr>
              </tbody>
            </table>
          ) : <div className="empty">Sem interface ativa.</div>}
        </div>
      </div>

      <Encerrar pids={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); setTimeout(carregar, 600); }} />
    </div>
  );
}

function Painel({ icone: I, rotulo, valor, sub, frac, cor, serie }) {
  return (
    <div className="stat">
      <div className="spread" style={{ alignItems: 'flex-start' }}>
        <div>
          <div className="stat-k">{rotulo}</div>
          <div className="stat-v">{valor}</div>
        </div>
        <I size={15} style={{ color: 'var(--dim)', marginTop: 2 }} />
      </div>
      <div className="stat-s">{sub}</div>
      <div style={{ marginTop: 10 }}><Bar frac={frac} cor={cor} /></div>
      {serie && serie.length > 3 && <Faixa serie={serie} cor={cor} />}
    </div>
  );
}

/** Mini grafico do historico da sessao, desenhado em SVG puro. */
function Faixa({ serie, cor }) {
  const w = 100, h = 22;
  const max = Math.max(20, ...serie);
  const pts = serie.map((v, i) => `${(i / (serie.length - 1)) * w},${h - (v / max) * h}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: 22, marginTop: 8, display: 'block' }}>
      <polyline points={pts} fill="none" stroke={cor || 'var(--accent)'} strokeWidth="1.4" vectorEffect="non-scaling-stroke" opacity="0.75" />
    </svg>
  );
}

function Atalho({ href, icone: I, titulo, valor }) {
  return (
    <Link href={href} className="btn" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 2, padding: '10px 14px', minWidth: 150 }}>
      <span className="row" style={{ gap: 6 }}><I size={13} style={{ color: 'var(--accent)' }} /> <span className="mini dim">{titulo}</span></span>
      <span style={{ fontSize: 17, fontWeight: 600 }}>{valor}</span>
    </Link>
  );
}
