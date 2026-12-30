import { bytes } from '@/components/ui';

/** Junta as respostas das rotas e devolve o que merece atenção, do mais grave ao mais leve. Só leitura. */
export function montarAlertas({ geral: d, bateria, portas, inicio, vps, limpeza }) {
  const l = [];
  const add = (id, peso, titulo, texto, href, chamada) => l.push({ id, peso, titulo, texto, href, chamada });
  if (d) {
    const uso = d.disk.usedBytes / (d.disk.usedBytes + d.disk.availBytes || 1);
    if (uso > 0.9) add('disco', 'alto', `Disco em ${Math.round(uso * 100)}%`, `Sobram ${bytes(d.disk.availBytes)}. Com pouco espaço o macOS fica lento e atualizações falham.`, '/limpeza', 'Liberar espaço');
    else if (uso > 0.8) add('disco', 'medio', `Disco em ${Math.round(uso * 100)}%`, `Sobram ${bytes(d.disk.availBytes)}.`, '/grandes', 'Ver o que ocupa');
    const m = d.memory, pressao = (m.comprimida + (d.swap?.usado || 0)) / d.totalMem;
    if (pressao > 0.3) add('memoria', 'alto', 'Memória sob pressão', `${bytes(m.comprimida)} comprimidos e ${bytes(d.swap?.usado || 0)} em swap. Fechar o que mais pesa resolve na hora.`, '/processos', 'Ver processos');
    else if ((d.swap?.usado || 0) > 1024 ** 3) add('swap', 'medio', `${bytes(d.swap.usado)} em swap`, 'O disco está fazendo papel de memória.', '/processos', 'Ver processos');
    if (d.termico && Number(d.termico) < 100) add('calor', 'alto', `Processador limitado a ${d.termico}%`, 'O macOS baixou o ritmo por causa do calor.', '/processos', 'Ver o que esquenta');
    for (const p of d.processes.filter((x) => x.cpu > 80).slice(0, 2)) add(`cpu-${p.name}`, 'medio', `${p.name} usa ${p.cpu.toFixed(0)}% de um núcleo`, 'Se ficar assim por muito tempo, gasta bateria e esquenta.', '/processos', 'Abrir Processos');
  }
  for (const x of (bateria?.dicas || []).filter((x) => x.peso !== 'bom' && !/disco|mem[oó]ria/i.test(x.titulo))) add(`bat-${x.titulo}`, x.peso, x.titulo, x.texto, '/bateria', x.acao || 'Ver bateria');
  if (portas?.expostas > 0) add('portas', 'medio', `${portas.expostas} porta${portas.expostas > 1 ? 's' : ''} visíveis na rede`, `Outros aparelhos no mesmo Wi-Fi alcançam: ${[...new Set(portas.portas.filter((p) => !p.local && p.proto === 'TCP').map((p) => `${p.comando} (${p.porta})`))].slice(0, 4).join(', ')}.`, '/portas', 'Conferir as portas');
  if (vps && !vps.pronto) add('vps', 'baixo', 'Backup na VPS desligado', 'Nenhuma pasta deste Mac está sendo copiada para o servidor por aqui.', '/backup', 'Configurar');
  else if (vps?.pronto && !(vps.backups?.length)) add('vps', 'medio', 'Nenhum backup na VPS', 'O servidor responde, mas ainda não guarda nada.', '/backup', 'Fazer o primeiro');
  if ((inicio?.naoApple || 0) > 15) add('inicio', 'baixo', `${inicio.naoApple} itens de terceiros abrem com o Mac`, 'Cada um atrasa um pouco a partida.', '/inicializacao', 'Rever a lista');
  if ((limpeza || 0) > 3 * 1024 ** 3) add('limpeza', 'baixo', `${bytes(limpeza)} de caches para limpar`, 'São arquivos que os programas criam de novo sozinhos.', '/limpeza', 'Abrir Limpeza');
  const ordem = { alto: 0, medio: 1, baixo: 2 };
  return l.sort((a, b) => (ordem[a.peso] ?? 3) - (ordem[b.peso] ?? 3));
}
const CHAVE = 'mac-control:adiados';
export function adiados() { try { const o = JSON.parse(localStorage.getItem(CHAVE)) || {}; return Object.fromEntries(Object.entries(o).filter(([, t]) => t > Date.now())); } catch { return {}; } }
export function adiar(id, dias) { const o = adiados(); if (dias) o[id] = Date.now() + dias * 864e5; else delete o[id]; try { localStorage.setItem(CHAVE, JSON.stringify(o)); } catch {} return o; }
/** Guarda quantos alertas importam, para o número no menu. */
export function contar(lista) { const a = adiados(); const n = lista.filter((x) => x.peso !== 'baixo' && !a[x.id]).length; try { localStorage.setItem('mac-control:alertas', n); } catch {} window.dispatchEvent(new Event('mac-alertas')); return n; }
