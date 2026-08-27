# Central do Mac

**No ar:** https://central-do-mac.vercel.app (interface) + agente local no seu Mac.

## Como as duas metades se encaixam

O site na Vercel **nao le nada**: ele so desenha a interface. Todo dado vem do
agente que roda no seu Mac, e o navegador (que tambem esta no seu Mac) fala com
ele em `127.0.0.1:4177`. Nada seu passa pelo servidor da Vercel.

```
  Vercel  ──serve HTML/JS──>  navegador no seu Mac  ──fetch──>  127.0.0.1:4177
                                                                  (agente local)
```

Para o site poder falar com o agente sao necessarias duas autorizacoes:

1. **Origem liberada** no agente (`./parear.sh https://seu-site.vercel.app`)
2. **Token de pareamento** colado no site (`./parear.sh` mostra, ou o menu da
   barra tem "Copiar token de pareamento")

Sem as duas, o agente responde 403 ou 401. Isso impede que qualquer outra pagina
da internet mande o seu Mac apagar arquivos.

```bash
./parear.sh https://central-do-mac.vercel.app   # autoriza + mostra o token
./parar.sh && ./iniciar.sh                       # recarrega o agente
```

Reimplantar:

```bash
VERCEL_TOKEN=... npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```

Painel local (Next.js) para inspecionar, limpar e desinstalar coisas no MacBook.
Roda apenas em `127.0.0.1:4177` e nao envia nada para fora da maquina.

## Rodar

```bash
cd ~/Documents/mac-control
npm run build && npm start     # producao, http://127.0.0.1:4177
npm run dev                    # desenvolvimento
./iniciar.sh                   # sobe e abre o navegador
```

A porta padrao e 4177. Para trocar, defina `PORT`:

```bash
PORT=2389 npm run dev
PORT=2389 ./iniciar.sh
```

Se aparecer `EADDRINUSE`, ja existe algo naquela porta. Veja o que e com
`lsof -nP -iTCP:4177 -sTCP:LISTEN` e escolha outra porta ou encerre o processo.

## Dois aplicativos

### Barra de menus — `Central do Mac Menu.app`

Item nativo (Swift/AppKit) no canto direito da barra. Mostra RAM em % e disco
livre ao lado de um anel medidor. Ao clicar abre um menu com:

- Disco, memoria, CPU e bateria, cada um com barra de proporcao
- Os 5 processos mais pesados — **clique em um para encerrar** (pede confirmacao)
- Portas em escuta, marcadas `local` ou `rede`, com submenu para abrir no
  navegador, encerrar o processo ou copiar o `lsof` daquela porta
- Atalhos para cada pagina do painel
- Monitor de Atividade, Ajustes de Armazenamento, Esvaziar a Lixeira

Atualiza a cada 3 segundos. Consome cerca de 40 MB e 0% de CPU em repouso.

```bash
./build/criar-menubar.sh          # compila e instala em ~/Applications
```

Para abrir sempre no login: Ajustes do Sistema > Geral > Itens de Inicializacao.

### Painel no navegador

`~/Applications/Central do Mac.app` — clique e ele abre o painel no navegador.

- Se o servidor ja estiver no ar, so abre a aba.
- Se nao, localiza o Node (nvm, homebrew, volta), instala e compila na primeira
  vez, sobe o servidor destacado e abre o navegador. O app sai; o servidor fica.
- Falhas viram alerta na tela, com detalhes em `~/.mac-control/app.log`.
- Nao depende do `npm` para rodar: chama o binario do Next direto pelo `node`.

Para parar: `./parar.sh`. Para regerar o app (ou apos mover o projeto):

```bash
./build/criar-app.sh            # instala em ~/Applications
./build/criar-app.sh /Applications
```

O icone e gerado por `build/icone.py` (Pillow) e virado em `.icns` com `iconutil`.

## Paginas

