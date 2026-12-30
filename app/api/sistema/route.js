import os from 'node:os';
import { run } from '@/lib/sh';

export const dynamic = 'force-dynamic';

/** Categorias do system_profiler que valem a pena, agrupadas por assunto. */
export const CATEGORIAS = {
  hardware:   { tipo: 'SPHardwareDataType',        rotulo: 'Hardware',            grupo: 'Máquina' },
  memoria:    { tipo: 'SPMemoryDataType',          rotulo: 'Memória',             grupo: 'Máquina' },
  energia:    { tipo: 'SPPowerDataType',           rotulo: 'Energia e bateria',   grupo: 'Máquina' },
  telas:      { tipo: 'SPDisplaysDataType',        rotulo: 'Telas e GPU',         grupo: 'Máquina' },
  audio:      { tipo: 'SPAudioDataType',           rotulo: 'Áudio',               grupo: 'Máquina' },
  camera:     { tipo: 'SPCameraDataType',          rotulo: 'Câmera',              grupo: 'Máquina' },
  bluetooth:  { tipo: 'SPBluetoothDataType',       rotulo: 'Bluetooth',           grupo: 'Conectividade' },
  rede:       { tipo: 'SPNetworkDataType',         rotulo: 'Interfaces de rede',  grupo: 'Conectividade' },
  wifi:       { tipo: 'SPAirPortDataType',         rotulo: 'Wi-Fi',               grupo: 'Conectividade' },
  ethernet:   { tipo: 'SPEthernetDataType',        rotulo: 'Ethernet',            grupo: 'Conectividade' },
  firewall:   { tipo: 'SPFirewallDataType',        rotulo: 'Firewall',            grupo: 'Segurança' },
  nvme:       { tipo: 'SPNVMeDataType',            rotulo: 'Disco NVMe',          grupo: 'Armazenamento' },
  storage:    { tipo: 'SPStorageDataType',         rotulo: 'Volumes',             grupo: 'Armazenamento' },
  usb:        { tipo: 'SPUSBDataType',             rotulo: 'USB',                 grupo: 'Armazenamento' },
  thunderbolt:{ tipo: 'SPThunderboltDataType',     rotulo: 'Thunderbolt',         grupo: 'Armazenamento' },
  software:   { tipo: 'SPSoftwareDataType',        rotulo: 'Sistema operacional', grupo: 'Software' },
  instalacoes:{ tipo: 'SPInstallHistoryDataType',  rotulo: 'Histórico de instalações', grupo: 'Software' },
  extensoes:  { tipo: 'SPExtensionsDataType',      rotulo: 'Extensões do kernel', grupo: 'Software' },
  aplicativos:{ tipo: 'SPApplicationsDataType',    rotulo: 'Aplicativos',         grupo: 'Software' },
  frameworks: { tipo: 'SPFrameworksDataType',      rotulo: 'Frameworks',          grupo: 'Software' },
  perfis:     { tipo: 'SPConfigurationProfileDataType', rotulo: 'Perfis de configuração', grupo: 'Segurança' },
  diagnostico:{ tipo: 'SPDiagnosticsDataType',     rotulo: 'Diagnóstico',         grupo: 'Segurança' },
  impressoras:{ tipo: 'SPPrintersDataType',        rotulo: 'Impressoras',         grupo: 'Conectividade' },
  idiomas:    { tipo: 'SPInternationalDataType',   rotulo: 'Idioma e região',     grupo: 'Software' },
  acessibilidade: { tipo: 'SPUniversalAccessDataType', rotulo: 'Acessibilidade',  grupo: 'Software' },
};

/** Campos que nao devem sair da maquina sem o usuario pedir. */
const SENSIVEIS = ['serial_number', 'platform_UUID', 'provisioning_UDID', 'hardware_uuid', 'IMEI', 'MEID'];

function mascarar(valor) {
  const s = String(valor);
  return s.length <= 4 ? '••••' : s.slice(0, 2) + '•'.repeat(Math.max(4, s.length - 4)) + s.slice(-2);
}

function limpar(no, revelar) {
  if (Array.isArray(no)) return no.map((x) => limpar(x, revelar));
  if (no && typeof no === 'object') {
    const saida = {};
    for (const [k, v] of Object.entries(no)) {
      saida[k] = (!revelar && SENSIVEIS.includes(k)) ? mascarar(v) : limpar(v, revelar);
    }
    return saida;
  }
  return no;
}

export async function GET(req) {
  const u = new URL(req.url);
  const chave = u.searchParams.get('categoria');
  const revelar = u.searchParams.get('revelar') === '1';

  if (!chave) {
    // indice + o basico que sempre cabe
    const [uptime, kernel, boot] = await Promise.all([
      run('uptime', []), run('uname', ['-a']), run('sysctl', ['-n', 'kern.boottime']),
    ]);
    return Response.json({
      categorias: Object.entries(CATEGORIAS).map(([k, v]) => ({ chave: k, ...v })),
      basico: {
        host: os.hostname(), usuario: os.userInfo().username,
        plataforma: `${os.type()} ${os.release()}`, arch: os.arch(),
        cpus: os.cpus().length, modeloCpu: os.cpus()[0]?.model,
        memoria: os.totalmem(), uptimeSeg: os.uptime(),
        kernel: kernel.stdout.trim(), boot: boot.stdout.trim(),
        carga: os.loadavg(), rede: Object.keys(os.networkInterfaces()),
      },
    });
  }

  const cat = CATEGORIAS[chave];
  if (!cat) return Response.json({ error: 'Categoria desconhecida.' }, { status: 400 });

  const detalhe = ['aplicativos', 'frameworks', 'extensoes'].includes(chave) ? 'mini' : 'full';
  const r = await run('system_profiler', ['-json', '-detailLevel', detalhe, cat.tipo], { timeout: 120000 });
  let dados;
  try { dados = JSON.parse(r.stdout); } catch {
    return Response.json({ error: 'O system_profiler não devolveu JSON valido.', bruto: r.stderr.slice(0, 200) }, { status: 500 });
  }

  const lista = dados[cat.tipo] || [];
  return Response.json({
    chave, ...cat,
    itens: limpar(lista, revelar),
    quantidade: Array.isArray(lista) ? lista.length : 1,
    mascarado: !revelar,
  });
}
