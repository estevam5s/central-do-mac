#!/bin/bash
# Gera (uma vez) o token de pareamento e exporta as variaveis que o
# middleware do agente le. Deve ser carregado com "source" antes de subir.
BASE="$HOME/.mac-control"
TOKEN_FILE="$BASE/pareamento.txt"
ORIGENS_FILE="$BASE/origens.txt"
mkdir -p "$BASE"

if [ ! -s "$TOKEN_FILE" ]; then
  head -c 24 /dev/urandom | xxd -p | tr -d '\n' > "$TOKEN_FILE"
  echo >> "$TOKEN_FILE"
  chmod 600 "$TOKEN_FILE"
fi
[ -f "$ORIGENS_FILE" ] || { echo "# Uma origem por linha. Ex.: https://mac.estevamsouza.com.br" > "$ORIGENS_FILE"; chmod 600 "$ORIGENS_FILE"; }

export MAC_CONTROL_TOKEN="$(tr -d '\n\r' < "$TOKEN_FILE")"
export MAC_CONTROL_ORIGENS="$(grep -v '^#' "$ORIGENS_FILE" 2>/dev/null | grep -v '^$' | paste -sd, -)"
