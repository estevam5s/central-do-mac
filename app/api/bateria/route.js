import os from 'node:os';
import { run } from '@/lib/sh';

export const dynamic = 'force-dynamic';

function ioregNum(saida, chave) {
  const m = saida.match(new RegExp(`"${chave}"\\s*=\\s*(-?\\d+)`));
  return m ? Number(m[1]) : null;
}

/** Dicas geradas a partir do estado real da máquina, nao uma lista fixa. */
function dicas(ctx) {
  const d = [];
  const add = (peso, titulo, texto, acao) => d.push({ peso, titulo, texto, acao });

  if (ctx.saude !== null && ctx.saude < 80) {
    add('alto', 'Bateria abaixo de 80% da capacidade original',
      `Ela entrega ${ctx.saude}% do que entregava nova. A Apple considera essa a fronteira para troca. Com ${ctx.ciclos} ciclos, o desgaste já é esperado.`,
      'Agende a troca em support.apple.com/mac/repair');
  } else if (ctx.ciclos > 800) {
    add('medio', `${ctx.ciclos} ciclos de carga`,
      'MacBooks modernos são avaliados para 1000 ciclos mantendo 80% da capacidade. Você está na reta final desse projeto.',
      'Comece a planejar a troca');
  }

  if (ctx.condicao && !['Normal', 'Good', 'Boa', 'Normal '].includes(ctx.condicao)) {
    add('alto', `Condição da bateria: ${ctx.condicao}`,
      'O macOS marcou a bateria como fora do normal. Isso costuma vir antes de desligamentos inesperados.',
      'Leve para a assistência');
  }

  if (ctx.tempC !== null && ctx.tempC > 35) {
    add('medio', `Bateria a ${ctx.tempC.toFixed(1)} graus`,
      'Calor é o que mais envelhece bateria de lítio. Acima de 35 graus o desgaste acelera bastante.',
      'Tire de superfícies moles e verifique processos pesados');
  }

  if (!ctx.otimizada) {
    add('medio', 'Carregamento otimizado desligado',
      'Com ele ligado, o Mac segura a carga em 80% e só completa perto da hora que você costuma usar. Isso reduz o tempo em carga cheia, que é onde a bateria mais sofre.',
      'Ajustes do Sistema, Bateria, Saúde da bateria');
  }

  if (ctx.lowPower === 0 && ctx.naTomada === false && ctx.percentual < 30) {
    add('medio', 'Abaixo de 30% sem modo de baixo consumo',
      'O modo de baixo consumo reduz brilho, frequência da CPU e atividade em segundo plano.',
      'Ajustes do Sistema, Bateria, Modo de baixo consumo');
  }

  if (ctx.memPressão > 0.25) {
    add('alto', 'Pressão de memoria alta',
      `${ctx.memComprimidaTxt} estão comprimidos e o sistema recorre ao disco. Isso gasta CPU, bateria e desgasta o SSD.`,
      'Feche abas e apps pesados, ou veja a rota Processos');
  }

  if (ctx.discoUso > 0.9) {
    add('alto', 'Disco acima de 90%',
      'Com pouco espaço o macOS perde área para swap e cache, e a máquina fica visivelmente mais lenta.',
      'Use a rota Limpeza');
  } else if (ctx.discoUso > 0.8) {
    add('medio', 'Disco acima de 80%',
      'Ainda funciona, mas o desempenho de escrita do SSD começa a cair quando sobra pouco espaço livre.',
      'Use a rota Limpeza');
  }

  if (ctx.termico && Number(ctx.termico) < 100) {
    add('alto', `CPU limitada a ${ctx.termico}% por calor`,
      'O Mac está reduzindo a frequência para nao superaquecer. Tudo fica mais lento enquanto isso durar.',
      'Verifique ventilacao e processos em Processos');
  }

  if (ctx.loginItems > 6) {
    add('medio', `${ctx.loginItems} programas abrem no login`,
      'Cada um consome memoria e CPU desde o boot, mesmo sem você usar.',
      'Veja a rota Inicializacao');
  }

  if (ctx.uptimeDias > 10) {
    add('baixo', `Ligado há ${ctx.uptimeDias} dias sem reiniciar`,
      'Reiniciar de vez em quando libera memoria presa, aplica atualizacoes pendentes e resolve lentidao acumulada.',
      'Reinicie quando puder');
  }

  if (ctx.swapUsado > 2 * 1024 ** 3) {
    add('medio', 'Uso pesado de swap',
      'O sistema está usando o disco como memoria. Isso e ordens de grandeza mais lento que RAM.',
      'Feche o que nao estiver usando');
  }

  if (ctx.saude !== null && ctx.saude >= 90 && ctx.ciclos < 300) {
    add('bom', 'Bateria em otimo estado',
      `${ctx.saude}% da capacidade original com ${ctx.ciclos} ciclos. Para manter assim: evite deixar em 100% na tomada o dia inteiro e nao deixe descarregar ate zero com frequência.`, null);
  }
  if (ctx.discoUso < 0.7 && ctx.memPressão < 0.15) {
    add('bom', 'Memoria e disco folgados',
      `Disco em ${Math.round(ctx.discoUso * 100)}% e pressao de memoria baixa. E assim que a máquina rende o maximo.`, null);
  }
  if (!d.length) {
    add('bom', 'Nada a corrigir agora',
      'Bateria, memoria, disco e temperatura estão em faixas saudaveis.', null);
  }
  return d;
}

