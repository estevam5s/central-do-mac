'use client';
import * as si from 'simple-icons';

/**
 * Logotipo oficial da tecnologia, vindo do simple-icons: o mesmo SVG que a
 * marca publica. Nada e baixado da internet, tudo vem do pacote.
 */
export default function Logo({ nome, tamanho = 26, cor, titulo }) {
  const icone = si[`si${nome}`];
  if (!icone) {
    return (
      <span className="logo-vazio" style={{ width: tamanho, height: tamanho, fontSize: tamanho * 0.5 }}>
        {(titulo || nome || '?').slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <svg role="img" viewBox="0 0 24 24" width={tamanho} height={tamanho}
      aria-label={icone.title} style={{ display: 'block', flex: `0 0 ${tamanho}px` }}>
      <title>{icone.title}</title>
      <path d={icone.path} fill={cor || `#${icone.hex}`} />
    </svg>
  );
}

export function corDe(nome) {
  const i = si[`si${nome}`];
  return i ? `#${i.hex}` : 'var(--dim)';
}
