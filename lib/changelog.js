/**
 * Historico do sistema. Cada versao lista o que entrou, o que quebrou e o
 * que foi corrigido, sem maquiagem: os erros estao aqui junto com o resto.
 */
export const VERSOES = [
  {
    versao: '4.0.0', data: '2026-12-12', titulo: 'Da Vercel para a VPS, com tunel ate o Mac',
    destaque: true,
    mudancas: [
      { tipo: 'novo', texto: 'A interface saiu da Vercel e foi para a VPS Contabo, num conteiner atras do Traefik do EasyPanel com HTTPS: mac.estevamsouza.com.br (reserva: central-do-mac.sak6tb.easypanel.host).' },
      { tipo: 'novo', texto: 'Tunel SSH reverso: o Mac abre a conexao ate a VPS e a VPS repassa /api/* ao agente. A Central funciona de qualquer lugar, inclusive do celular, sem pedir acesso a rede local ao navegador.' },
      { tipo: 'novo', texto: 'Portao no Mac (127.0.0.1:4178): todo pedido que vem pelo tunel precisa do token, conferido em tempo constante, antes de tocar no agente. A rota que mostra o token e recusada.' },
      { tipo: 'novo', texto: 'bin/instalar-mac.sh instala o agente e o tunel como servicos do macOS (sobem no login, religam sozinhos), o app Central do Mac, a barra de menus e a limpeza automatica dos arquivos ._ do disco exFAT.' },
      { tipo: 'novo', texto: 'Modo de conexao escolhivel em Instalar: automatico (tunel e, se cair, 127.0.0.1), so tunel, ou so direto. O diagnostico mostra VPS, tunel e token em separado.' },
      { tipo: 'seguranca', texto: 'Na VPS o tunel usa um usuario sem shell que so pode publicar 172.17.0.1:14177, na ponte do Docker. A porta nao e roteavel pela internet e o ufw so libera a partir do docker_gwbridge.' },
      { tipo: 'seguranca', texto: 'O relay da VPS descarta cookies e cabecalhos de identificacao e bloqueia por 15 minutos o IP que errar o token 20 vezes. Conteiner sem capabilities, sem novos privilegios e com limite de memoria.' },
      { tipo: 'seguranca', texto: 'contabo.md entrou no .gitignore antes de qualquer commit.' },
      { tipo: 'correcao', texto: 'O launchd nao deixa o /bin/bash abrir o disco externo (Volumes Removiveis), entao o servico do agente roda em Node.' },
      { tipo: 'aviso', texto: 'O projeto central-do-mac foi excluido da Vercel. bin/publicar.mjs e .vercelignore sairam; publicar agora e deploy/publicar-vps.sh.' },
    ],
  },
  {
    versao: '3.1.0', data: '2026-11-28', titulo: 'Lixeira e agente que age de verdade',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Lixeira: analisa o que esta na Lixeira do Mac e de discos externos, por tipo, por idade e por tamanho, marca itens com repositorio git ou .env e apaga em definitivo item a item, o que tem mais de 30 dias ou tudo. Sempre simula antes.' },
      { tipo: 'novo', texto: 'Sem Acesso Total ao Disco, a Lixeira explica como liberar e cai para o Finder, que lista e esvazia via AppleScript.' },
      { tipo: 'novo', texto: 'Agente roda no servidor: um vigia sobe junto com o painel e avalia as regras mesmo com a aba fechada.' },
      { tipo: 'novo', texto: 'Agente: historico de disparos, botao Rodar agora, Executar agora por regra, espera configuravel entre disparos e notificacao nativa do macOS.' },
      { tipo: 'novo', texto: 'Agente: condicao Lixeira ocupando mais de X GB e acao Apagar da Lixeira o que esta la ha mais de 30 dias.' },
      { tipo: 'correcao', texto: 'A opcao Executar sozinho do agente era salva mas nenhuma acao rodava. Agora limpar caches, limpar builds e esvaziar a Lixeira executam de fato.' },
      { tipo: 'correcao', texto: 'Limpar builds pelo agente nunca toca o .next do proprio painel nem de projetos mexidos nos ultimos 3 dias.' },
      { tipo: 'melhoria', texto: 'O conteudo ocupa toda a largura da janela em todas as rotas.' },
    ],
  },
  {
    versao: '3.0.0', data: '2026-08-27', titulo: 'Mapa 3D, tecnologias e atualizacao forcada',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Changelog com todo o historico do sistema, versao por versao.' },
      { tipo: 'novo', texto: 'Deteccao de versao: a interface compara o build que carregou com o que o servidor serve e oferece atualizacao forcada, que limpa cache, remove o service worker e recarrega do zero.' },
      { tipo: 'novo', texto: 'Rota Portas ganhou mapa 3D em Three.js: a maquina no nucleo, processos em orbita por espiral de Fibonacci, portas como satelites. Arrastar gira, roda aproxima, raycaster destaca.' },
      { tipo: 'novo', texto: 'Rota Tecnologias: logotipos oficiais via simple-icons, sem rede, com os numeros lidos do proprio repositorio.' },
      { tipo: 'novo', texto: 'Deteccao de sistema operacional em Instalar: versao e apelido do macOS, chip, Apple Silicon, Rosetta 2 e atualizacoes pendentes.' },
      { tipo: 'novo', texto: 'Visao geral: grafico espelhado de rede ao vivo e blocos por nucleo de CPU.' },
      { tipo: 'melhoria', texto: 'Portas mostra icone real de cada app, CPU, memoria, dono, tempo de vida e conexoes estabelecidas.' },
      { tipo: 'correcao', texto: 'O service worker guardava HTML antigo, o que segurava scripts velhos mesmo apos publicar. Agora HTML nunca sai do cache.' },
      { tipo: 'correcao', texto: 'O verificador de imports confundia texto de JSX com chamada de funcao ("3 porta(s)"). Agora ignora strings e prosa entre expressoes.' },
      { tipo: 'aviso', texto: 'O token da Vercel perdeu autorizacao no escopo estevam5s-projects. Ate reautenticar, o site hospedado fica no build anterior. O agente local nao e afetado.' },
    ],
  },
  {
    versao: '2.4.0', data: '2026-08-27', titulo: 'Notificacoes, agente e instalador',
    mudancas: [
      { tipo: 'novo', texto: 'Notificacoes no canto superior direito, com fila, barra de tempo, progresso vivo e saida animada. Ligadas em exclusao, encerramento, limpeza, instalacao e disparos do agente.' },
      { tipo: 'novo', texto: 'Rota Agente: regras do tipo quando X faca Y sobre 9 sinais da maquina. Acoes destrutivas exigem autorizacao explicita, senao so avisam.' },
      { tipo: 'novo', texto: 'Rota Instalar: catalogo de 45 pacotes em 6 grupos, marcando o que ja existe. Nome validado por regex e passado como argumento separado.' },
      { tipo: 'novo', texto: 'Limpeza de cache do macOS: Quick Look, estado de janelas, relatorios de travamento, backups de iOS, Mail, navegadores e mais 10 alvos, agrupados por familia.' },
      { tipo: 'melhoria', texto: 'Comandos foi de 47 para 107, em 13 grupos.' },
      { tipo: 'melhoria', texto: 'Armazenamento ganhou 33 atalhos de pasta em 4 grupos.' },
      { tipo: 'melhoria', texto: 'Sparklines viraram area com gradiente e curva suavizada; memoria e disco viraram roscas animadas.' },
      { tipo: 'melhoria', texto: 'Pos-instalacao detecta 23 runtimes com versao, config do shell, Homebrew, settings do VS Code, git config e ajustes do macOS.' },
    ],
  },
  {
    versao: '2.3.0', data: '2026-08-27', titulo: 'Backup na VPS, pos-instalacao e saude',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Backup na VPS: le o dados-vps.md em tempo de execucao, cria pasta com data e hora e envia por rsync sobre SSH, com simulacao antes e progresso real.' },
      { tipo: 'novo', texto: 'Rota Pos-instalacao: inventaria a maquina e monta um script bash idempotente que reconstroi tudo num Mac novo.' },
      { tipo: 'novo', texto: 'Cartao de Saude do Mac na Visao geral: nota de 0 a 100 sobre disco, memoria, CPU, bateria e limite termico.' },
      { tipo: 'seguranca', texto: 'Acesso a VPS so por chave SSH dedicada. A senha de root nunca entra no sistema.' },
      { tipo: 'seguranca', texto: 'dados-vps.md entrou no .gitignore e no .vercelignore antes de qualquer commit. Nunca foi versionado.' },
    ],
  },
  {
    versao: '2.2.0', data: '2026-08-26', titulo: 'Pareamento em um clique, Sistema e Bateria',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Sistema: 25 categorias do system_profiler com busca, blocos aninhados e traducao dos nomes tecnicos.' },
      { tipo: 'novo', texto: 'Rota Bateria: ciclos, capacidade medida contra a de fabrica, temperatura, e dicas geradas do estado real da maquina.' },
      { tipo: 'novo', texto: 'Pareamento em um clique: o token viaja no fragmento da URL, que o navegador nao envia ao servidor.' },
      { tipo: 'melhoria', texto: 'Menubar ganhou anel animado a 30 fps, grafico de CPU, secoes de bateria e rede, e copiar diagnostico.' },
      { tipo: 'correcao', texto: 'Sidebar recolhida encostava o botao no icone. Agora empilha e centraliza, com tooltip proprio.' },
      { tipo: 'seguranca', texto: 'Numero de serie e UUIDs vem mascarados por padrao na rota Sistema.' },
    ],
  },
  {
    versao: '2.1.0', data: '2026-08-26', titulo: 'Correcao de travamento e verificador de imports',
    mudancas: [
      { tipo: 'correcao', texto: 'A home travava com "api is not defined": a migracao automatica nao inseriu o import porque o import do lucide ali e multilinha.' },
      { tipo: 'correcao', texto: 'React #418 no modo hospedado: o servidor renderizava como local e o cliente como nuvem. Agora espera montar antes de decidir.' },
      { tipo: 'correcao', texto: 'O .vercelignore excluia bin/, o que quebrava o prebuild na Vercel e fazia o deploy falhar em silencio.' },
      { tipo: 'novo', texto: 'Verificador de imports rodando como prebuild: o build falha antes de publicar se algum identificador estiver sem import.' },
    ],
  },
  {
    versao: '2.0.0', data: '2026-08-26', titulo: 'Modo hospedado, PWA e novas rotas',
    mudancas: [
      { tipo: 'novo', texto: 'A interface pode vir da nuvem sem que nenhum dado saia do Mac: o navegador fala direto com o agente em 127.0.0.1.' },
      { tipo: 'novo', texto: 'PWA instalavel, com manifest, service worker que cacheia so a casca, e atalhos.' },
      { tipo: 'novo', texto: 'Rotas Maiores arquivos, Inicializacao e Instalar (apps e PWA).' },
      { tipo: 'novo', texto: 'Icone real de cada aplicativo, extraido do .icns do proprio bundle.' },
      { tipo: 'melhoria', texto: 'Sidebar recolhivel com hamburguer no celular e selo de conexao.' },
      { tipo: 'seguranca', texto: 'Origem autorizada mais token de pareamento: sem os dois, o agente recusa. Uma pagina qualquer da internet nao manda no seu Mac.' },
    ],
  },
  {
    versao: '1.2.0', data: '2026-08-26', titulo: 'Processos, portas e barra de menus',
    mudancas: [
      { tipo: 'novo', texto: 'Rotas Processos e Portas, com encerramento por sinal (TERM, INT, KILL) e simulacao antes.' },
      { tipo: 'novo', texto: 'App nativo da barra de menus em Swift/AppKit, com metricas e acoes.' },
      { tipo: 'seguranca', texto: 'WindowServer, launchd e os daemons da sessao sao recusados. Finder, Dock e terminais avisam antes.' },
    ],
  },
  {
    versao: '1.1.0', data: '2026-08-26', titulo: 'Blindagem contra o find destrutivo',
    mudancas: [
      { tipo: 'correcao', texto: 'O comando find ~ -name node_modules que eu havia recomendado apagou tambem ~/.nvm/versions/node/*/lib/node_modules, ou seja, o proprio npm e todas as CLIs globais. npm foi restaurado e as 15 CLIs perdidas foram listadas a partir dos symlinks quebrados.' },
      { tipo: 'seguranca', texto: 'Qualquer caminho com lib/node_modules passou a ser recusado, e as varreduras nao descem mais em ~/.nvm, ~/.volta, ~/.bun, ~/.npm nem ~/Library.' },
      { tipo: 'melhoria', texto: 'A pagina Limpeza e o catalogo de comandos passaram a mostrar a forma correta, limitada as pastas de trabalho.' },
    ],
  },
  {
    versao: '1.0.0', data: '2026-08-26', titulo: 'Central do Mac',
    mudancas: [
      { tipo: 'novo', texto: 'Painel local em Next.js que le a maquina de verdade: du, lsof, ps, plutil.' },
      { tipo: 'novo', texto: 'Visao geral, Armazenamento, Explorador, Limpeza, Programas, Atividade, Comandos, Historico e Protecoes.' },
      { tipo: 'novo', texto: 'App do agente com launcher que localiza o Node e sobe o servidor.' },
      { tipo: 'seguranca', texto: 'Toda exclusao simula antes. Lixeira por padrao. Lista de bloqueio no servidor. Sem sudo, sem shell, registro append-only.' },
    ],
  },
];

export const TIPOS = {
  novo:      { rotulo: 'Novo',      cor: 'var(--accent)' },
  melhoria:  { rotulo: 'Melhoria',  cor: 'var(--ok)' },
  correcao:  { rotulo: 'Correcao',  cor: '#5b8fb9' },
  seguranca: { rotulo: 'Seguranca', cor: 'var(--warn)' },
  aviso:     { rotulo: 'Aviso',     cor: 'var(--danger)' },
};
