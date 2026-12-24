#!/bin/bash
# Autoriza uma origem externa (o site na VPS, modo direto) a falar com este agente,
# e mostra o token de pareamento para colar no site.
set -e
cd "$(dirname "$0")"
source bin/ambiente.sh
ORIGENS_FILE="$HOME/.mac-control/origens.txt"

if [ -n "$1" ]; then
  ORIGEM="${1%/}"
  case "$ORIGEM" in https://*|http://*) ;; *) echo "Informe a origem completa, ex.: https://mac.estevamsouza.com.br"; exit 1;; esac
  grep -qxF "$ORIGEM" "$ORIGENS_FILE" 2>/dev/null || echo "$ORIGEM" >> "$ORIGENS_FILE"
  echo "Origem autorizada: $ORIGEM"
  echo
fi

echo "Token de pareamento (cole no site, em Conectar ao meu Mac):"
echo
echo "    $MAC_CONTROL_TOKEN"
echo
echo "Origens autorizadas:"
grep -v '^#' "$ORIGENS_FILE" 2>/dev/null | grep -v '^$' | sed 's/^/    /' || echo "    (nenhuma)"
echo
echo "Depois de mudar as origens, reinicie o agente: ./parar.sh && ./iniciar.sh"
