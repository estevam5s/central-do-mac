#!/bin/bash
# Launcher da Central do Mac.
# Apps abertos pelo Finder nao herdam o PATH do terminal, entao o node e
# localizado na mao. Qualquer falha vira um alerta na tela, nunca silencio.
# O servidor sobe destacado: o app abre o navegador e sai.

PROJETO="__PROJETO__"
PORTA="${PORT:-4177}"
PAINEL="http://127.0.0.1:$PORTA"
# endereco proprio primeiro; o do EasyPanel e a reserva
SITES="https://mac.estevamsouza.com.br https://central-do-mac.sak6tb.easypanel.host"
UID_N="$(id -u)"
BASE="$HOME/.mac-control"
LOG="$BASE/app.log"
PID="$BASE/servidor.pid"
mkdir -p "$BASE"

alerta() {
  /usr/bin/osascript -e "display alert \"Central do Mac\" message \"$1\" as critical buttons {\"OK\"} default button 1" >/dev/null 2>&1
  echo "[$(date '+%F %T')] ERRO: $1" >> "$LOG"
  exit 1
}
aviso() {
  /usr/bin/osascript -e "display notification \"$1\" with title \"Central do Mac\"" >/dev/null 2>&1
}
no_ar() { /usr/bin/curl -s -o /dev/null --max-time 2 "http://127.0.0.1:$PORTA/"; }

# Abre a Central numa janela propria (modo app do Chrome/Brave).
# Preferencia: o site da VPS, que fala com este Mac pelo tunel (nao pede
# "acesso a rede local"). O token vai no fragmento (#), que nunca chega ao
# servidor, e a pagina o guarda e limpa da barra de endereco.
# Sem internet ou VPS fora: abre a versao local, identica e sem token.
abrir_janela() {
  for nav in "Google Chrome" "Brave Browser"; do
    if [ -d "/Applications/$nav.app" ] || [ -d "$HOME/Applications/$nav.app" ]; then
      /usr/bin/open -na "$nav" --args --app="$1" && return 0
    fi
  done
  /usr/bin/open "$1"
}
abrir_painel() {
  local tok=""
  [ -s "$BASE/pareamento.txt" ] && tok="$(tr -d '\n\r' < "$BASE/pareamento.txt")"
  local site=""
  for s in $SITES; do
    /usr/bin/curl -fs -o /dev/null --max-time 4 "$s/healthz" && { site="$s"; break; }
  done
  if [ -n "$tok" ] && [ -n "$site" ]; then
    echo "[$(date '+%F %T')] abrindo $site (tunel)" >> "$LOG"
    abrir_janela "$site/#token=$tok&porta=$PORTA"
  else
    echo "[$(date '+%F %T')] VPS inalcancavel, abrindo $PAINEL" >> "$LOG"
    abrir_janela "$PAINEL"
  fi
}

# Servicos do launchd instalados por bin/instalar-mac.sh: agente e tunel.
servico() { /bin/launchctl print "gui/$UID_N/$1" >/dev/null 2>&1; }
garantir_tunel() {
  servico com.centraldomac.tunel && /bin/launchctl kickstart "gui/$UID_N/com.centraldomac.tunel" >/dev/null 2>&1
  return 0
}

# Sobe junto o item da barra de menus (Central do Mac Menu.app), se ainda
# nao estiver rodando. Ausencia do app nao impede o painel de abrir.
abrir_menubar() {
  /usr/bin/pgrep -x CentralMenubar >/dev/null 2>&1 && return 0
  for d in "$HOME/Applications" "/Applications"; do
    if [ -d "$d/Central do Mac Menu.app" ]; then
      /usr/bin/open -g "$d/Central do Mac Menu.app" \
        && echo "[$(date '+%F %T')] barra de menus iniciada" >> "$LOG"
      return 0
    fi
  done
  echo "[$(date '+%F %T')] Central do Mac Menu.app nao instalado (rode build/criar-menubar.sh)" >> "$LOG"
}

echo "[$(date '+%F %T')] --- clique no app ---" >> "$LOG"

abrir_menubar
garantir_tunel

[ -d "$PROJETO" ] || alerta "Pasta do projeto nao encontrada:\n$PROJETO\n\nSe voce moveu o projeto, rode build/criar-app.sh de novo."

# --- ja esta no ar? so abre o painel ---
if no_ar; then
  echo "[$(date '+%F %T')] ja rodando na porta $PORTA, abrindo $PAINEL" >> "$LOG"
  abrir_painel
  exit 0
