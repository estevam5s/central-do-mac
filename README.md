<div align="center">

<img src="public/icone-1024.png" alt="Central do Mac" width="96" />

# Central do Mac

**Painel para inspecionar, limpar e manter o MacBook, de qualquer lugar, sem abrir uma porta no Mac.**

Processos, portas, disco, apps, inicialização, bateria, backup e limpeza num painel só. A interface fica na VPS; quem
lê e mexe no Mac é um agente local que só escuta em `127.0.0.1`, alcançado por um túnel SSH reverso que o próprio Mac abre.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Node](https://img.shields.io/badge/Node-22-5FA04E?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Swift](https://img.shields.io/badge/Swift-barra_de_menus-F05138?style=for-the-badge&logo=swift&logoColor=white)
![macOS](https://img.shields.io/badge/macOS-agente_local-000000?style=for-the-badge&logo=apple&logoColor=white)
![Versão](https://img.shields.io/badge/vers%C3%A3o-6.0.0-0F766E?style=for-the-badge)

[No ar](https://mac.estevamsouza.com.br) · [Arquitetura](#arquitetura) · [Páginas](#páginas) · [Instalar no Mac](#instalar-no-mac) · [Segurança](#segurança) · [Publicar](#publicar-na-vps) · [Problemas comuns](#problemas-comuns)

</div>

---


## O que há na 6.0

- **Tendências**: uma leitura por minuto em `~/.mac-control/serie`, guardada por 31 dias, com previsão do disco.
- **Controles**: volume, tema, tela, manter acordado, abrir site ou programa e mandar texto do celular para o Mac.
- **Buscar arquivos** (índice do macOS) e **Duplicados** (conteúdo inteiro, sempre sobra uma cópia).
- **Projetos** Git, **Docker** e **Serviços** do launchd, com registro sem senhas.
- **Falhas** e **Segurança**, com o caminho para corrigir. Nada de proteção é alterado por aqui.

Testes: `npm run testar`.

## Endereços

| | Endereço |
|---|---|
| Interface | https://mac.estevamsouza.com.br |
| Reserva (EasyPanel) | https://central-do-mac.sak6tb.easypanel.host |
| Agente no Mac | `http://127.0.0.1:4177` (só no próprio Mac) |

## Arquitetura

```mermaid
flowchart TB
  N["Navegador<br/>Mac, celular, qualquer lugar"] -->|HTTPS| T["Traefik na VPS<br/>Let's Encrypt"]
  T --> C["Contêiner central-do-mac<br/>server.mjs: Next.js + relay de /api/*"]
  C -->|172.17.0.1:14177<br/>ponte do Docker| TU["Túnel SSH reverso<br/>aberto PELO Mac"]
  TU --> P["Portão 127.0.0.1:4178<br/>confere o token"]
  P --> A["Agente 127.0.0.1:4177<br/>lê e age no Mac"]
  N -.->|modo direto, só no próprio Mac| A
```

- **A VPS não lê nada do Mac nem guarda token.** Ela desenha a interface e repassa `/api/*` pelo túnel.
- **O túnel é aberto pelo Mac** (`bin/tunel.mjs`) com o usuário `centraltunel` na VPS: sem shell, só chave, só pode
  publicar `172.17.0.1:14177`. Essa porta não é roteável pela internet; o ufw só a libera a partir do `docker_gwbridge`.
- **O portão** confere o token de pareamento em tempo constante antes de tocar no agente e recusa `/api/pareamento`.
- **O agente** roda desta pasta e só escuta em loopback.
- **Se o túnel cair**, a interface tenta o modo direto (navegador → `127.0.0.1:4177`), que só funciona no próprio Mac.
  O modo é escolhido em **Apps e PWA**.

## Páginas

**Monitorar**

| Página | O que faz |
|---|---|
| Visão geral | Medidores de CPU, memória, disco e pressão de memória com histórico, processos mais pesados com botão de encerrar, repartição de memória, energia, sessão e rede |
| Processos | Tabela completa ordenável por CPU ou memória, filtro por nome ou PID, encerramento com escolha de sinal |
| Portas | Quem escuta em cada porta, se é local ou exposta na rede, serviço reconhecido, abrir no navegador e encerrar; vista em 3D |
| Atividade | Arquivos grandes alterados há pouco, portas em escuta, agentes launchd e itens de login |
| Bateria | Capacidade real contra a de fábrica, ciclos e dicas geradas a partir do estado da máquina |
| Sistema | O `system_profiler` traduzido para português, por assunto, sem expor campos sensíveis sem pedido |

**Arquivos e espaço**

| Página | O que faz |
|---|---|
| Armazenamento | `du` por pasta com barra de proporção, navegável nível a nível |
| Explorador | Navega o disco, seleciona e remove arquivos e pastas |
| Maiores arquivos | Caça arquivos individuais grandes, com ou sem ocultos, por raiz e tamanho mínimo |
| Lixeira | Conteúdo da Lixeira com tamanho, mostrar no Finder e esvaziar com simulação antes |
| Limpeza | Varre `node_modules`, `.next`, `__pycache__`, `target`, `dist` e caches conhecidos |

**Programas e sistema**

| Página | O que faz |
|---|---|
| Programas | Apps com tamanho real, bundle id, resíduos na Library e desinstalação completa |
| Inicialização | LaunchAgents, LaunchDaemons e itens de login, com estado carregado ou parado |
| Instalar | Catálogo de pacotes (Homebrew, npm, pip e outros); o nome do pacote vai como argumento, nunca dentro de um shell |
| Pós-instalação | Inventário do que está instalado (gerenciadores, apps, configurações) para refazer o Mac depois de formatar |
| Backup na VPS | Envia pastas escolhidas para a VPS por SSH, acompanha a tarefa e restaura em `~/Restaurado/` |
| Agente | Regras "quando X, faça Y". Nada roda sem a regra ligada; ação destrutiva só com "executar" marcado, senão apenas avisa |

**Controle**

| Página | O que faz |
|---|---|
| Comandos | Todo comando que o painel usa, com o risco de cada um; console só com a lista fixa de leitura |
| Histórico | Registro append-only de tudo o que foi feito, inclusive o que foi bloqueado |
| Proteções | Regras de segurança e caminhos travados |
| Tecnologias | O que o sistema usa, lido do próprio projeto |
| Changelog | Versões e mudanças |
| Apps e PWA | Instalar como PWA, app da barra de menus, app do agente e estado da conexão |

## Instalar no Mac

Uma vez só, desta pasta:

```bash
./bin/instalar-mac.sh            # agente + túnel (launchd), apps e limpeza de ._
./bin/instalar-mac.sh --remover  # desfaz (mantém ~/.mac-control)
```

| Item criado | O que é |
|---|---|
| `com.centraldomac.agente` | LaunchAgent: agente em `127.0.0.1:4177`, sobe no login e religa se cair |
| `com.centraldomac.tunel` | LaunchAgent: portão `:4178` + túnel SSH até a VPS, reconecta sozinho |
| `com.centraldomac.limpeza` | LaunchAgent: apaga os `._*` que o exFAT cria nesta pasta |
| `~/Applications/Central do Mac.app` | Abre a Central da VPS já pareada, em janela própria do Chrome ou Brave |
| `~/Applications/Central do Mac Menu.app` | Item da barra de menus (Swift) |

Estado e logs ficam em `~/.mac-control/`: `agente.log`, `tunel.log`, `tunel.json`, `pareamento.txt` (permissão 600),
chave `tunel_ed25519` e `audit.jsonl`.

```bash
launchctl print gui/$(id -u)/com.centraldomac.tunel | grep state
tail -f ~/.mac-control/tunel.log
./parar.sh [--tudo] && ./iniciar.sh
./parear.sh                      # autoriza o site e mostra o token de pareamento
```

### App da barra de menus

`Central do Mac Menu.app` (Swift/AppKit) mostra RAM em % e disco livre ao lado de um anel medidor. O menu traz disco,
memória, CPU e bateria com barras, os 5 processos mais pesados (clique para encerrar, com confirmação), portas em
escuta marcadas `local` ou `rede` com submenu para abrir, encerrar ou copiar o `lsof`, atalhos para cada página e
para o Monitor de Atividade. Atualiza a cada 3 segundos, com cerca de 40 MB e 0% de CPU em repouso.

```bash
./build/criar-menubar.sh         # compila e instala em ~/Applications
./build/criar-app.sh             # regera o app do painel (ou ./build/criar-app.sh /Applications)
```

O ícone é gerado por `build/icone.py` (Pillow) e convertido em `.icns` com `iconutil`.

## Rodar localmente

```bash
npm install
npm run dev                      # desenvolvimento em http://127.0.0.1:4177
npm run build && npm start       # produção local
PORT=2389 npm run dev            # outra porta
```

`npm run build` roda antes `bin/checar-imports.mjs` (imports quebrados) e `bin/versao.mjs` (grava `public/versao.json`).
`EADDRINUSE`: veja quem ocupa a porta com `lsof -nP -iTCP:4177 -sTCP:LISTEN`.

## Segurança

- **Duas etapas.** Toda exclusão simula primeiro e mostra a lista completa com tamanhos.
- **Lixeira por padrão.** Remover é `mv` para `~/.Trash`; apagar em definitivo exige trocar o modo e confirmar.
- **Lista de bloqueio no servidor** (`lib/safety.js`): `/`, `/System`, `/usr`, `/bin`, a home, a Library e as
  pastas-mãe são recusadas mesmo que a interface peça.
- **Profundidade mínima** de 3 níveis, exceto apps em `/Applications`.
- **Sem shell.** Tudo roda por `execFile` com argumentos separados: nome de arquivo não vira comando.
- **Sem `sudo`.** Nada que exija administrador roda aqui.
- **Console sem texto livre.** Só a lista fixa de leitura de `lib/commands.js`.
- **Somente loopback.** `middleware.js` recusa qualquer host que não seja `127.0.0.1`.
- **Registro de tudo** em `~/.mac-control/audit.jsonl`, inclusive as ações bloqueadas (`tail -f` para acompanhar).
- **Relay com limite de tentativas por IP** na VPS (`server.mjs`).

Onde ajustar as regras: caminhos protegidos em `lib/safety.js`, alvos de limpeza em `app/api/scan/route.js`,
catálogo de comandos em `lib/commands.js`, regras do agente em `lib/regras.js`.

## Publicar na VPS

```bash
npm run publicar                 # = ./deploy/publicar-vps.sh
```

O script faz `rsync` → `docker build` → troca o contêiner → instala a rota do Traefik → testa `/healthz`. Usa o alias
SSH `vps-estevam` do `~/.ssh/config` (chave, nunca senha).

| Arquivo | Papel |
|---|---|
| `deploy/Dockerfile` | Node 22 alpine, usuário sem privilégio, healthcheck em `/healthz` |
| `deploy/traefik.yaml` | Vira `/etc/easypanel/traefik/config/zz-central-do-mac.yaml` |
| `server.mjs` | Servidor da VPS: Next.js + relay com limite de tentativas |

Feito uma vez na VPS: usuário `centraltunel`, `/etc/ssh/sshd_config.d/zz-central-tunel.conf` e a regra do ufw
`172.19.0.0/16 → 172.17.0.1:14177 on docker_gwbridge`. O domínio `mac.estevamsouza.com.br` é um registro A para a VPS.

## Estrutura

```
app/            páginas (uma pasta por rota) e app/api/* (o agente)
components/     Nav, Conexao, Parear, Apagar, Encerrar, Portas3D, ui
lib/            safety, commands, audit, sh (execFile), token, vps, regras, tarefas, lixeira, processos
bin/            instalar-mac.sh, tunel.mjs, agente-servico.mjs, checar-imports.mjs, versao.mjs
build/          app do painel, app da barra de menus, ícone
menubar/        código Swift da barra de menus
deploy/         Dockerfile, publicar-vps.sh, rota do Traefik
server.mjs      servidor da VPS (interface + relay)
middleware.js   recusa host que não seja loopback
```

## Problemas comuns

| Sintoma | Causa e saída |
|---|---|
| Interface abre, mas sem dados do Mac | Túnel caído: `tail ~/.mac-control/tunel.log` e `launchctl kickstart -k gui/$(id -u)/com.centraldomac.tunel` |
| Pedido recusado pelo portão | Token de pareamento trocado: abra pelo `Central do Mac.app` ou rode `./parear.sh` e cole o token no site |
| Página vazia no modo direto | O modo direto só funciona no próprio Mac; use a VPS de fora |
| `._*` aparecendo no projeto | O exFAT cria; o LaunchAgent `com.centraldomac.limpeza` apaga |

### Cuidado com `find ~ -name node_modules`

```bash
find ~ -name node_modules -type d -prune -exec rm -rf {} +   # NÃO
```

Esse comando também casa com `~/.nvm/versions/node/*/lib/node_modules`, onde mora o próprio `npm` e as CLIs globais.
Limite às pastas de trabalho:

```bash
find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune \
  -not -path '*/lib/node_modules*' -exec rm -rf {} +
```

Se já aconteceu, o npm volta assim:

```bash
NV=~/.nvm/versions/node/$(ls ~/.nvm/versions/node | tail -1)
mkdir -p "$NV/lib/node_modules" && cd /tmp
curl -fsSL -o npm.tgz https://registry.npmjs.org/npm/-/npm-11.8.0.tgz
tar -xzf npm.tgz && rm -rf "$NV/lib/node_modules/npm" && mv package "$NV/lib/node_modules/npm"
npm -v
```

## Licença

Veja [`LICENSE`](LICENSE).

---

<div align="center">
<sub>Feito por <a href="https://estevamsouza.com.br">Estevam Souza</a> · <a href="https://github.com/estevam5s">@estevam5s</a></sub>
</div>