export async function GET() {
  const [ioreg, power, pmsetBatt, pmsetTherm, pmsetSched, vm, df, login, swap] = await Promise.all([
    run('ioreg', ['-r', '-c', 'AppleSmartBattery'], { timeout: 15000 }),
    run('system_profiler', ['-json', 'SPPowerDataType'], { timeout: 30000 }),
    run('pmset', ['-g', 'batt'], { timeout: 8000 }),
    run('pmset', ['-g', 'therm'], { timeout: 8000 }),
    run('pmset', ['-g', 'custom'], { timeout: 8000 }),
    run('vm_stat', [], { timeout: 8000 }),
    run('df', ['-k', '/System/Volumes/Data'], { timeout: 8000 }),
    run('osascript', ['-e', 'tell application "System Events" to get the name of every login item'], { timeout: 10000 }),
    run('sysctl', ['-n', 'vm.swapusage'], { timeout: 5000 }),
  ]);

  const io = ioreg.stdout;
  const ciclos = ioregNum(io, 'CycleCount');
  const projeto = ioregNum(io, 'DesignCapacity');
  const nominal = ioregNum(io, 'NominalChargeCapacity');
  const bruta = ioregNum(io, 'AppleRawMaxCapacity');
  const temp = ioregNum(io, 'Temperature');
  const volt = ioregNum(io, 'Voltage');
  const naTomada = /"ExternalConnected"\s*=\s*Yes/.test(io);
  const carregando = /"IsCharging"\s*=\s*Yes/.test(io);
  const percentual = ioregNum(io, 'CurrentCapacity') ?? 0;

  let condicao = null, saudeApple = null, otimizada = false;
  try {
    const p = JSON.parse(power.stdout)['SPPowerDataType'] || [];
    for (const item of p) {
      for (const [k, v] of Object.entries(item)) {
        if (k.includes('health_info') && typeof v === 'object') {
          condicao = v.sppower_battery_health || condicao;
          saudeApple = v.sppower_battery_health_maximum_capacity || saudeApple;
        }
        if (k.includes('charge_info') && typeof v === 'object') {
          otimizada = String(v.sppower_battery_at_warn_level ?? '') !== '' || otimizada;
        }
      }
    }
  } catch { /* segue sem */ }

  // capacidade real medida contra o projeto de fabrica
  const saude = projeto && bruta ? Math.round((bruta / projeto) * 100) : null;

  const pag = {};
  for (const l of vm.stdout.split('\n')) {
    const m = l.match(/^(.+?):\s+(\d+)\.?$/);
    if (m) pag[m[1].trim()] = Number(m[2]) * (Number(vm.stdout.match(/page size of (\d+)/)?.[1]) || 4096);
  }
  const totalMem = os.totalmem();
  const comprimida = pag['Pages occupied by compressor'] || 0;
  const sw = swap.stdout.match(/used = ([\d.]+)M/);
  const swapUsado = sw ? Number(sw[1]) * 1048576 : 0;

  const dfl = df.stdout.trim().split('\n')[1]?.split(/\s+/) || [];
  const discoUso = dfl[1] ? Number(dfl[2]) / Number(dfl[1]) : 0;

  const termico = (pmsetTherm.stdout.match(/CPU_Speed_Limit\s*=\s*(\d+)/) || [])[1] || null;
  const loginItems = login.stdout.trim() ? login.stdout.trim().split(', ').length : 0;
  const tempC = temp !== null ? temp / 100 : null;

  const ctx = {
    saude, ciclos, condicao, tempC, otimizada, naTomada, percentual, termico, loginItems,
    memPressão: (comprimida + swapUsado) / totalMem,
    memComprimidaTxt: `${(comprimida / 1024 ** 3).toFixed(1)} GB`,
    discoUso, swapUsado, uptimeDias: Math.floor(os.uptime() / 86400),
    lowPower: Number((pmsetSched.stdout.match(/lowpowermode\s+(\d)/) || [])[1] ?? 0),
  };

  return Response.json({
    bateria: {
      ciclos, percentual, naTomada, carregando, condicao,
      saude, saudeApple,
      capacidadeProjeto: projeto, capacidadeNominal: nominal, capacidadeAtual: bruta,
      temperatura: tempC, voltagem: volt ? volt / 1000 : null,
      resumo: pmsetBatt.stdout.trim().split('\n').slice(1).join(' ').trim(),
      ciclosRestantes: ciclos !== null ? Math.max(0, 1000 - ciclos) : null,
    },
    sistema: {
      memoriaTotal: totalMem, memoriaComprimida: comprimida, swapUsado,
      pressaoMemoria: ctx.memPressão, discoUso, termico,
      loginItems, uptimeSeg: os.uptime(),
    },
    dicas: dicas(ctx),
  });
}
