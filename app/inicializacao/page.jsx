'use client';
import { useEffect, useState } from 'react';
import { Rocket, RefreshCw, Trash2, CircleCheck, CircleOff, Apple } from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, tempo, Cabecalho, Carregando, Copiar } from '@/components/ui';
import Apagar from '@/components/Apagar';

export default function Inicializacao() {
  const [d, setD] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [mostrarApple, setMostrarApple] = useState(false);
  const [sel, setSel] = useState([]);
  const [dialogo, setDialogo] = useState(false);

  const carregar = () => {
    setCarregando(true);
    api('/api/inicializacao').then(setD).finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  const lista = (d?.plists || []).filter((p) => mostrarApple || !p.apple);

  return (
    <div className="fade">
      <Cabecalho
        titulo="Inicializacao"
        sub="Tudo que o macOS carrega sozinho: agentes, daemons e itens de login. E aqui que programas desinstalados deixam restos rodando em segundo plano."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reler</button>}
      />

      {carregando && !d && <Carregando texto="Lendo LaunchAgents e LaunchDaemons..." />}

      {d && (
        <>
          <div className="grid g3" style={{ marginBottom: 14 }}>
            <div className="stat"><div className="stat-k">Agentes e daemons</div><div className="stat-v">{d.plists.length}</div><div className="stat-s">{d.naoApple} de terceiros</div></div>
            <div className="stat"><div className="stat-k">Carregados agora</div><div className="stat-v ok">{d.plists.filter((p) => p.carregado).length}</div></div>
            <div className="stat"><div className="stat-k">Abrem no login</div><div className="stat-v">{d.loginItems.length}</div><div className="stat-s">apps, nao daemons</div></div>
          </div>

          {d.loginItems.length > 0 && (
            <div className="card">
              <div className="card-h"><span className="card-t"><Rocket size={15} /> Apps que abrem no login</span></div>
              <div className="row">{d.loginItems.map((l) => <span key={l} className="tag accent">{l}</span>)}</div>
              <div className="note" style={{ marginTop: 12 }}>
                Estes se removem em Ajustes do Sistema, Geral, Itens de Inicializacao. O painel nao mexe neles.
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Rocket size={15} /> Agentes e daemons</span>
              <div className="row">
                <button className={`btn sm${mostrarApple ? ' primary' : ''}`} onClick={() => setMostrarApple((v) => !v)}>
                  <Apple size={12} /> {mostrarApple ? 'Mostrando os da Apple' : 'Ocultando os da Apple'}
                </button>
                {sel.length > 0 && <button className="btn sm danger" onClick={() => setDialogo(true)}><Trash2 size={13} /> Remover {sel.length}</button>}
              </div>
            </div>

            <div className="tw">
              <table>
                <thead>
                  <tr><th style={{ width: 30 }} /><th>Label</th><th>Executa</th><th>Escopo</th><th>Estado</th><th className="num">Modificado</th></tr>
                </thead>
                <tbody>
                  {lista.map((p) => (
                    <tr key={p.path}>
                      <td>
                        <input type="checkbox" disabled={!p.gerenciavel} title={p.gerenciavel ? '' : 'Exige administrador'}
                          checked={sel.includes(p.path)}
                          onChange={() => setSel((s) => s.includes(p.path) ? s.filter((x) => x !== p.path) : [...s, p.path])} />
                      </td>
                      <td>
                        <div className="name">{p.label} {p.apple && <span className="tag" style={{ marginLeft: 4 }}>Apple</span>}</div>
                        <div className="path">{p.path}</div>
                      </td>
                      <td className="path" style={{ maxWidth: 260 }}>{p.alvo || '--'}</td>
                      <td className="mini muted">{p.escopo}</td>
                      <td>
                        {p.carregado
                          ? <span className="tag baixo"><CircleCheck size={10} /> {p.pid ? `rodando (${p.pid})` : 'carregado'}</span>
                          : <span className="tag"><CircleOff size={10} /> parado</span>}
                        {p.noLogin && <div className="mini dim">no login</div>}
                      </td>
                      <td className="num dim">{tempo(p.mtime)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div className="card-h">
              <span className="card-t"><Rocket size={15} /> Gerenciar pelo terminal</span>
              <Copiar texto={`launchctl list\nlaunchctl bootout gui/$(id -u)/<label>\nlaunchctl disable gui/$(id -u)/<label>\nlaunchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/<label>.plist`} />
            </div>
            <pre className="code">{`launchctl list                                        # tudo carregado
launchctl bootout gui/$(id -u)/<label>                # descarregar agora
launchctl disable gui/$(id -u)/<label>                # nao carregar mais
launchctl bootstrap gui/$(id -u) <plist>              # carregar de volta

# daemons do sistema exigem sudo:
sudo launchctl bootout system/<label>`}</pre>
          </div>
        </>
      )}

      <Apagar alvos={sel} aberto={dialogo} aoFechar={() => setDialogo(false)}
        aoConcluir={() => { setSel([]); carregar(); }} titulo="Remover agentes selecionados" />
    </div>
  );
}
