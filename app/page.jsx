'use client';
import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import {
  HardDrive, MemoryStick, Clock, BatteryMedium, RefreshCw, Cpu,
  Radio, ArrowDownUp, Layers, CircleStop, Gauge, Thermometer, ChevronRight,
  Sparkles, Package, Files, Rocket, Info, FolderTree, ScrollText, Activity,
  HeartPulse, Server, PackagePlus, TriangleAlert, CircleCheck,
  Network, Wifi, Boxes, Flame, Timer,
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
  const [extra, setExtra] = useState(null);

  const carregar = () => {
    setCarregando(true);
    api('/api/overview').then((j) => {
      setD(j);
      setAtualizado(new Date());
      setHist((h) => {
        const ant = h[h.length - 1];
        const agora = Date.now();
        const dt = ant ? (agora - ant.quando) / 1000 : 0;
        return [...h, {
          quando: agora,
          cpu: j.cpuDetalhe ? 100 - j.cpuDetalhe.idle : 0,
          mem: (j.memory.ativa + j.memory.wired + j.memory.comprimida) / j.totalMem * 100,
          entrada: j.trafego?.entrada || 0,
          saida: j.trafego?.saida || 0,
          taxaEntrada: ant && dt > 0 ? Math.max(0, ((j.trafego?.entrada || 0) - ant.entrada) / dt) : 0,
          taxaSaida: ant && dt > 0 ? Math.max(0, ((j.trafego?.saida || 0) - ant.saida) / dt) : 0,
        }].slice(-60);
      });
    }).finally(() => setCarregando(false));
  };
  useEffect(() => { carregar(); const t = setInterval(carregar, 5000); return () => clearInterval(t); }, []);

  // numeros dos atalhos: mais lentos, buscados uma vez e em paralelo
  useEffect(() => {
    (async () => {
      const pega = (r) => r.status === 'fulfilled' ? r.value : null;
      const [portas, proc, bat, apps, init, ativ, hist, limp, vps] = await Promise.allSettled([
        api('/api/ports'), api('/api/proclist'), api('/api/bateria'), api('/api/apps'),
        api('/api/inicializacao'), api('/api/activity?horas=24'), api('/api/audit'),
        api('/api/scan?tipo=fixos'), api('/api/vps'),
      ]);
      const a = pega(apps), i = pega(init), v = pega(ativ), h = pega(hist), l = pega(limp), b = pega(bat);
      setExtra({
        portas: pega(portas), proc: pega(proc),
        bat: b?.bateria, dicas: b?.dicas?.filter((x) => x.peso !== 'bom').length || 0,
        apps: a ? { n: a.apps.length, total: a.total } : null,
        init: i?.naoApple, conexoes: v?.conexoes?.length,
        eventos: h?.entradas?.length,
        limpeza: l?.itens?.reduce((s2, x) => s2 + x.size, 0),
        dicasLista: b?.dicas || [],
        vps: (() => { const v = pega(vps); return v?.pronto ? { pronto: true, livre: v.remoto?.disco?.livre || 0, backups: v.backups?.length ?? 0 } : { pronto: false }; })(),
      });
    })();
  }, []);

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

      {/* ---- saude do Mac ---- */}
      <Saude d={d} extra={extra} />

      {/* ---- atalhos de acao ---- */}
      <div className="card">
        <div className="card-h">
          <span className="card-t"><Layers size={15} /> Ir direto para</span>
          <span className="mini dim">valores ao vivo</span>
        </div>
        <div className="atalhos">
          <Atalho href="/portas" icone={Radio} titulo="Portas em escuta" valor={d.portasAbertas}
            nota={extra?.portas ? `${extra.portas.expostas} expostas na rede` : 'quem ouve em cada porta'} />
          <Atalho href="/processos" icone={Cpu} titulo="Processos" valor={extra?.proc?.total ?? '--'}
            nota={extra?.proc ? `${extra.proc.meus} seus` : 'encerrar com seguranca'} />
          <Atalho href="/armazenamento" icone={HardDrive} titulo="Espaco usado" valor={bytes(d.disk.usedBytes)}
            nota={`${bytes(d.disk.availBytes)} livres`} />
          <Atalho href="/limpeza" icone={Sparkles} titulo="Limpeza" valor={extra?.limpeza ? bytes(extra.limpeza) : 'varrer'}
            nota="caches regeneraveis" />
          <Atalho href="/bateria" icone={BatteryIcon} titulo="Bateria" valor={extra?.bat ? `${extra.bat.saude}%` : '--'}
            nota={extra?.bat ? `${extra.bat.ciclos} ciclos` : 'saude e ciclos'}
            alerta={extra?.dicas > 0 ? `${extra.dicas} dica${extra.dicas > 1 ? 's' : ''}` : null} />
          <Atalho href="/programas" icone={Package} titulo="Programas" valor={extra?.apps?.n ?? '--'}
            nota={extra?.apps ? bytes(extra.apps.total) : 'desinstalar por completo'} />
          <Atalho href="/inicializacao" icone={Rocket} titulo="Inicializacao" valor={extra?.init ?? '--'}
            nota="agentes de terceiros" />
          <Atalho href="/grandes" icone={Files} titulo="Maiores arquivos" valor="caçar"
            nota="inclusive ocultos" />
          <Atalho href="/explorador" icone={FolderTree} titulo="Explorador" valor="navegar"
            nota="apagar com simulacao" />
          <Atalho href="/atividade" icone={Activity} titulo="Atividade" valor={extra?.conexoes ?? '--'}
            nota="conexoes de saida" />
          <Atalho href="/sistema" icone={Info} titulo="Sistema" valor="tudo"
            nota="25 categorias de hardware" />
          <Atalho href="/historico" icone={ScrollText} titulo="Historico" valor={extra?.eventos ?? '--'}
            nota="tudo que o painel fez" />
          <Atalho href="/backup" icone={Server} titulo="Backup na VPS" valor={extra?.vps?.pronto ? bytes(extra.vps.livre) : 'configurar'}
            nota={extra?.vps?.pronto ? `${extra.vps.backups} backups la` : 'enviar para o servidor'} />
          <Atalho href="/posinstall" icone={PackagePlus} titulo="Pos-instalacao" valor="gerar"
            nota="reconstruir num Mac novo" />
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
          <Rosca
            centro={`${((memUsada / d.totalMem) * 100).toFixed(0)}%`} sub="em uso"
            fatias={[
              { nome: 'Ativa', valor: m.ativa, cor: '#e08a4c', rotulo: bytes(m.ativa) },
              { nome: 'Wired (nucleo)', valor: m.wired, cor: '#c9713a', rotulo: bytes(m.wired) },
              { nome: 'Comprimida', valor: m.comprimida, cor: '#8f5a33', rotulo: bytes(m.comprimida) },
              { nome: 'Inativa', valor: m.inativa, cor: '#3d434c', rotulo: bytes(m.inativa) },
              { nome: 'Livre', valor: m.livre, cor: '#22262d', rotulo: bytes(m.livre) },
            ]}
          />
          {d.swap?.total > 0 && (
            <div className="note" style={{ marginTop: 12 }}>
              <strong>{bytes(d.swap.usado)}</strong> em swap de {bytes(d.swap.total)}. Swap e disco fazendo papel de RAM.
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><HardDrive size={15} /> Volume de dados</span></div>
          <Rosca
            centro={d.disk.capacity} sub="ocupado"
            fatias={[
              { nome: 'Usado', valor: d.disk.usedBytes, cor: usoDisco > 0.9 ? '#e0565b' : usoDisco > 0.75 ? '#d9a441' : '#e08a4c', rotulo: d.disk.used },
              { nome: 'Livre', valor: d.disk.availBytes, cor: '#2a2f36', rotulo: d.disk.avail },
            ]}
          />
          <table style={{ marginTop: 12 }}>
            <tbody>
              <tr><td className="muted">Capacidade</td><td className="num">{d.disk.size}</td></tr>
              <tr><td className="muted">Snapshots do Time Machine</td><td className="num">{d.snapshots}</td></tr>
              {d.io && <tr><td className="muted">E/S desde o boot</td><td className="num">{d.io.lido} lidos · {d.io.escrito} escritos</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      {/* ---- rede ao vivo e nucleos ---- */}
      <div className="grid g2">
        <div className="card">
          <div className="card-h">
            <span className="card-t"><Network size={15} /> Trafego de rede ao vivo</span>
            <span className="mini dim">
              ↓ {bytes(hist[hist.length - 1]?.taxaEntrada || 0)}/s · ↑ {bytes(hist[hist.length - 1]?.taxaSaida || 0)}/s
            </span>
          </div>
          <Espelho
            baixo={hist.map((h) => h.taxaEntrada || 0)}
            cima={hist.map((h) => h.taxaSaida || 0)}
          />
          <div className="row" style={{ marginTop: 10, gap: 22 }}>
            <span className="mini"><span className="rosca-cor" style={{ background: '#e08a4c', display: 'inline-block', marginRight: 6 }} />recebido · {bytes(d.trafego?.entrada || 0)} desde o boot</span>
            <span className="mini"><span className="rosca-cor" style={{ background: '#5b8fb9', display: 'inline-block', marginRight: 6 }} />enviado · {bytes(d.trafego?.saida || 0)}</span>
          </div>
        </div>

        <div className="card">
          <div className="card-h">
            <span className="card-t"><Boxes size={15} /> Carga por nucleo</span>
            <span className="mini dim">{d.cpus} nucleos · {d.cpuModel}</span>
          </div>
          <Nucleos total={d.cpus} carga={cpuUso} load={d.loadavg} />
          <div className="row" style={{ marginTop: 12, gap: 20 }}>
            <span className="mini dim">1 min <strong className="ok">{d.loadavg[0].toFixed(2)}</strong></span>
            <span className="mini dim">5 min <strong>{d.loadavg[1].toFixed(2)}</strong></span>
            <span className="mini dim">15 min <strong>{d.loadavg[2].toFixed(2)}</strong></span>
            {d.termico && Number(d.termico) < 100 && (
              <span className="tag alto"><Flame size={10} /> limitada a {d.termico}%</span>
            )}
          </div>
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

/**
 * Nota de saude combinando disco, memoria, bateria, termico e carga.
 * Cada eixo tira pontos conforme sai da faixa saudavel.
 */
function Saude({ d, extra }) {
  const m = d.memory;
  const memUsada = m.ativa + m.wired + m.comprimida;
  const usoDisco = d.disk.usedBytes / (d.disk.usedBytes + d.disk.availBytes || 1);
  const pressao = (m.comprimida + (d.swap?.usado || 0)) / d.totalMem;
  const cpuUso = d.cpuDetalhe ? 100 - d.cpuDetalhe.idle : 0;
  const bat = extra?.bat;

  const eixos = [
    { nome: 'Disco', valor: usoDisco, ideal: 0.7, limite: 0.92, texto: `${(usoDisco * 100).toFixed(0)}% ocupado`, rota: '/limpeza' },
    { nome: 'Memoria', valor: pressao, ideal: 0.08, limite: 0.30, texto: `pressao ${(pressao * 100).toFixed(0)}%`, rota: '/processos' },
    { nome: 'CPU', valor: cpuUso / 100, ideal: 0.35, limite: 0.90, texto: `${cpuUso.toFixed(0)}% em uso`, rota: '/processos' },
    { nome: 'Bateria', valor: bat ? 1 - (bat.saude || 100) / 100 : 0, ideal: 0.10, limite: 0.25,
      texto: bat ? `saude ${bat.saude}% · ${bat.ciclos} ciclos` : 'lendo...', rota: '/bateria' },
    { nome: 'Termico', valor: d.termico ? 1 - Number(d.termico) / 100 : 0, ideal: 0, limite: 0.3,
      texto: d.termico && Number(d.termico) < 100 ? `limitada a ${d.termico}%` : 'sem limite', rota: '/processos' },
  ];

  const notas = eixos.map((e) => {
    if (e.valor <= e.ideal) return 100;
    if (e.valor >= e.limite) return 0;
    return Math.round(100 * (1 - (e.valor - e.ideal) / (e.limite - e.ideal)));
  });
  const nota = Math.round(notas.reduce((a, b) => a + b, 0) / notas.length);
  const cor = nota >= 85 ? 'var(--ok)' : nota >= 60 ? 'var(--warn)' : 'var(--danger)';
  const rotulo = nota >= 85 ? 'Saudavel' : nota >= 60 ? 'Aceitavel' : 'Precisa de atencao';
  const pendentes = (extra?.dicasLista || []).filter((x) => x.peso === 'alto' || x.peso === 'medio');

  return (
    <div className="card">
      <div className="card-h">
        <span className="card-t"><HeartPulse size={15} /> Saude do Mac</span>
        <Link className="btn sm ghost" href="/bateria">detalhes e dicas <ChevronRight size={13} /></Link>
      </div>
      <div className="saude">
        <div className="saude-nota">
          <svg viewBox="0 0 120 120" style={{ width: 108, height: 108 }}>
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--panel-3)" strokeWidth="10" />
            <circle cx="60" cy="60" r="50" fill="none" stroke={cor} strokeWidth="10" strokeLinecap="round"
              strokeDasharray={`${(nota / 100) * 314} 314`} transform="rotate(-90 60 60)"
              style={{ transition: 'stroke-dasharray .6s cubic-bezier(.4,0,.2,1), stroke .3s' }} />
            <text x="60" y="58" textAnchor="middle" fill="var(--ink)" style={{ fontSize: 30, fontWeight: 600 }}>{nota}</text>
            <text x="60" y="76" textAnchor="middle" fill="var(--dim)" style={{ fontSize: 11 }}>de 100</text>
          </svg>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: cor }}>{rotulo}</div>
            <div className="mini dim" style={{ marginTop: 2 }}>
              {pendentes.length ? `${pendentes.length} ponto${pendentes.length > 1 ? 's' : ''} de atencao` : 'nenhum alerta ativo'}
            </div>
          </div>
        </div>

        <div className="saude-eixos">
          {eixos.map((e, i) => (
            <Link key={e.nome} href={e.rota} className="saude-eixo">
              <div className="spread">
                <span className="mini" style={{ fontWeight: 500 }}>{e.nome}</span>
                <span className="mini" style={{ color: notas[i] >= 85 ? 'var(--ok)' : notas[i] >= 60 ? 'var(--warn)' : 'var(--danger)' }}>
                  {notas[i]}
                </span>
              </div>
              <div className="bar" style={{ marginTop: 6 }}>
                <i style={{ width: `${notas[i]}%`, background: notas[i] >= 85 ? 'var(--ok)' : notas[i] >= 60 ? 'var(--warn)' : 'var(--danger)', transition: 'width .5s ease' }} />
              </div>
              <div className="mini dim" style={{ marginTop: 5 }}>{e.texto}</div>
            </Link>
          ))}
        </div>
      </div>

      {pendentes.length > 0 && (
        <div style={{ marginTop: 14, borderTop: '1px solid var(--line-soft)', paddingTop: 12 }}>
          {pendentes.slice(0, 3).map((x, i) => (
            <div key={i} className="row" style={{ gap: 8, alignItems: 'flex-start', marginBottom: 7, flexWrap: 'nowrap' }}>
              <TriangleAlert size={13} style={{ color: x.peso === 'alto' ? 'var(--danger)' : 'var(--warn)', marginTop: 2, flex: '0 0 13px' }} />
              <span className="mini"><strong>{x.titulo}</strong> <span className="dim">{x.texto}</span></span>
            </div>
          ))}
        </div>
      )}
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

/** Area preenchida com gradiente, curva suavizada e ponto vivo na ponta. */
function Faixa({ serie, cor }) {
  const w = 100, h = 28;
  const max = Math.max(20, ...serie);
  const id = useRef(`g${Math.random().toString(36).slice(2, 8)}`).current;
  const pts = serie.map((v, i) => [(i / (serie.length - 1)) * w, h - (v / max) * h]);

  // curva de Catmull-Rom convertida em bezier: linha suave, sem biblioteca
  let d = `M ${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += ` C ${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6}`
       + ` ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6}`
       + ` ${p2[0]},${p2[1]}`;
  }
  const fim = pts[pts.length - 1];
  const c = cor || 'var(--accent)';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: 30, marginTop: 8, display: 'block', overflow: 'visible' }}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c} stopOpacity="0.35" />
          <stop offset="100%" stopColor={c} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${d} L ${w},${h} L 0,${h} Z`} fill={`url(#${id})`} />
      <path d={d} fill="none" stroke={c} strokeWidth="1.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      <circle cx={fim[0]} cy={fim[1]} r="2" fill={c} vectorEffect="non-scaling-stroke">
        <animate attributeName="r" values="2;3.4;2" dur="2s" repeatCount="indefinite" />
      </circle>
    </svg>
  );
}