fi

# --- agente instalado como servico? o launchd sobe e mantem ---
if servico com.centraldomac.agente; then
  /bin/launchctl kickstart "gui/$UID_N/com.centraldomac.agente" >/dev/null 2>&1
  for _ in $(seq 1 240); do
    if no_ar; then
      echo "[$(date '+%F %T')] agente (launchd) no ar" >> "$LOG"
      abrir_painel; exit 0
    fi
    sleep 0.5
  done
  alerta "O servico do agente nao respondeu em 2 minutos. Detalhes em:\n$BASE/agente.log"
fi

# --- achar o node: nvm (versao mais nova), homebrew, volta, sistema ---
NODE="$(for c in "$HOME"/.nvm/versions/node/*/bin/node; do [ -x "$c" ] && echo "$c"; done | sort -V | tail -1)"
for c in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node" /usr/bin/node; do
  [ -n "$NODE" ] && break
  [ -x "$c" ] && NODE="$c"
done
[ -n "$NODE" ] || alerta "Nao encontrei o Node.js nesta maquina.\n\nProcurei em ~/.nvm, /opt/homebrew/bin, /usr/local/bin e ~/.volta."

BIN="$(dirname "$NODE")"
export PATH="$BIN:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
echo "[$(date '+%F %T')] node $("$NODE" -v) em $NODE" >> "$LOG"

# npm so e necessario na primeira execucao. Se sumir, o app avisa em vez
# de falhar: o servidor em si roda direto pelo binario do Next.
NPM=""
for c in "$BIN/npm" /opt/homebrew/bin/npm /usr/local/bin/npm; do
  [ -x "$c" ] && [ -e "$c" ] && { NPM="$c"; break; }
done

cd "$PROJETO" || alerta "Nao consegui entrar em $PROJETO"

# token de pareamento e origens autorizadas
[ -f "$PROJETO/bin/ambiente.sh" ] && source "$PROJETO/bin/ambiente.sh"

# --- porta ocupada por outra coisa? ---
if /usr/sbin/lsof -nP -iTCP:"$PORTA" -sTCP:LISTEN >/dev/null 2>&1; then
  QUEM=$(/usr/sbin/lsof -nP -iTCP:"$PORTA" -sTCP:LISTEN | tail -n +2 | awk '{print $1" (pid "$2")"}' | head -1)
  alerta "A porta $PORTA esta ocupada por $QUEM, que nao responde como a Central do Mac.\n\nEncerre esse processo, ou abra o app com outra porta."
fi

# --- primeira execucao ---
if [ ! -d node_modules ]; then
  [ -n "$NPM" ] || alerta "As dependencias do painel nao estao instaladas e nao achei o npm.\n\nRode na mao:\ncd $PROJETO && npm install"
  aviso "Primeira execucao: instalando dependencias."
  "$NPM" install >> "$LOG" 2>&1 || alerta "npm install falhou. Detalhes em:\n$LOG"
fi

NEXT="$PROJETO/node_modules/next/dist/bin/next"
[ -f "$NEXT" ] || alerta "node_modules existe mas o Next nao esta la.\n\nRode: cd $PROJETO && npm install"

if [ ! -f .next/BUILD_ID ]; then
  aviso "Compilando o painel. Isso leva alguns segundos."
  "$NODE" "$NEXT" build >> "$LOG" 2>&1 || alerta "A compilacao falhou. Detalhes em:\n$LOG"
fi

# --- sobe o servidor destacado e sai (sem depender do npm) ---
nohup "$NODE" "$NEXT" start -H 127.0.0.1 -p "$PORTA" >> "$LOG" 2>&1 &
SERVIDOR=$!
disown 2>/dev/null || true
echo "$SERVIDOR" > "$PID"

for _ in $(seq 1 120); do
  if no_ar; then
    echo "[$(date '+%F %T')] no ar em http://127.0.0.1:$PORTA (pid $SERVIDOR), abrindo $PAINEL" >> "$LOG"
    abrir_painel
    exit 0
  fi
  kill -0 "$SERVIDOR" 2>/dev/null || alerta "O servidor encerrou durante a partida. Detalhes em:\n$LOG"
  sleep 0.5
done

kill "$SERVIDOR" 2>/dev/null
alerta "O servidor nao respondeu em 60 segundos. Detalhes em:\n$LOG"
