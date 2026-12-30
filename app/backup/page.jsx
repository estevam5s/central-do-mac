'use client';
import { useEffect, useState, useRef } from 'react';
import {
  Server, RefreshCw, Upload, FolderTree, Check, TriangleAlert, KeyRound,
  Copy, HardDrive, Clock,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, tempo, Cabecalho, Carregando, Copiar } from '@/components/ui';
import { usarAvisos } from '@/components/Avisos';

const SUGESTOES = [
  { path: '~/Documents', rotulo: 'Documents' },
  { path: '~/Desktop', rotulo: 'Desktop' },
  { path: '~/Pictures', rotulo: 'Pictures' },
  { path: '~/Movies', rotulo: 'Movies' },
  { path: '~/Music', rotulo: 'Music' },
  { path: '~/Downloads', rotulo: 'Downloads' },
  { path: '~/.zshrc', rotulo: '.zshrc' },
  { path: '~/.gitconfig', rotulo: '.gitconfig' },
  { path: '~/.ssh/config', rotulo: '.ssh/config' },
];

export default function Backup() {
  const [est, setEst] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [sel, setSel] = useState([]);
  const [manual, setManual] = useState('');
  const [rotulo, setRotulo] = useState('');
  const [comprimir, setComprimir] = useState(true);
  const [excluirCaches, setExcluirCaches] = useState(true);
  const [tarefa, setTarefa] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [tamanhos, setTamanhos] = useState({});
  const relogio = useRef(null);
  const avisoRef = useRef(null);
  const { avisar, atualizar } = usarAvisos();

  const carregar = () => {
    setCarregando(true);
    api('/api/vps?acao=listar').then(setEst).finally(() => setCarregando(false));
  };
  useEffect(carregar, []);

  // acompanha a tarefa em andamento
  useEffect(() => {
    if (!tarefa) return;
    if (['concluida', 'falhou'].includes(tarefa.estado)) {
      clearInterval(relogio.current);
      if (avisoRef.current) {
        const ok = tarefa.estado === 'concluida';
        atualizar(avisoRef.current, {
          tipo: ok ? 'sucesso' : 'erro',
          titulo: ok ? (tarefa.dryRun ? 'Simulação concluída' : 'Backup enviado') : 'O envio falhou',
          texto: ok
            ? `${tarefa.tamanhoRemoto ? bytes(tarefa.tamanhoRemoto) : ''} em ${tarefa.destino.split('/').pop()}`
            : `código ${tarefa.codigo}`,
          detalhe: tarefa.destino, progresso: undefined, duracao: ok ? 9000 : 14000,
        });
        avisoRef.current = null;
      }
      return;
    }
    if (avisoRef.current) {
      atualizar(avisoRef.current, {
        progresso: tarefa.progresso || 0,
        texto: `${tarefa.progresso || 0}% · ${tarefa.velocidade || 'iniciando'}`,
        detalhe: tarefa.enviado ? `${bytes(tarefa.enviado)} enviados` : undefined,
      });
    }
    relogio.current = setInterval(() => {
      api(`/api/vps/backup?id=${tarefa.id}`).then(setTarefa).catch(() => {});
    }, 1200);
    return () => clearInterval(relogio.current);
  }, [tarefa?.id, tarefa?.estado]);

  const medir = async (p) => {
    if (tamanhos[p] !== undefined) return;
    setTamanhos((t) => ({ ...t, [p]: null }));
    try {
      const d = await api(`/api/du?path=${encodeURIComponent(p)}`);
      setTamanhos((t) => ({ ...t, [p]: d.total }));
    } catch { setTamanhos((t) => ({ ...t, [p]: 0 })); }
  };

  const alternar = (p) => {
    setSel((s) => s.includes(p) ? s.filter((x) => x !== p) : [...s, p]);
    medir(p);
  };

  const enviar = async (dryRun) => {
    setEnviando(true);
    try {
      avisoRef.current = avisar({
        tipo: 'envio', titulo: dryRun ? 'Simulando o envio' : 'Enviando para a VPS',
        texto: `${sel.length} item(ns)`, progresso: 0,
      });
      const r = await api('/api/vps/backup', {
        method: 'POST',
        body: JSON.stringify({ caminhos: sel, rotulo, dryRun, comprimir, excluirCaches }),
      });
      setTarefa(r.tarefa);
    } catch (e) {
      if (avisoRef.current) { atualizar(avisoRef.current, { tipo: 'erro', titulo: 'Não consegui iniciar', texto: e.detalhe, progresso: undefined, duracao: 12000 }); avisoRef.current = null; }
      else avisar({ tipo: 'erro', titulo: 'Não consegui iniciar', texto: e.detalhe });
    }
    setEnviando(false);
  };

  const totalSel = sel.reduce((s, p) => s + (tamanhos[p] || 0), 0);

  if (carregando && !est) return <><Cabecalho titulo="Backup na VPS" sub="Enviar o que importa para o seu servidor." /><Carregando texto="Falando com a VPS..." /></>;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Backup na VPS"
        sub="Escolhe o que quer guardar, o painel cria uma pasta nova na VPS com data e hora e envia por rsync sobre SSH."
        acao={<button className="btn" onClick={carregar} disabled={carregando}>{carregando ? <span className="spin" /> : <RefreshCw size={14} />} Reler</button>}
      />

      {!est?.pronto && <Bloqueio est={est} aoTentar={carregar} />}

      {est?.pronto && (
        <>
          <div className="grid g4" style={{ marginBottom: 14 }}>
            <div className="stat">
              <div className="stat-k">Servidor</div>
              <div className="stat-v" style={{ fontSize: 16 }}>{est.remoto.host}</div>
              <div className="stat-s">{est.vps.host} · {est.remoto.so}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Disco da VPS</div>
              <div className="stat-v">{est.remoto.disco ? bytes(est.remoto.disco.livre) : '--'}</div>
              <div className="stat-s">livres de {est.remoto.disco ? bytes(est.remoto.disco.total) : '--'}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Backups lá</div>
              <div className="stat-v">{est.backups?.length || 0}</div>
              <div className="stat-s">{est.remoto.rsync ? 'rsync presente' : 'rsync ausente na VPS'}</div>
            </div>
            <div className="stat">
              <div className="stat-k">Selecionado</div>
              <div className="stat-v" style={{ color: sel.length ? 'var(--accent)' : undefined }}>{sel.length ? bytes(totalSel) : '0'}</div>
              <div className="stat-s">{sel.length} itens</div>
            </div>
          </div>

          {tarefa && <Andamento t={tarefa} aoFechar={() => { setTarefa(null); carregar(); }} />}

          <div className="card">
            <div className="card-h"><span className="card-t"><FolderTree size={15} /> O que enviar</span></div>
            <div className="row" style={{ marginBottom: 12 }}>
              {SUGESTOES.map((s) => (
                <button key={s.path} className={`btn sm${sel.includes(s.path) ? ' primary' : ''}`} onClick={() => alternar(s.path)}>
                  {sel.includes(s.path) && <Check size={12} />} {s.rotulo}
                  {tamanhos[s.path] > 0 && <span className="dim"> · {bytes(tamanhos[s.path])}</span>}
                  {tamanhos[s.path] === null && <span className="spin" style={{ width: 9, height: 9 }} />}
                </button>
              ))}
            </div>

            <div className="row" style={{ flexWrap: 'nowrap', marginBottom: 12 }}>
              <input type="text" placeholder="ou digite um caminho: ~/Projetos/algo" value={manual}
                onChange={(e) => setManual(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && manual.trim()) { alternar(manual.trim()); setManual(''); } }} />
              <button className="btn" disabled={!manual.trim()} onClick={() => { alternar(manual.trim()); setManual(''); }}>Adicionar</button>
            </div>

            {sel.length > 0 && (
              <div className="tw" style={{ marginBottom: 12 }}>
                <table>
                  <thead><tr><th>Caminho</th><th className="num">Tamanho</th><th /></tr></thead>
                  <tbody>
                    {sel.map((p) => (
                      <tr key={p}>
                        <td className="path">{p}</td>
                        <td className="num">{tamanhos[p] === null ? <span className="spin" /> : tamanhos[p] ? bytes(tamanhos[p]) : '--'}</td>
                        <td style={{ width: 1 }}><button className="btn sm ghost" onClick={() => setSel((s) => s.filter((x) => x !== p))}>remover</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="row" style={{ marginBottom: 12 }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <label className="mini dim">Rótulo da pasta (opcional)</label>
                <input type="text" value={rotulo} onChange={(e) => setRotulo(e.target.value)} placeholder="ex: antes-da-formatação" style={{ marginTop: 5 }} />
              </div>
            </div>
            <div className="row" style={{ marginBottom: 14 }}>
              <label className="row" style={{ gap: 7, cursor: 'pointer' }}>
                <input type="checkbox" checked={excluirCaches} onChange={(e) => setExcluirCaches(e.target.checked)} />
                <span className="mini">Pular node_modules, .next, caches e .DS_Store</span>
              </label>
              <label className="row" style={{ gap: 7, cursor: 'pointer' }}>
                <input type="checkbox" checked={comprimir} onChange={(e) => setComprimir(e.target.checked)} />
                <span className="mini">Comprimir durante o envio</span>
              </label>
            </div>

            <div className="note" style={{ marginBottom: 14 }}>
              Vai criar <code className="inline">/backups/{est.maquina}/{'<data-hora>'}{rotulo ? `_${rotulo}` : ''}</code> na VPS.
              Nada e apagado lá nem aqui: o rsync só copia.
            </div>

            <div className="row">
              <button className="btn" disabled={!sel.length || enviando} onClick={() => enviar(true)}>
                {enviando ? <span className="spin" /> : <Check size={14} />} Simular primeiro
              </button>
              <button className="btn primary" disabled={!sel.length || enviando} onClick={() => enviar(false)}>
                {enviando ? <span className="spin" /> : <Upload size={14} />} Enviar para a VPS
              </button>
            </div>
          </div>

          {est.backups?.length > 0 && (
            <div className="card">
              <div className="card-h"><span className="card-t"><Clock size={15} /> Backups já na VPS</span></div>
              <div className="tw">
                <table>
                  <thead><tr><th>Pasta</th><th className="num">Tamanho</th><th className="num">Quando</th></tr></thead>
                  <tbody>
                    {est.backups.map((b) => (
                      <tr key={b.caminho}>
                        <td className="path">{b.caminho}</td>
                        <td className="num">{b.tamanho ? bytes(b.tamanho) : '--'}</td>
                        <td className="num dim">{tempo(b.quando)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="spread" style={{ marginTop: 12 }}>
                <span className="mini dim">Para baixar de volta</span>
                <Copiar texto={`rsync -az --info=progress2 -e "ssh -i ~/.ssh/mac-control-vps" ${est.vps.usuario}@${est.vps.host}:/backups/${est.maquina}/<pasta>/ ~/Restaurado/`} />
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Bloqueio({ est, aoTentar }) {
  if (!est) return null;
  if (est.motivo === 'sem-config') {
    return <div className="note perigo"><strong>VPS não configurada.</strong> {est.detalhe}</div>;
  }
  if (est.motivo === 'sem-chave') {
    return <div className="note perigo"><strong>Chave SSH ausente.</strong> Rode <code className="inline">ssh-keygen -t ed25519 -f ~/.ssh/mac-control-vps -N ""</code></div>;
  }
  const cmd = `ssh-copy-id -i ~/.ssh/mac-control-vps.pub -p ${est.vps.porta} ${est.vps.usuario}@${est.vps.host}`;
  return (
    <div className="card">
      <div className="card-h"><span className="card-t"><KeyRound size={15} /> Falta autorizar esta chave na VPS</span></div>
      <div className="note perigo" style={{ marginBottom: 12 }}>
        <TriangleAlert size={13} style={{ verticalAlign: -2 }} /> <strong>
          {est.motivo === 'chave-nao-autorizada' ? 'A VPS respondeu, mas recusou a chave.' : `Não alcancei ${est.vps.host}.`}
        </strong>
        <div className="mini" style={{ marginTop: 6 }}>{est.detalhe}</div>
      </div>
      <p className="mini muted" style={{ marginTop: 0 }}>
        Rode no seu terminal e digite a senha de root quando ele pedir. E a única vez: depois disso o
        painel usa só a chave, e a senha nunca passa por aqui.
      </p>
      <div className="spread" style={{ marginBottom: 8 }}>
        <span className="mini dim">uma vez só</span>
        <Copiar texto={cmd} />
      </div>
      <pre className="code">{cmd}</pre>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn primary" onClick={aoTentar}><RefreshCw size={14} /> Já autorizei, testar</button>
      </div>
      {est.chave?.publica && (
        <>
          <div className="mini dim" style={{ marginTop: 14, marginBottom: 6 }}>Ou cole isto no ~/.ssh/authorized_keys da VPS:</div>
          <pre className="code" style={{ fontSize: 11 }}>{est.chave.publica}</pre>
        </>
      )}
    </div>
  );
}

function Andamento({ t, aoFechar }) {
  const fim = ['concluida', 'falhou'].includes(t.estado);
  const cor = t.estado === 'falhou' ? 'var(--danger)' : t.estado === 'concluida' ? 'var(--ok)' : 'var(--accent)';
  return (
    <div className="card" style={{ borderColor: cor + '55' }}>
      <div className="card-h">
        <span className="card-t">
          <Upload size={15} /> {t.dryRun ? 'Simulação' : 'Enviando'} · {t.estado}
        </span>
        {fim && <button className="btn sm" onClick={aoFechar}>Fechar</button>}
      </div>
      <div className="spread" style={{ marginBottom: 10 }}>
        <span className="path">{t.destino}</span>
        <span className="mini dim">{t.velocidade || ''} {t.decorrido ? `· ${t.decorrido}` : ''}</span>
      </div>
      <div className="bar wide"><i style={{ width: `${t.progresso || 0}%`, background: cor, transition: 'width .4s ease' }} /></div>
      <div className="row" style={{ marginTop: 10, gap: 20 }}>
        <span className="mini"><strong>{t.progresso || 0}%</strong></span>
        {t.enviado > 0 && <span className="mini dim">{bytes(t.enviado)} enviados</span>}
        {t.totalArquivos > 0 && <span className="mini dim">{t.arquivos || 0} de {t.totalArquivos} arquivos</span>}
        {t.tamanhoRemoto > 0 && <span className="mini ok">{bytes(t.tamanhoRemoto)} na VPS</span>}
      </div>
      {t.linhas?.length > 0 && (
        <pre className="code" style={{ marginTop: 12, maxHeight: 160, fontSize: 11 }}>{t.linhas.slice(-14).join('\n')}</pre>
      )}
    </div>
  );
}
