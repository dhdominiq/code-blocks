#!/bin/sh
# Called by CePlus.xcodeproj: builds the program and puts CePlus.app where Xcode starts it from.
set -e
cd "$SRCROOT"
# Xcode does not read the shell settings, so Node is looked for in its usual places.
for d in /usr/local/bin /opt/homebrew/bin "$HOME/.volta/bin" "$HOME"/.nvm/versions/node/*/bin; do [ -x "$d/node" ] && PATH="$d:$PATH"; done
export PATH
command -v node >/dev/null || { echo "error: Node.js is missing. Install it from https://nodejs.org"; exit 1; }
[ "$(uname -m)" = arm64 ] && arch=arm64 || arch=x64
[ -d node_modules ] || npm ci
[ -d "vendor/darwin-$arch" ] || npm run fetch-tools
# The settings of Xcode would confuse the tools that npm starts.
env -i HOME="$HOME" PATH="$PATH" USER="$USER" LANG=en_US.UTF-8 DEVELOPER_DIR="$DEVELOPER_DIR" npm run dist -- --mac --dir "-c.directories.output=$TARGET_TEMP_DIR/app"
rm -rf "$TARGET_BUILD_DIR/CePlus.app"
ditto "$(ls -d "$TARGET_TEMP_DIR"/app/mac*/CePlus.app | head -1)" "$TARGET_BUILD_DIR/CePlus.app"
