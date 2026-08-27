/**
 * Catalogo dos comandos que o painel (e o Claude) usam de fato.
 * `kind`: leitura = seguro / escrita = altera o disco / destrutivo = remove dados.
 */
export const COMMAND_CATALOG = [
  {
    group: 'Diagnostico de disco',
    items: [
      { kind: 'leitura', cmd: 'df -h /System/Volumes/Data', desc: 'Espaco livre e usado no volume de dados.' },
      { kind: 'leitura', cmd: 'diskutil apfs list', desc: 'Container APFS: capacidade, volumes, snapshots.' },
      { kind: 'leitura', cmd: 'du -sh -x -d 1 <pasta>', desc: 'Tamanho de cada subpasta, sem cruzar volumes.' },
      { kind: 'leitura', cmd: 'du -sk -x <pasta>', desc: 'Tamanho em KB, formato usado pelo painel para ordenar.' },
      { kind: 'leitura', cmd: 'find <raiz> -type f -size +100M', desc: 'Localiza arquivos individuais grandes.' },
      { kind: 'leitura', cmd: 'tmutil listlocalsnapshots /', desc: 'Snapshots locais do Time Machine ocupando espaco.' },
      { kind: 'leitura', cmd: 'mdfind -onlyin <pasta> <termo>', desc: 'Busca via indice Spotlight, bem mais rapida que find.' },
    ],
  },
  {
    group: 'Apagar arquivos e pastas',
    items: [
      { kind: 'escrita', cmd: 'mv <alvo> ~/.Trash/<nome>', desc: 'Modo padrao do painel: manda para a Lixeira, reversivel.' },
      { kind: 'destrutivo', cmd: 'rm -rf <pasta>', desc: 'Remove pasta e conteudo em definitivo. Sem volta.' },
      { kind: 'destrutivo', cmd: 'rm -f <arquivo>', desc: 'Remove um arquivo em definitivo.' },
      { kind: 'destrutivo', cmd: "find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune -not -path '*/lib/node_modules*' -exec rm -rf {} +", desc: 'Dependencias de projeto, so nas pastas de trabalho. NUNCA rode isso em ~ inteiro: apagaria ~/.nvm/.../lib/node_modules, que e o proprio npm e as CLIs globais.' },
      { kind: 'destrutivo', cmd: "find ~/Documents ~/Desktop ~/Downloads \\( -name .next -o -name .turbo \\) -type d -prune -exec rm -rf {} +", desc: 'Caches de build do Next. Regeneravel no proximo build.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/.Trash/*', desc: 'Esvazia a Lixeira de vez.' },
    ],
  },
  {
    group: 'Desinstalar programas',
    items: [
      { kind: 'leitura', cmd: 'plutil -extract CFBundleIdentifier raw <app>/Contents/Info.plist', desc: 'Descobre o bundle id, chave para achar os restos do app.' },
      { kind: 'escrita', cmd: 'mv /Applications/<App>.app ~/.Trash/', desc: 'Remove o app principal (reversivel).' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library/Application\\ Support/<bundle>', desc: 'Dados e configuracoes do app.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library/Caches/<bundle> ~/Library/Preferences/<bundle>.plist', desc: 'Cache e preferencias.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library/Containers/<bundle> ~/Library/Group\\ Containers/*<bundle>*', desc: 'Sandbox do app (onde o Docker guarda 15 GB, por exemplo).' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library/Saved\\ Application\\ State/<bundle>.savedState', desc: 'Estado de janelas salvo.' },
      { kind: 'leitura', cmd: 'launchctl list | grep <bundle>', desc: 'Confere se o app deixou agentes rodando em segundo plano.' },
      { kind: 'destrutivo', cmd: 'brew uninstall --zap <formula>', desc: 'Desinstala e remove tambem os arquivos de configuracao.' },
    ],
  },
  {
    group: 'Comandos que NAO se deve rodar',
    items: [
      { kind: 'destrutivo', cmd: 'find ~ -name node_modules -type d -prune -exec rm -rf {} +', desc: 'PERIGO: pega ~/.nvm/versions/node/*/lib/node_modules e apaga o npm, o pnpm e toda CLI global instalada. Limite sempre as pastas de trabalho e exclua */lib/node_modules.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library', desc: 'PERIGO: destroi preferencias, chaveiro, containers e dados de todos os apps.' },
      { kind: 'destrutivo', cmd: 'sudo rm -rf /*', desc: 'PERIGO: apaga o sistema. Nunca, sob nenhum pretexto.' },
    ],
  },
  {
    group: 'Caches de desenvolvimento',
    items: [
      { kind: 'destrutivo', cmd: 'npm cache clean --force', desc: 'Esvazia ~/.npm.' },
      { kind: 'destrutivo', cmd: 'pnpm store prune', desc: 'Remove pacotes nao referenciados do store global.' },
      { kind: 'destrutivo', cmd: 'yarn cache clean', desc: 'Esvazia o cache do Yarn.' },
      { kind: 'destrutivo', cmd: 'brew cleanup --prune=all', desc: 'Versoes antigas de formulas e downloads do Homebrew.' },
      { kind: 'destrutivo', cmd: 'docker system prune -a --volumes', desc: 'Imagens, containers e volumes do Docker. Confira antes.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/Library/Developer/Xcode/DerivedData', desc: 'Builds intermediarios do Xcode.' },
      { kind: 'destrutivo', cmd: 'rm -rf ~/.cache/puppeteer ~/.cache/uv', desc: 'Chromium baixado pelo Puppeteer e cache do uv.' },
    ],
  },
  {
    group: 'Portas e processos',
    items: [
      { kind: 'leitura', cmd: 'lsof -nP -iTCP -sTCP:LISTEN', desc: 'Tudo que escuta em alguma porta TCP.' },
      { kind: 'leitura', cmd: 'lsof -nP -i :3000', desc: 'Quem ocupa uma porta especifica.' },
      { kind: 'leitura', cmd: 'ps -Aco pid,ppid,user,pcpu,pmem,rss,etime,comm -r', desc: 'Processos por consumo de CPU (-m ordena por memoria).' },
      { kind: 'escrita', cmd: 'kill -TERM <pid>', desc: 'Pede para o processo encerrar. Ele salva o que precisa e sai. Sempre comece por aqui.' },
      { kind: 'escrita', cmd: 'kill -INT <pid>', desc: 'Equivale a Ctrl+C. Bom para servidor de desenvolvimento travado.' },
      { kind: 'destrutivo', cmd: 'kill -KILL <pid>', desc: 'Morte imediata pelo nucleo. Dados nao salvos se perdem. So se o TERM falhar.' },
      { kind: 'destrutivo', cmd: 'pkill -f "next dev"', desc: 'Encerra por padrao no nome. Confira antes com pgrep -lf.' },
      { kind: 'leitura', cmd: 'pgrep -lf <padrao>', desc: 'Lista o que casaria com um pkill, sem encerrar nada.' },
      { kind: 'leitura', cmd: 'lsof -p <pid>', desc: 'Arquivos e sockets que um processo mantem abertos.' },
    ],
  },
  {
    group: 'O que esta acontecendo agora',
    items: [
      { kind: 'leitura', cmd: 'ps -Ao pid,pcpu,pmem,rss,comm -r', desc: 'Processos ordenados por consumo de CPU.' },
      { kind: 'leitura', cmd: 'launchctl list', desc: 'Servicos e agentes carregados na sua sessao.' },
      { kind: 'leitura', cmd: 'vm_stat', desc: 'Paginacao e pressao de memoria.' },
      { kind: 'leitura', cmd: 'pmset -g batt', desc: 'Estado da bateria.' },
      { kind: 'leitura', cmd: 'find <pasta> -mtime -1', desc: 'Arquivos alterados nas ultimas 24 horas.' },
    ],
  },
];

/** Comandos de leitura liberados no console. Chave -> [binario, args fixos]. */
export const SAFE_COMMANDS = {
  'df -h':            ['df',        ['-h']],
  'disco (apfs)':     ['diskutil',  ['apfs', 'list']],
  'processos':        ['ps',        ['-Ao', 'pid,pcpu,pmem,rss,user,comm', '-r']],
  'memoria':          ['vm_stat',   []],
  'uptime':           ['uptime',    []],
  'portas em escuta': ['lsof',      ['-nP', '-iTCP', '-sTCP:LISTEN']],
  'servicos (launchd)': ['launchctl', ['list']],
  'bateria':          ['pmset',     ['-g', 'batt']],
  'versao do macOS':  ['sw_vers',   []],
  'hardware':         ['system_profiler', ['SPHardwareDataType']],
  'snapshots TM':     ['tmutil',    ['listlocalsnapshots', '/']],
  'volumes montados': ['mount',     []],
  'brew instalados':  ['brew',      ['list', '--versions']],
  'brew desatualizados': ['brew',   ['outdated']],
  'npm globais':      ['npm',       ['ls', '-g', '--depth=0']],
  'lixeira':          ['du',        ['-sh', process.env.HOME + '/.Trash']],
};
