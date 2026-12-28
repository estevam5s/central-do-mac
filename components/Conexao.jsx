'use client';
import { useEffect, useState, createContext, useContext } from 'react';
import { Wifi, WifiOff, Link2, Check, X, Laptop, TriangleAlert, Stethoscope, CircleCheck, CircleX, ExternalLink, Chrome, ArrowLeft } from 'lucide-react';
import { verificar, setPareamento, limparPareamento, getToken, porta, ehLocal, destino } from '@/lib/cliente';

const PASTA = '~/ferramentas/mac-control';
import { diagnosticar, navegador } from '@/lib/diagnostico';

const Ctx = createContext({ estado: 'verificando', agente: null, recarregar: () => {} });
export const useConexao = () => useContext(Ctx);

export function ProvedorConexao({ children }) {
  const [estado, setEstado] = useState('verificando');
  const [agente, setAgente] = useState(null);
  const [erro, setErro] = useState(null);
  // No servidor nao existe navegador, entao ehLocal() responde diferente do
  // cliente. Decidir o que renderizar antes de montar quebra a hidratacao.
  const [montado, setMontado] = useState(false);
  useEffect(() => setMontado(true), []);

  // token vindo no fragmento (#token=...): o navegador nao envia ao servidor,
  // entao ele nunca aparece em log de acesso nem no Referer.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.hash) return;
    const h = new URLSearchParams(window.location.hash.slice(1));
    const t = h.get('token');
    if (!t) return;
    setPareamento(t, h.get('porta') || undefined);
    history.replaceState(null, '', window.location.pathname + window.location.search);
  }, []);

  const testar = async () => {
    setEstado('verificando');
    try {
      const a = await verificar();
      setAgente(a); setErro(null); setEstado('conectado');
    } catch (e) {
      setErro(e); setAgente(null);
      setEstado(e.tipo === 'sem-token' || e.tipo === 'token-invalido' ? 'pareamento'
        : e.tipo === 'origem-nao-autorizada' ? 'origem' : 'offline');
    }
  };
  useEffect(() => { testar(); }, []);

  const conteudo = !montado
    ? <div className="portao"><span className="spin" /></div>
    : estado === 'conectado' || (ehLocal() && estado === 'verificando')
      ? children
      : <Portao estado={estado} erro={erro} aoTentar={testar} />;

  return <Ctx.Provider value={{ estado, agente, erro, recarregar: testar }}>{conteudo}</Ctx.Provider>;
}

/** Indicador compacto para a barra lateral. */
export function Selo() {
  const { estado, agente } = useConexao();
  const mapa = {
    conectado: ['ok', Wifi, agente?.host || 'conectado'],
    verificando: ['dim', Wifi, 'verificando...'],
    pareamento: ['warn', Link2, 'parear'],
    origem: ['warn', TriangleAlert, 'origem'],
    offline: ['bad', WifiOff, 'agente fora do ar'],
  };
  const [cor, I, txt] = mapa[estado] || mapa.offline;
  return (
    <div className="selo" title={ehLocal() ? 'Agente local' : `Falando com ${destino()}`}>
      <I size={11} className={cor} />
      <span className={cor}>{txt}</span>
    </div>
  );
}

