'use client';
import { useEffect, useState } from 'react';
import {
  PackagePlus, RefreshCw, Terminal, Upload, Download, Check,
  Boxes, Palette, FileCode2, AppWindow, Settings2, FolderTree,
  Cpu, TerminalSquare, Wrench, GitBranch, Code2,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

const SECOES = [
  { chave: 'brewFormulas', rotulo: 'Homebrew (formulas)', icone: Boxes, gerar: (v) => v.length ? `brew install ${v.join(' ')}` : null },
  { chave: 'brewCasks',    rotulo: 'Homebrew (apps)',     icone: AppWindow, gerar: (v) => v.length ? `brew install --cask ${v.join(' ')}` : null },
  { chave: 'brewTaps',     rotulo: 'Homebrew (taps)',     icone: Boxes, gerar: (v) => v.map((t) => `brew tap ${t}`).join('\n') },
  { chave: 'npmGlobais',   rotulo: 'npm globais',         icone: Boxes, gerar: (v) => v.length ? `npm install -g ${v.map((x) => x.split('@').slice(0, -1).join('@') || x).join(' ')}` : null },
  { chave: 'pipPacotes',   rotulo: 'Python (pip)',        icone: FileCode2, gerar: (v) => v.length ? `pip3 install --user ${v.join(' ')}` : null },
  { chave: 'cargoBins',    rotulo: 'Rust (cargo)',        icone: FileCode2, gerar: (v) => v.map((c) => `cargo install ${c}`).join('\n') },
  { chave: 'gems',         rotulo: 'Ruby (gems)',         icone: FileCode2, gerar: (v) => v.length ? `gem install ${v.join(' ')}` : null },
  { chave: 'nodeVersoes',  rotulo: 'Node (nvm)',          icone: FileCode2, gerar: (v) => v.map((x) => `nvm install ${x.replace(/^v/, '')}`).join('\n') },
  { chave: 'vscodeExt',    rotulo: 'Extensoes VS Code',   icone: Palette, gerar: (v) => v.map((e) => `code --install-extension ${e}`).join('\n') },
  { chave: 'ajustes',      rotulo: 'Ajustes do macOS',    icone: Settings2, gerar: (v) => v.map((a) => `defaults write ${a.dominio} ${a.chave} "${a.valor}"`).join('\n') },
];

export default function PosInstall() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [ligadas, setLigadas] = useState(() => new Set(SECOES.map((s) => s.chave)));
  const [enviando, setEnviando] = useState(false);
  const [tarefa, setTarefa] = useState(null);
  const { avisar } = usarAvisos();

  const carregar = () => {
    setCarregando(true);
    api('/api/posinstall').then(setD).finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  if (!d) return <><Cabecalho titulo="Pos-instalacao" sub="Reconstruir esta maquina do zero." /><Carregando texto="Inventariando tudo. Isso leva um tempo." /></>;

  const inv = d.inventario;
  const alternar = (k) => setLigadas((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });

  const script = gerarScript(d, ligadas);

  const enviarVps = async () => {
    setEnviando(true);
    try {
      const r = await api('/api/posinstall', { method: 'POST', body: JSON.stringify({ script, inventario: inv, maquina: d.maquina }) });
      setTarefa(r);
      avisar(r.ok
        ? { tipo: 'envio', titulo: 'Script enviado para a VPS', texto: 'posinstall.sh e inventario.json', detalhe: r.destino, duracao: 9000 }
        : { tipo: 'erro', titulo: 'Falha ao enviar', texto: r.erro, duracao: 12000 });
    } catch (e) { avisar({ tipo: 'erro', titulo: 'Falha ao enviar', texto: e.detalhe, duracao: 12000 }); }
    setEnviando(false);
  };

  const baixar = () => {
    const b = new Blob([script], { type: 'text/x-shellscript' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `posinstall-${d.maquina.host}.sh`;
    a.click();
    URL.revokeObjectURL(a.href);
    avisar({ tipo: 'sucesso', titulo: 'Script baixado', texto: `posinstall-${d.maquina.host}.sh` });
  };

  return (
    <div className="fade">
      <Cabecalho
        titulo="Pos-instalacao"
        sub="Inventaria o que existe nesta maquina e monta um script que reconstroi tudo num Mac novo: gerenciadores, apps, extensoes, ajustes e dotfiles."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reinventariar</button>}
      />

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="stat"><div className="stat-k">Maquina</div><div className="stat-v" style={{ fontSize: 16 }}>{d.maquina.host}</div><div className="stat-s">macOS {d.maquina.macos} · {d.maquina.arch}</div></div>
        <div className="stat"><div className="stat-k">Pacotes</div><div className="stat-v">{['brewFormulas','brewCasks','npmGlobais','pipPacotes','cargoBins','gems'].reduce((s,k)=>s+(inv[k]?.length||0),0)}</div><div className="stat-s">de 6 gerenciadores</div></div>
        <div className="stat"><div className="stat-k">Aplicativos</div><div className="stat-v">{inv.apps?.length || 0}</div><div className="stat-s">{inv.vscodeExt?.length || 0} extensoes VS Code</div></div>
        <div className="stat"><div className="stat-k">Dados pessoais</div><div className="stat-v">{bytes(inv.pastas?.reduce((s, p) => s + p.tamanho, 0) || 0)}</div><div className="stat-s">{inv.dotfiles?.length || 0} dotfiles</div></div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><PackagePlus size={15} /> O que entra no script</span>
          <div className="row">
            <button className="btn sm" onClick={() => setLigadas(new Set(SECOES.map((s) => s.chave)))}>Tudo</button>
            <button className="btn sm ghost" onClick={() => setLigadas(new Set())}>Nada</button>
          </div>
        </div>
        <div className="atalhos">
          {SECOES.map((s) => {
            const v = inv[s.chave];
            const n = Array.isArray(v) ? v.length : 0;
            const I = s.icone;
            const on = ligadas.has(s.chave);
            return (
              <button key={s.chave} className="atalho" onClick={() => alternar(s.chave)}
                style={{ opacity: n ? 1 : 0.45, borderColor: on && n ? 'rgba(224,138,76,.45)' : undefined, textAlign: 'left' }}>
                <span className="atalho-topo">
                  <I size={14} className="atalho-icone" style={{ color: on && n ? 'var(--accent)' : 'var(--dim)' }} />
                  <span className="mini dim">{s.rotulo}</span>
                  {on && n > 0 && <Check size={12} className="ok" style={{ marginLeft: 'auto' }} />}
                </span>
                <span className="atalho-valor">{n}</span>
                <span className="mini dim">{n ? (on ? 'incluido' : 'fora do script') : 'nada encontrado'}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Terminal size={15} /> Script gerado</span>
          <div className="row">
            <Copiar texto={script} rotulo="Copiar" />
            <button className="btn sm" onClick={baixar}><Download size={13} /> Baixar .sh</button>
            <button className="btn sm primary" onClick={enviarVps} disabled={enviando}>
              {enviando ? <span className="spin" /> : <Upload size={13} />} Enviar para a VPS
            </button>
          </div>
        </div>
        {tarefa?.ok && (
          <div className="note" style={{ marginBottom: 12 }}>
            <Check size={13} className="ok" style={{ verticalAlign: -2 }} /> <strong>Enviado.</strong>{' '}
            <code className="inline">{tarefa.destino}</code>
          </div>
        )}
        {tarefa && !tarefa.ok && <div className="note perigo" style={{ marginBottom: 12 }}>{tarefa.erro}</div>}
        <pre className="code" style={{ maxHeight: 460 }}>{script}</pre>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><span className="card-t"><FolderTree size={15} /> Dados que o script nao carrega</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Script reinstala programas. Arquivos precisam de backup de verdade: use a rota Backup na VPS.
          </p>
          <table>
            <tbody>
              {(inv.pastas || []).map((p) => (
                <tr key={p.path}><td className="muted">{p.nome}</td><td className="num">{bytes(p.tamanho)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><FileCode2 size={15} /> Dotfiles encontrados</span></div>
          <table>
            <tbody>
              {(inv.dotfiles || []).map((f) => (
                <tr key={f.path}><td className="muted">{f.nome}</td><td className="num">{bytes(f.tamanho)}</td></tr>
              ))}
            </tbody>
          </table>
          {!inv.dotfiles?.length && <div className="empty">Nenhum.</div>}
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Cpu size={15} /> Runtimes e ferramentas detectados</span>
          <span className="mini dim">{inv.versoes?.length || 0} encontrados</span>
        </div>
        <div className="tw">
          <table>
            <thead><tr><th>Ferramenta</th><th>Versao</th><th>Caminho</th></tr></thead>
            <tbody>
              {(inv.versoes || []).map((v) => (
                <tr key={v.nome}>
                  <td className="name">{v.nome}</td>
                  <td className="num" style={{ textAlign: 'left' }}>{v.versao || <span className="bad">quebrado</span>}</td>
                  <td className="path">{v.caminho}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h"><span className="card-t"><TerminalSquare size={15} /> Shell</span></div>
          <table><tbody>
            <tr><td className="muted">Shell padrao</td><td className="num">{inv.shell?.shell || '--'}</td></tr>
            <tr><td className="muted">oh-my-zsh</td><td className="num">{inv.shell?.config?.ohmyzsh ? 'sim' : 'nao'}</td></tr>
            {inv.shell?.config?.tema && <tr><td className="muted">Tema</td><td className="num">{inv.shell.config.tema}</td></tr>}
            <tr><td className="muted">Linhas no .zshrc</td><td className="num">{inv.shell?.config?.linhas ?? '--'}</td></tr>
            <tr><td className="muted">Aliases</td><td className="num">{inv.shell?.config?.aliases?.length ?? 0}</td></tr>
            <tr><td className="muted">Entradas no PATH</td><td className="num">{inv.shell?.config?.paths?.length ?? 0}</td></tr>
          </tbody></table>
          {inv.shell?.config?.aliases?.length > 0 && (
            <div className="row" style={{ marginTop: 10 }}>
              {inv.shell.config.aliases.slice(0, 18).map((a) => <span key={a} className="tag">{a}</span>)}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><Wrench size={15} /> Homebrew</span></div>
          {inv.homebrewInfo ? (
            <>
              <table><tbody>
                <tr><td className="muted">Prefixo</td><td className="num">{inv.homebrewInfo.prefix}</td></tr>
                {['HOMEBREW_VERSION', 'macOS', 'Rosetta 2', 'Clang'].map((k) => inv.homebrewInfo.config?.[k] && (
                  <tr key={k}><td className="muted">{k}</td><td className="num">{inv.homebrewInfo.config[k]}</td></tr>
                ))}
              </tbody></table>
              {inv.homebrewInfo.servicos?.length > 0 && (
                <>
                  <div className="mini dim" style={{ margin: '12px 0 6px' }}>Servicos gerenciados pelo brew</div>
                  <table>
                    <tbody>
                      {inv.homebrewInfo.servicos.map((sv) => (
                        <tr key={sv.nome}>
                          <td className="muted">{sv.nome}</td>
                          <td className="num"><span className={`tag ${sv.estado === 'started' ? 'baixo' : ''}`}>{sv.estado}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </>
          ) : <div className="empty">Homebrew nao encontrado.</div>}
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="card-h">
            <span className="card-t"><Code2 size={15} /> Configuracao do VS Code</span>
            {inv.vscodeConfig?.settings && <Copiar texto={inv.vscodeConfig.settings.conteudo} rotulo="Copiar settings" />}
          </div>
          {inv.vscodeConfig?.settings ? (
            <>
              <div className="mini dim" style={{ marginBottom: 8 }}>
                settings.json · {inv.vscodeConfig.settings.linhas} linhas · {inv.vscodeConfig.snippets?.length || 0} snippets
              </div>
              <pre className="code" style={{ maxHeight: 260, fontSize: 11 }}>{inv.vscodeConfig.settings.conteudo}</pre>
            </>
          ) : <div className="empty">Nenhum settings.json encontrado.</div>}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><GitBranch size={15} /> git config global</span></div>
          <div className="tw scrollbox">
            <table>
              <tbody>
                {(inv.gitConfig || []).map((g, i) => (
                  <tr key={i}><td className="muted" style={{ width: '45%' }}>{g.chave}</td><td className="path">{g.valor}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Settings2 size={15} /> Ajustes do macOS</span>
          <span className="mini dim">{inv.ajustesCompletos?.length || 0} dominios lidos</span>
        </div>
        {(inv.ajustesCompletos || []).map((dom) => (
          <div key={dom.dominio} style={{ marginBottom: 14 }}>
            <div className="mini" style={{ fontWeight: 600, marginBottom: 6 }}>{dom.dominio}</div>
            <div className="tw">
              <table>
                <tbody>
                  {dom.pares.map((pa, i) => (
                    <tr key={i}><td className="muted" style={{ width: '48%' }}>{pa.chave}</td><td className="path">{pa.valor}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-h"><span className="card-t"><AppWindow size={15} /> Aplicativos instalados ({inv.apps?.length || 0})</span></div>
        <p className="mini muted" style={{ marginTop: 0 }}>
          Os que vieram do Homebrew ja estao no script. Os demais foram baixados na mao ou pela App Store,
          e precisam ser reinstalados um a um.
        </p>
        <div className="row">
          {(inv.apps || []).map((a) => <span key={a.path} className="tag">{a.nome}</span>)}
        </div>
      </div>
    </div>
  );
}

function gerarScript(d, ligadas) {
  const inv = d.inventario;
  const L = [];
  L.push('#!/bin/bash');
  L.push('# Reconstrucao pos-instalacao');
  L.push(`# Gerado de ${d.maquina.host} em ${new Date(d.maquina.gerado).toLocaleString('pt-BR')}`);
  L.push(`# macOS ${d.maquina.macos} · ${d.maquina.arch} · ${d.maquina.cpus} nucleos`);
  L.push('#');
  L.push('# Rode num Mac novo. Cada etapa e independente: se uma falhar, as outras seguem.');
  L.push('set -u');
  L.push('');
  L.push('etapa() { echo; echo "==> $1"; }');
  L.push('tem()   { command -v "$1" >/dev/null 2>&1; }');
  L.push('');
  L.push('etapa "Xcode Command Line Tools"');
  L.push('xcode-select -p >/dev/null 2>&1 || xcode-select --install');
  L.push('');
  L.push('etapa "Homebrew"');
  L.push('tem brew || /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"');
  L.push('eval "$(/opt/homebrew/bin/brew shellenv)" 2>/dev/null || true');
  L.push('');

  for (const s of SECOES) {
    if (!ligadas.has(s.chave)) continue;
    const v = inv[s.chave];
    if (!Array.isArray(v) || !v.length) continue;
    const corpo = s.gerar(v);
    if (!corpo) continue;
    L.push(`etapa "${s.rotulo} (${v.length})"`);
    if (s.chave === 'npmGlobais') L.push('tem npm || { echo "npm ausente, pulando"; }');
    if (s.chave === 'vscodeExt') L.push('tem code || echo "VS Code CLI ausente: instale o app e rode Shell Command: Install code"');
    L.push(corpo);
    L.push('');
  }

  if (inv.dotfiles?.length) {
    L.push(`etapa "Dotfiles (${inv.dotfiles.length})"`);
    L.push('# Estes arquivos vem do backup, nao do script:');
    for (const f of inv.dotfiles) L.push(`#   ${f.nome}`);
    L.push('# rsync -az servidor:/backups/<maquina>/<data>/ ~/');
    L.push('');
  }

  L.push('etapa "Concluido"');
  L.push('echo "Reinicie o terminal para carregar tudo."');
  return L.join('\n');
}
