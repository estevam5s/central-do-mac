'use client';
import { useEffect, useState, Fragment } from 'react';
import { Package, Trash2, RefreshCw, TriangleAlert, Boxes, ChevronDown } from 'lucide-react';
import { base, getToken, ehLocal } from '@/lib/cliente';
import { api } from '@/lib/cliente';
import { bytes, tempo, Carregando, Cabecalho, Copiar } from '@/components/ui';
import Apagar from '@/components/Apagar';

export default function Programas() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [aberto, setAberto] = useState(null);
  const [restos, setRestos] = useState(null);
  const [buscandoRestos, setBuscandoRestos] = useState(false);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [filtro, setFiltro] = useState('');

  const carregar = () => {
    setCarregando(true);
    api('/api/apps').then(setD).finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const abrir = (app) => {
    if (aberto === app.path) { setAberto(null); setRestos(null); return; }
    setAberto(app.path); setRestos(null); setBuscandoRestos(true); setSel([]);
    api(`/api/apps?restos=${encodeURIComponent(app.path)}`)
      .then((j) => { setRestos(j); setSel([j.app.path, ...j.restos.map((x) => x.path)]); })
      .finally(() => setBuscandoRestos(false));
  };

  const apps = (d?.apps || []).filter((a) => a.nome.toLowerCase().includes(filtro.toLowerCase()));

  return (
    <div className="fade">
      <Cabecalho
        titulo="Programas"
        sub="Cada app instalado, o tamanho real e os arquivos que ele espalhou pela Library. Desinstalar aqui remove o app e os residuos juntos."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reler</button>}
      />

      {carregando && <Carregando texto="Medindo cada aplicativo..." />}

      {d && !carregando && (
        <>
          <div className="grid g3" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Aplicativos</div><div className="stat-v">{d.apps.length}</div></div>
            <div className="stat"><div className="stat-k">Espaco total</div><div className="stat-v">{bytes(d.total)}</div></div>
            <div className="stat"><div className="stat-k">Maior</div><div className="stat-v" style={{ fontSize: 18 }}>{d.apps[0]?.nome}</div><div className="stat-s">{bytes(d.apps[0]?.size)}</div></div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Package size={15} /> Instalados</span>
              <div style={{ width: 220, maxWidth: '100%' }}>
                <input type="text" placeholder="filtrar por nome" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
              </div>
            </div>

            <div className="tw">
              <table>
                <thead><tr><th>Aplicativo</th><th>Bundle</th><th className="num">Versao</th><th className="num">Tamanho</th><th className="num">Instalado</th><th /></tr></thead>
                <tbody>
                  {apps.map((a) => (
                    <Fragment key={a.path}>
                      <tr>
                        <td>
                          <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                            <Icone app={a.path} nome={a.nome} />
                            <div style={{ minWidth: 0 }}>
                              <div className="name">{a.nome} {a.sistema && <span className="tag" style={{ marginLeft: 4 }}>sistema</span>}</div>
                              <div className="path">{a.local}</div>
                            </div>
                          </div>
                        </td>
                        <td className="path">{a.bundle || '--'}</td>
                        <td className="num dim">{a.versao || '--'}</td>
                        <td className="num">{bytes(a.size)}</td>
                        <td className="num dim">{tempo(a.instalado)}</td>
                        <td style={{ width: 1 }}>
                          <button className="btn sm" onClick={() => abrir(a)}>
                            <ChevronDown size={13} style={{ transform: aberto === a.path ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
                            {aberto === a.path ? 'fechar' : 'analisar'}
                          </button>
                        </td>
                      </tr>

                      {aberto === a.path && (
                        <tr>
                          <td colSpan={6} style={{ background: 'var(--panel-2)', padding: 16 }}>
                            {buscandoRestos && <Carregando texto="Procurando residuos na Library..." />}
                            {restos && (
                              <div className="fade">
                                {a.sistema && (
                                  <div className="note perigo" style={{ marginBottom: 12 }}>
                                    <strong><TriangleAlert size={13} style={{ verticalAlign: -2 }} /> App do sistema.</strong> Remover pode quebrar funcoes do macOS.
                                  </div>
                                )}
                                <div className="spread" style={{ marginBottom: 12 }}>
                                  <div className="row" style={{ gap: 24 }}>
                                    <div><div className="stat-k">App</div><div className="name">{bytes(restos.app.size)}</div></div>
                                    <div><div className="stat-k">Residuos</div><div className="name">{bytes(restos.totalRestos)}</div></div>
                                    <div><div className="stat-k">Total a liberar</div><div className="name" style={{ color: 'var(--accent)' }}>{bytes(restos.app.size + restos.totalRestos)}</div></div>
                                  </div>
                                  <button className="btn danger sm" disabled={sel.length === 0} onClick={() => setDialogo(true)}>
                                    <Trash2 size={13} /> Desinstalar ({sel.length})
                                  </button>
                                </div>

                                <table>
                                  <thead><tr><th style={{ width: 30 }} /><th>Arquivo</th><th>Origem</th><th className="num">Tamanho</th></tr></thead>
                                  <tbody>
                                    <tr>
                                      <td><input type="checkbox" checked={sel.includes(restos.app.path)}
                                        onChange={() => setSel((s) => s.includes(restos.app.path) ? s.filter((x) => x !== restos.app.path) : [...s, restos.app.path])} /></td>
                                      <td>
                                        <div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}>
                                          <Icone app={restos.app.path} nome={restos.app.nome} />
                                          <span className="name">{restos.app.nome}.app</span>
                                        </div>
                                      </td>
                                      <td><span className="tag accent">aplicativo</span></td>
                                      <td className="num">{bytes(restos.app.size)}</td>
                                    </tr>
                                    {restos.restos.map((r) => (
                                      <tr key={r.path}>
                                        <td><input type="checkbox" checked={sel.includes(r.path)}
                                          onChange={() => setSel((s) => s.includes(r.path) ? s.filter((x) => x !== r.path) : [...s, r.path])} /></td>
                                        <td className="path">{r.path.split('/').pop()}</td>
                                        <td className="mini dim">{r.origem}</td>
                                        <td className="num">{bytes(r.size)}</td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>

                                {restos.restos.length === 0 && <div className="empty">Nenhum residuo encontrado na Library.</div>}

                                {restos.servicos.length > 0 && (
                                  <div className="note" style={{ marginTop: 12 }}>
                                    <strong>Servicos em segundo plano ligados a este app:</strong>
                                    <div className="path" style={{ marginTop: 4 }}>{restos.servicos.join(', ')}</div>
                                    <div className="mini dim" style={{ marginTop: 4 }}>Descarregue antes com <code className="inline">launchctl bootout gui/$(id -u)/&lt;label&gt;</code></div>
                                  </div>
                                )}

                                <div className="spread" style={{ marginTop: 12 }}>
                                  <span className="mini dim">Equivalente no terminal</span>
                                  <Copiar texto={[restos.app.path, ...restos.restos.map((r) => r.path)].map((p) => `rm -rf ${JSON.stringify(p)}`).join('\n')} />
                                </div>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><Boxes size={15} /> Pacotes de linha de comando</span></div>
            <p className="mini muted" style={{ marginTop: 0 }}>
              Formulas do Homebrew e pacotes globais do npm nao aparecem em /Applications. Liste e remova pelo terminal:
            </p>
            <pre className="code">{`brew list --versions          # o que esta instalado
brew uninstall --zap <nome>   # remove tambem os arquivos de config
brew autoremove && brew cleanup --prune=all

npm ls -g --depth=0           # pacotes globais
npm rm -g <pacote>`}</pre>
          </div>
        </>
      )}

      <Apagar
        alvos={sel} aberto={dialogo}
        aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setAberto(null); setRestos(null); carregar(); }}
        titulo="Desinstalar aplicativo"
      />
    </div>
  );
}

/** Icone real extraido do .icns do proprio app, servido pelo agente. */
function Icone({ app, nome }) {
  const [falhou, setFalhou] = useState(false);
  const url = `${base()}/api/appicon?app=${encodeURIComponent(app)}` + (ehLocal() ? '' : `&token=${encodeURIComponent(getToken())}`);
  if (falhou) {
    return <span className="appicon ph"><Package size={15} /></span>;
  }
  return <img className="appicon" src={url} alt={nome} loading="lazy" onError={() => setFalhou(true)} />;
}
