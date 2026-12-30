'use client';
import { useEffect, useState } from 'react';
import {
  Layers, Package, FileCode2, Terminal, Cpu, Cloud, ShieldCheck, Boxes, Code2,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando } from '@/components/ui';
import Logo, { corDe } from '@/components/Logo';

/** Cada peca, com o icone da marca e o motivo de estar aqui. */
const PILHA = [
  { grupo: 'Interface', itens: [
    { icone: 'Nextdotjs', nome: 'Next.js', papel: 'App Router', porque: 'Rotas por pasta, Server Components e API no mesmo projeto. Um só build serve o agente local e a casca hospedada.' },
    { icone: 'React', nome: 'React', papel: 'Componentes', porque: 'Estado da interface e hooks. Toda página é um Client Component, porque os dados vêm do agente em tempo real.' },
    { icone: 'Css', nome: 'CSS', papel: 'Estilo próprio', porque: 'Sem framework: variáveis CSS, grid e flex escritos à mão. Tema grafite e cobre, responsivo até 375px.' },
    { icone: 'Threedotjs', nome: 'Three.js', papel: 'Mapa 3D das portas', porque: 'A cena de processos em órbita na rota Portas. WebGL puro, com limpeza de geometria e material ao desmontar.' },
    { icone: 'Lucide', nome: 'Lucide', papel: 'Ícones da interface', porque: 'Traçado consistente e leve, importado por ícone.' },
    { icone: 'Simpleicons', nome: 'Simple Icons', papel: 'Logotipos das marcas', porque: 'Os SVGs oficiais desta página. Nada vem da internet.' },
  ]},
  { grupo: 'Execução', itens: [
    { icone: 'Nodedotjs', nome: 'Node.js', papel: 'Agente local', porque: 'Lê a máquina de verdade chamando as ferramentas do macOS por execFile, sem shell no meio.' },
    { icone: 'Javascript', nome: 'JavaScript', papel: 'Linguagem', porque: 'Sem etapa de compilação de tipos. O verificador de imports cobre a classe de erro que TypeScript pegaria aqui.' },
    { icone: 'Swift', nome: 'Swift', papel: 'App da barra de menus', porque: 'AppKit nativo com NSStatusItem. Anel animado a 30 fps, sem Electron e sem dependência.' },
    { icone: 'Apple', nome: 'macOS', papel: 'Fonte dos dados', porque: 'du, lsof, ps, vm_stat, ioreg, system_profiler, plutil, sips, launchctl, pmset e defaults.' },
  ]},
  { grupo: 'Distribuição', itens: [
    { icone: 'Docker', nome: 'Docker', papel: 'Interface na VPS', porque: 'A interface roda num contêiner na VPS Contabo, em mac.estevamsouza.com.br. A VPS não lê nada: só desenha e repassa ao Mac.' },
    { icone: 'Traefikproxy', nome: 'Traefik', papel: 'HTTPS e roteamento', porque: 'O proxy do EasyPanel termina o TLS com Let\'s Encrypt e entrega ao contêiner, com HSTS e cabeçalhos de segurança.' },
    { icone: 'Ubuntu', nome: 'Túnel SSH reverso', papel: 'Mac ligado à VPS', porque: 'O Mac abre a conexão (nunca o contrário), com usuário restrito que só pode encaminhar uma porta. Do lado do Mac, um portão exige o token antes de tocar no agente.' },
    { icone: 'Pwa', nome: 'PWA', papel: 'App instalável', porque: 'Manifest, service worker que cacheia apenas a casca, e atalhos. Instala no Mac, no iPhone e no Android.' },
    { icone: 'Github', nome: 'GitHub', papel: 'Código', porque: 'Repositório privado. Credenciais ficam fora por .gitignore e o remote não carrega token.' },
    { icone: 'Openssh', nome: 'OpenSSH', papel: 'Backup na VPS', porque: 'rsync sobre SSH com chave dedicada. A senha de root nunca entra no sistema.' },
  ]},
];

const PRINCIPIOS = [
  { icone: ShieldCheck, titulo: 'Sem shell', texto: 'Todo comando roda por execFile com argumentos separados. Nome de arquivo nunca vira comando.' },
  { icone: ShieldCheck, titulo: 'Sem sudo', texto: 'Nada que exija administrador roda pelo painel. O que precisa, ele mostra para você rodar.' },
  { icone: ShieldCheck, titulo: 'Duas etapas', texto: 'Exclusão e encerramento simulam primeiro e exigem confirmação explícita.' },
  { icone: ShieldCheck, titulo: 'Registro append-only', texto: 'Tudo, inclusive o que foi bloqueado, vai para ~/.mac-control/audit.jsonl.' },
];

