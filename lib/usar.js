'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/cliente';

/** Lê uma rota do Mac. `cada` em ms repete enquanto a aba está visível. */
export function usar(rota, cada) {
  const [e, setE] = useState({ d: null, erro: null, lendo: true });
  const vez = useRef(0);
  // resposta de um pedido antigo que chega depois do novo é descartada
  const ler = useCallback(async () => {
    const n = ++vez.current;
    if (!rota) return;
    setE((x) => ({ ...x, lendo: true }));
    try { const d = await api(rota); if (n !== vez.current) return; setE({ d, erro: null, lendo: false }); return d; } catch (x) { if (n === vez.current) setE((v) => ({ d: v.d, erro: x.message, lendo: false })); }
  }, [rota]);
  useEffect(() => {
    ler(); if (!cada) return;
    const t = setInterval(() => document.visibilityState === 'visible' && ler(), cada);
    return () => clearInterval(t);
  }, [ler, cada]);
  return { ...e, ler };
}
export const mandar = (rota, corpo) => api(rota, { method: 'POST', body: JSON.stringify(corpo) });
/** "há 5 min", "há 3 dias". */
export function faz(ms) {
  if (!ms) return '';
  const s = (Date.now() - ms) / 1000, p = (n, u, pl) => `há ${n} ${n === 1 ? u : pl}`;
  return s < 90 ? 'agora' : s < 5400 ? p(Math.round(s / 60), 'min', 'min') : s < 129600 ? p(Math.round(s / 3600), 'hora', 'horas') : s < 5184000 ? p(Math.round(s / 86400), 'dia', 'dias') : p(Math.round(s / 2592000), 'mês', 'meses');
}
