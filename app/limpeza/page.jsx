'use client';
import { useState, useEffect } from 'react';
import { Sparkles, Search, Trash2, Boxes, Layers, FileCode2, Cog, Package2 } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Carregando, Cabecalho, Copiar } from '@/components/ui';
import Apagar from '@/components/Apagar';

const VARREDURAS = [
  { tipo: 'node_modules', icone: Boxes,     titulo: 'Dependencias Node',  hint: 'node_modules em todo o home' },
  { tipo: 'next',         icone: Layers,    titulo: 'Builds do Next',     hint: '.next e .turbo' },
  { tipo: 'pycache',      icone: FileCode2, titulo: 'Python',             hint: '__pycache__ e .venv' },
  { tipo: 'rust',         icone: Cog,       titulo: 'Rust',               hint: 'pastas target' },
  { tipo: 'dist',         icone: Package2,  titulo: 'Saidas de build',    hint: 'dist e out' },
];

export default function Limpeza() {
  const [aba, setAba] = useState('fixos');
  const [dados, setDados] = useState({});
  const [carregando, setCarregando] = useState(false);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);

  const buscar = (tipo, forcar = false) => {
    setAba(tipo); setSel([]);
    if (dados[tipo] && !forcar) return;
    setCarregando(true);
    api(`/api/scan?tipo=${tipo}`)
      .then((j) => setDados((d) => ({ ...d, [tipo]: j })))
      .finally(() => setCarregando(false));
  };

  useEffect(() => { buscar('fixos'); }, []);

  const atual = dados[aba];
  const lista = aba === 'fixos' ? (atual?.itens || []) : (atual?.itens || []);
  const total = lista.reduce((s, i) => s + i.size, 0);
  const selTotal = lista.filter((i) => sel.includes(i.path)).reduce((s, i) => s + i.size, 0);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Limpeza"
        sub="Alvos regeneraveis: caches, dependencias e artefatos de build. Nada aqui contem codigo escrito por voce, mas confira a lista antes de confirmar."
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
        </div>

        {aba !== 'fixos' && atual && (
          <div className="note" style={{ marginBottom: 14 }}>
            <strong>{atual.label}</strong> — {atual.detalhe} <span className={`tag ${atual.risco}`} style={{ marginLeft: 6 }}>risco {atual.risco}</span>
          </div>
        )}

        {carregando && <Carregando texto="Varrendo o disco. A primeira vez demora mais." />}

        {!carregando && atual && (
          <>
            <div className="spread" style={{ marginBottom: 14, paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ gap: 26 }}>
                <div>
                  <div className="stat-k">Encontrado</div>
                  <div className="stat-v">{bytes(total)}</div>
                  <div className="stat-s">{lista.length} alvos</div>
                </div>
                {sel.length > 0 && (
                  <div>
                    <div className="stat-k">Selecionado</div>
                    <div className="stat-v" style={{ color: 'var(--accent)' }}>{bytes(selTotal)}</div>
                    <div className="stat-s">{sel.length} alvos</div>
                  </div>
                )}
              </div>
              <div className="row">
                <button className="btn sm" onClick={() => setSel(lista.map((i) => i.path))}>Marcar tudo</button>
                <button className="btn sm ghost" onClick={() => setSel([])}>Limpar</button>
                <button className="btn danger" disabled={sel.length === 0} onClick={() => setDialogo(true)}>
                  <Trash2 size={14} /> Remover selecionados
                </button>
              </div>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 30 }}>
                      <input type="checkbox" checked={lista.length > 0 && sel.length === lista.length}
                        onChange={(e) => setSel(e.target.checked ? lista.map((i) => i.path) : [])} />
                    </th>
                    <th>{aba === 'fixos' ? 'Cache' : 'Caminho'}</th>
                    <th className="num">Tamanho</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.map((i) => (
                    <tr key={i.path}>
                      <td><input type="checkbox" checked={sel.includes(i.path)}
                        onChange={() => setSel((s) => s.includes(i.path) ? s.filter((x) => x !== i.path) : [...s, i.path])} /></td>
                      <td>
                        {i.label && <div className="name">{i.label} {i.risco && <span className={`tag ${i.risco}`} style={{ marginLeft: 4 }}>{i.risco}</span>}</div>}
                        <div className="path">{i.path}</div>
                        {i.detalhe && <div className="mini dim">{i.detalhe}</div>}
                      </td>
                      <td className="num">{bytes(i.size)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {lista.length === 0 && <div className="empty">Nada encontrado nesta categoria. Ja esta limpo.</div>}
          </>
        )}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Search size={15} /> Os mesmos alvos, direto no terminal</span>
        </div>
        <div className="spread" style={{ marginBottom: 8 }}>
          <span className="mini dim">Se preferir rodar fora do painel</span>
          <Copiar texto={`find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune -not -path '*/lib/node_modules*' -exec rm -rf {} +\nfind ~/Documents ~/Desktop ~/Downloads \\( -name .next -o -name .turbo \\) -type d -prune -exec rm -rf {} +\nnpm cache clean --force\npnpm store prune\nrm -rf ~/.cache/puppeteer ~/.cache/uv\nbrew cleanup --prune=all`} />
        </div>
        <div className="note perigo" style={{ marginBottom: 12 }}>
          <strong>Nunca rode isso em <code className="inline">~</code> inteiro.</strong> Um <code className="inline">find ~ -name node_modules</code> tambem
          acha <code className="inline">~/.nvm/versions/node/*/lib/node_modules</code>, que e o proprio npm e todas as CLIs
          globais. Limite as pastas e exclua <code className="inline">*/lib/node_modules*</code>, como abaixo.
        </div>
        <pre className="code">{`find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune \\
  -not -path '*/lib/node_modules*' -exec rm -rf {} +

find ~/Documents ~/Desktop ~/Downloads \\( -name .next -o -name .turbo \\) \\
  -type d -prune -exec rm -rf {} +

npm cache clean --force
pnpm store prune
rm -rf ~/.cache/puppeteer ~/.cache/uv
brew cleanup --prune=all`}</pre>
      </div>

      <Apagar
        alvos={sel} aberto={dialogo}
        aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); buscar(aba, true); }}
        titulo="Limpar alvos selecionados"
      />
    </div>
  );
}
