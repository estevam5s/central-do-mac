'use client';
import { useEffect, useMemo, useState } from 'react';
import { AppWindow, ClipboardCopy, Coffee, Globe, Megaphone, Moon, MonitorOff, Speech, Sun, Volume2, VolumeX } from 'lucide-react';
import { Cabecalho, Carregando } from '@/components/ui';
import { Pilulas, Tile } from '@/components/Bento';
import { Falha, Reler } from '@/components/Pecas';
import { usarAvisos } from '@/components/Avisos';
import { mandar, usar } from '@/lib/usar';

export default function Controles() {
  const r = usar('/api/controles', 15000), a = usar('/api/controles?apps=1'), d = r.d; const { avisar } = usarAvisos();
  const [vol, setVol] = useState(null); const [texto, setTexto] = useState(''); const [site, setSite] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { if (d) setVol(d.volume); }, [d]);
  const faz = async (acao, corpo, ok) => { try { await mandar('/api/controles', { acao, ...corpo }); if (ok) avisar({ tipo: 'sucesso', titulo: ok, duracao: 2600 }); r.ler(); return true; } catch (e) { avisar({ tipo: 'erro', titulo: 'Não deu certo', texto: e.message, duracao: 8000 }); return false; } };
  const l = useMemo(() => (a.d?.itens || []).filter((x) => x.nome.toLowerCase().includes(q.toLowerCase())), [a.d, q]);
  if (!d) return <div className="fade"><Cabecalho titulo="Controles" sub="O que dá para fazer no Mac sem estar na frente dele." />{r.erro ? <Falha erro={r.erro} /> : <Carregando texto="Falando com o Mac..." />}</div>;
  return (
    <div className="fade">
      <Cabecalho titulo="Controles" sub={`O que dá para fazer no Mac sem estar na frente dele.${d.frente ? ` Na tela agora: ${d.frente}.` : ''}`} acao={<Reler r={r} />} />
      <div className="bento">
        <Tile className="t2" titulo="Som" acao={<button className="btn sm" onClick={() => faz('mudo', { valor: !d.mudo })}>{d.mudo ? <VolumeX size={14} /> : <Volume2 size={14} />} {d.mudo ? 'Ligar o som' : 'Silenciar'}</button>}>
          <strong className="tile-v">{d.mudo ? 'Mudo' : `${vol ?? d.volume}%`}</strong>
          <input className="desliza" type="range" min="0" max="100" aria-label="Volume" value={vol ?? 0} onChange={(e) => setVol(+e.target.value)} onPointerUp={() => faz('volume', { valor: vol })} onKeyUp={() => faz('volume', { valor: vol })} />
        </Tile>
        <Tile titulo="Tema">{d.escuro ? <Moon size={20} style={{ color: 'var(--lilas)' }} /> : <Sun size={20} className="warn" />}<strong className="tile-v">{d.escuro ? 'Escuro' : 'Claro'}</strong><button className="btn sm" onClick={() => faz('escuro', { valor: !d.escuro })}>Trocar para {d.escuro ? 'claro' : 'escuro'}</button></Tile>
        <Tile titulo="Tela"><MonitorOff size={20} className="dim" /><strong className="tile-v">Apagar</strong><button className="btn sm" onClick={() => faz('apagarTela', {}, 'Tela apagada')}>Apagar a tela agora</button></Tile>
        <Tile className="t2" titulo="Manter acordado"><Coffee size={20} className="warn" /><strong className="tile-v">{d.acordadoAte ? `até ${new Date(d.acordadoAte).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Desligado'}</strong><p>Impede o Mac de dormir com a tampa aberta. Bom para envio longo.</p><Pilulas rotulo="Tempo" valor={d.acordadoAte ? -1 : 0} aoMudar={(v) => faz('acordado', { valor: v }, v ? 'O Mac fica acordado' : 'Voltou ao normal')} opcoes={[[0, 'Não'], [30, '30 min'], [60, '1 h'], [180, '3 h'], [480, '8 h']]} /></Tile>
        <Tile className="t2" titulo="Abrir um site no Mac"><Globe size={20} style={{ color: '#7fb8a4' }} /><form className="junto" onSubmit={async (e) => { e.preventDefault(); if (await faz('abrirSite', { texto: site }, 'Aberto no Mac')) setSite(''); }}><input type="text" inputMode="url" aria-label="Endereço" placeholder="exemplo.com.br" value={site} onChange={(e) => setSite(e.target.value)} required /><button className="btn primary">Abrir</button></form></Tile>
        <Tile className="t4" titulo="Mandar um texto">
          <textarea rows={4} aria-label="Texto" placeholder="Cole aqui um endereço, um código, um recado" value={texto} onChange={(e) => setTexto(e.target.value)} />
          <div className="row"><button className="btn primary" disabled={!texto} onClick={() => faz('copiar', { texto }, 'Pronto para colar no Mac')}><ClipboardCopy size={14} /> Copiar no Mac</button><button className="btn" disabled={!texto} onClick={() => faz('aviso', { texto }, 'Aviso mostrado')}><Megaphone size={14} /> Mostrar aviso</button><button className="btn" disabled={!texto} onClick={() => faz('falar', { texto }, 'Falando')}><Speech size={14} /> Falar em voz alta</button><span className="mini dim">O texto não fica guardado no histórico.</span></div>
        </Tile>
        <Tile className="t4" titulo="Abrir um programa" acao={<input type="text" aria-label="Filtrar programas" placeholder="nome do programa" value={q} onChange={(e) => setQ(e.target.value)} style={{ maxWidth: 220 }} />}>
          {!a.d ? <Carregando texto="Lendo os programas..." /> : <div className="chips rola">{l.map((x) => <button key={x.path} className="chip" onClick={() => faz('abrirApp', { valor: x.path }, `${x.nome} aberto`)}><AppWindow size={14} />{x.nome}</button>)}{!l.length && <span className="dim">Nenhum programa com esse nome.</span>}</div>}
        </Tile>
      </div>
    </div>
  );
}
