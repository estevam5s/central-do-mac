#!/bin/bash
# Encerra o servidor da Central do Mac.
PORTA="${PORT:-4177}"
PID="$HOME/.mac-control/servidor.pid"

if [ -f "$PID" ] && kill -0 "$(cat "$PID")" 2>/dev/null; then
  pkill -P "$(cat "$PID")" 2>/dev/null
  kill "$(cat "$PID")" 2>/dev/null
  rm -f "$PID"
  echo "Servidor encerrado."
else
  ALVO=$(/usr/sbin/lsof -nP -iTCP:"$PORTA" -sTCP:LISTEN -t 2>/dev/null | head -1)
  if [ -n "$ALVO" ]; then kill "$ALVO" && echo "Encerrado o processo $ALVO na porta $PORTA."
  else echo "Nada rodando na porta $PORTA."; fi
fi
