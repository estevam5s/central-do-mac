/**
 * Roda uma vez quando o servidor sobe. Liga o vigia do agente, que avalia as
 * regras em segundo plano mesmo sem nenhuma aba aberta. Na VPS nao ha
 * maquina para vigiar, entao nao liga.
 * O import fica dentro do if para o Next descartar no build de edge.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    if (process.env.CENTRAL_HOSPEDADO === '1' || process.env.VERCEL) return;
    const { iniciarVigia } = await import('./lib/agente');
    iniciarVigia();
    const { iniciarSerie } = await import('./lib/serie');
    iniciarSerie();
  }
}
