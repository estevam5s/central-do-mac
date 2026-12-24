#!/bin/bash
# Encerra a Central do Mac (agente e, se pedido, o tunel).
#   ./parar.sh           para o agente
#   ./parar.sh --tudo    para o agente e o tunel ate a VPS
# Instalado como servico (bin/instalar-mac.sh)? descarrega do launchd, senao
# ele religaria na hora. Volta com ./iniciar.sh ou abrindo o app.
PORTA="${PORT:-4177}"
PID="$HOME/.mac-control/servidor.pid"
U="gui/$(id -u)"

if /bin/launchctl print "$U/com.centraldomac.agente" >/dev/null 2>&1; then
  /bin/launchctl bootout "$U/com.centraldomac.agente" && echo "Servico do agente descarregado."
  [ "${1:-}" = "--tudo" ] && /bin/launchctl bootout "$U/com.centraldomac.tunel" 2>/dev/null && echo "Tunel descarregado."
  exit 0
fi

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
