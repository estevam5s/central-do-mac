'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  BatteryMedium, RefreshCw, Zap, Thermometer, Activity, Lightbulb,
  TriangleAlert, CircleCheck, Info, ChevronRight, Gauge,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Cabecalho, Carregando } from '@/components/ui';

const PESO = {
  alto:  { cor: 'var(--danger)', tag: 'alto', icone: TriangleAlert, rotulo: 'Resolver' },
  medio: { cor: 'var(--warn)',   tag: 'medio', icone: Info, rotulo: 'Vale ajustar' },
  baixo: { cor: 'var(--muted)',  tag: '',      icone: Info, rotulo: 'Quando der' },
  bom:   { cor: 'var(--ok)',     tag: 'baixo', icone: CircleCheck, rotulo: 'Tudo certo' },
};

export default function Bateria() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);

  const carregar = () => {
    setCarregando(true);
    api('/api/bateria').then(setD).finally(() => setCarregando(false));
  };
  useEffect(() => { carregar(); const t = setInterval(carregar, 60000); return () => clearInterval(t); }, []);

  if (!d) return <><Cabecalho titulo="Bateria e desempenho" sub="Saúde real da bateria e o que está segurando a máquina." /><Carregando texto="Lendo o controlador da bateria..." /></>;

  const b = d.bateria;
  const s = d.sistema;
  const desgaste = b.capacidadeProjeto && b.capacidadeAtual ? 1 - b.capacidadeAtual / b.capacidadeProjeto : 0;
  const vida = b.ciclos !== null ? b.ciclos / 1000 : 0;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Bateria e desempenho"
        sub="Ciclos, capacidade real contra a de fábrica, e dicas geradas a partir do estado atual da sua máquina, não de uma lista pronta."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reler</button>}
      />

      <div className="grid g4">
        <div className="stat">
          <div className="spread" style={{ alignItems: 'flex-start' }}>
            <div><div className="stat-k">Carga</div><div className="stat-v">{b.percentual}%</div></div>
            <BatteryMedium size={15} style={{ color: 'var(--dim)', marginTop: 2 }} />
          </div>
          <div className="stat-s">{b.carregando ? 'carregando' : b.naTomada ? 'na tomada' : 'na bateria'}</div>
          <div style={{ marginTop: 10 }}>
            <Bar frac={b.percentual / 100} cor={b.percentual < 20 ? 'var(--danger)' : b.percentual < 40 ? 'var(--warn)' : 'var(--ok)'} />
          </div>
        </div>

        <div className="stat">
          <div className="spread" style={{ alignItems: 'flex-start' }}>
            <div><div className="stat-k">Saúde</div><div className="stat-v" style={{ color: b.saude >= 90 ? 'var(--ok)' : b.saude >= 80 ? 'var(--warn)' : 'var(--danger)' }}>{b.saude}%</div></div>
            <Gauge size={15} style={{ color: 'var(--dim)', marginTop: 2 }} />
          </div>
          <div className="stat-s">{b.capacidadeAtual} de {b.capacidadeProjeto} mAh</div>
          <div style={{ marginTop: 10 }}><Bar frac={(b.saude || 0) / 100} cor={b.saude >= 80 ? 'var(--ok)' : 'var(--danger)'} /></div>
        </div>

        <div className="stat">
          <div className="spread" style={{ alignItems: 'flex-start' }}>
            <div><div className="stat-k">Ciclos</div><div className="stat-v">{b.ciclos}</div></div>
            <Activity size={15} style={{ color: 'var(--dim)', marginTop: 2 }} />
          </div>
          <div className="stat-s">{b.ciclosRestantes} até os 1000 de projeto</div>
          <div style={{ marginTop: 10 }}><Bar frac={vida} cor={vida > 0.8 ? 'var(--danger)' : vida > 0.6 ? 'var(--warn)' : 'var(--accent)'} /></div>
        </div>

        <div className="stat">
          <div className="spread" style={{ alignItems: 'flex-start' }}>
            <div><div className="stat-k">Temperatura</div><div className="stat-v">{b.temperatura?.toFixed(1)}°</div></div>
            <Thermometer size={15} style={{ color: 'var(--dim)', marginTop: 2 }} />
          </div>
          <div className="stat-s">{b.temperatura > 35 ? 'quente, acelera o desgaste' : 'faixa saudável'}</div>
          <div style={{ marginTop: 10 }}><Bar frac={Math.min(1, (b.temperatura || 0) / 45)} cor={b.temperatura > 35 ? 'var(--warn)' : 'var(--ok)'} /></div>
        </div>
      </div>

      {/* ---- dicas ---- */}
      <div className="card">
        <div className="card-h">
          <span className="card-t"><Lightbulb size={15} /> O que melhoraria agora</span>
          <span className="mini dim">{d.dicas.filter((x) => x.peso !== 'bom').length} pontos de atenção</span>
        </div>
        <div className="grid" style={{ gap: 10 }}>
          {d.dicas.map((x, i) => {
            const p = PESO[x.peso] || PESO.baixo;
            const I = p.icone;
            return (
              <div key={i} style={{
                border: '1px solid var(--line)', borderLeft: `2px solid ${p.cor}`,
                borderRadius: 8, padding: '12px 14px', background: 'var(--panel-2)',
              }}>
                <div className="row" style={{ gap: 9, alignItems: 'flex-start', flexWrap: 'nowrap' }}>
                  <I size={15} style={{ color: p.cor, marginTop: 2, flex: '0 0 15px' }} />
                  <div style={{ minWidth: 0 }}>
                    <div className="spread" style={{ gap: 8 }}>
                      <span className="name">{x.titulo}</span>
                      <span className="tag" style={{ color: p.cor, borderColor: p.cor + '55' }}>{p.rotulo}</span>
                    </div>
                    <div className="mini muted" style={{ marginTop: 4 }}>{x.texto}</div>
                    {x.acao && <div className="mini" style={{ marginTop: 6, color: 'var(--accent)' }}>→ {x.acao}</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><span className="card-t"><Zap size={15} /> Detalhes do controlador</span></div>
          <table>
            <tbody>
              <tr><td className="muted">Condição (macOS)</td><td className="num">{b.condicao || '--'}</td></tr>
              <tr><td className="muted">Capacidade de projeto</td><td className="num">{b.capacidadeProjeto} mAh</td></tr>
              <tr><td className="muted">Capacidade nominal</td><td className="num">{b.capacidadeNominal} mAh</td></tr>
              <tr><td className="muted">Capacidade medida</td><td className="num">{b.capacidadeAtual} mAh</td></tr>
              <tr><td className="muted">Desgaste acumulado</td><td className="num">{(desgaste * 100).toFixed(1)}%</td></tr>
              <tr><td className="muted">Voltagem</td><td className="num">{b.voltagem?.toFixed(2)} V</td></tr>
              <tr><td className="muted">Ciclos</td><td className="num">{b.ciclos}</td></tr>
            </tbody>
          </table>
          {b.resumo && <pre className="code" style={{ marginTop: 12, fontSize: 11 }}>{b.resumo}</pre>}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><Activity size={15} /> O que pesa no desempenho</span></div>
          <table>
            <tbody>
              <tr>
                <td className="muted">Pressão de memória</td>
                <td className="num" style={{ color: s.pressaoMemoria > 0.25 ? 'var(--danger)' : s.pressaoMemoria > 0.1 ? 'var(--warn)' : 'var(--ok)' }}>
                  {(s.pressaoMemoria * 100).toFixed(0)}%
                </td>
              </tr>
              <tr><td className="muted">Memória comprimida</td><td className="num">{bytes(s.memoriaComprimida)}</td></tr>
              <tr><td className="muted">Swap em disco</td><td className="num">{bytes(s.swapUsado)}</td></tr>
              <tr>
                <td className="muted">Disco em uso</td>
                <td className="num" style={{ color: s.discoUso > 0.9 ? 'var(--danger)' : s.discoUso > 0.8 ? 'var(--warn)' : 'var(--ok)' }}>
                  {(s.discoUso * 100).toFixed(0)}%
                </td>
              </tr>
              <tr><td className="muted">Limite térmico da CPU</td><td className="num">{s.termico ? `${s.termico}%` : 'sem limite'}</td></tr>
              <tr><td className="muted">Programas no login</td><td className="num">{s.loginItems}</td></tr>
              <tr><td className="muted">Ligado há</td><td className="num">{Math.floor(s.uptimeSeg / 86400)}d {Math.floor((s.uptimeSeg % 86400) / 3600)}h</td></tr>
            </tbody>
          </table>
          <div className="row" style={{ marginTop: 12 }}>
            <Link className="btn sm" href="/processos">Processos <ChevronRight size={12} /></Link>
            <Link className="btn sm" href="/limpeza">Limpeza <ChevronRight size={12} /></Link>
            <Link className="btn sm" href="/inicializacao">Inicialização <ChevronRight size={12} /></Link>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-h"><span className="card-t"><Lightbulb size={15} /> Como a bateria envelhece</span></div>
        <div className="grid g3">
          {[
            ['Ciclos, não dias', 'Um ciclo e 100% de carga consumida, somando parciais. Dois dias usando 50% contam como um ciclo. MacBooks recentes são projetados para 1000 ciclos mantendo 80%.'],
            ['Calor e o vilão', 'Acima de 35 graus a degradação química acelera. Base de cama ou sofa bloqueia a dissipação. Jogos e compilações longas esquentam mais que qualquer coisa.'],
            ['Extremos desgastam', 'Ficar em 100% na tomada o dia inteiro, ou descarregar até 0 com frequência, castiga mais que uso normal. O carregamento otimizado do macOS existe para isso.'],
          ].map(([t, x]) => (
            <div key={t} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '12px 14px', background: 'var(--panel-2)' }}>
              <div className="name" style={{ marginBottom: 4 }}>{t}</div>
              <div className="mini muted">{x}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
