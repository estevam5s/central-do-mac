#!/bin/bash
# Sobe a Central do Mac e abre no navegador.
# Porta: PORT=2389 ./iniciar.sh   (padrao 4177)
set -e
cd "$(dirname "$0")"
PORT="${PORT:-4177}"
source "$(dirname "$0")/bin/ambiente.sh"

# instalado como servico (bin/instalar-mac.sh)? o launchd cuida de tudo
LA="$HOME/Library/LaunchAgents"
if [ -f "$LA/com.centraldomac.agente.plist" ]; then
  for s in com.centraldomac.agente com.centraldomac.tunel; do
    /bin/launchctl print "gui/$(id -u)/$s" >/dev/null 2>&1 || /bin/launchctl bootstrap "gui/$(id -u)" "$LA/$s.plist"
    /bin/launchctl kickstart "gui/$(id -u)/$s" >/dev/null 2>&1
  done
  echo "Agente e tunel no launchd. Painel: http://127.0.0.1:$PORT  |  https://mac.estevamsouza.com.br"
  exit 0
fi

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "A porta $PORT ja esta ocupada por:"
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN | tail -n +2
  echo
  echo "Use outra porta (PORT=2389 ./iniciar.sh) ou encerre o processo acima."
  exit 1
fi

[ -d node_modules ] || npm install
[ -d .next ] || npm run build
# item da barra de menus junto com o painel
if ! pgrep -x CentralMenubar >/dev/null 2>&1; then
  for d in "$HOME/Applications" "/Applications"; do
    [ -d "$d/Central do Mac Menu.app" ] && { open -g "$d/Central do Mac Menu.app"; break; }
  done
fi

echo "Central do Mac -> http://127.0.0.1:$PORT"
(sleep 3 && open "http://127.0.0.1:$PORT") &
PORT="$PORT" npm start