export default function Tecnologias() {
  const [d, setD] = useState(null);
  useEffect(() => { api('/api/tecnologias').then(setD).catch(() => {}); }, []);

  const totalLinhas = d?.porExtensao?.reduce((s, x) => s + x.linhas, 0) || 0;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Tecnologias"
        sub="Com o que este sistema foi construído, e por que cada peça está aqui. Os números são lidos do próprio projeto agora."
      />

      {d && (
        <div className="grid g4" style={{ marginBottom: 14 }}>
          <div className="stat"><div className="stat-k">Rotas</div><div className="stat-v">{d.projeto.rotas}</div><div className="stat-s">{d.projeto.apis} endpoints de API</div></div>
          <div className="stat"><div className="stat-k">Linhas de código</div><div className="stat-v">{totalLinhas.toLocaleString('pt-BR')}</div><div className="stat-s">{d.porExtensao.reduce((s, x) => s + x.arquivos, 0)} arquivos</div></div>
          <div className="stat"><div className="stat-k">Dependências</div><div className="stat-v">{d.dependencias.length}</div><div className="stat-s">de produção e build</div></div>
          <div className="stat"><div className="stat-k">Node</div><div className="stat-v" style={{ fontSize: 18 }}>{d.projeto.node}</div><div className="stat-s">{d.projeto.plataforma}</div></div>
        </div>
      )}

      {PILHA.map((g) => (
        <div className="card" key={g.grupo}>
          <div className="card-h"><span className="card-t"><Layers size={15} /> {g.grupo}</span></div>
          <div className="tec-grade">
            {g.itens.map((t) => (
              <div key={t.nome} className="tec" style={{ '--tec-cor': corDe(t.icone) }}>
                <div className="tec-topo">
                  <span className="tec-logo"><Logo nome={t.icone} titulo={t.nome} tamanho={26} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="name">{t.nome}</div>
                    <div className="mini dim">{t.papel}</div>
                  </div>
                </div>
                <div className="mini muted" style={{ marginTop: 9, lineHeight: 1.55 }}>{t.porque}</div>
              </div>
            ))}
          </div>
        </div>
      ))}

      {d && (
        <div className="grid g2">
          <div className="card">
            <div className="card-h"><span className="card-t"><FileCode2 size={15} /> Código por linguagem</span></div>
            {d.porExtensao.slice(0, 8).map((x) => {
              const max = d.porExtensao[0].linhas || 1;
              return (
                <div key={x.ext} className="barra-proc">
                  <div className="spread">
                    <span className="name" style={{ fontSize: 12.5 }}>{x.ext}</span>
                    <span className="mini dim">{x.linhas.toLocaleString('pt-BR')} linhas · {x.arquivos} arq · {bytes(x.bytes)}</span>
                  </div>
                  <div className="bar" style={{ marginTop: 6 }}>
                    <i style={{ width: `${(x.linhas / max) * 100}%`, transition: 'width .6s ease' }} />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="card">
            <div className="card-h"><span className="card-t"><Package size={15} /> Dependências instaladas</span></div>
            <div className="tw">
              <table>
                <thead><tr><th>Pacote</th><th className="num">Declarada</th><th className="num">Instalada</th></tr></thead>
                <tbody>
                  {d.dependencias.map((p) => (
                    <tr key={p.nome}>
                      <td className="name">{p.nome}</td>
                      <td className="num dim">{p.faixa}</td>
                      <td className="num">{p.instalada || <span className="bad">ausente</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="note" style={{ marginTop: 12 }}>
              Seis dependências no total. Tudo mais é escrito à mão: o CSS, os gráficos SVG, o
              cliente HTTP, o sistema de avisos e o motor de regras do agente.
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="card-h"><span className="card-t"><ShieldCheck size={15} /> Princípios que o código segue</span></div>
        <div className="grid g4">
          {PRINCIPIOS.map((p) => {
            const I = p.icone;
            return (
              <div key={p.titulo} style={{ border: '1px solid var(--line)', borderRadius: 9, padding: '12px 14px', background: 'var(--panel-2)' }}>
                <div className="row" style={{ gap: 7, marginBottom: 5 }}>
                  <I size={13} style={{ color: 'var(--ok)' }} />
                  <span className="name" style={{ fontSize: 12.5 }}>{p.titulo}</span>
                </div>
                <div className="mini muted">{p.texto}</div>
              </div>
            );
          })}
        </div>
      </div>

      {d?.projeto?.swift && (
        <div className="card">
          <div className="card-h"><span className="card-t"><Terminal size={15} /> Ambiente de build</span></div>
          <table>
            <tbody>
              <tr><td className="muted">Node</td><td className="num">{d.projeto.node}</td></tr>
              <tr><td className="muted">Swift</td><td className="num">{d.projeto.swift}</td></tr>
              <tr><td className="muted">Plataforma</td><td className="num">{d.projeto.plataforma}</td></tr>
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
