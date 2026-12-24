'use client';
import { useEffect, useState } from 'react';
import { KeyRound, Copy, Check, ExternalLink, Eye, EyeOff, TriangleAlert } from 'lucide-react';
import { api, ehLocal } from '@/lib/cliente';

const SITE_PADRAO = 'https://mac.estevamsouza.com.br';

/**
 * So aparece na versao local. Resolve o ovo e a galinha: quem esta no site
 * hospedado precisa de um token que so existe na maquina. Aqui o usuario ve,
 * copia, ou abre o site ja pareado num clique.
 */
export default function Parear() {
  const [d, setD] = useState(null);
  const [erro, setErro] = useState('');
  const [visivel, setVisivel] = useState(false);
  const [copiado, setCopiado] = useState('');
  const [site, setSite] = useState(SITE_PADRAO);

  useEffect(() => {
    if (!ehLocal()) return;
    api('/api/pareamento').then(setD).catch((e) => setErro(e.detalhe));
  }, []);

  if (!ehLocal()) return null;

  const copiar = async (txt, marca) => {
    try { await navigator.clipboard.writeText(txt); setCopiado(marca); setTimeout(() => setCopiado(''), 1600); } catch {}
  };

  // o token vai no fragmento: o navegador nunca envia isso ao servidor
  const link = d ? `${site.replace(/\/$/, '')}/#token=${d.token}&porta=${d.porta}` : '';
  const autorizada = d?.origens?.some((o) => o.replace(/\/$/, '') === site.replace(/\/$/, ''));

  return (
    <div className="card">
      <div className="card-h">
        <span className="card-t"><KeyRound size={15} /> Parear com a versao na VPS</span>
        {d && <span className="mini dim">{d.origens.length} origem(ns) autorizada(s)</span>}
      </div>

      {erro && <div className="note perigo">{erro}</div>}

      {d && (
        <>
          <p className="mini muted" style={{ marginTop: 0 }}>
            O site hospedado precisa deste token para falar com o seu Mac. Abra o link abaixo e ele ja
            chega pareado, sem voce digitar nada.
          </p>

          <label className="mini dim">Endereco do site</label>
          <input type="text" value={site} onChange={(e) => setSite(e.target.value)} style={{ margin: '6px 0 12px' }} />

          {!autorizada && (
            <div className="note perigo" style={{ marginBottom: 12 }}>
              <TriangleAlert size={13} style={{ verticalAlign: -2 }} /> <strong>Esta origem ainda nao foi autorizada.</strong>
              <pre className="code" style={{ marginTop: 8 }}>{`cd /Volumes/Quantix/Document-macos/sistemas/mac-control\n./parear.sh ${site}\n./parar.sh && ./iniciar.sh`}</pre>
            </div>
          )}

          <div className="row" style={{ marginBottom: 14 }}>
            <a className="btn primary" href={link} target="_blank" rel="noreferrer">
              <ExternalLink size={14} /> Abrir o site ja pareado
            </a>
            <button className="btn" onClick={() => copiar(link, 'link')}>
              {copiado === 'link' ? <Check size={14} className="ok" /> : <Copy size={14} />} Copiar link
            </button>
            <span className="mini dim">para parear o celular, mande esse link para ele</span>
          </div>

          <label className="mini dim">Token, se preferir colar na mao</label>
          <div className="row" style={{ marginTop: 6, flexWrap: 'nowrap' }}>
            <code className="inline" style={{ flex: 1, padding: '7px 10px', wordBreak: 'break-all', fontSize: 12 }}>
              {visivel ? d.token : '•'.repeat(48)}
            </code>
            <button className="icone-btn" onClick={() => setVisivel((v) => !v)} title={visivel ? 'Ocultar' : 'Mostrar'}>
              {visivel ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
            <button className="icone-btn" onClick={() => copiar(d.token, 'tok')} title="Copiar token">
              {copiado === 'tok' ? <Check size={14} className="ok" /> : <Copy size={14} />}
            </button>
          </div>

          <div className="mini dim" style={{ marginTop: 12 }}>
            O token fica em <code className="inline">{d.arquivo}</code> com permissao 600. Quem tiver ele
            e estiver numa origem autorizada controla este Mac, entao trate como senha.
          </div>
        </>
      )}
    </div>
  );
}
