'use client';
import { useEffect, useState } from 'react';
import {
  Cpu, RefreshCw, Search, Eye, EyeOff, ChevronDown, Copy, Check,
  Monitor, HardDrive, Wifi, Shield, Package, Laptop,
} from 'lucide-react';
import { api } from '@/lib/cliente';
import { bytes, Cabecalho, Carregando, Copiar } from '@/components/ui';

const ICONE_GRUPO = {
  'Máquina': Laptop, Conectividade: Wifi, Armazenamento: HardDrive,
  Software: Package, 'Segurança': Shield,
};

/** Nomes tecnicos do system_profiler viram portugues legivel. */
const RENOMEAR = {
  _name: 'Nome', machine_model: 'Modelo', machine_name: 'Máquina', chip_type: 'Chip',
  number_processors: 'Núcleos', physical_memory: 'Memória', serial_number: 'Número de série',
  platform_UUID: 'UUID da plataforma', boot_rom_version: 'Firmware', os_version: 'Versao do sistema',
  kernel_version: 'Kernel', uptime: 'Tempo ligado', user_name: 'Usuario', local_host_name: 'Nome local',
  activation_lock_status: 'Bloqueio de ativacao', provisioning_UDID: 'UDID',
  sppower_battery_health: 'Saude', sppower_battery_cycle_count: 'Ciclos',
  spdisplays_resolution: 'Resolucao', spdisplays_pixelresolution: 'Pixels',
  size: 'Tamanho', dimm_size: 'Capacidade', dimm_type: 'Tipo', dimm_speed: 'Velocidade',
  version: 'Versao', path: 'Caminho', lastModified: 'Modificado', obtained_from: 'Origem',
  signed_by: 'Assinado por', arch_kind: 'Arquitetura',
};

function rotular(k) {
  if (RENOMEAR[k]) return RENOMEAR[k];
  return k.replace(/^(spdisplays_|sppower_|spmemory_|spstorage_|spusb_|spbluetooth_|sp)/, '')
          .replace(/_/g, ' ')
          .replace(/^./, (c) => c.toUpperCase());
}

