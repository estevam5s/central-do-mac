#!/bin/bash
# Instala a Central do Mac neste Mac, apontando para a VPS.
#
#   ./bin/instalar-mac.sh             instala ou atualiza tudo
#   ./bin/instalar-mac.sh --remover   remove servicos e apps (mantem ~/.mac-control)
#
# O que faz:
#   1. compila o agente (Next.js) a partir DESTA pasta
#   2. servico com.centraldomac.agente  agente em 127.0.0.1:4177, sobe no login, religa se cair
#   3. servico com.centraldomac.tunel   portao :4178 + tunel SSH reverso ate a VPS
#   4. servico com.centraldomac.limpeza apaga os arquivos ._ que o exFAT cria nesta pasta
#   5. ~/Applications/Central do Mac.app  abre https://mac.estevamsouza.com.br ja pareado
#   6. ~/Applications/Central do Mac Menu.app  item da barra de menus (Swift)
set -euo pipefail

PROJETO="$(cd "$(dirname "$0")/.." && pwd)"
BASE="$HOME/.mac-control"
LA="$HOME/Library/LaunchAgents"
UID_N="$(id -u)"
SITE="https://mac.estevamsouza.com.br"
VPS="${CENTRAL_VPS:-77.216.203.35}"
VPS_ADMIN="${VPS_SSH:-vps-estevam}"   # alias SSH com root, so para autorizar a chave do tunel
SERVICOS=(com.centraldomac.agente com.centraldomac.tunel com.centraldomac.limpeza)

ok()    { printf '  \033[32m✓\033[0m %s\n' "$*"; }
passo() { printf '\n\033[1;35m==>\033[0m %s\n' "$*"; }
falha() { printf '  \033[31m✗\033[0m %s\n' "$*"; exit 1; }

# bootout e assincrono: espera o servico sumir antes de carregar de novo
descarregar() {
  /bin/launchctl bootout "gui/$UID_N/$1" 2>/dev/null || true
  for _ in $(seq 1 50); do /bin/launchctl print "gui/$UID_N/$1" >/dev/null 2>&1 || return 0; sleep 0.2; done
}

if [ "${1:-}" = "--remover" ]; then
  passo "Removendo servicos e apps"
  for s in "${SERVICOS[@]}"; do descarregar "$s"; rm -f "$LA/$s.plist"; ok "$s"; done
  rm -rf "$HOME/Applications/Central do Mac.app" "$HOME/Applications/Central do Mac Menu.app"
  ok "apps removidos (os dados em $BASE ficaram)"
  exit 0
fi

mkdir -p "$BASE" "$LA"
chmod 700 "$BASE"

# ---------------------------------------------------------------- node
passo "Localizando o Node.js"
NODE="$(for c in "$HOME"/.nvm/versions/node/*/bin/node; do [ -x "$c" ] && echo "$c"; done | sort -V | tail -1)"
for c in /opt/homebrew/bin/node /usr/local/bin/node "$HOME/.volta/bin/node"; do
  [ -n "$NODE" ] && break; [ -x "$c" ] && NODE="$c"
done
[ -n "$NODE" ] || falha "Node.js nao encontrado"
NPM="$(dirname "$NODE")/npm"
export PATH="$(dirname "$NODE"):$PATH"
ok "node $("$NODE" -v) em $NODE"

# ---------------------------------------------------------------- limpeza ._
passo "Apagando arquivos ._ desta pasta"
N=$(find "$PROJETO" -name '._*' 2>/dev/null | wc -l | tr -d ' ')
find "$PROJETO" -name '._*' -delete 2>/dev/null || true
ok "$N removidos"

# ---------------------------------------------------------------- pareamento
passo "Pareamento e origens"
source "$PROJETO/bin/ambiente.sh"
ORIGENS="$BASE/origens.txt"
# a origem antiga da Vercel deixou de existir: sai da lista
TMP="$(mktemp)"; grep -v 'vercel.app' "$ORIGENS" > "$TMP" || true; cat "$TMP" > "$ORIGENS"; rm -f "$TMP"
for o in "$SITE" https://central-do-mac.sak6tb.easypanel.host; do grep -qxF "$o" "$ORIGENS" || echo "$o" >> "$ORIGENS"; done
ok "token em $BASE/pareamento.txt (600)"
ok "origem $SITE autorizada (modo direto)"

