'use client';
import { useEffect, useState } from 'react';
import { Download, Smartphone, MenuSquare, Laptop, Check, Copy, Link2, RefreshCw } from 'lucide-react';
import { api, ehLocal, base, getToken, limparPareamento } from '@/lib/cliente';
import { Cabecalho, Copiar } from '@/components/ui';
import { useConexao } from '@/components/Conexao';

export default function Instalar() {
  const [prompt, setPrompt] = useState(null);
  const [instalado, setInstalado] = useState(false);
  const [origem, setOrigem] = useState('');
  const { agente, estado, recarregar } = useConexao();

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
        sub="Tres formas de usar a Central: como app no navegador, como icone na barra do Mac, ou como app nativo que sobe o agente."
      />

      <div className="grid g3">
        <div className="card">
          <div className="card-h"><span className="card-t"><Smartphone size={15} /> App no navegador (PWA)</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Instala esta interface como aplicativo, com janela propria e icone no Dock. Funciona no Mac,
            no iPhone e no Android.
          </p>
          {instalado ? (
            <div className="note"><Check size={13} className="ok" style={{ verticalAlign: -2 }} /> <strong>Ja instalado.</strong> Voce esta usando a versao app.</div>
          ) : prompt ? (
            <button className="btn primary" onClick={instalarPWA}><Download size={14} /> Instalar agora</button>
          ) : (
            <div className="note">
              <strong>Pelo menu do navegador:</strong>
              <ul style={{ margin: '6px 0 0', paddingLeft: 18, lineHeight: 1.8 }}>
                <li>Chrome / Edge: icone de instalar na barra de endereco</li>
                <li>Safari no Mac: Arquivo, Adicionar ao Dock</li>
                <li>iPhone: Compartilhar, Adicionar a Tela de Inicio</li>
              </ul>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><MenuSquare size={15} /> Barra de menus</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            App nativo em Swift no canto direito da barra: anel de disco, RAM em %, os 5 processos mais
            pesados clicaveis para encerrar, portas em escuta e atalhos.
          </p>
          <pre className="code" style={{ fontSize: 11.5 }}>{`cd ~/Documents/mac-control
./build/criar-menubar.sh`}</pre>
          <div className="mini dim" style={{ marginTop: 8 }}>
            Para abrir no login: Ajustes do Sistema, Geral, Itens de Inicializacao.
          </div>
        </div>

        <div className="card">
          <div className="card-h"><span className="card-t"><Laptop size={15} /> App do agente</span></div>
          <p className="mini muted" style={{ marginTop: 0 }}>
            Sobe o agente local e abre o painel. E ele que le o seu Mac de verdade, tanto para a versao
            local quanto para a hospedada.
          </p>
          <pre className="code" style={{ fontSize: 11.5 }}>{`./build/criar-app.sh`}</pre>
          <div className="mini dim" style={{ marginTop: 8 }}>Instala em ~/Applications.</div>
        </div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Link2 size={15} /> Conexao com o seu Mac</span>
          <button className="btn sm" onClick={recarregar}><RefreshCw size={13} /> Testar</button>
        </div>
        <table>
          <tbody>
            <tr><td className="muted">Interface servida de</td><td className="num">{origem}</td></tr>
            <tr><td className="muted">Dados vem de</td><td className="num">{ehLocal() ? 'mesma origem (agente local)' : base()}</td></tr>
            <tr><td className="muted">Estado</td><td className="num">{estado === 'conectado' ? <span className="ok">conectado</span> : <span className="warn">{estado}</span>}</td></tr>
            {agente && <>
              <tr><td className="muted">Maquina</td><td className="num">{agente.host}</td></tr>
              <tr><td className="muted">Usuario</td><td className="num">{agente.usuario}</td></tr>
              <tr><td className="muted">Agente</td><td className="num">v{agente.versao} · no ar ha {Math.round(agente.desde / 60)} min</td></tr>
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
          <Copiar texto={`cd ~/Documents/mac-control\n./parear.sh ${origem}\n./parar.sh && ./iniciar.sh`} />
        </div>
        <p className="mini muted" style={{ marginTop: 0 }}>
          Se voce abrir a Central por outro endereco, o agente vai recusar ate que essa origem seja
          liberada. Rode no seu Mac:
        </p>
        <pre className="code">{`cd ~/Documents/mac-control
./parear.sh ${origem}
./parar.sh && ./iniciar.sh`}</pre>
      </div>
    </div>
  );
}
