/**
 * Historico do sistema. Cada versao lista o que entrou, o que quebrou e o
 * que foi corrigido, sem maquiagem: os erros estão aqui junto com o resto.
 */
export const VERSOES = [
  {
    versao: '6.0.0', data: '2026-12-30', titulo: 'Memória, controle remoto e ferramentas de quem programa',
    destaque: 'A Central passou a gravar o que acontece no Mac e ganhou nove telas.',
    mudancas: [
      { tipo: 'novo', texto: 'Tendências: uma leitura por minuto guardada por 31 dias, com processador, memória, disco, bateria e rede, e a previsão de quando o disco enche.' },
      { tipo: 'novo', texto: 'Controles: volume, tema, apagar a tela, manter acordado, abrir site ou programa, mandar aviso, falar e copiar um texto do celular para o Mac.' },
      { tipo: 'novo', texto: 'Buscar arquivos pelo índice do macOS, por nome ou conteúdo, com filtro de tipo, tamanho e data.' },
      { tipo: 'novo', texto: 'Duplicados: compara o conteúdo inteiro, ignora arquivo que só está no iCloud e manda as cópias para a Lixeira.' },
      { tipo: 'novo', texto: 'Projetos: todos os repositórios Git do Mac, com o que falta gravar ou enviar.' },
      { tipo: 'novo', texto: 'Docker: contêineres com consumo, imagens e espaço, com ligar, parar e reiniciar.' },
      { tipo: 'novo', texto: 'Serviços: o que roda sozinho na sua conta, o último registro de cada um e o botão de reiniciar.' },
      { tipo: 'novo', texto: 'Falhas: programas que fecharam, reinícios e erros do sistema nos últimos minutos.' },
      { tipo: 'novo', texto: 'Segurança: treze conferências do macOS com nota e o caminho para corrigir.' },
      { tipo: 'novo', texto: 'Rede: teste de velocidade da internet do próprio Mac.' },
      { tipo: 'seguranca', texto: 'Senhas, chaves e tokens são escondidos dos registros antes de saírem do Mac.' },
      { tipo: 'seguranca', texto: 'O texto copiado ou falado não entra no histórico.' },
    ],
  },
  {
    versao: '5.0.0', data: '2026-12-29', titulo: 'Painel em blocos, alertas e rede ao vivo',
    destaque: 'Desenho novo em todas as telas, menu que abre ao passar o mouse e duas telas novas.',
    mudancas: [
      { tipo: 'novo', texto: 'Alertas: disco, memória, calor, bateria, portas, inicialização e backup conferidos de uma vez, com o caminho para resolver e a opção de adiar por 7 dias.' },
      { tipo: 'novo', texto: 'Rede: tráfego ao vivo, quem está conectado, portas visíveis no Wi-Fi e busca nas conexões abertas.' },
      { tipo: 'novo', texto: 'Busca de telas, ações e comandos do terminal com ⌘K.' },
      { tipo: 'melhoria', texto: 'Menu abre ao passar o mouse, fecha ao sair e pode ser fixado (⌘B). A tela acompanha a largura e nada fica por baixo dele.' },
      { tipo: 'melhoria', texto: 'Visão geral em blocos, com faixa das últimas leituras, medidor de memória, disco e pressão, e gráfico de processador e memória.' },
      { tipo: 'correcao', texto: 'Memória mostrada com o tamanho de página certo: nos chips da Apple o painel exibia um quarto do uso real.' },
      { tipo: 'correcao', texto: 'Conexões IPv6 e programas com espaço no nome aparecem inteiros.' },
      { tipo: 'correcao', texto: 'O rodapé do menu não corta mais o nome do Mac nem a versão.' },
      { tipo: 'correcao', texto: 'Textos da interface com acentuação correta.' },
    ],
  },
  {
    versao: '4.0.0', data: '2026-12-12', titulo: 'Da Vercel para a VPS, com túnel até o Mac',
    destaque: true,
    mudancas: [
      { tipo: 'novo', texto: 'A interface saiu da Vercel e foi para a VPS Contabo, num contêiner atrás do Traefik do EasyPanel com HTTPS: mac.estevamsouza.com.br (reserva: central-do-mac.sak6tb.easypanel.host).' },
      { tipo: 'novo', texto: 'Túnel SSH reverso: o Mac abre a conexão até a VPS e a VPS repassa /api/* ao agente. A Central funciona de qualquer lugar, inclusive do celular, sem pedir acesso a rede local ao navegador.' },
      { tipo: 'novo', texto: 'Portão no Mac (127.0.0.1:4178): todo pedido que vem pelo túnel precisa do token, conferido em tempo constante, antes de tocar no agente. A rota que mostra o token é recusada.' },
      { tipo: 'novo', texto: 'bin/instalar-mac.sh instala o agente e o túnel como serviços do macOS (sobem no login, religam sozinhos), o app Central do Mac, a barra de menus e a limpeza automática dos arquivos ._ do disco exFAT.' },
      { tipo: 'novo', texto: 'Modo de conexão escolhível em Instalar: automático (túnel e, se cair, 127.0.0.1), só túnel, ou só direto. O diagnóstico mostra VPS, túnel e token em separado.' },
      { tipo: 'seguranca', texto: 'Na VPS o túnel usa um usuário sem shell que só pode publicar 172.17.0.1:14177, na ponte do Docker. A porta não é roteável pela internet e o ufw só libera a partir do docker_gwbridge.' },
      { tipo: 'seguranca', texto: 'O relay da VPS descarta cookies e cabeçalhos de identificação e bloqueia por 15 minutos o IP que errar o token 20 vezes. Contêiner sem capabilities, sem novos privilégios e com limite de memória.' },
      { tipo: 'seguranca', texto: 'contabo.md entrou no .gitignore antes de qualquer commit.' },
      { tipo: 'correcao', texto: 'O launchd não deixa o /bin/bash abrir o disco externo (Volumes Removíveis), então o serviço do agente roda em Node.' },
      { tipo: 'aviso', texto: 'O projeto central-do-mac foi excluído da Vercel. bin/publicar.mjs e .vercelignore sairam; publicar agora e deploy/publicar-vps.sh.' },
    ],
  },
  {
    versao: '3.1.0', data: '2026-11-28', titulo: 'Lixeira e agente que age de verdade',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Lixeira: analisa o que está na Lixeira do Mac e de discos externos, por tipo, por idade e por tamanho, marca itens com repositório git ou .env e apaga em definitivo item a item, o que tem mais de 30 dias ou tudo. Sempre simula antes.' },
      { tipo: 'novo', texto: 'Sem Acesso Total ao Disco, a Lixeira explica como liberar e cai para o Finder, que lista e esvazia via AppleScript.' },
      { tipo: 'novo', texto: 'Agente roda no servidor: um vigia sobe junto com o painel e avalia as regras mesmo com a aba fechada.' },
      { tipo: 'novo', texto: 'Agente: histórico de disparos, botão Rodar agora, Executar agora por regra, espera configurável entre disparos e notificação nativa do macOS.' },
      { tipo: 'novo', texto: 'Agente: condição Lixeira ocupando mais de X GB e ação Apagar da Lixeira o que está lá há mais de 30 dias.' },
      { tipo: 'correcao', texto: 'A opção Executar sozinho do agente era salva mas nenhuma ação rodava. Agora limpar caches, limpar builds e esvaziar a Lixeira executam de fato.' },
      { tipo: 'correcao', texto: 'Limpar builds pelo agente nunca toca o .next do próprio painel nem de projetos mexidos nos últimos 3 dias.' },
      { tipo: 'melhoria', texto: 'O conteúdo ocupa toda a largura da janela em todas as rotas.' },
    ],
  },
  {
    versao: '3.0.0', data: '2026-08-27', titulo: 'Mapa 3D, tecnologias e atualização forçada',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Changelog com todo o histórico do sistema, versão por versão.' },
      { tipo: 'novo', texto: 'Detecção de versão: a interface compara o build que carregou com o que o servidor serve e oferece atualização forçada, que limpa cache, remove o service worker e recarrega do zero.' },
      { tipo: 'novo', texto: 'Rota Portas ganhou mapa 3D em Three.js: a máquina no núcleo, processos em órbita por espiral de Fibonacci, portas como satélites. Arrastar gira, roda aproxima, raycaster destaca.' },
      { tipo: 'novo', texto: 'Rota Tecnologias: logotipos oficiais via simple-icons, sem rede, com os números lidos do próprio repositório.' },
      { tipo: 'novo', texto: 'Detecção de sistema operacional em Instalar: versão e apelido do macOS, chip, Apple Silicon, Rosetta 2 e atualizações pendentes.' },
      { tipo: 'novo', texto: 'Visão geral: gráfico espelhado de rede ao vivo e blocos por núcleo de CPU.' },
      { tipo: 'melhoria', texto: 'Portas mostra ícone real de cada app, CPU, memória, dono, tempo de vida e conexões estabelecidas.' },
      { tipo: 'correcao', texto: 'O service worker guardava HTML antigo, o que segurava scripts velhos mesmo após publicar. Agora HTML nunca sai do cache.' },
      { tipo: 'correcao', texto: 'O verificador de imports confundia texto de JSX com chamada de função ("3 porta(s)"). Agora ignora strings e prosa entre expressões.' },
      { tipo: 'aviso', texto: 'O token da Vercel perdeu autorização no escopo estevam5s-projects. Até reautenticar, o site hospedado fica no build anterior. O agente local não e afetado.' },
    ],
  },
  {
    versao: '2.4.0', data: '2026-08-27', titulo: 'Notificações, agente e instalador',
    mudancas: [
      { tipo: 'novo', texto: 'Notificações no canto superior direito, com fila, barra de tempo, progresso vivo e saída animada. Ligadas em exclusão, encerramento, limpeza, instalação e disparos do agente.' },
      { tipo: 'novo', texto: 'Rota Agente: regras do tipo quando X faça Y sobre 9 sinais da máquina. Ações destrutivas exigem autorização explícita, senão só avisam.' },
      { tipo: 'novo', texto: 'Rota Instalar: catálogo de 45 pacotes em 6 grupos, marcando o que já existe. Nome validado por regex e passado como argumento separado.' },
      { tipo: 'novo', texto: 'Limpeza de cache do macOS: Quick Look, estado de janelas, relatórios de travamento, backups de iOS, Mail, navegadores e mais 10 alvos, agrupados por família.' },
      { tipo: 'melhoria', texto: 'Comandos foi de 47 para 107, em 13 grupos.' },
      { tipo: 'melhoria', texto: 'Armazenamento ganhou 33 atalhos de pasta em 4 grupos.' },
      { tipo: 'melhoria', texto: 'Sparklines viraram área com gradiente e curva suavizada; memória e disco viraram roscas animadas.' },
      { tipo: 'melhoria', texto: 'Pós-instalação detecta 23 runtimes com versão, config do shell, Homebrew, settings do VS Code, git config e ajustes do macOS.' },
    ],
  },
  {
    versao: '2.3.0', data: '2026-08-27', titulo: 'Backup na VPS, pós-instalação e saúde',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Backup na VPS: lê o dados-vps.md em tempo de execução, cria pasta com data e hora e envia por rsync sobre SSH, com simulação antes e progresso real.' },
      { tipo: 'novo', texto: 'Rota Pós-instalação: inventaria a máquina e monta um script bash idempotente que reconstrói tudo num Mac novo.' },
      { tipo: 'novo', texto: 'Cartão de Saúde do Mac na Visão geral: nota de 0 a 100 sobre disco, memória, CPU, bateria e limite térmico.' },
      { tipo: 'seguranca', texto: 'Acesso à VPS só por chave SSH dedicada. A senha de root nunca entra no sistema.' },
      { tipo: 'seguranca', texto: 'dados-vps.md entrou no .gitignore e no .vercelignore antes de qualquer commit. Nunca foi versionado.' },
    ],
  },
  {
    versao: '2.2.0', data: '2026-08-26', titulo: 'Pareamento em um clique, Sistema e Bateria',
    mudancas: [
      { tipo: 'novo', texto: 'Rota Sistema: 25 categorias do system_profiler com busca, blocos aninhados e tradução dos nomes técnicos.' },
      { tipo: 'novo', texto: 'Rota Bateria: ciclos, capacidade medida contra a de fábrica, temperatura, e dicas geradas do estado real da máquina.' },
      { tipo: 'novo', texto: 'Pareamento em um clique: o token viaja no fragmento da URL, que o navegador não envia ao servidor.' },
      { tipo: 'melhoria', texto: 'Menubar ganhou anel animado a 30 fps, gráfico de CPU, seções de bateria e rede, e copiar diagnóstico.' },
      { tipo: 'correcao', texto: 'Sidebar recolhida encostava o botão no ícone. Agora empilha e centraliza, com tooltip próprio.' },
      { tipo: 'seguranca', texto: 'Número de série e UUIDs vêm mascarados por padrão na rota Sistema.' },
    ],
  },
  {
    versao: '2.1.0', data: '2026-08-26', titulo: 'Correção de travamento e verificador de imports',
    mudancas: [
      { tipo: 'correcao', texto: 'A home travava com "api is not defined": a migração automática não inseriu o import porque o import do lucide ali e multilinha.' },
      { tipo: 'correcao', texto: 'React #418 no modo hospedado: o servidor renderizava como local e o cliente como nuvem. Agora espera montar antes de decidir.' },
      { tipo: 'correcao', texto: 'O .vercelignore excluia bin/, o que quebrava o prebuild na Vercel e fazia o deploy falhar em silêncio.' },
      { tipo: 'novo', texto: 'Verificador de imports rodando como prebuild: o build falha antes de publicar se algum identificador estiver sem import.' },
    ],
  },
  {
    versao: '2.0.0', data: '2026-08-26', titulo: 'Modo hospedado, PWA e novas rotas',
    mudancas: [
      { tipo: 'novo', texto: 'A interface pode vir da nuvem sem que nenhum dado saia do Mac: o navegador fala direto com o agente em 127.0.0.1.' },
      { tipo: 'novo', texto: 'PWA instalável, com manifest, service worker que cacheia só a casca, e atalhos.' },
      { tipo: 'novo', texto: 'Rotas Maiores arquivos, Inicialização e Instalar (apps e PWA).' },
      { tipo: 'novo', texto: 'Ícone real de cada aplicativo, extraído do .icns do próprio bundle.' },
      { tipo: 'melhoria', texto: 'Sidebar recolhível com hambúrguer no celular e selo de conexão.' },
      { tipo: 'seguranca', texto: 'Origem autorizada mais token de pareamento: sem os dois, o agente recusa. Uma página qualquer da internet não manda no seu Mac.' },
    ],
  },
  {
    versao: '1.2.0', data: '2026-08-26', titulo: 'Processos, portas e barra de menus',
    mudancas: [
      { tipo: 'novo', texto: 'Rotas Processos e Portas, com encerramento por sinal (TERM, INT, KILL) e simulação antes.' },
      { tipo: 'novo', texto: 'App nativo da barra de menus em Swift/AppKit, com métricas e ações.' },
      { tipo: 'seguranca', texto: 'WindowServer, launchd e os daemons da sessão são recusados. Finder, Dock e terminais avisam antes.' },
    ],
  },
  {
    versao: '1.1.0', data: '2026-08-26', titulo: 'Blindagem contra o find destrutivo',
    mudancas: [
      { tipo: 'correcao', texto: 'O comando find ~ -name node_modules que eu havia recomendado apagou também ~/.nvm/versions/node/*/lib/node_modules, ou seja, o próprio npm e todas as CLIs globais. npm foi restaurado e as 15 CLIs perdidas foram listadas a partir dos symlinks quebrados.' },
      { tipo: 'seguranca', texto: 'Qualquer caminho com lib/node_modules passou a ser recusado, e as varreduras não descem mais em ~/.nvm, ~/.volta, ~/.bun, ~/.npm nem ~/Library.' },
      { tipo: 'melhoria', texto: 'A página Limpeza e o catálogo de comandos passaram a mostrar a forma correta, limitada as pastas de trabalho.' },
    ],
  },
  {
    versao: '1.0.0', data: '2026-08-26', titulo: 'Central do Mac',
    mudancas: [
      { tipo: 'novo', texto: 'Painel local em Next.js que lê a máquina de verdade: du, lsof, ps, plutil.' },
      { tipo: 'novo', texto: 'Visão geral, Armazenamento, Explorador, Limpeza, Programas, Atividade, Comandos, Histórico e Proteções.' },
      { tipo: 'novo', texto: 'App do agente com launcher que localiza o Node e sobe o servidor.' },
      { tipo: 'seguranca', texto: 'Toda exclusão simula antes. Lixeira por padrão. Lista de bloqueio no servidor. Sem sudo, sem shell, registro append-only.' },
    ],
  },
];

export const TIPOS = {
  novo:      { rotulo: 'Novo',      cor: 'var(--accent)' },
  melhoria:  { rotulo: 'Melhoria',  cor: 'var(--ok)' },
  correcao:  { rotulo: 'Correção',  cor: '#5b8fb9' },
  seguranca: { rotulo: 'Segurança', cor: 'var(--warn)' },
  aviso:     { rotulo: 'Aviso',     cor: 'var(--danger)' },
};
