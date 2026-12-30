'use client';
import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import { BUILD } from '@/lib/build';

/**
 * Compara o build que este navegador carregou com o que o servidor serve
 * agora. Se mudou, oferece a atualizacao forcada: limpa cache, remove o
 * service worker e recarrega ignorando tudo que estiver guardado.
 */
export default function AvisoVersao() {
  const [novo, setNovo] = useState(null);
  const [atualizando, setAtualizando] = useState(false);
  const [ignorado, setIgnorado] = useState(false);

  const conferir = useCallback(async () => {
    try {
      const r = await fetch(`/versao.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!r.ok) return;
      const j = await r.json();
      if (j.build && j.build !== BUILD.build) setNovo(j);
    } catch { /* sem rede, tudo bem */ }
  }, []);

  useEffect(() => {
    conferir();
    const t = setInterval(conferir, 60000);
    const aoVoltar = () => document.visibilityState === 'visible' && conferir();
    document.addEventListener('visibilitychange', aoVoltar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', aoVoltar); };
  }, [conferir]);

  if (!novo || ignorado) return null;

  return (
    <div className="aviso-versao">
      <Sparkles size={15} style={{ color: 'var(--accent)', flex: '0 0 15px' }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="name" style={{ fontSize: 12.5 }}>Versão nova disponível</div>
        <div className="mini dim">
          você está na {BUILD.versao} · o servidor já tem a {novo.versao}
          {novo.commit ? ` (${novo.commit})` : ''}
        </div>
      </div>
      <button className="btn sm primary" onClick={() => forcarAtualizacao(setAtualizando)} disabled={atualizando}>
        {atualizando ? <span className="spin" /> : <RefreshCw size={13} />} Atualizar agora
      </button>
      <button className="icone-btn" onClick={() => setIgnorado(true)} aria-label="Depois"><X size={13} /></button>
    </div>
  );
}

/** Remove tudo que possa servir conteudo velho e recarrega do zero. */
export async function forcarAtualizacao(setOcupado) {
  setOcupado?.(true);
  try {
    if ('caches' in window) {
      for (const k of await caches.keys()) await caches.delete(k);
    }
    if ('serviceWorker' in navigator) {
      for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
    }
    try { sessionStorage.clear(); } catch {}
  } catch { /* segue para o reload de qualquer jeito */ }
  const u = new URL(window.location.href);
  u.searchParams.set('__atualizado', Date.now().toString(36));
  window.location.replace(u.toString());
}
