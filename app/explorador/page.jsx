'use client';
import { useEffect, useState, useCallback } from 'react';
import { Folder, File, CornerLeftUp, Trash2, Eye, EyeOff, RefreshCw, Link2, House } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, tempo, Carregando, Cabecalho } from '@/components/ui';
import Apagar from '@/components/Apagar';

const ATALHOS = ['~', '~/Documents', '~/Downloads', '~/Desktop', '~/Library/Caches', '~/.Trash'];

export default function Explorador() {
  const [alvo, setAlvo] = useState('~');
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  const [sel, setSel] = useState([]);
  const [ocultos, setOcultos] = useState(true);
  const [carregando, setCarregando] = useState(false);
  const [dialogo, setDialogo] = useState(false);

  const carregar = useCallback((p) => {
    setCarregando(true); setErro(''); setSel([]);
    api(`/api/ls?path=${encodeURIComponent(p)}`)
      .then((j) => { if (j.error) { setErro(j.error); setD(null); } else setD(j); })
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => { carregar(alvo); }, [alvo, carregar]);

  const itens = (d?.entries || []).filter((e) => ocultos || !e.hidden);
  const partes = d ? d.path.split('/').filter(Boolean) : [];
  const alterna = (p) => setSel((s) => (s.includes(p) ? s.filter((x) => x !== p) : [...s, p]));

  return (
    <div className="fade">
      <Cabecalho
        titulo="Explorador"
        sub="Navegue pelo disco, marque o que nao serve mais e remova. Toda exclusao passa por uma simulacao antes."
        acao={<button className="btn" onClick={() => carregar(alvo)} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Recarregar</button>}
      />

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          {ATALHOS.map((a) => (
            <button key={a} className={`btn sm${alvo === a ? ' primary' : ''}`} onClick={() => setAlvo(a)}>
              {a === '~' ? <House size={12} /> : null} {a}
            </button>
          ))}
          <button className={`btn sm ghost`} onClick={() => setOcultos((v) => !v)}>
            {ocultos ? <Eye size={13} /> : <EyeOff size={13} />} {ocultos ? 'Ocultos visiveis' : 'Ocultos escondidos'}
          </button>
        </div>

        {d && (
          <div className="spread" style={{ marginBottom: 12 }}>
            <div className="crumb">
              <button onClick={() => setAlvo('/')}>/</button>
              {partes.map((p, i) => (
                <span key={i} className="row" style={{ gap: 0 }}>
                  <span className="sep">/</span>
                  <button onClick={() => setAlvo('/' + partes.slice(0, i + 1).join('/'))}>{p}</button>
                </span>
              ))}
            </div>
            <div className="row">
              <span className="mini dim">{itens.length} itens</span>
              {d.path !== '/' && <button className="btn sm" onClick={() => setAlvo(d.parent)}><CornerLeftUp size={13} /> Subir</button>}
            </div>
          </div>
        )}

        {erro && <div className="note perigo">{erro}</div>}
        {carregando && <Carregando texto="Listando..." />}

        {d && !carregando && (
          <>
            {sel.length > 0 && (
              <div className="spread" style={{ background: 'var(--panel-2)', border: '1px solid var(--line)', borderRadius: 8, padding: '9px 12px', marginBottom: 12 }}>
                <span className="mini"><strong>{sel.length}</strong> selecionado(s)</span>
                <div className="row">
                  <button className="btn sm ghost" onClick={() => setSel([])}>Limpar selecao</button>
                  <button className="btn sm danger" onClick={() => setDialogo(true)}><Trash2 size={13} /> Remover</button>
                </div>
              </div>
            )}

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 30 }}>
                      <input
                        type="checkbox"
                        checked={itens.length > 0 && sel.length === itens.length}
                        onChange={(e) => setSel(e.target.checked ? itens.map((i) => i.path) : [])}
                      />
                    </th>
                    <th>Nome</th>
                    <th className="num">Tamanho</th>
                    <th className="num">Modificado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {itens.map((e) => (
                    <tr key={e.path}>
                      <td><input type="checkbox" checked={sel.includes(e.path)} onChange={() => alterna(e.path)} /></td>
                      <td>
                        <div className="row" style={{ gap: 8, flexWrap: 'nowrap' }}>
                          {e.link ? <Link2 size={14} style={{ color: 'var(--dim)', flex: '0 0 14px' }} />
                            : e.dir ? <Folder size={14} style={{ color: 'var(--accent)', flex: '0 0 14px' }} />
                            : <File size={14} style={{ color: 'var(--dim)', flex: '0 0 14px' }} />}
                          <span className={`name${e.hidden ? ' dim' : ''}`} style={{ wordBreak: 'break-all' }}>{e.name}</span>
                        </div>
                      </td>
                      <td className="num">{e.dir ? <span className="dim">pasta</span> : bytes(e.size)}</td>
                      <td className="num dim">{tempo(e.mtime)}</td>
                      <td style={{ width: 1 }}>
                        {e.dir && !e.link && <button className="btn sm ghost" onClick={() => setAlvo(e.path)}>abrir</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {itens.length === 0 && <div className="empty">Pasta vazia.</div>}
          </>
        )}
      </div>

      <Apagar
        alvos={sel} aberto={dialogo}
        aoFechar={() => setDialogo(false)}
        aoConcluir={() => carregar(alvo)}
        titulo={`Remover ${sel.length} item(ns)`}
      />
    </div>
  );
}
