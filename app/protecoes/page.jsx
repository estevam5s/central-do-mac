'use client';
import { useEffect, useState } from 'react';
import { ShieldCheck, Lock, TriangleAlert, Network, ListChecks, CircleStop } from 'lucide-react';
import { api } from '@/lib/cliente';
import { Cabecalho, Carregando } from '@/components/ui';

const REGRAS = [
  ['Duas etapas sempre', 'Toda exclusão roda primeiro em modo simulação. O botão de executar só aparece depois que você vê a lista completa e o tamanho de cada item.'],
  ['Lixeira por padrão', 'O modo padrão move para ~/.Trash, restaurável pelo Finder. Apagar em definitivo exige trocar o modo e marcar a caixa de confirmação.'],
  ['Lista de bloqueio', 'Diretórios raiz, /System, /usr, sua pasta pessoal e as pastas-mãe da Library são recusados pelo servidor, mesmo que a interface peça.'],
  ['Profundidade minima', 'Caminhos com menos de três níveis são recusados, para não existir a possibilidade de apagar uma raiz inteira por engano.'],
  ['Ferramentas globais blindadas', 'Qualquer caminho com lib/node_modules e recusado. E ali que vivem o npm, o pnpm e as CLIs globais: apagar essa pasta quebra o ambiente Node inteiro, e nenhuma varredura do painel lista esses caminhos.'],
  ['Aviso de dado único', 'Caminhos com .git, .env, credenciais ou chaves recebem etiqueta de alerta na simulação, porque não são regeneráveis.'],
  ['Sem shell', 'Os comandos rodam via execFile com argumentos separados. Não há interpolação de string, então não existe injeção de comando por nome de arquivo.'],
  ['Somente local', 'Um middleware recusa qualquer requisição cujo host não seja 127.0.0.1. O servidor também só escuta no loopback.'],
  ['Túnel com portão', 'O acesso pela VPS chega por um túnel SSH que o próprio Mac abre, com usuário restrito a encaminhar uma única porta. No Mac, o túnel desemboca num portão que confere o token em tempo constante antes de repassar ao agente, e recusa a rota que revela o token.'],
  ['Relay sem memória', 'A VPS não guarda token nem dado do Mac. Ela repassa a chamada, descarta cookies e cabeçalhos de identificação, e bloqueia por 15 minutos o IP que errar o token 20 vezes.'],
  ['Processos essenciais intocáveis', 'WindowServer, launchd, loginwindow e os outros daemons que sustentam a sessão são recusados. Finder, Dock e terminais avisam antes. O painel nunca usa sudo, então processos de root falham sozinhos.'],
  ['Registro imutável', 'Cada ação vira uma linha em ~/.mac-control/audit.jsonl, incluindo o que foi bloqueado. A interface só lê esse arquivo, nunca escreve por cima.'],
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
        titulo="Proteções"
        sub="O que o painel se recusa a fazer, e por que. Estas regras vivem no servidor, não na interface: burlar a tela não burla a regra."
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
            <div className="card-h"><span className="card-t"><Network size={15} /> Áreas intocáveis (nada lá dentro sai)</span></div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 6 }}>
              {d.protegidos.prefix.map((p) => <code key={p} className="inline" style={{ wordBreak: 'break-all' }}>{p}</code>)}
            </div>
            {d.protegidos.padroes?.length > 0 && (
              <div style={{ marginTop: 12 }}>
                <div className="mini dim" style={{ marginBottom: 6 }}>Padrões recusados em qualquer lugar do disco:</div>
                {d.protegidos.padroes.map((p) => <code key={p} className="inline" style={{ wordBreak: 'break-all' }}>{p}</code>)}
              </div>
            )}
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><TriangleAlert size={15} /> Palavras que disparam alerta de dado único</span></div>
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
            <div className="card-h"><span className="card-t"><ListChecks size={15} /> O que o painel não faz de propósito</span></div>
            <ul className="mini muted" style={{ margin: 0, paddingLeft: 18, lineHeight: 1.9 }}>
              <li>Não usa <code className="inline">sudo</code>. Nada que exija administrador roda por aqui.</li>
              <li>Não aceita comando digitado livremente, só a lista fixa de leitura.</li>
              <li>Não desliga nem reinicia o Mac.</li>
              <li>Encerra processos só com confirmação, e nunca os que sustentam a sessão.</li>
              <li>Não toca em <code className="inline">/System</code>, chaveiro, SSH ou GPG.</li>
              <li>Não envia nada para fora da máquina: sem telemetria, sem rede externa.</li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
