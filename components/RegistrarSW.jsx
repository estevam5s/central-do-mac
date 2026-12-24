'use client';
import { useEffect } from 'react';

export default function RegistrarSW() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (window.location.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(window.location.hostname)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
