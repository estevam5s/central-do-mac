'use client';
import { useEffect, useState } from 'react';
import { Gauge } from 'lucide-react';
import { Tile } from '@/components/Bento';
import { faz, mandar } from '@/lib/usar';

const mb = (v) => (v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: v < 1e7 ? 1 : 0 });
const K = 'mac-control:velocidade';
export default function Velocidade() {
  const [l, setL] = useState([]); const [on, setOn] = useState(false); const [erro, setErro] = useState('');
  useEffect(() => { try { setL(JSON.parse(localStorage.getItem(K)) || []); } catch {} }, []);
  const medir = async () => { setOn(true); setErro(''); try { const r = await mandar('/api/velocidade', {}); setL((v) => { const n = [r, ...v].slice(0, 8); try { localStorage.setItem(K, JSON.stringify(n)); } catch {} return n; }); } catch (e) { setErro(e.message); } setOn(false); };
  const u = l[0], max = Math.max(1, ...l.map((x) => x.baixa));
  return (
    <Tile className="t4" titulo="Velocidade da internet" acao={<button className="btn sm" onClick={medir} disabled={on}>{on ? <span className="spin" /> : <Gauge size={14} />} {on ? 'Medindo, uns 20 segundos' : u ? 'Medir de novo' : 'Medir agora'}</button>}>
      {erro && <p className="bad">{erro}</p>}
      {!u ? <p>Mede direto do Mac, com a ferramenta do macOS. Usa algumas centenas de megas: evite no 4G.</p> : (
        <div className="vel">
          <div><small>Recebe</small><strong>{mb(u.baixa)}</strong><span>Mbps</span></div>
          <div><small>Envia</small><strong>{mb(u.sobe)}</strong><span>Mbps</span></div>
          {u.atraso > 0 && <div><small>Atraso</small><strong>{Math.round(u.atraso)}</strong><span>ms</span></div>}
          <ul>{l.map((x) => <li key={x.quando}><i style={{ width: `${(x.baixa / max) * 100}%` }} /><span>{mb(x.baixa)} Mbps</span><em>{faz(x.quando)}</em></li>)}</ul>
        </div>
      )}
    </Tile>
  );
}
