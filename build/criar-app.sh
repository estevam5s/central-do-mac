#!/bin/bash
# Gera "Central do Mac.app" a partir deste projeto.
# Uso:  ./build/criar-app.sh [pasta-de-destino]
#       padrao: ~/Applications
set -e
PROJETO="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO="${1:-$HOME/Applications}"
APP="$DESTINO/Central do Mac.app"

mkdir -p "$DESTINO"

# --- icone ---
if [ ! -f "$PROJETO/build/CentralDoMac.icns" ]; then
  echo "Gerando icone..."
  python3 "$PROJETO/build/icone.py"
  rm -rf "$PROJETO/build/CentralDoMac.iconset"
  mkdir -p "$PROJETO/build/CentralDoMac.iconset"
  for s in 16 32 128 256 512; do
    sips -z $s $s "$PROJETO/build/icone-1024.png" --out "$PROJETO/build/CentralDoMac.iconset/icon_${s}x${s}.png" >/dev/null
    d=$((s*2))
    sips -z $d $d "$PROJETO/build/icone-1024.png" --out "$PROJETO/build/CentralDoMac.iconset/icon_${s}x${s}@2x.png" >/dev/null
  done
  iconutil -c icns "$PROJETO/build/CentralDoMac.iconset" -o "$PROJETO/build/CentralDoMac.icns"
fi

# --- bundle ---
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
cp "$PROJETO/build/Info.plist" "$APP/Contents/Info.plist"
cp "$PROJETO/build/CentralDoMac.icns" "$APP/Contents/Resources/CentralDoMac.icns"

sed "s|__PROJETO__|$PROJETO|g" "$PROJETO/build/launcher.sh" > "$APP/Contents/MacOS/CentralDoMac"
chmod +x "$APP/Contents/MacOS/CentralDoMac"

# limpa quarentena e forca o Finder a reler o icone
xattr -cr "$APP" 2>/dev/null || true
touch "$APP"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP" 2>/dev/null || true

echo "Pronto: $APP"
echo "Projeto apontado: $PROJETO"
