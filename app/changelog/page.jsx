'use client';
import { useState } from 'react';
import { History, Filter, RefreshCw, GitCommit, Package } from 'lucide-react';
import { VERSOES, TIPOS } from '@/lib/changelog';
import { BUILD } from '@/lib/build';
import { Cabecalho } from '@/components/ui';
import { forcarAtualizacao } from '@/components/AvisoVersao';

export default function Changelog() {
  const [filtro, setFiltro] = useState('todos');
  const [atualizando, setAtualizando] = useState(false);

  const total = VERSOES.reduce((s, v) => s + v.mudancas.length, 0);
  const contagem = {};
  for (const v of VERSOES) for (const m of v.mudancas) contagem[m.tipo] = (contagem[m.tipo] || 0) + 1;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Changelog"
        sub="Todas as versoes deste sistema, com o que entrou, o que quebrou e o que foi corrigido. Os erros estao aqui junto com o resto."
        acao={
          <button className="btn" onClick={() => forcarAtualizacao(setAtualizando)} disabled={atualizando}>
            {atualizando ? <span className="spin" /> : <RefreshCw size={14} />} Forcar atualizacao
          </button>
        }
      />

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="stat">
          <div className="stat-k">Versao carregada</div>
          <div className="stat-v">{BUILD.versao}</div>
          <div className="stat-s">build {BUILD.build.split('-')[1]}</div>
        </div>
        <div className="stat">
          <div className="stat-k">Publicada em</div>
          <div className="stat-v" style={{ fontSize: 17 }}>
            {new Date(BUILD.data).toLocaleDateString('pt-BR')}
          </div>
          <div className="stat-s">{new Date(BUILD.data).toLocaleTimeString('pt-BR')}</div>
        </div>
        <div className="stat">
          <div className="stat-k">Commit</div>
          <div className="stat-v" style={{ fontSize: 17, fontFamily: 'var(--mono)' }}>{BUILD.commit || '--'}</div>
          <div className="stat-s">{VERSOES.length} versoes no historico</div>
        </div>
        <div className="stat">
          <div className="stat-k">Mudancas</div>
          <div className="stat-v">{total}</div>
          <div className="stat-s">{contagem.correcao || 0} correcoes · {contagem.seguranca || 0} de seguranca</div>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Filter size={15} /> Filtrar</span>
          <div className="row">
            <button className={`btn sm${filtro === 'todos' ? ' primary' : ''}`} onClick={() => setFiltro('todos')}>
              Todos ({total})
            </button>
            {Object.entries(TIPOS).map(([k, t]) => (
              <button key={k} className={`btn sm${filtro === k ? ' primary' : ''}`} onClick={() => setFiltro(k)}
                style={filtro === k ? { borderColor: t.cor } : undefined}>
                {t.rotulo} ({contagem[k] || 0})
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="linha-tempo">
        {VERSOES.map((v) => {
          const mudancas = v.mudancas.filter((m) => filtro === 'todos' || m.tipo === filtro);
          if (!mudancas.length) return null;
          const atual = v.versao === BUILD.versao;
          return (
            <div key={v.versao} className="versao">
              <div className="versao-marca">
                <span className={`versao-ponto${atual ? ' atual' : ''}`} />
              </div>
              <div className="versao-corpo">
                <div className="card" style={atual ? { borderColor: 'rgba(224,138,76,.45)' } : undefined}>
                  <div className="card-h" style={{ marginBottom: 8 }}>
                    <span className="row" style={{ gap: 9 }}>
                      <Package size={15} style={{ color: atual ? 'var(--accent)' : 'var(--dim)' }} />
                      <span>
                        <span style={{ fontSize: 15, fontWeight: 600 }}>{v.versao}</span>
                        <span className="mini dim" style={{ marginLeft: 8 }}>
                          {new Date(v.data + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })}
                        </span>
                      </span>
                      {atual && <span className="tag accent">voce esta aqui</span>}
                    </span>
                    <span className="mini dim">{mudancas.length} mudanca(s)</span>
                  </div>
                  <div className="mini muted" style={{ marginBottom: 12, fontWeight: 500 }}>{v.titulo}</div>

                  {mudancas.map((m, i) => {
                    const t = TIPOS[m.tipo] || TIPOS.novo;
                    return (
                      <div key={i} className="mudanca">
                        <span className="mudanca-tag" style={{ color: t.cor, borderColor: t.cor + '55', background: t.cor + '14' }}>
                          {t.rotulo}
                        </span>
                        <span className="mini" style={{ lineHeight: 1.6 }}>{m.texto}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