function Portao({ estado, erro, aoTentar }) {
  const [tok, setTok] = useState(getToken());
  const [prt, setPrt] = useState(porta());
  const [salvando, setSalvando] = useState(false);
  const [diag, setDiag] = useState(null);
  const [rodando, setRodando] = useState(false);
  const [nav, setNav] = useState({ nome: '' });
  const [origem, setOrigem] = useState('');

  useEffect(() => {
    setNav(navegador());
    setOrigem(window.location.origin);
    (async () => { setRodando(true); setDiag(await diagnosticar()); setRodando(false); })();
  }, []);

  const rodarDiag = async () => {
    setRodando(true);
    setDiag(await diagnosticar());
    setRodando(false);
  };

  const conectar = async (e) => {
    e.preventDefault();
    setSalvando(true);
    setPareamento(tok.trim(), prt);
    const d = await diagnosticar();
    setDiag(d);
    if (!d.causa) await aoTentar();
    setSalvando(false);
  };

  const causa = diag?.causa;
  const local = `http://127.0.0.1:${prt}`;

  return (
    <div className="portao">
      <div className="portao-card">
        {!ehLocal() && (
          <a className="btn ghost sm" href="/conhecer" style={{ marginBottom: 14 }}><ArrowLeft size={14} /> Voltar ao site</a>
        )}
        <div className="row" style={{ gap: 10, marginBottom: 6 }}>
          <span className="brand-mark"><Laptop size={16} /></span>
          <div>
            <div style={{ fontWeight: 600, fontSize: 15 }}>Conectar ao seu Mac</div>
            <div className="mini dim">Esta pagina vem da VPS. Os dados vem da sua maquina, pelo tunel.</div>
          </div>
        </div>

        {/* ---- diagnostico ---- */}
        <div className="card" style={{ margin: '16px 0', background: 'var(--panel-2)' }}>
          <div className="spread" style={{ marginBottom: 10 }}>
            <span className="card-t"><Stethoscope size={14} /> Diagnostico</span>
            <button className="btn sm" onClick={rodarDiag} disabled={rodando}>
              {rodando ? <span className="spin" /> : null} Testar de novo
            </button>
          </div>
          {rodando && !diag && <div className="mini dim">Sondando...</div>}
          {diag?.passos.map((p, i) => (
            <div key={i} className="row" style={{ gap: 8, alignItems: 'flex-start', marginBottom: 8, flexWrap: 'nowrap' }}>
              {p.ok ? <CircleCheck size={14} className="ok" style={{ marginTop: 2, flex: '0 0 14px' }} />
                    : <CircleX size={14} className="bad" style={{ marginTop: 2, flex: '0 0 14px' }} />}
              <div>
                <div className="mini" style={{ fontWeight: 600 }}>{p.titulo}</div>
                {p.detalhe && <div className="mini dim">{p.detalhe}</div>}
              </div>
            </div>
          ))}
          {diag && <div className="mini dim" style={{ marginTop: 6 }}>Navegador: {diag.nav.nome} · origem: {origem}</div>}
        </div>

        {/* ---- caminho garantido ---- */}
        {causa === 'permissao' && (
          <div className="note perigo" style={{ marginBottom: 14 }}>
            <strong>Falta liberar o acesso a rede local.</strong>
            <p className="mini" style={{ margin: '8px 0' }}>
              O {nav.nome} passou a exigir permissao para um site da internet conversar com o
              <code className="inline"> 127.0.0.1</code> da sua maquina. Nao e erro de configuracao: o agente,
              o token e a origem estao todos corretos.
            </p>
            <ol className="mini" style={{ margin: '8px 0 0', paddingLeft: 18, lineHeight: 1.9 }}>
              <li>Clique em <strong>Testar de novo</strong> aqui em cima.</li>
              <li>O {nav.nome} mostra um aviso na barra de endereco pedindo acesso a rede local. Escolha <strong>Permitir</strong>.</li>
              <li>Se ja tiver recusado antes: clique no <strong>cadeado</strong> ao lado do endereco, entre em
                  <strong> Configuracoes do site</strong> e mude <strong>Acesso a rede local</strong> para <strong>Permitir</strong>.</li>
            </ol>
            <div className="mini dim" style={{ marginTop: 10 }}>
              Sem estomago para isso? A versao local nao tem essa exigencia e e identica.
            </div>
            <div style={{ marginTop: 10 }}>
              <a className="btn primary" href={local} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Abrir a versao local ({local})
              </a>
            </div>
          </div>
        )}

        {(causa === 'tunel' || causa === 'vps') && (
          <div className="note perigo" style={{ marginBottom: 14 }}>
            {causa === 'vps'
              ? <><strong>A VPS nao respondeu.</strong> Sem internet, ou o servidor esta fora do ar.</>
              : <><strong>O seu Mac nao esta conectado a VPS.</strong> No Mac, abra o app <strong>Central do Mac</strong>: ele sobe o agente e religa o tunel. Se estiver no proprio Mac, a versao local funciona sem tunel.</>}
            <div style={{ marginTop: 10 }}>
              <a className="btn primary" href={local} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Abrir a versao local ({local})
              </a>
            </div>
            <pre className="code" style={{ marginTop: 10 }}>{`launchctl kickstart -k gui/$(id -u)/com.centraldomac.tunel`}</pre>
          </div>
        )}

        {causa === 'bloqueio' && (
          <div className="note perigo" style={{ marginBottom: 14 }}>
            <strong>Tokens incorretos demais a partir deste IP.</strong> A VPS bloqueou por 15 minutos.
          </div>
        )}

        {(causa === 'navegador' || causa === 'agente') && (
          <div className="note perigo" style={{ marginBottom: 14 }}>
            {causa === 'navegador' ? (
              <>
                <strong>O {nav.nome} nao deixa uma pagina da internet falar com o seu localhost.</strong>
                {nav.nome === 'Brave' && <div className="mini" style={{ marginTop: 6 }}>No Brave: clique no leao na barra de endereco e desative o escudo para este site. Ou use o Chrome.</div>}
                {nav.nome === 'Safari' && <div className="mini" style={{ marginTop: 6 }}>O Safari bloqueia isso de vez, sem opcao para liberar. Use o Chrome.</div>}
              </>
            ) : (
              <><strong>O agente nao respondeu.</strong> Abra o app <strong>Central do Mac</strong>, ou rode <code className="inline">./iniciar.sh</code> no projeto.</>
            )}
            <div style={{ marginTop: 10 }}>
              <a className="btn primary" href={local} target="_blank" rel="noreferrer">
                <ExternalLink size={14} /> Abrir a versao local ({local})
              </a>
            </div>
            <div className="mini dim" style={{ marginTop: 8 }}>
              A versao local tem exatamente as mesmas telas, sem depender do navegador liberar nada. Da para
              instalar como app por ali tambem.
            </div>
          </div>
        )}

        {(causa === 'origem' || causa === 'cors') && (
          <div className="note perigo" style={{ marginBottom: 14 }}>
            <strong>O agente nao reconhece esta origem.</strong> No seu Mac:
            <pre className="code" style={{ marginTop: 8 }}>{`cd ${PASTA}
./parear.sh ${origem}
./parar.sh && ./iniciar.sh`}</pre>
            <div className="mini dim" style={{ marginTop: 6 }}>O reinicio e obrigatorio: as origens sao lidas so na partida.</div>
          </div>
        )}

        {/* ---- formulario ---- */}
        <form onSubmit={conectar}>
          <label className="mini dim">Token de pareamento</label>
          <input type="text" value={tok} onChange={(e) => setTok(e.target.value)}
            placeholder="cole o token mostrado por ./parear.sh" style={{ margin: '6px 0 12px' }} autoFocus />
          <label className="mini dim">Porta do agente</label>
          <input type="text" value={prt} onChange={(e) => setPrt(e.target.value.replace(/\D/g, ''))}
            style={{ margin: '6px 0 16px', width: 120 }} />
          <div className="row">
            <button className="btn primary" type="submit" disabled={!tok || salvando}>
              {salvando ? <span className="spin" /> : <Check size={14} />} Conectar
            </button>
            <button className="btn" type="button" onClick={() => { limparPareamento(); setTok(''); }}>
              <X size={14} /> Limpar
            </button>
            <a className="btn ghost" href={local} target="_blank" rel="noreferrer">
              <ExternalLink size={13} /> versao local
            </a>
          </div>
        </form>

        <div className="mini dim" style={{ marginTop: 18, lineHeight: 1.7 }}>
          Para pegar o token: menu da barra do Mac, <strong>Copiar token de pareamento</strong>. Ou no terminal:
          <pre className="code" style={{ marginTop: 6 }}>{`cd ${PASTA} && ./parear.sh`}</pre>
        </div>
      </div>
    </div>
  );
}
