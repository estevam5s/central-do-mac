import {
  Gauge, HardDrive, FolderTree, Sparkles, Package, Terminal, Activity, ScrollText, ShieldCheck, Cpu, Radio, Rocket, Files, Download,
  BatteryMedium, Info, Server, PackagePlus, Bot, Smartphone, Layers, History, Trash, BellRing, Network,
} from 'lucide-react';

/** Mapa único de telas: alimenta o menu, a gaveta do celular e a busca. */
export const GRUPOS = [
  { label: 'Monitorar', itens: [
    { href: '/', icon: Gauge, txt: 'Visão geral', chaves: 'inicio painel cpu memoria' },
    { href: '/alertas', icon: BellRing, txt: 'Alertas', chaves: 'avisos problemas atencao' },
    { href: '/armazenamento', icon: HardDrive, txt: 'Armazenamento', chaves: 'disco espaco' },
    { href: '/processos', icon: Cpu, txt: 'Processos', chaves: 'encerrar cpu memoria' },
    { href: '/rede', icon: Network, txt: 'Rede', chaves: 'internet trafego conexoes wifi dns' },
    { href: '/portas', icon: Radio, txt: 'Portas', chaves: 'servidor localhost' },
    { href: '/atividade', icon: Activity, txt: 'Atividade', chaves: 'arquivos recentes' },
    { href: '/bateria', icon: BatteryMedium, txt: 'Bateria', chaves: 'energia ciclos' },
    { href: '/sistema', icon: Info, txt: 'Sistema', chaves: 'hardware macos' },
  ] },
  { label: 'Agir', itens: [
    { href: '/explorador', icon: FolderTree, txt: 'Explorador', chaves: 'pastas arquivos' },
    { href: '/grandes', icon: Files, txt: 'Maiores arquivos', chaves: 'espaco' },
    { href: '/lixeira', icon: Trash, txt: 'Lixeira', chaves: 'apagar' },
    { href: '/limpeza', icon: Sparkles, txt: 'Limpeza', chaves: 'cache liberar espaco' },
    { href: '/programas', icon: Package, txt: 'Programas', chaves: 'desinstalar apps' },
    { href: '/inicializacao', icon: Rocket, txt: 'Inicialização', chaves: 'login abrir' },
    { href: '/instalar-pacotes', icon: Download, txt: 'Instalar', chaves: 'brew npm pip' },
    { href: '/backup', icon: Server, txt: 'Backup na VPS', chaves: 'copia servidor' },
    { href: '/posinstall', icon: PackagePlus, txt: 'Pós-instalação', chaves: 'mac novo formatar' },
    { href: '/agente', icon: Bot, txt: 'Agente', chaves: 'regras automatico' },
  ] },
  { label: 'Consultar', itens: [
    { href: '/comandos', icon: Terminal, txt: 'Comandos', chaves: 'terminal' },
    { href: '/historico', icon: ScrollText, txt: 'Histórico', chaves: 'auditoria' },
    { href: '/protecoes', icon: ShieldCheck, txt: 'Proteções', chaves: 'seguranca' },
    { href: '/tecnologias', icon: Layers, txt: 'Tecnologias', chaves: '' },
    { href: '/changelog', icon: History, txt: 'Mudanças', chaves: 'changelog versao' },
    { href: '/instalar', icon: Smartphone, txt: 'Apps e PWA', chaves: 'celular conexao token' },
  ] },
];
export const TELAS = GRUPOS.flatMap((g) => g.itens.map((i) => ({ ...i, grupo: g.label })));
export const semAcento = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
