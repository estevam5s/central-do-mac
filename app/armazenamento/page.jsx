'use client';
import { useEffect, useState, useCallback } from 'react';
import { ChevronRight, CornerLeftUp, RefreshCw, Folder, House } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Bar, Carregando, Cabecalho, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

const GRUPOS_ATALHO = [
  { rotulo: 'Pessoal', itens: ['~', '~/Documents', '~/Desktop', '~/Downloads', '~/Pictures', '~/Movies', '~/Music', '~/Public'] },
  { rotulo: 'Biblioteca', itens: ['~/Library', '~/Library/Caches', '~/Library/Containers', '~/Library/Application Support', '~/Library/Logs', '~/Library/Developer', '~/Library/Preferences', '~/Library/Group Containers'] },
  { rotulo: 'Desenvolvimento', itens: ['~/.cache', '~/.npm', '~/.local', '~/.config', '~/.nvm', '~/.cargo', '~/.gradle', '~/go', '~/.docker'] },
  { rotulo: 'Sistema', itens: ['/', '/Applications', '/Library', '/opt', '/usr/local', '/private/var', '/Users', '/Volumes'] },
];

export default function Armazenamento() {
  const [alvo, setAlvo] = useState('~');
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(false);
  const { avisar } = usarAvisos();

  const carregar = useCallback((p) => {
    setCarregando(true); setErro(''); setD(null);
    api(`/api/du?path=${encodeURIComponent(p)}`)
      .then((j) => {
        if (j.error) { setErro(j.error); avisar({ tipo: 'erro', titulo: 'Nao consegui medir', texto: j.error }); return; }
        setD(j);
      })
      .catch((e) => { setErro(e.detalhe); avisar({ tipo: 'erro', titulo: 'Nao consegui medir', texto: e.detalhe }); })
      .finally(() => setCarregando(false));
  }, []);

  useEffect(() => { carregar(alvo); }, [alvo, carregar]);

  const partes = d ? d.path.split('/').filter(Boolean) : [];

  return (
    <div className="fade">
      <Cabecalho
        titulo="Armazenamento"
        sub="Mede o tamanho real de cada subpasta com du -sk -x -d 1. Clique para descer um nivel. Pastas grandes levam alguns segundos."
        acao={<button className="btn" onClick={() => carregar(alvo)} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Remedir</button>}
      />

      <div className="card">
        {GRUPOS_ATALHO.map((g) => (
          <div key={g.rotulo} style={{ marginBottom: 10 }}>
            <div className="mini dim" style={{ marginBottom: 5 }}>{g.rotulo}</div>
            <div className="row">
              {g.itens.map((a) => (
                <button key={a} className={`btn sm${alvo === a ? ' primary' : ''}`} onClick={() => setAlvo(a)}>
                  {a === '~' ? <House size={12} /> : null} {a}
                </button>
              ))}
            </div>
          </div>
        ))}
        <div style={{ height: 4 }} />

        {d && (
          <div className="crumb" style={{ marginBottom: 12 }}>
            <button onClick={() => setAlvo('/')}>/</button>
            {partes.map((p, i) => (
              <span key={i} className="row" style={{ gap: 0 }}>
                <span className="sep">/</span>
                <button onClick={() => setAlvo('/' + partes.slice(0, i + 1).join('/'))}>{p}</button>
              </span>
            ))}
          </div>
        )}

        {erro && <div className="note perigo">{erro}</div>}
        {carregando && <Carregando texto="Medindo... isso percorre cada arquivo da pasta." />}

        {d && !carregando && (
          <>
            <div className="spread" style={{ marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div>
                <div className="stat-k">Total desta pasta</div>
                <div className="stat-v">{bytes(d.total)}</div>
                <div className="stat-s path">{d.path}</div>
              </div>
              <div className="row">
                <Copiar texto={`du -sh -x -d 1 "${d.path}" | sort -rh`} rotulo="Copiar comando" />
                {d.path !== '/' && (
                  <button className="btn sm" onClick={() => setAlvo(d.path.split('/').slice(0, -1).join('/') || '/')}>
                    <CornerLeftUp size={13} /> Subir
                  </button>
                )}
              </div>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr><th>Item</th><th className="num">Tamanho</th><th style={{ width: '32%' }}>Fatia</th><th className="num">%</th><th /></tr>
                </thead>
                <tbody>
                  {d.children.map((c) => {
                    const frac = c.size / (d.total || 1);
                    return (
                      <tr key={c.path}>
                        <td>
                          <div className="row" style={{ gap: 8 }}>
                            <Folder size={14} style={{ color: 'var(--dim)', flex: '0 0 14px' }} />
                            <span className="name">{c.path.split('/').pop()}</span>
                          </div>
                        </td>
                        <td className="num">{bytes(c.size)}</td>
                        <td><Bar frac={frac} cor={frac > 0.4 ? 'var(--accent)' : frac > 0.15 ? '#b8703d' : '#6d5340'} /></td>
                        <td className="num dim">{(frac * 100).toFixed(1)}%</td>
                        <td style={{ width: 1 }}>
                          <button className="btn sm ghost" onClick={() => setAlvo(c.path)} title="Entrar">
                            <ChevronRight size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                  {d.outros > 1024 * 1024 && (
                    <tr>
                      <td className="muted">arquivos soltos nesta pasta</td>
                      <td className="num">{bytes(d.outros)}</td>
                      <td><Bar frac={d.outros / (d.total || 1)} cor="#3d434c" /></td>
                      <td className="num dim">{((d.outros / (d.total || 1)) * 100).toFixed(1)}%</td>
                      <td />
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {d.children.length === 0 && <div className="empty">Sem subpastas aqui.</div>}
            {d.parcial && <div className="note" style={{ marginTop: 12 }}>Leitura parcial: algumas subpastas exigem permissao de administrador e ficaram de fora da conta.</div>}
          </>
        )}
      </div>
    </div>
  );
}