export default function Sistema() {
  const [indice, setIndice] = useState(null);
  const [aberta, setAberta] = useState('hardware');
  const [dados, setDados] = useState({});
  const [carregando, setCarregando] = useState(null);
  const [revelar, setRevelar] = useState(false);
  const [busca, setBusca] = useState('');

  useEffect(() => { api('/api/sistema').then(setIndice); }, []);
  useEffect(() => { if (aberta) abrir(aberta, true); }, [revelar]);

  const abrir = (chave, forcar = false) => {
    setAberta(chave);
    if (dados[chave] && !forcar) return;
    setCarregando(chave);
    api(`/api/sistema?categoria=${chave}${revelar ? '&revelar=1' : ''}`)
      .then((j) => setDados((d) => ({ ...d, [chave]: j })))
      .catch((e) => setDados((d) => ({ ...d, [chave]: { erro: e.detalhe } })))
      .finally(() => setCarregando(null));
  };

  if (!indice) return <><Cabecalho titulo="Sistema" sub="Tudo que está máquina sabe sobre si mesma." /><Carregando /></>;

  const grupos = {};
  for (const c of indice.categorias) (grupos[c.grupo] ||= []).push(c);
  const atual = dados[aberta];
  const b = indice.basico;

  return (
    <div className="fade">
      <Cabecalho
        titulo="Sistema"
        sub="Tudo que o macOS sabe sobre esta máquina, lido do system_profiler ao vivo. Número de série e UUIDs vêm mascarados."
        acao={
          <button className={`btn${revelar ? ' danger' : ''}`} onClick={() => setRevelar((v) => !v)}>
            {revelar ? <EyeOff size={14} /> : <Eye size={14} />} {revelar ? 'Ocultar identificadores' : 'Revelar identificadores'}
          </button>
        }
      />

      <div className="grid g4" style={{ marginBottom: 14 }}>
        <div className="stat"><div className="stat-k">Máquina</div><div className="stat-v" style={{ fontSize: 17 }}>{b.host}</div><div className="stat-s">{b.plataforma}</div></div>
        <div className="stat"><div className="stat-k">Processador</div><div className="stat-v" style={{ fontSize: 17 }}>{b.modeloCpu}</div><div className="stat-s">{b.cpus} núcleos · {b.arch}</div></div>
        <div className="stat"><div className="stat-k">Memória</div><div className="stat-v">{bytes(b.memoria)}</div><div className="stat-s">carga {b.carga.map((x) => x.toFixed(2)).join(' ')}</div></div>
        <div className="stat"><div className="stat-k">Ligado há</div><div className="stat-v">{Math.floor(b.uptimeSeg / 86400)}d</div><div className="stat-s">{Math.floor((b.uptimeSeg % 86400) / 3600)}h {Math.floor((b.uptimeSeg % 3600) / 60)}min</div></div>
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t"><Cpu size={15} /> Categorias</span>
          <div style={{ width: 220, maxWidth: '100%' }}>
            <input type="text" placeholder="filtrar campos" value={busca} onChange={(e) => setBusca(e.target.value)} />
          </div>
        </div>
        {Object.entries(grupos).map(([g, itens]) => {
          const I = ICONE_GRUPO[g] || Package;
          return (
            <div key={g} style={{ marginBottom: 10 }}>
              <div className="mini dim" style={{ marginBottom: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                <I size={12} /> {g}
              </div>
              <div className="row">
                {itens.map((c) => (
                  <button key={c.chave} className={`btn sm${aberta === c.chave ? ' primary' : ''}`} onClick={() => abrir(c.chave)}>
                    {carregando === c.chave && <span className="spin" />} {c.rotulo}
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="card">
        <div className="card-h">
          <span className="card-t">
            {indice.categorias.find((c) => c.chave === aberta)?.rotulo}
            {atual?.quantidade > 1 && <span className="tag" style={{ marginLeft: 8 }}>{atual.quantidade} itens</span>}
          </span>
          {atual?.itens && <Copiar texto={JSON.stringify(atual.itens, null, 2)} rotulo="Copiar JSON" />}
        </div>

        {carregando === aberta && <Carregando texto="Consultando o system_profiler..." />}
        {atual?.erro && <div className="note perigo">{atual.erro}</div>}

        {atual?.itens && carregando !== aberta && (
          <div className="grid" style={{ gap: 12 }}>
            {(Array.isArray(atual.itens) ? atual.itens : [atual.itens]).slice(0, 300).map((item, i) => (
              <Bloco key={i} item={item} busca={busca} />
            ))}
            {Array.isArray(atual.itens) && atual.itens.length > 300 && (
              <div className="mini dim">Mostrando 300 de {atual.itens.length}. Use o botão de copiar JSON para o resto.</div>
            )}
            {Array.isArray(atual.itens) && atual.itens.length === 0 && <div className="empty">Nada nesta categoria.</div>}
          </div>
        )}
      </div>
    </div>
  );
}

/** Um item do system_profiler, achatado em tabela, com aninhados recolhiveis. */
function Bloco({ item, busca }) {
  const [aberto, setAberto] = useState(false);
  if (!item || typeof item !== 'object') return <div className="path">{String(item)}</div>;

  const simples = [], complexos = [];
  for (const [k, v] of Object.entries(item)) {
    if (v === null || v === undefined || v === '') continue;
    (typeof v === 'object' ? complexos : simples).push([k, v]);
  }
  const filtra = ([k, v]) => !busca ||
    rotular(k).toLowerCase().includes(busca.toLowerCase()) ||
    String(v).toLowerCase().includes(busca.toLowerCase());
  const visiveis = simples.filter(filtra);
  if (busca && !visiveis.length && !complexos.length) return null;

  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 8, background: 'var(--panel-2)', overflow: 'hidden' }}>
      {item._name && (
        <div style={{ padding: '9px 14px', borderBottom: '1px solid var(--line)', fontWeight: 600, fontSize: 13 }}>
          {item._name}
        </div>
      )}
      <div className="tw" style={{ margin: 0, padding: '0 14px' }}>
        <table>
          <tbody>
            {visiveis.map(([k, v]) => (
              <tr key={k}>
                <td className="muted" style={{ width: '38%' }}>{rotular(k)}</td>
                <td className="num" style={{ textAlign: 'left', wordBreak: 'break-word', whiteSpace: 'normal' }}>{String(v)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {complexos.length > 0 && (
        <>
          <button className="btn sm ghost" style={{ margin: '8px 14px' }} onClick={() => setAberto((v) => !v)}>
            <ChevronDown size={12} style={{ transform: aberto ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }} />
            {aberto ? 'ocultar' : `mais ${complexos.length} bloco(s) aninhado(s)`}
          </button>
          {aberto && (
            <div style={{ padding: '0 14px 12px' }}>
              {complexos.map(([k, v]) => (
                <div key={k} style={{ marginBottom: 10 }}>
                  <div className="mini dim" style={{ marginBottom: 4 }}>{rotular(k)}</div>
                  {Array.isArray(v)
                    ? v.slice(0, 40).map((x, j) => <Bloco key={j} item={x} busca={busca} />)
                    : <Bloco item={v} busca={busca} />}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