# ---------------------------------------------------------------- chave do tunel
passo "Chave do tunel"
CHAVE="$BASE/tunel_ed25519"
if [ ! -f "$CHAVE" ]; then
  ssh-keygen -q -t ed25519 -N '' -C "central-do-mac-tunel@$(hostname -s)" -f "$CHAVE"
  ok "chave nova gerada"
fi
chmod 600 "$CHAVE"
if ssh -o BatchMode=yes -o ConnectTimeout=10 -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new \
     -o UserKnownHostsFile="$BASE/tunel_known_hosts" -i "$CHAVE" "centraltunel@$VPS" true 2>&1 </dev/null | grep -q 'not available'; then
  ok "a VPS ja aceita esta chave (usuario centraltunel, sem shell)"
else
  echo "  a VPS ainda nao conhece esta chave; autorizando via $VPS_ADMIN..."
  PUB="$(cat "$CHAVE.pub")"
  ssh -o BatchMode=yes "$VPS_ADMIN" "grep -qF '$PUB' /var/lib/centraltunel/.ssh/authorized_keys || echo 'restrict,port-forwarding,permitlisten=\"172.17.0.1:14177\" $PUB' >> /var/lib/centraltunel/.ssh/authorized_keys" \
    && ok "chave autorizada na VPS" \
    || falha "nao consegui autorizar. Na VPS, acrescente em /var/lib/centraltunel/.ssh/authorized_keys:
  restrict,port-forwarding,permitlisten=\"172.17.0.1:14177\" $PUB"
fi

cat > "$BASE/tunel.json" <<EOF
{
  "vps": "$VPS",
  "usuario": "centraltunel",
  "chave": "$CHAVE",
  "bindRemoto": "172.17.0.1",
  "portaRemota": 14177,
  "portaPortao": 4178,
  "portaAgente": 4177
}
EOF
chmod 600 "$BASE/tunel.json"
ok "configuracao em $BASE/tunel.json"

# ---------------------------------------------------------------- build do agente
passo "Compilando o agente a partir de $PROJETO"
cd "$PROJETO"
[ -d node_modules/next ] || "$NPM" install --no-audit --no-fund
"$NPM" run build >"$BASE/build.log" 2>&1 || { tail -30 "$BASE/build.log"; falha "build falhou (log em $BASE/build.log)"; }
find "$PROJETO" -name '._*' -delete 2>/dev/null || true
ok "build $(node -p "require('./public/versao.json').build")"

# ---------------------------------------------------------------- servicos launchd
passo "Servicos do macOS (launchd)"
# o servidor antigo (subido pelo app via nohup) sai de cena: o launchd assume
if [ -f "$BASE/servidor.pid" ] && kill -0 "$(cat "$BASE/servidor.pid")" 2>/dev/null; then
  kill "$(cat "$BASE/servidor.pid")" 2>/dev/null || true; rm -f "$BASE/servidor.pid"
fi
ANTIGO=$(/usr/sbin/lsof -nP -iTCP:4177 -sTCP:LISTEN -t 2>/dev/null | head -1 || true)
[ -n "$ANTIGO" ] && { kill "$ANTIGO" 2>/dev/null || true; sleep 1; }

plist() { # label, log, programa...
  local label="$1" logf="$2"; shift 2
  {
    echo '<?xml version="1.0" encoding="UTF-8"?>'
    echo '<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">'
    echo '<plist version="1.0"><dict>'
    echo "  <key>Label</key><string>$label</string>"
    echo '  <key>ProgramArguments</key><array>'
    for a in "$@"; do echo "    <string>$a</string>"; done
    echo '  </array>'
    echo "  <key>WorkingDirectory</key><string>$PROJETO</string>"
    echo '  <key>EnvironmentVariables</key><dict>'
    echo "    <key>PATH</key><string>$(dirname "$NODE"):/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>"
    echo "    <key>CENTRAL_NODE</key><string>$NODE</string>"
    echo '  </dict>'
    echo "  <key>StandardOutPath</key><string>$logf</string>"
    echo "  <key>StandardErrorPath</key><string>$logf</string>"
    cat
    echo '</dict></plist>'
  } > "$LA/$label.plist"
}

