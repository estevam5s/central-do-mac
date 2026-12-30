'use client';
import { useEffect, useState } from 'react';
import { File, Folder, FolderOpen, Search, Trash2 } from 'lucide-react';
import { bytes, Cabecalho, Copiar } from '@/components/ui';
import { Pilulas } from '@/components/Bento';
import { Agir, Falha } from '@/components/Pecas';
import Apagar from '@/components/Apagar';
import { faz, usar } from '@/lib/usar';

const TIPOS = [['', 'Todos'], ['imagem', 'Imagens'], ['video', 'Vídeos'], ['audio', 'Áudio'], ['pdf', 'PDF'], ['planilha', 'Planilhas'], ['codigo', 'Código'], ['compactado', 'Zip'], ['pasta', 'Pastas']];
export default function Busca() {
  const [f, setF] = useState({ q: '', tipo: '', min: '', dias: '', dentro: '', ordem: '' }); const [rota, setRota] = useState(null); const [alvos, setAlvos] = useState([]); const [aberto, setAberto] = useState(false);
  const m = (k) => (e) => setF((x) => ({ ...x, [k]: e?.target ? (e.target.type === 'checkbox' ? (e.target.checked ? '1' : '') : e.target.value) : e }));
  useEffect(() => { const t = setTimeout(() => setRota(f.q.trim().length > 1 || f.tipo || f.min || f.dias ? `/api/busca?${new URLSearchParams(f)}` : null), 350); return () => clearTimeout(t); }, [f]);
  const r = usar(rota), l = (rota && r.d?.itens) || [];
  return (
    <div className="fade">
      <Cabecalho titulo="Buscar arquivos" sub="Usa o índice do macOS: acha em segundos, em toda a sua pasta pessoal." />
      <div className="tile busca-f">
        <label className="busca-c"><Search size={18} /><input autoFocus type="text" aria-label="O que procurar" placeholder="nome do arquivo" value={f.q} onChange={m('q')} />{r.lendo && rota && <span className="spin" />}</label>
        <Pilulas rotulo="Tipo" valor={f.tipo} aoMudar={m('tipo')} opcoes={TIPOS} />
        <div className="row">
          <select aria-label="Tamanho" value={f.min} onChange={m('min')}><option value="">Qualquer tamanho</option><option value="10">Mais de 10 MB</option><option value="100">Mais de 100 MB</option><option value="1024">Mais de 1 GB</option></select>
          <select aria-label="Data" value={f.dias} onChange={m('dias')}><option value="">Qualquer data</option><option value="1">Últimas 24 horas</option><option value="7">Últimos 7 dias</option><option value="30">Últimos 30 dias</option></select>
          <select aria-label="Ordem" value={f.ordem} onChange={m('ordem')}><option value="">Mais recentes primeiro</option><option value="tamanho">Maiores primeiro</option></select>
          <label className="marca"><input type="checkbox" checked={!!f.dentro} onChange={m('dentro')} /> Procurar também dentro do texto</label>
        </div>
      </div>
      {r.erro && <Falha erro={r.erro} />}
      {rota && r.d && <p className="sub" aria-live="polite">{r.d.total.toLocaleString('pt-BR')} {r.d.total === 1 ? 'resultado' : 'resultados'}{r.d.total > l.length ? `, mostrando ${l.length}` : ''}{r.d.estourou ? '. A busca demorou e foi cortada: escreva algo mais específico' : ''}</p>}
      {l.length > 0 && <div className="tile"><div className="tw"><table><thead><tr><th>Arquivo</th><th className="num">Tamanho</th><th>Mudou</th><th /></tr></thead><tbody>{l.map((x) => (
        <tr key={x.path}><td className="name">{x.dir ? <Folder size={14} className="warn" /> : <File size={14} className="dim" />} {x.nome}<div className="path">{x.pasta.replace(/^\/Users\/[^/]+/, '~')}</div></td><td className="num">{x.dir ? '' : bytes(x.tamanho)}</td><td className="nowrap dim">{faz(x.quando)}</td>
          <td className="nowrap"><Agir rota="/api/controles" corpo={{ acao: 'mostrar', texto: x.path }} titulo="Mostrar no Finder"><FolderOpen size={13} /></Agir> <Copiar texto={x.path} rotulo="Caminho" /> <button className="btn sm ghost" title="Mandar para a Lixeira" aria-label={`Apagar ${x.nome}`} onClick={() => { setAlvos([x.path]); setAberto(true); }}><Trash2 size={13} /></button></td></tr>))}</tbody></table></div></div>}
      {rota && r.d && !r.lendo && !l.length && <div className="tile vazio-bom"><p>Nada encontrado. Pastas fora do índice do macOS, como node_modules, não entram.</p></div>}
      <Apagar alvos={alvos} aberto={aberto} aoFechar={() => setAberto(false)} aoConcluir={() => r.ler()} />
    </div>
  );
}
