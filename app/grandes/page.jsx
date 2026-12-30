'use client';
import { useState } from 'react';
import { Files, Search, Trash2, Eye, EyeOff, House } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';
import Apagar from '@/components/Apagar';

const RAIZES = ['~', '~/Documents', '~/Downloads', '~/Desktop', '~/Library', '~/Movies', '~/Pictures'];
const TAMANHOS = [20, 50, 100, 300, 1000];

export default function Grandes() {
  const [raiz, setRaiz] = useState('~');
  const [min, setMin] = useState(100);
  const [ocultos, setOcultos] = useState(true);
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);
  const { avisar } = usarAvisos();

  const buscar = () => {
    setCarregando(true); setErro(''); setD(null); setSel([]);
    api(`/api/grandes?path=${encodeURIComponent(raiz)}&min=${min}&ocultos=${ocultos ? 1 : 0}`)
      .then((j) => {
        setD(j);
        avisar({
          tipo: j.encontrados ? 'info' : 'sucesso',
          titulo: j.encontrados ? `${j.encontrados} arquivo(s) acima de ${min} MB` : 'Nada grande por aqui',
          texto: j.encontrados ? `somando ${bytes(j.total)}` : `nenhum arquivo acima de ${min} MB em ${raiz}`,
        });
      })
      .catch((e) => { setErro(e.detalhe); avisar({ tipo: 'erro', titulo: 'A busca falhou', texto: e.detalhe }); })
      .finally(() => setCarregando(false));
  };

  const selTotal = (d?.itens || []).filter((i) => sel.includes(i.path)).reduce((s, i) => s + i.size, 0);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Maiores arquivos"
        sub="Caça aos arquivos individuais que mais pesam, inclusive os ocultos que o Finder esconde. Escolha a raiz e o tamanho mínimo."
      />

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          {RAIZES.map((r) => (
            <button key={r} className={`btn sm${raiz === r ? ' primary' : ''}`} onClick={() => setRaiz(r)}>
              {r === '~' ? <House size={12} /> : null} {r}
            </button>
          ))}
        </div>
        <div className="spread">
          <div className="row">
            <span className="mini dim">Acima de</span>
            {TAMANHOS.map((t) => (
              <button key={t} className={`btn sm${min === t ? ' primary' : ''}`} onClick={() => setMin(t)}>{t} MB</button>
            ))}
            <button className="btn sm ghost" onClick={() => setOcultos((v) => !v)}>
              {ocultos ? <Eye size={13} /> : <EyeOff size={13} />} {ocultos ? 'Incluindo ocultos' : 'Ignorando ocultos'}
            </button>
          </div>
          <button className="btn primary" onClick={buscar} disabled={carregando}>
            {carregando ? <span className="spin" /> : <Search size={14} />} Procurar
          </button>
        </div>

        {erro && <div className="note perigo" style={{ marginTop: 14 }}>{erro}</div>}
        {carregando && <Carregando texto="Varrendo o disco arquivo por arquivo. Em ~ isso leva um tempo." />}

        {d && !carregando && (
          <>
            <div className="spread" style={{ margin: '16px 0 14px', paddingBottom: 14, borderBottom: '1px solid var(--line)' }}>
              <div className="row" style={{ gap: 26 }}>
                <div>
                  <div className="stat-k">Encontrados</div>
                  <div className="stat-v">{d.encontrados}</div>
                  <div className="stat-s">somando {bytes(d.total)}</div>
                </div>
                {sel.length > 0 && (
                  <div>
                    <div className="stat-k">Selecionado</div>
                    <div className="stat-v" style={{ color: 'var(--accent)' }}>{bytes(selTotal)}</div>
                    <div className="stat-s">{sel.length} arquivos</div>
                  </div>
                )}
              </div>
              <div className="row">
                <Copiar texto={`find ${raiz} -type f -size +${min}M -exec du -h {} + | sort -rh | head -40`} rotulo="Copiar comando" />
                <button className="btn danger" disabled={!sel.length} onClick={() => setDialogo(true)}>
                  <Trash2 size={14} /> Remover
                </button>
              </div>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 30 }}>
                      <input type="checkbox" checked={d.itens.length > 0 && sel.length === d.itens.length}
                        onChange={(e) => setSel(e.target.checked ? d.itens.map((i) => i.path) : [])} />
                    </th>
                    <th>Arquivo</th><th className="num">Tamanho</th>
                  </tr>
                </thead>
                <tbody>
                  {d.itens.map((i) => (
                    <tr key={i.path}>
                      <td><input type="checkbox" checked={sel.includes(i.path)}
                        onChange={() => setSel((s) => s.includes(i.path) ? s.filter((x) => x !== i.path) : [...s, i.path])} /></td>
                      <td>
                        <div className="name">{i.path.split('/').pop()} {i.oculto && <span className="tag" style={{ marginLeft: 4 }}>oculto</span>}</div>
                        <div className="path">{i.path.split('/').slice(0, -1).join('/')}</div>
                      </td>
                      <td className="num">{bytes(i.size)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {d.encontrados === 0 && <div className="empty">Nenhum arquivo acima de {min} MB nessa raiz.</div>}
            {d.encontrados > d.itens.length && <div className="mini dim" style={{ marginTop: 10 }}>Mostrando os {d.itens.length} maiores de {d.encontrados}.</div>}
          </>
        )}
      </div>

      <Apagar alvos={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); buscar(); }} titulo={`Remover ${sel.length} arquivo(s)`} />
    </div>
  );
}