/** Duas areas espelhadas: recebido para baixo, enviado para cima. */
function Espelho({ baixo, cima }) {
  const w = 100, h = 34, meio = h / 2;
  const max = Math.max(1024, ...baixo, ...cima);
  const id = useRef(`e${Math.random().toString(36).slice(2, 8)}`).current;

  const caminho = (serie, cimaBaixo) => {
    if (serie.length < 2) return '';
    const pts = serie.map((v, i) => [
      (i / (serie.length - 1)) * w,
      cimaBaixo === 'cima' ? meio - (v / max) * (meio - 1) : meio + (v / max) * (meio - 1),
    ]);
    let dd = `M ${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      dd += ` C ${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6}`
         + ` ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return dd;
  };

  if (baixo.length < 2) return <div className="empty" style={{ padding: 20 }}>Coletando amostras...</div>;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ width: '100%', height: 96, display: 'block' }}>
      <defs>
        <linearGradient id={`${id}a`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#e08a4c" stopOpacity="0" />
          <stop offset="100%" stopColor="#e08a4c" stopOpacity="0.4" />
        </linearGradient>
        <linearGradient id={`${id}b`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5b8fb9" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#5b8fb9" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1="0" y1={meio} x2={w} y2={meio} stroke="var(--line)" strokeWidth="0.4" />
      <path d={`${caminho(baixo, 'baixo')} L ${w},${meio} L 0,${meio} Z`} fill={`url(#${id}a)`} />
      <path d={caminho(baixo, 'baixo')} fill="none" stroke="#e08a4c" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
      <path d={`${caminho(cima, 'cima')} L ${w},${meio} L 0,${meio} Z`} fill={`url(#${id}b)`} />
      <path d={caminho(cima, 'cima')} fill="none" stroke="#5b8fb9" strokeWidth="1.3" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** Blocos por nucleo, preenchidos conforme a carga media distribui. */
function Nucleos({ total, carga, load }) {
  const ocupados = (carga / 100) * total;
  return (
    <div className="nucleos">
      {Array.from({ length: total }, (_, i) => {
        const cheio = Math.max(0, Math.min(1, ocupados - i));
        return (
          <div key={i} className="nucleo" title={`nucleo ${i + 1}`}>
            <div className="nucleo-fundo">
              <i style={{
                height: `${cheio * 100}%`,
                background: cheio > 0.85 ? 'var(--danger)' : cheio > 0.5 ? 'var(--warn)' : 'var(--accent)',
                transition: 'height .55s cubic-bezier(.4,0,.2,1), background .3s',
              }} />
            </div>
            <span className="mini dim">{i + 1}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Rosca de proporcao com transicao suave. */
function Rosca({ fatias, centro, sub }) {
  const total = fatias.reduce((s, f) => s + f.valor, 0) || 1;
  let acumulado = 0;
  const R = 42, C = 2 * Math.PI * R;
  return (
    <div className="rosca">
      <svg viewBox="0 0 110 110" style={{ width: 128, height: 128 }}>
        <circle cx="55" cy="55" r={R} fill="none" stroke="var(--panel-3)" strokeWidth="13" />
        {fatias.map((f, i) => {
          const frac = f.valor / total;
          const dash = `${frac * C} ${C}`;
          const offset = -acumulado * C;
          acumulado += frac;
          return (
            <circle key={i} cx="55" cy="55" r={R} fill="none" stroke={f.cor} strokeWidth="13"
              strokeDasharray={dash} strokeDashoffset={offset} transform="rotate(-90 55 55)"
              style={{ transition: 'stroke-dasharray .7s cubic-bezier(.4,0,.2,1), stroke-dashoffset .7s cubic-bezier(.4,0,.2,1)' }}>
              <title>{f.nome}</title>
            </circle>
          );
        })}
        <text x="55" y="53" textAnchor="middle" fill="var(--ink)" style={{ fontSize: 17, fontWeight: 600 }}>{centro}</text>
        <text x="55" y="68" textAnchor="middle" fill="var(--dim)" style={{ fontSize: 8.5 }}>{sub}</text>
      </svg>
      <div className="rosca-legenda">
        {fatias.map((f, i) => (
          <div key={i} className="rosca-item">
            <span className="rosca-cor" style={{ background: f.cor }} />
            <span className="mini">{f.nome}</span>
            <span className="mini dim" style={{ marginLeft: 'auto' }}>{f.rotulo}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Atalho({ href, icone: I, titulo, valor, nota, alerta }) {
  return (
    <Link href={href} className="atalho">
      <span className="atalho-topo">
        <I size={14} className="atalho-icone" />
        <span className="mini dim">{titulo}</span>
        {alerta && <span className="tag medio" style={{ marginLeft: 'auto' }}>{alerta}</span>}
      </span>
      <span className="atalho-valor">{valor}</span>
      {nota && <span className="mini dim">{nota}</span>}
      <ChevronRight size={13} className="atalho-seta" />
    </Link>
  );
}

const BatteryIcon = (props) => <Gauge {...props} />;
