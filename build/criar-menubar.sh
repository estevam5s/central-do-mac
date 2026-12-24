#!/bin/bash
# Compila e instala "Central do Mac Menu.app" (item da barra de menus).
set -e
PROJETO="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO="${1:-$HOME/Applications}"
APP="$DESTINO/Central do Mac Menu.app"

echo "Compilando Swift..."
swiftc -O "$PROJETO/menubar/CentralMenubar.swift" -o /tmp/centralmenubar

mkdir -p "$DESTINO"
rm -rf "$APP"
mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
mv /tmp/centralmenubar "$APP/Contents/MacOS/CentralMenubar"
chmod +x "$APP/Contents/MacOS/CentralMenubar"
[ -f "$PROJETO/build/CentralDoMac.icns" ] && cp "$PROJETO/build/CentralDoMac.icns" "$APP/Contents/Resources/CentralDoMac.icns"

cat > "$APP/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>              <string>Central do Mac Menu</string>
  <key>CFBundleDisplayName</key>       <string>Central do Mac Menu</string>
  <key>CFBundleIdentifier</key>        <string>br.com.estevamsouza.centraldomac.menubar</string>
  <key>CFBundleVersion</key>           <string>1.0.0</string>
  <key>CFBundleShortVersionString</key><string>1.0.0</string>
  <key>CFBundleExecutable</key>        <string>CentralMenubar</string>
  <key>CFBundleIconFile</key>          <string>CentralDoMac</string>
  <key>CFBundlePackageType</key>       <string>APPL</string>
  <key>LSMinimumSystemVersion</key>    <string>12.0</string>
  <key>LSUIElement</key>               <true/>
  <key>NSHighResolutionCapable</key>   <true/>
</dict>
</plist>
EOF

xattr -cr "$APP" 2>/dev/null || true
touch "$APP"
/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$APP" 2>/dev/null || true
echo "Pronto: $APP"
