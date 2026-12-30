'use client';
import { useState, useEffect, useRef } from 'react';
import {
  Sparkles, Trash2, Boxes, Layers, FileCode2, Cog, Package2, Search,
  Apple, Globe, Wrench, Brain, HardDrive, FileX, ScrollText, Check, Zap,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Carregando, Cabecalho, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';
import Apagar from '@/components/Apagar';

const VARREDURAS = [
  { tipo: 'node_modules', icone: Boxes,       titulo: 'Dependências Node' },
  { tipo: 'next',         icone: Layers,      titulo: 'Builds do Next' },
  { tipo: 'pycache',      icone: FileCode2,   titulo: 'Python' },
  { tipo: 'rust',         icone: Cog,         titulo: 'Rust' },
  { tipo: 'gradle',       icone: Wrench,      titulo: 'Gradle e Android' },
  { tipo: 'dist',         icone: Package2,    titulo: 'Saídas de build' },
  { tipo: 'dsstore',      icone: FileX,       titulo: '.DS_Store' },
  { tipo: 'logs',         icone: ScrollText,  titulo: 'Logs grandes' },
];

const ICONE_FAMILIA = {
  'macOS': Apple, 'Navegadores': Globe, 'Desenvolvimento': Wrench,
  'IA': Brain, 'Sistema': HardDrive,
};

export default function Limpeza() {
  const [aba, setAba] = useState('fixos');
  const [dados, setDados] = useState({});
  const [carregando, setCarregando] = useState(false);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const [limpos, setLimpos] = useState([]);      // caminhos que acabaram de sair
  const { avisar } = usarAvisos();
  const anterior = useRef(0);

  const buscar = (tipo, forcar = false) => {
    setAba(tipo); setSel([]);
    if (dados[tipo] && !forcar) return;
    setCarregando(true);
    const t0 = Date.now();
    api(tipo === 'fixos' ? '/api/scan?tipo=fixos' : `/api/scan?tipo=${tipo}`)
      .then((j) => {
        setDados((d) => ({ ...d, [tipo]: j }));
        const itens = j.itens || [];
        const total = itens.reduce((s, i) => s + i.size, 0);
        avisar({
          tipo: 'limpeza', titulo: 'Varredura concluída',
          texto: `${itens.length} alvos, ${bytes(total)} recuperáveis`,
          detalhe: `${((Date.now() - t0) / 1000).toFixed(1)}s`,
        });
      })
      .catch((e) => avisar({ tipo: 'erro', titulo: 'A varredura falhou', texto: e.detalhe }))
      .finally(() => setCarregando(false));
  };

  useEffect(() => { buscar('fixos'); }, []);

  const atual = dados[aba];
  const lista = (atual?.itens || []).filter((i) => !limpos.includes(i.path));
  const total = lista.reduce((s, i) => s + i.size, 0);
  const selTotal = lista.filter((i) => sel.includes(i.path)).reduce((s, i) => s + i.size, 0);

  // agrupa os caches conhecidos por familia
  const familias = {};
  if (aba === 'fixos') for (const i of lista) (familias[i.familia || 'Outros'] ||= []).push(i);

  const aoLimpar = (r) => {
    const removidos = r.resultados.filter((x) => ['removido', 'na lixeira'].includes(x.status)).map((x) => x.path);
    setLimpos((l) => [...l, ...removidos]);       // some com animacao
    anterior.current = r.liberado;
    setSel([]);
    setTimeout(() => { setLimpos([]); buscar(aba, true); }, 900);
  };

  return (
    <div className="fade">
      <Cabecalho
        titulo="Limpeza"
        sub="Caches do macOS, dos navegadores e das ferramentas de desenvolvimento, mais varreduras por tipo de artefato. Tudo aqui e regenerável."
      />

      <div className="card">
        <div className="row" style={{ marginBottom: 14 }}>
          <button className={`btn sm${aba === 'fixos' ? ' primary' : ''}`} onClick={() => buscar('fixos')}>
            <Sparkles size={13} /> Caches conhecidos
          </button>
          {VARREDURAS.map(({ tipo, icone: I, titulo }) => (
            <button key={tipo} className={`btn sm${aba === tipo ? ' primary' : ''}`} onClick={() => buscar(tipo)}>
              <I size={13} /> {titulo}
            </button>
          ))}
          <button className="btn sm ghost" onClick={() => buscar(aba, true)} disabled={carregando}>
            {carregando ? <span className="spin" /> : <Search size={12} />} Revarrer
          </button>
        </div>

        {aba !== 'fixos' && atual && (
          <div className="note" style={{ marginBottom: 14 }}>
            <strong>{atual.label}</strong> — {atual.detalhe}
            <span className={`tag ${atual.risco}`} style={{ marginLeft: 6 }}>risco {atual.risco}</span>
          </div>
        )}

        {carregando && <Carregando texto="Varrendo o disco. A primeira vez demora mais." />}

        {!carregando && atual && (
          <>
            <div className="spread" style={{ marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ gap: 26 }}>
                <div>
                  <div className="stat-k">Recuperável</div>
                  <div className="stat-v contador">{bytes(total)}</div>
                  <div className="stat-s">{lista.length} alvos</div>
                </div>
                {sel.length > 0 && (
                  <div className="fade">
                    <div className="stat-k">Selecionado</div>
                    <div className="stat-v" style={{ color: 'var(--accent)' }}>{bytes(selTotal)}</div>
                    <div className="stat-s">{sel.length} alvos</div>
                  </div>
                )}
              </div>
              <div className="row">
                <button className="btn sm" onClick={() => setSel(lista.map((i) => i.path))}>Marcar tudo</button>
                <button className="btn sm" onClick={() => setSel(lista.filter((i) => i.risco === 'baixo').map((i) => i.path))}>
                  <Zap size={12} /> Só os de risco baixo
                </button>
                <button className="btn sm ghost" onClick={() => setSel([])}>Limpar</button>
                <button className="btn danger" disabled={!sel.length} onClick={() => setDialogo(true)}>
                  <Trash2 size={14} /> Remover ({sel.length})
                </button>
              </div>
            </div>

            {aba === 'fixos' ? (
              Object.entries(familias).sort((a, b) =>
                b[1].reduce((s, i) => s + i.size, 0) - a[1].reduce((s, i) => s + i.size, 0)
              ).map(([fam, itens]) => {
                const I = ICONE_FAMILIA[fam] || Package2;
                const somaFam = itens.reduce((s, i) => s + i.size, 0);
                const todosSel = itens.every((i) => sel.includes(i.path));
                return (
                  <div key={fam} style={{ marginBottom: 18 }}>
                    <div className="spread" style={{ marginBottom: 8 }}>
                      <span className="row" style={{ gap: 7 }}>
                        <I size={13} style={{ color: 'var(--accent)' }} />
                        <strong style={{ fontSize: 13 }}>{fam}</strong>
                        <span className="mini dim">{itens.length} alvos · {bytes(somaFam)}</span>
                      </span>
                      <button className="btn sm ghost" onClick={() => setSel((s) =>
                        todosSel ? s.filter((x) => !itens.some((i) => i.path === x))
                                 : [...new Set([...s, ...itens.map((i) => i.path)])])}>
                        {todosSel ? 'desmarcar grupo' : 'marcar grupo'}
                      </button>
                    </div>
                    <div className="limpeza-grade">
                      {itens.map((i) => (
                        <Cartao key={i.path} i={i} marcado={sel.includes(i.path)} maior={somaFam}
                          aoAlternar={() => setSel((s) => s.includes(i.path) ? s.filter((x) => x !== i.path) : [...s, i.path])} />
                      ))}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="tw">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 30 }}>
                        <input type="checkbox" checked={lista.length > 0 && sel.length === lista.length}
                          onChange={(e) => setSel(e.target.checked ? lista.map((i) => i.path) : [])} />
                      </th>
                      <th>Caminho</th><th className="num">Tamanho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lista.map((i) => (
                      <tr key={i.path} className={limpos.includes(i.path) ? 'saindo' : ''}>
                        <td><input type="checkbox" checked={sel.includes(i.path)}
                          onChange={() => setSel((s) => s.includes(i.path) ? s.filter((x) => x !== i.path) : [...s, i.path])} /></td>
                        <td className="path">{i.path}</td>
                        <td className="num">{bytes(i.size)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {lista.length === 0 && <div className="empty"><Check size={20} className="ok" /><div style={{ marginTop: 6 }}>Nada a limpar aqui. Já está em ordem.</div></div>}
          </>
        )}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Search size={15} /> O equivalente no terminal</span>
          <Copiar texto={`rm -rf ~/Library/Caches/* ~/Library/Logs/*\nrm -rf ~/Library/Saved\\ Application\\ State/*\nfind ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune -not -path '*/lib/node_modules*' -exec rm -rf {} +\nfind ~ -name .DS_Store -type f -delete\nnpm cache clean --force && pnpm store prune\nbrew cleanup --prune=all\nrm -rf ~/Library/Developer/Xcode/DerivedData`} />
        </div>
        <div className="note perigo" style={{ marginBottom: 12 }}>
          <strong>Nunca rode <code className="inline">find ~ -name node_modules</code> sem limitar as pastas.</strong> Ele
          também acha <code className="inline">~/.nvm/.../lib/node_modules</code>, que é o próprio npm e as CLIs globais.
        </div>
        <pre className="code">{`# caches do macOS
rm -rf ~/Library/Caches/* ~/Library/Logs/*
rm -rf ~/Library/Saved\\ Application\\ State/*

# artefatos de projeto, so nas pastas de trabalho
find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune \\
  -not -path '*/lib/node_modules*' -exec rm -rf {} +
find ~ -name .DS_Store -type f -delete

# gerenciadores
npm cache clean --force && pnpm store prune
brew cleanup --prune=all
rm -rf ~/Library/Developer/Xcode/DerivedData`}</pre>
      </div>

      <Apagar alvos={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={aoLimpar} titulo="Limpar alvos selecionados" />
    </div>
  );
}

function Cartao({ i, marcado, maior, aoAlternar }) {
  const frac = maior ? i.size / maior : 0;
  return (
    <button className={`limpeza-cartao${marcado ? ' marcado' : ''}`} onClick={aoAlternar}>
      <span className="spread">
        <span className="name" style={{ fontSize: 12.5 }}>{i.label}</span>
        {marcado && <Check size={13} className="ok" />}
      </span>
      <span className="limpeza-tam">{bytes(i.size)}</span>
      <span className="bar" style={{ marginTop: 6 }}>
        <i style={{ width: `${Math.max(4, frac * 100)}%`, background: i.risco === 'alto' ? 'var(--danger)' : i.risco === 'medio' ? 'var(--warn)' : 'var(--accent)' }} />
      </span>
      <span className="mini dim" style={{ marginTop: 6, display: 'block' }}>{i.detalhe}</span>
      <span className={`tag ${i.risco}`} style={{ marginTop: 7 }}>risco {i.risco}</span>
    </button>
  );
}
