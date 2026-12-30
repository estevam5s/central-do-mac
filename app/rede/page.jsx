'use client';
import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Globe, Pause, Play, ShieldAlert } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Cabecalho, Carregando, Copiar } from '@/components/ui';
import Velocidade from '@/components/Velocidade';
import { Linha, Mais, Partes, Tile } from '@/components/Bento';

const CORES = ['var(--accent)', 'var(--lilas)', '#7fb8a4', '#c9b27a', 'var(--panel-3)'];

export default function Rede() {
  const [serie, setSerie] = useState([]);
  const [geral, setGeral] = useState(null);
  const [ativ, setAtiv] = useState(null);
  const [portas, setPortas] = useState(null);
  const [vivo, setVivo] = useState(true);
  const [busca, setBusca] = useState('');

  useEffect(() => {
    if (!vivo) return;
    let fim = false, t, ant = null;
    const ler = async () => {
      try {
        const d = await api('/api/overview');
        if (fim) return;
        const agora = Date.now(), e = d.trafego?.entrada || 0, s = d.trafego?.saida || 0;
        if (ant) { const dt = (agora - ant.t) / 1000; const baixa = Math.max(0, (e - ant.e) / dt), sobe = Math.max(0, (s - ant.s) / dt); setSerie((l) => [...l, { quando: agora, baixa, sobe }].slice(-100)); }
        ant = { t: agora, e, s }; setGeral(d);
      } catch { /* a proxima leitura tenta de novo */ }
      if (!fim) t = setTimeout(ler, 3000);
    };
    ler();
    return () => { fim = true; clearTimeout(t); };
  }, [vivo]);
  useEffect(() => {
    const ler = () => { api('/api/activity?horas=1').then(setAtiv).catch(() => setAtiv((v) => v || { conexoes: [] })); api('/api/ports').then(setPortas).catch(() => {}); };
    ler(); const t = setInterval(ler, 30000); return () => clearInterval(t);
  }, []);

  const conexoes = ativ?.conexoes || [];
  const porApp = useMemo(() => {
    const m = {}; for (const c of conexoes) m[c.processo] = (m[c.processo] || 0) + Math.max(1, c.portas?.length || 1);
    return Object.entries(m).sort((a, b) => b[1] - a[1]);
  }, [ativ]);
  const total = porApp.reduce((s, x) => s + x[1], 0);
  const fatias = [...porApp.slice(0, 4), ...(porApp.length > 4 ? [['Outros', porApp.slice(4).reduce((s, x) => s + x[1], 0)]] : [])].map(([nome, valor], i) => ({ nome, valor, cor: CORES[i] }));
  const expostas = (portas?.portas || []).filter((p) => !p.local && p.proto === 'TCP');
  const vistas = conexoes.filter((c) => `${c.processo} ${c.destino}`.toLowerCase().includes(busca.toLowerCase()));
  const u = serie[serie.length - 1];
  const pico = Math.max(0, ...serie.map((x) => x.baixa));

  return (
    <div className="fade">
      <Cabecalho titulo="Rede" sub="O que entra, o que sai, quem está falando e o que fica visível no Wi-Fi." acao={<button className="btn" onClick={() => setVivo(!vivo)}>{vivo ? <Pause size={14} /> : <Play size={14} />} {vivo ? 'Pausar' : 'Continuar'}</button>} />
      <div className="bento">
        <Linha titulo="Tráfego" serie={serie} a={{ k: 'baixa', nome: 'Recebendo', cor: 'var(--accent)', max: 10240 }} b={{ k: 'sobe', nome: 'Enviando', cor: 'var(--lilas)' }} fmt={(v) => `${bytes(v)}/s`} periodos={[[20, '1 min'], [60, '3 min'], [100, '5 min']]} />
        <Tile titulo="Recebido desde que ligou"><ArrowDown size={20} className="warn" /><strong className="tile-v">{bytes(geral?.trafego?.entrada)}</strong><p>agora {bytes(u?.baixa)}/s, pico de {bytes(pico)}/s</p></Tile>
        <Tile titulo="Enviado desde que ligou"><ArrowUp size={20} style={{ color: 'var(--lilas)' }} /><strong className="tile-v">{bytes(geral?.trafego?.saida)}</strong><p>agora {bytes(u?.sobe)}/s</p></Tile>
        <Partes titulo="Quem está conectado" total={`${total} conexões`} itens={fatias.length ? fatias : [{ nome: ativ ? 'Nenhuma agora' : 'Lendo', valor: 1, cor: 'var(--panel-3)' }]} fmt={(v) => `${v} conexões`} />
        <Tile titulo="Esta rede"><dl className="fatos"><div><dt>Wi-Fi</dt><dd>{ativ ? ativ.wifi || 'sem nome' : '...'}</dd></div><div><dt>Interface</dt><dd>{geral?.trafego?.interface || '...'}</dd></div><div><dt>DNS</dt><dd>{(ativ?.dnsServidores || []).slice(0, 2).join(' ') || '...'}</dd></div></dl></Tile>
        <Velocidade />
        <Tile className="t4" titulo="Visível para outros aparelhos do Wi-Fi" acao={<Mais href="/portas">Todas as portas</Mais>}>
          {!portas ? <Carregando texto="Lendo as portas..." /> : !expostas.length ? <div className="empty">Nenhuma porta aberta para a rede.</div> : (
            <div className="chips">{expostas.map((p) => <span key={`${p.pid}${p.porta}`} className="chip"><ShieldAlert size={14} /><b>{p.porta}</b>{p.comando}<small>{p.servico || p.usuario}</small></span>)}</div>
          )}
        </Tile>
        <Tile className="t4" titulo={`Conexões abertas, ${vistas.length}`} acao={<input type="text" aria-label="Filtrar" placeholder="processo ou destino" value={busca} onChange={(e) => setBusca(e.target.value)} style={{ maxWidth: 220 }} />}>
          {!ativ ? <Carregando texto="Lendo as conexões..." /> : (
            <div className="tw"><table>
              <thead><tr><th>Processo</th><th>Destino</th><th className="num">Portas</th><th style={{ width: 120 }}>Do total</th><th /></tr></thead>
              <tbody>{vistas.slice(0, 80).map((c, i) => <tr key={i}><td className="name">{c.processo}<div className="mini dim">pid {c.pid}</div></td><td className="path solto"><Globe size={12} style={{ verticalAlign: -2, marginRight: 6 }} />{c.destino}</td><td className="num dim" title={c.portas.join(', ')}>{c.portas.slice(0, 3).join(', ')}{c.portas.length > 3 && ` e mais ${c.portas.length - 3}`}</td><td><Bar frac={c.portas.length / Math.max(1, total)} /></td><td><Copiar texto={c.destino} /></td></tr>)}</tbody>
            </table></div>
          )}
        </Tile>
      </div>
    </div>
  );
}
