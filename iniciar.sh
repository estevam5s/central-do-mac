#!/bin/bash
# Sobe a Central do Mac e abre no navegador.
# Porta: PORT=2389 ./iniciar.sh   (padrao 4177)
set -e
cd "$(dirname "$0")"
PORT="${PORT:-4177}"
source "$(dirname "$0")/bin/ambiente.sh"

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "A porta $PORT ja esta ocupada por:"
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN | tail -n +2
  echo
  echo "Use outra porta (PORT=2389 ./iniciar.sh) ou encerre o processo acima."
  exit 1
fi

[ -d node_modules ] || npm install
[ -d .next ] || npm run build
echo "Central do Mac -> http://127.0.0.1:$PORT"
(sleep 3 && open "http://127.0.0.1:$PORT") &
PORT="$PORT" npm start
