#!/bin/bash
# Launcher da Central do Mac.
# Apps abertos pelo Finder nao herdam o PATH do terminal, entao o node e
# localizado na mao. Qualquer falha vira um alerta na tela, nunca silencio.
# O servidor sobe destacado: o app abre o navegador e sai.

PROJETO="__PROJETO__"
PORTA="${PORT:-4177}"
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

echo "[$(date '+%F %T')] --- clique no app ---" >> "$LOG"

[ -d "$PROJETO" ] || alerta "Pasta do projeto nao encontrada:\n$PROJETO\n\nSe voce moveu o projeto, rode build/criar-app.sh de novo."

# --- ja esta no ar? so abre o navegador ---
if no_ar; then
  echo "[$(date '+%F %T')] ja rodando na porta $PORTA, abrindo navegador" >> "$LOG"
  /usr/bin/open "http://127.0.0.1:$PORTA"
  exit 0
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
    echo "[$(date '+%F %T')] no ar em http://127.0.0.1:$PORTA (pid $SERVIDOR)" >> "$LOG"
    /usr/bin/open "http://127.0.0.1:$PORTA"
    exit 0
  fi
  kill -0 "$SERVIDOR" 2>/dev/null || alerta "O servidor encerrou durante a partida. Detalhes em:\n$LOG"
  sleep 0.5
done

kill "$SERVIDOR" 2>/dev/null
alerta "O servidor nao respondeu em 60 segundos. Detalhes em:\n$LOG"