# agente: sempre no ar; ThrottleInterval evita laco rapido se o disco nao estiver montado
plist com.centraldomac.agente "$BASE/agente.log" "$NODE" "$PROJETO/bin/agente-servico.mjs" <<'EOF'
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>ProcessType</key><string>Interactive</string>
EOF

plist com.centraldomac.tunel "$BASE/tunel.out.log" "$NODE" "$PROJETO/bin/tunel.mjs" <<'EOF'
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>ProcessType</key><string>Background</string>
EOF

# limpeza dos ._ : usa o utilitario ja instalado, se houver; senao, find
if [ -x "$HOME/.local/bin/clean-appledouble" ]; then
  LIMPA=("$HOME/.local/bin/clean-appledouble" "$PROJETO")
else
  LIMPA=(/usr/bin/find "$PROJETO" -name '._*' -not -path '*/node_modules/*' -delete)
fi
{
  cat <<EOF
  <key>RunAtLoad</key><true/>
  <key>StartInterval</key><integer>120</integer>
  <key>ThrottleInterval</key><integer>15</integer>
  <key>LowPriorityIO</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>WatchPaths</key><array>
EOF
  for d in "" /app /components /lib /bin /public /deploy /build /menubar; do echo "    <string>$PROJETO$d</string>"; done
  echo '  </array>'
} | plist com.centraldomac.limpeza "$BASE/limpeza.log" "${LIMPA[@]}"

for s in "${SERVICOS[@]}"; do
  plutil -lint -s "$LA/$s.plist" || falha "plist invalido: $s"
  descarregar "$s"
  /bin/launchctl bootstrap "gui/$UID_N" "$LA/$s.plist"
  ok "$s carregado"
done

printf '  aguardando o agente'
for _ in $(seq 1 120); do
  curl -fs -o /dev/null --max-time 2 http://127.0.0.1:4177/api/agente && break
  printf '.'; sleep 1
done
echo
curl -fs -o /dev/null --max-time 2 http://127.0.0.1:4177/api/agente && ok "agente no ar em 127.0.0.1:4177" || falha "agente nao subiu (veja $BASE/agente.log)"

# ---------------------------------------------------------------- apps
passo "Apps em ~/Applications"
"$PROJETO/build/criar-app.sh" >/dev/null && ok "Central do Mac.app (abre $SITE ja pareado)"
if command -v swiftc >/dev/null 2>&1; then
  "$PROJETO/build/criar-menubar.sh" >/dev/null 2>&1 && ok "Central do Mac Menu.app (barra de menus)" || echo "  (barra de menus nao compilou; opcional)"
fi
find "$PROJETO" -name '._*' -delete 2>/dev/null || true

# ---------------------------------------------------------------- verificacao
passo "Verificando o caminho completo (navegador -> VPS -> tunel -> Mac)"
# sem DNS do dominio proprio ainda? testa pelo endereco reserva do EasyPanel
curl -fs -o /dev/null --max-time 5 "$SITE/healthz" || { echo "  $SITE ainda nao responde; usando a reserva"; SITE="https://central-do-mac.sak6tb.easypanel.host"; }
printf '  aguardando o tunel'
for _ in $(seq 1 30); do
  curl -fs --max-time 4 "$SITE/api/hospedado" | grep -q '"online":true' && break
  printf '.'; sleep 1
done
echo
if curl -fs --max-time 4 "$SITE/api/hospedado" | grep -q '"online":true'; then
  ok "tunel conectado"
  H=$(curl -fs --max-time 8 -H "x-mac-control-token: $MAC_CONTROL_TOKEN" "$SITE/api/agente" | "$NODE" -pe 'JSON.parse(require("fs").readFileSync(0)).host' 2>/dev/null || true)
  [ -n "$H" ] && ok "$SITE/api/agente respondeu pelo tunel: $H" || echo "  ! tunel de pe mas a chamada com token falhou"
else
  echo "  ! tunel ainda nao conectou; veja $BASE/tunel.log"
fi

cat <<EOF

Pronto.
  Site:        $SITE
  App:         ~/Applications/Central do Mac.app
  Logs:        $BASE/agente.log  $BASE/tunel.log
  Servicos:    launchctl print gui/$UID_N/com.centraldomac.tunel
  Remover:     ./bin/instalar-mac.sh --remover

Para parear outro aparelho (celular): menu da barra > "Abrir a versao na nuvem pareada",
ou na pagina Instalar da versao local, "Copiar link".
EOF
