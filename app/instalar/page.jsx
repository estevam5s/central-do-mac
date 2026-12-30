'use client';
import { useEffect, useState } from 'react';
import { Download, Smartphone, MenuSquare, Laptop, Check, Copy, Link2, RefreshCw } from 'lucide-react';
import { ehLocal, destino, modo, getToken, limparPareamento, estadoVps, preferenciaModo, setPreferenciaModo } from '@/lib/cliente';

const PASTA = '/Volumes/Quantix/Document-macos/sistemas/mac-control';
import { Cabecalho, Copiar } from '@/components/ui';
import Parear from '@/components/Parear';
import { useConexao } from '@/components/Conexao';

export default function Instalar() {
  const [prompt, setPrompt] = useState(null);
  const [instalado, setInstalado] = useState(false);
  const [origem, setOrigem] = useState('');
  const { agente, estado, recarregar } = useConexao();
  const [vps, setVps] = useState(null);
  const [pref, setPref] = useState('auto');

  useEffect(() => { setPref(preferenciaModo()); estadoVps().then(setVps); }, [estado]);

  useEffect(() => {
    setOrigem(window.location.origin);
    setInstalado(window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
    const h = (e) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener('beforeinstallprompt', h);
    window.addEventListener('appinstalled', () => setInstalado(true));
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);

  const instalarPWA = async () => {
    if (!prompt) return;
    prompt.prompt();
    const r = await prompt.userChoice;
    if (r.outcome === 'accepted') setInstalado(true);
    setPrompt(null);
  };

  return (
    <div className="fade">
      <Cabecalho
        titulo="Instalar"
        sub="Três formas de usar a Central: como app no navegador, como ícone na barra do Mac, ou como app nativo que sobe o agente."
      />

      <div className="grid g3">
        <div className="card">
          <div className="card-h"><span className="card-t"><Smartphone size={15} /> App no navegador (PWA)</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Instala esta interface como aplicativo, com janela própria e ícone no Dock. Funciona no Mac,
            no iPhone e no Android.
          </p>
          {instalado ? (
            <div className="note"><Check size={13} className="ok" style={{ verticalAlign: -2 }} /> <strong>Já instalado.</strong> Você está usando a versão app.</div>
          ) : prompt ? (
            <button className="btn primary" onClick={instalarPWA}><Download size={14} /> Instalar agora</button>
          ) : (
            <div className="note">
              <strong>Pelo menu do navegador:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
                <li>Chrome / Edge: ícone de instalar na barra de endereço</li>
                <li>Safari no Mac: Arquivo, Adicionar ao Dock</li>
                <li>iPhone: Compartilhar, Adicionar a Tela de Início</li>
              </ul>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><MenuSquare size={15} /> Barra de menus</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            App nativo em Swift no canto direito da barra: anel de disco, RAM em %, os 5 processos mais
            pesados clicáveis para encerrar, portas em escuta e atalhos.
          </p>
          <pre className="code" style={{ fontSize: 11.5 }}>{`cd ${PASTA}
./build/criar-menubar.sh`}</pre>
          <div className="mini dim" style={{ marginTop: 8 }}>
            Para abrir no login: Ajustes do Sistema, Geral, Itens de Inicialização.
          </div>
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><Laptop size={15} /> App do agente</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Instala tudo de uma vez: o agente e o túnel como serviços do macOS (sobem no login e se
            religam sozinhos) e o app Central do Mac, que abre mac.estevamsouza.com.br já pareado.
          </p>
          <pre className="code" style={{ fontSize: 11.5 }}>{`cd ${PASTA}
./bin/instalar-mac.sh`}</pre>
          <div className="mini dim" style={{ marginTop: 8 }}>Instala em ~/Applications. Desfazer: ./bin/instalar-mac.sh --remover</div>
        </div>
      </div>

      <Parear />

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Link2 size={15} /> Conexão com o seu Mac</span>
          <button className="btn sm" onClick={recarregar}><RefreshCw size={13} /> Testar</button>
        </div>
        <table>
          <tbody>
            <tr><td className="muted">Interface servida de</td><td className="num">{origem}</td></tr>
            <tr><td className="muted">Dados vem de</td><td className="num">{destino()}</td></tr>
            {!ehLocal() && <tr><td className="muted">Túnel Mac ↔ VPS</td><td className="num">{vps?.tunel?.online ? <span className="ok">conectado{vps.tunel.host ? ` (${vps.tunel.host})` : ''}</span> : <span className="warn">fora do ar</span>}</td></tr>}
            {!ehLocal() && <tr><td className="muted">Modo</td><td className="num">
              <select value={pref} onChange={(e) => { setPreferenciaModo(e.target.value); setPref(e.target.value); recarregar(); }} style={{ width: 'auto' }}>
                <option value="auto">automático (túnel, e 127.0.0.1 se cair)</option>
                <option value="relay">só pelo túnel da VPS</option>
                <option value="direto">só direto (127.0.0.1)</option>
              </select> <span className="mini dim">em uso: {modo()}</span>
            </td></tr>}
            <tr><td className="muted">Estado</td><td className="num">{estado === 'conectado' ? <span className="ok">conectado</span> : <span className="warn">{estado}</span>}</td></tr>
            {agente && <>
              <tr><td className="muted">Máquina</td><td className="num">{agente.host}</td></tr>
              <tr><td className="muted">Usuário</td><td className="num">{agente.usuario}</td></tr>
              <tr><td className="muted">Agente</td><td className="num">v{agente.versao} · no ar há {Math.round(agente.desde / 60)} min</td></tr>
            </>}
            {!ehLocal() && <tr><td className="muted">Token</td><td className="num">{getToken() ? '••••••••' + getToken().slice(-6) : 'ausente'}</td></tr>}
          </tbody>
        </table>

        {!ehLocal() && (
          <div className="row" style={{ marginTop: 12 }}>
            <button className="btn sm" onClick={() => { limparPareamento(); location.reload(); }}>Desparear este navegador</button>
          </div>
        )}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Copy size={15} /> Autorizar esta origem no agente</span>
          <Copiar texto={`cd ${PASTA}\n./parear.sh ${origem}\n./parar.sh && ./iniciar.sh`} />
        </div>
        <p className="mini muted" style={{ marginTop: 0 }}>
          Pelo túnel da VPS não precisa disto. Só vale para o modo direto (o navegador falando com
          127.0.0.1) a partir de outro endereço. Rode no seu Mac:
        </p>
        <pre className="code">{`cd ${PASTA}
./parear.sh ${origem}
./parar.sh && ./iniciar.sh`}</pre>
      </div>
    </div>
  );
}
