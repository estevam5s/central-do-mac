'use client';
import { useEffect, useState } from 'react';
import { CopyMinus, Square, Trash2 } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Cabecalho } from '@/components/ui';
import { Bloco, Tile } from '@/components/Bento';
import { Falha } from '@/components/Pecas';
import Apagar from '@/components/Apagar';
import { faz, mandar } from '@/lib/usar';

export default function Duplicados() {
  const [e, setE] = useState(null); const [erro, setErro] = useState(''); const [pasta, setPasta] = useState('~/Downloads'); const [min, setMin] = useState('1'); const [m, setM] = useState(new Set()); const [alvos, setAlvos] = useState([]); const [aberto, setAberto] = useState(false); const [fora, setFora] = useState(new Set());
  const ler = () => api('/api/duplicados').then((d) => { setE(d); setErro(''); }).catch((x) => setErro(x.message));
  useEffect(() => { ler(); }, []);
  useEffect(() => { if (!e?.rodando) return; const t = setInterval(ler, 1200); return () => clearInterval(t); }, [e?.rodando]);
  const comeca = async (x) => { x.preventDefault(); setM(new Set()); setFora(new Set()); setErro(''); try { setE(await mandar('/api/duplicados', { pasta, minMB: +min })); } catch (y) { setErro(y.message); } };
  const g = (e?.resultado?.grupos || []).map((x) => ({ ...x, arquivos: x.arquivos.filter((a) => !fora.has(a.path)) })).filter((x) => x.arquivos.length > 1);
  const marca = (p) => setM((s) => { const n = new Set(s); n.has(p) ? n.delete(p) : n.add(p); return n; });
  // nunca deixa marcar todas as cópias de um grupo
  const cheio = (x) => x.arquivos.filter((a) => m.has(a.path)).length >= x.arquivos.length - 1;
  const soma = g.reduce((s, x) => s + x.tamanho * x.arquivos.filter((a) => m.has(a.path)).length, 0), sobra = g.reduce((s, x) => s + x.tamanho * (x.arquivos.length - 1), 0);
  return (
    <div className="fade">
      <Cabecalho titulo="Duplicados" sub="Compara o conteúdo inteiro, não o nome. O mais antigo de cada grupo é tratado como o original." />
      <form className="tile busca-f" onSubmit={comeca}><div className="row">
        <select aria-label="Pasta" value={pasta} onChange={(x) => setPasta(x.target.value)}>{[['~/Downloads', 'Downloads'], ['~/Documents', 'Documentos'], ['~/Desktop', 'Mesa'], ['~/Pictures', 'Imagens'], ['~/Movies', 'Filmes'], ['~', 'Toda a pasta pessoal (demora)']].map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        <select aria-label="Tamanho mínimo" value={min} onChange={(x) => setMin(x.target.value)}><option value="0.1">A partir de 100 KB</option><option value="1">A partir de 1 MB</option><option value="20">A partir de 20 MB</option><option value="200">A partir de 200 MB</option></select>
        {e?.rodando ? <button type="button" className="btn danger" onClick={() => mandar('/api/duplicados', { parar: true }).then(setE)}><Square size={13} /> Parar</button> : <button className="btn primary"><CopyMinus size={14} /> Procurar</button>}
      </div>
        {e?.rodando && <div aria-live="polite"><p>{e.fase}. {(e.lidos || 0).toLocaleString('pt-BR')} arquivos vistos{e.total ? `, ${e.feitos} de ${e.total} tamanhos comparados` : ''}.</p>{e.total ? <Bar frac={e.feitos / e.total} /> : <div className="bar indeterminada"><i /></div>}</div>}
      </form>
      {(erro || e?.erro) && <Falha erro={erro || e.erro} />}
      {e?.resultado && !e.rodando && <>
        <div className="bento"><Bloco titulo="Dá para liberar" valor={bytes(sobra)} texto={`em ${g.length} grupos de arquivos iguais.`} href="/lixeira" chamada="Abrir a Lixeira" /><Tile className="t3" titulo="Como escolher"><p>Marque as cópias que podem sair. A Central sempre deixa pelo menos uma de cada grupo e manda o resto para a Lixeira, de onde dá para voltar.</p><p>Cópias feitas no próprio Finder podem dividir o mesmo espaço no disco (clones do APFS). Nesse caso apagar libera menos do que aparece aqui.</p><div className="row"><button className="btn" onClick={() => setM(new Set(g.flatMap((x) => x.arquivos.slice(1).map((a) => a.path))))}>Marcar todas as cópias</button><button className="btn ghost" onClick={() => setM(new Set())} disabled={!m.size}>Desmarcar</button></div></Tile></div>
        {!g.length ? <div className="tile vazio-bom"><p>Nenhum arquivo repetido em {e.pasta?.replace(/^\/Users\/[^/]+/, '~')}{e.resultado.parou ? ', até onde a busca foi' : ''}.</p></div> : <div className="grupos">{g.slice(0, 100).map((x) => <section className="tile" key={x.arquivos[0].path}><header className="tile-h"><h2>{x.arquivos.length} iguais</h2><b>{bytes(x.tamanho)} cada</b></header>{x.arquivos.map((a, i) => <label key={a.path} className="copia"><input type="checkbox" checked={m.has(a.path)} disabled={!m.has(a.path) && cheio(x)} onChange={() => marca(a.path)} /><span className="path solto">{a.path.replace(/^\/Users\/[^/]+/, '~')}</span><em>{i ? faz(a.quando) : 'o mais antigo'}</em></label>)}</section>)}</div>}
        {m.size > 0 && <div className="barra-fixa"><span>{m.size} marcados, {bytes(soma)}</span><button className="btn danger" onClick={() => { setAlvos([...m]); setAberto(true); }}><Trash2 size={14} /> Mandar para a Lixeira</button></div>}
      </>}
      <Apagar alvos={alvos} aberto={aberto} aoFechar={() => setAberto(false)} titulo="Remover as cópias" aoConcluir={(r) => { const f = r.resultados.filter((x) => ['removido', 'na lixeira'].includes(x.status)).map((x) => x.path); setFora((s) => new Set([...s, ...f])); setM(new Set()); }} />
    </div>
  );
}