| Pagina | O que faz |
|---|---|
| Instalar | PWA, app da barra de menus, app do agente, e o estado da conexao com o Mac |
| Maiores arquivos | Caca a arquivos individuais grandes, com ou sem ocultos, por raiz e tamanho minimo |
| Inicializacao | LaunchAgents, LaunchDaemons e itens de login, com estado carregado/parado |
| Visao geral | Quatro medidores com historico em sparkline (CPU, memoria, disco, pressao de memoria), atalhos, processos com botao de encerrar, reparticao de memoria, volume de dados, sessao, energia e rede |
| Processos | Tabela completa ordenavel por CPU ou memoria, filtro por nome/PID, encerramento com escolha de sinal |
| Portas | Quem escuta em cada porta, se e local ou exposta na rede, servico reconhecido, abrir no navegador e encerrar |
| Armazenamento | `du` por pasta com barra de proporcao, navegavel nivel a nivel |
| Atividade | Arquivos grandes alterados, portas em escuta, agentes launchd, itens de login |
| Explorador | Navega o disco, seleciona e remove arquivos/pastas |
| Limpeza | Varre node_modules, .next, __pycache__, target, dist e caches conhecidos |
| Programas | Apps com tamanho real, bundle id, residuos na Library e desinstalacao completa |
| Comandos | Todo comando que o painel usa, com risco; console de leitura com lista fixa |
| Historico | Registro append-only de tudo que foi feito |
| Protecoes | Regras de seguranca e caminhos travados |

## Seguranca

- **Duas etapas.** Toda exclusao simula primeiro e mostra a lista completa com tamanhos.
- **Lixeira por padrao.** `mv` para `~/.Trash`. Apagar em definitivo exige trocar o modo e marcar a confirmacao.
- **Lista de bloqueio no servidor** (`lib/safety.js`): `/`, `/System`, `/usr`, `/bin`, home, Library e as pastas-mae sao recusadas mesmo que a interface peca.
- **Profundidade minima** de 3 niveis, exceto apps em `/Applications`.
- **Sem shell.** Tudo roda por `execFile` com argumentos separados: nome de arquivo nao vira comando.
- **Sem `sudo`.** Nada que exija administrador roda aqui.
- **Console sem texto livre.** So a lista fixa de comandos de leitura em `lib/commands.js`.
- **Somente loopback.** `middleware.js` recusa qualquer host que nao seja 127.0.0.1.

## Registro

Toda acao, inclusive as bloqueadas, vira uma linha em:

```
~/.mac-control/audit.jsonl
```

Acompanhe ao vivo com `tail -f ~/.mac-control/audit.jsonl`.

## Ajustar as regras

- Caminhos protegidos e palavras sensiveis: `lib/safety.js`
- Alvos de limpeza e caches conhecidos: `app/api/scan/route.js`
- Catalogo de comandos e lista de leitura: `lib/commands.js`

## Cuidado com `find ~ -name node_modules`

O comando abaixo parece inofensivo e **quebra o ambiente Node inteiro**:

```bash
find ~ -name node_modules -type d -prune -exec rm -rf {} +   # NAO
```

Ele tambem casa com `~/.nvm/versions/node/*/lib/node_modules`, que e a instalacao
do proprio `npm` e de todas as CLIs globais. A forma correta limita as pastas de
trabalho e exclui as instalacoes globais:

```bash
find ~/Documents ~/Desktop ~/Downloads -name node_modules -type d -prune \
  -not -path '*/lib/node_modules*' -exec rm -rf {} +
```

Se ja aconteceu, o npm volta assim (o symlink em `bin/npm` continua no lugar):

```bash
NV=~/.nvm/versions/node/$(ls ~/.nvm/versions/node | tail -1)
mkdir -p "$NV/lib/node_modules" && cd /tmp
curl -fsSL -o npm.tgz https://registry.npmjs.org/npm/-/npm-11.8.0.tgz
tar -xzf npm.tgz && rm -rf "$NV/lib/node_modules/npm" && mv package "$NV/lib/node_modules/npm"
npm -v
```
