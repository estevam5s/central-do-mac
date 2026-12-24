#!/bin/bash
# Publica a Central do Mac na VPS: envia o codigo, gera a imagem Docker,
# troca o conteiner e instala a rota no Traefik do EasyPanel.
#
#   ./deploy/publicar-vps.sh            # publica o que esta na pasta
#   VPS_SSH=outro-host ./deploy/...      # outro alias do ~/.ssh/config
#
# Nada de senha aqui: usa o alias SSH (chave) do ~/.ssh/config.
set -euo pipefail
cd "$(dirname "$0")/.."

VPS_SSH="${VPS_SSH:-vps-estevam}"
DOMINIO="${DOMINIO:-mac.estevamsouza.com.br}"
REMOTO="/opt/central-do-mac"
NOME="central-do-mac"
VERSAO="$(node -p "require('./package.json').version")"
COMMIT="$(git rev-parse --short HEAD 2>/dev/null || echo semgit)"

passo() { printf '\n\033[1;35m==>\033[0m %s\n' "$*"; }

passo "Limpando arquivos ._ (AppleDouble do exFAT)"
find . -name '._*' -not -path './node_modules/*' -delete 2>/dev/null || true

passo "Carimbando o build ($VERSAO, $COMMIT)"
echo "$COMMIT" > .buildinfo

passo "Enviando o codigo para $VPS_SSH:$REMOTO/src"
ssh "$VPS_SSH" "mkdir -p $REMOTO/src"
rsync -az --delete \
  --exclude node_modules --exclude .next --exclude .git --exclude .vercel \
  --exclude '._*' --exclude .DS_Store --exclude build --exclude menubar \
  --exclude contabo.md --exclude dados-vps.md --exclude '*credenciais*' \
  --exclude '.env*' --exclude '*.pem' --exclude '*.key' --exclude '*.log' \
  ./ "$VPS_SSH:$REMOTO/src/"

passo "Gerando a imagem e trocando o conteiner"
ssh "$VPS_SSH" bash -s -- "$REMOTO" "$NOME" "$VERSAO" "$COMMIT" <<'REMOTO_EOF'
set -euo pipefail
REMOTO="$1"; NOME="$2"; VERSAO="$3"; COMMIT="$4"
cd "$REMOTO/src"
docker build -q -f deploy/Dockerfile -t "$NOME:$VERSAO" -t "$NOME:latest" \
  --label "org.opencontainers.image.revision=$COMMIT" . >/dev/null
echo "imagem $NOME:$VERSAO pronta"

docker rm -f "$NOME" >/dev/null 2>&1 || true
docker run -d --name "$NOME" \
  --restart unless-stopped \
  --network easypanel \
  --add-host host.docker.internal:host-gateway \
  -e CENTRAL_RELAY=http://host.docker.internal:14177 \
  --memory 512m --cpus 1 --pids-limit 256 \
  --cap-drop ALL --security-opt no-new-privileges \
  --log-opt max-size=10m --log-opt max-file=3 \
  "$NOME:latest" >/dev/null

for i in $(seq 1 40); do
  if docker exec "$NOME" wget -qO- http://127.0.0.1:3000/healthz >/dev/null 2>&1; then echo "conteiner no ar"; break; fi
  [ "$i" = 40 ] && { echo "conteiner nao respondeu"; docker logs --tail 40 "$NOME"; exit 1; }
  sleep 1
done

install -m 644 deploy/traefik.yaml /etc/easypanel/traefik/config/zz-central-do-mac.yaml
# guarda so as 3 ultimas imagens
docker images "$NOME" --format '{{.Tag}}' | grep -v latest | sort -rV | tail -n +4 | xargs -r -I{} docker rmi "$NOME:{}" >/dev/null 2>&1 || true
REMOTO_EOF

# sem DNS do dominio proprio? testa pelo curinga do EasyPanel
host "$DOMINIO" >/dev/null 2>&1 || { echo "  ($DOMINIO ainda sem DNS; testando a reserva)"; DOMINIO="central-do-mac.sak6tb.easypanel.host"; }
passo "Teste de fumaca em https://$DOMINIO"
for i in $(seq 1 30); do
  CODE=$(curl -s -o /dev/null -w '%{http_code}' "https://$DOMINIO/healthz" || true)
  [ "$CODE" = 200 ] && break
  sleep 2
done
echo "  /healthz        -> $(curl -s -o /dev/null -w '%{http_code}' "https://$DOMINIO/healthz")  (esperado 200)"
echo "  /               -> $(curl -s -o /dev/null -w '%{http_code}' "https://$DOMINIO/")  (esperado 200)"
echo "  /api/agente     -> $(curl -s -o /dev/null -w '%{http_code}' "https://$DOMINIO/api/agente")  (esperado 401 sem token)"
echo "  /api/hospedado  -> $(curl -s "https://$DOMINIO/api/hospedado" | head -c 160)"
echo
echo "Publicado: https://$DOMINIO"
