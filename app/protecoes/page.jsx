'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck, Lock, TriangleAlert, Network, ListChecks, CircleStop } from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Carregando } from '@/components/ui';

const REGRAS = [
  ['Duas etapas sempre', 'Toda exclusao roda primeiro em modo simulacao. O botao de executar so aparece depois que voce ve a lista completa e o tamanho de cada item.'],
  ['Lixeira por padrao', 'O modo padrao move para ~/.Trash, restauravel pelo Finder. Apagar em definitivo exige trocar o modo e marcar a caixa de confirmacao.'],
  ['Lista de bloqueio', 'Diretorios raiz, /System, /usr, sua pasta pessoal e as pastas-mae da Library sao recusados pelo servidor, mesmo que a interface peca.'],
  ['Profundidade minima', 'Caminhos com menos de tres niveis sao recusados, para nao existir a possibilidade de apagar uma raiz inteira por engano.'],
  ['Ferramentas globais blindadas', 'Qualquer caminho com lib/node_modules e recusado. E ali que vivem o npm, o pnpm e as CLIs globais: apagar essa pasta quebra o ambiente Node inteiro, e nenhuma varredura do painel lista esses caminhos.'],
  ['Aviso de dado unico', 'Caminhos com .git, .env, credenciais ou chaves recebem etiqueta de alerta na simulacao, porque nao sao regeneraveis.'],
  ['Sem shell', 'Os comandos rodam via execFile com argumentos separados. Nao ha interpolacao de string, entao nao existe injecao de comando por nome de arquivo.'],
  ['Somente local', 'Um middleware recusa qualquer requisicao cujo host nao seja 127.0.0.1. O servidor tambem so escuta no loopback.'],
  ['Tunel com portao', 'O acesso pela VPS chega por um tunel SSH que o proprio Mac abre, com usuario restrito a encaminhar uma unica porta. No Mac, o tunel desemboca num portao que confere o token em tempo constante antes de repassar ao agente, e recusa a rota que revela o token.'],
  ['Relay sem memoria', 'A VPS nao guarda token nem dado do Mac. Ela repassa a chamada, descarta cookies e cabecalhos de identificacao, e bloqueia por 15 minutos o IP que errar o token 20 vezes.'],
  ['Processos essenciais intocaveis', 'WindowServer, launchd, loginwindow e os outros daemons que sustentam a sessao sao recusados. Finder, Dock e terminais avisam antes. O painel nunca usa sudo, entao processos de root falham sozinhos.'],
  ['Registro imutavel', 'Cada acao vira uma linha em ~/.mac-control/audit.jsonl, incluindo o que foi bloqueado. A interface so le esse arquivo, nunca escreve por cima.'],
];

export default function Protecoes() {
  const [d, setD] = useState(null);
  const [proc, setProc] = useState(null);
  useEffect(() => {
    api('/api/commands').then(setD);
    api('/api/proclist').then((j) => {
      const nunca = [...new Set(j.processos.filter((p) => !p.permitido).map((p) => p.nome))].sort();
      const cuidado = [...new Set(j.processos.filter((p) => p.aviso && p.permitido).map((p) => p.nome))].sort();
      setProc({ nunca, cuidado });
    }).catch(() => {});
  }, []);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Protecoes"
        sub="O que o painel se recusa a fazer, e por que. Estas regras vivem no servidor, nao na interface: burlar a tela nao burla a regra."
      />

      <div className="card">
        <div className="card-h"><span className="card-t"><ShieldCheck size={15} /> Regras em vigor</span></div>
        <div className="grid g2">
          {REGRAS.map(([t, d2]) => (
            <div key={t} style={{ border: '1px solid var(--line)', borderRadius: 8, padding: '12px 14px', background: 'var(--panel-2)' }}>
              <div className="name" style={{ marginBottom: 4 }}>{t}</div>
              <div className="mini muted">{d2}</div>
            </div>
          ))}
        </div>
      </div>

      {!d && <Carregando texto="Carregando listas..." />}

      {d && (
        <>
          <div className="card">
            <div className="card-h"><span className="card-t"><Lock size={15} /> Caminhos travados (nem o painel apaga)</span></div>
            <div className="tw">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 6 }}>
                {d.protegidos.exact.map((p) => <code key={p} className="inline" style={{ wordBreak: 'break-all' }}>{p}</code>)}
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><Network size={15} /> Areas intocaveis (nada la dentro sai)</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 6 }}>
              {d.protegidos.prefix.map((p) => <code key={p} className="inline" style={{ wordBreak: 'break-all' }}>{p}</code>)}
            </div>
            {d.protegidos.padroes?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div className="mini dim" style={{ marginBottom: 6 }}>Padroes recusados em qualquer lugar do disco:</div>
                {d.protegidos.padroes.map((p) => <code key={p} className="inline" style={{ wordBreak: 'break-all' }}>{p}</code>)}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><TriangleAlert size={15} /> Palavras que disparam alerta de dado unico</span></div>
            <div className="row">
              {d.protegidos.sensitive.map((p) => <span key={p} className="tag medio">{p}</span>)}
            </div>
          </div>

          {proc && (
            <div className="card">
              <div className="card-h"><span className="card-t"><CircleStop size={15} /> Processos protegidos, medidos agora</span></div>
              <div className="mini dim" style={{ marginBottom: 8 }}>Recusados de vez ({proc.nunca.length}):</div>
              <div className="row" style={{ marginBottom: 14 }}>
                {proc.nunca.slice(0, 30).map((p) => <span key={p} className="tag alto">{p}</span>)}
              </div>
              <div className="mini dim" style={{ marginBottom: 8 }}>Encerram, mas avisam antes ({proc.cuidado.length}):</div>
              <div className="row">
                {proc.cuidado.map((p) => <span key={p} className="tag medio">{p}</span>)}
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-h"><span className="card-t"><ListChecks size={15} /> O que o painel nao faz de proposito</span></div>
            <ul className="mini muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
              <li>Nao usa <code className="inline">sudo</code>. Nada que exija administrador roda por aqui.</li>
              <li>Nao aceita comando digitado livremente, so a lista fixa de leitura.</li>
              <li>Nao desliga nem reinicia o Mac.</li>
              <li>Encerra processos so com confirmacao, e nunca os que sustentam a sessao.</li>
              <li>Nao toca em <code className="inline">/System</code>, chaveiro, SSH ou GPG.</li>
              <li>Nao envia nada para fora da maquina: sem telemetria, sem rede externa.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
