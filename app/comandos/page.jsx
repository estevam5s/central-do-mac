'use client';
import { useEffect, useState } from 'react';
import { Terminal, Play, ShieldCheck, Wrench, Package, Trash2, ArrowUpCircle, List } from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Copiar, Carregando } from '@/components/ui';

export default function Comandos() {
  const [d, setD] = useState(null);
  const [fer, setFer] = useState(null);
  const [saida, setSaida] = useState(null);
  const [rodando, setRodando] = useState('');

  useEffect(() => {
    api('/api/commands').then(setD);
    api('/api/ferramentas').then(setFer).catch(() => {});
  }, []);

  const executar = async (chave) => {
    setRodando(chave); setSaida(null);
    const r = await api('/api/exec', { method: 'POST', body: JSON.stringify({ chave }) });
    setSaida(r); setRodando('');
  };

  if (!d) return <><Cabecalho titulo="Comandos" sub="Tudo que o painel executa por baixo." /><Carregando texto="Carregando catálogo..." /></>;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Comandos"
        sub="Nenhuma ação do painel e mágica: cada botão vira um destes comandos. Aqui estão todos, com o que fazem e o risco de cada um."
      />

      <div className="card">
        <div className="card-h"><span className="card-t"><Play size={15} /> Console de leitura</span></div>
        <p className="mini muted" style={{ marginTop: 0 }}>
          Apenas comandos que leem o sistema. Não há campo de texto livre de propósito: só esta lista roda, sem shell no meio, então não há como injetar nada.
        </p>
        <div className="row" style={{ margin: '12px 0' }}>
          {d.seguros.map((k) => (
            <button key={k} className="btn sm" disabled={!!rodando} onClick={() => executar(k)}>
              {rodando === k ? <span className="spin" /> : <Terminal size={12} />} {k}
            </button>
          ))}
        </div>
        {saida && (
          <div className="fade">
            <div className="spread" style={{ marginBottom: 6 }}>
              <code className="inline">$ {saida.cmd}</code>
              <span className="row"><span className="mini dim">{saida.ms} ms</span><Copiar texto={saida.saida} rotulo="Copiar saída" /></span>
            </div>
            <pre className="code" style={{ maxHeight: 420 }}>{saida.saida}</pre>
          </div>
        )}
      </div>

      {fer && (
        <div className="card">
          <div className="card-h">
            <span className="card-t"><Wrench size={15} /> Gerenciadores instalados nesta máquina</span>
            <span className="mini dim">{fer.instaladas} de {fer.ferramentas.length} detectados</span>
          </div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Detectado agora, procurando o binário nos caminhos reais. Cada um traz os comandos de listar,
            limpar, remover e atualizar.
          </p>
          <div className="tw">
            <table>
              <thead><tr><th>Ferramenta</th><th>Listar</th><th>Limpar cache</th><th>Remover</th><th>Atualizar</th></tr></thead>
              <tbody>
                {fer.ferramentas.filter((f) => f.instalado).map((f) => (
                  <tr key={f.chave}>
                    <td>
                      <div className="name">{f.nome}</div>
                      <div className="mini dim">{f.versaoTexto}</div>
                      <div className="path">{f.bin}</div>
                    </td>
                    <td><Cmd t={f.listar} icone={List} /></td>
                    <td><Cmd t={f.limpar} icone={Trash2} /></td>
                    <td><Cmd t={f.remover} icone={Package} /></td>
                    <td><Cmd t={f.atualizar} icone={ArrowUpCircle} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {fer.ferramentas.some((f) => !f.instalado) && (
            <div className="mini dim" style={{ marginTop: 12 }}>
              Não encontrados: {fer.ferramentas.filter((f) => !f.instalado).map((f) => f.nome).join(', ')}.
            </div>
          )}
        </div>
      )}

      {d.catalogo.map((g) => (
        <div className="card" key={g.group}>
          <div className="card-h"><span className="card-t"><Terminal size={15} /> {g.group}</span></div>
          <div className="tw">
            <table>
              <thead><tr><th style={{ width: 96 }}>Tipo</th><th>Comando</th><th>O que faz</th><th /></tr></thead>
              <tbody>
                {g.items.map((it) => (
                  <tr key={it.cmd}>
                    <td><span className={`tag ${it.kind}`}>{it.kind}</span></td>
                    <td><code className="inline" style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{it.cmd}</code></td>
                    <td className="muted" style={{ minWidth: 200 }}>{it.desc}</td>
                    <td style={{ width: 1 }}><Copiar texto={it.cmd} rotulo="" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      <div className="card">
        <div className="card-h"><span className="card-t"><ShieldCheck size={15} /> Legenda</span></div>
        <div className="row" style={{ gap: 18 }}>
          <span><span className="tag leitura">leitura</span> <span className="mini muted">só observa, não altera nada</span></span>
          <span><span className="tag escrita">escrita</span> <span className="mini muted">move arquivos, reversível</span></span>
          <span><span className="tag destrutivo">destrutivo</span> <span className="mini muted">remove dados sem volta</span></span>
        </div>
      </div>
    </div>
  );
}

function Cmd({ t, icone: I }) {
  if (!t) return <span className="dim">--</span>;
  return (
    <div className="row" style={{ gap: 4, flexWrap: 'nowrap', alignItems: 'flex-start' }}>
      <I size={11} style={{ color: 'var(--dim)', marginTop: 4, flex: '0 0 11px' }} />
      <code className="inline" style={{ fontSize: 11, wordBreak: 'break-all' }}>{t}</code>
      <Copiar texto={t} rotulo="" />
    </div>
  );
}
