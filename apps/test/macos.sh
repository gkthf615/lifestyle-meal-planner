#!/bin/bash
# dmg를 열어 응용 프로그램으로 옮긴 뒤 실행해 본다.
set -euo pipefail
mkdir -p test/out
mnt=$(mktemp -d)
hdiutil attach out/MealPlanner.dmg -nobrowse -readonly -mountpoint "$mnt" >/dev/null
ls -la "$mnt"
cp -R "$mnt/식단 플래너.app" /Applications/
hdiutil detach "$mnt" >/dev/null
app="/Applications/식단 플래너.app"
codesign --verify --deep --strict --verbose=2 "$app"
codesign -dv "$app" 2>&1 | grep -E 'Signature|Identifier'
lipo -archs "$app/Contents/MacOS/MealPlanner"
open "$app"
sleep 12
pgrep -x MealPlanner || { echo "::error::앱이 켜지지 않았어요"; exit 1; }
osascript -e 'tell application "System Events" to get {name, size} of windows of process "MealPlanner"' || true
screencapture -x test/out/macos.png || true
db=$(find ~/Library/WebKit/io.github.gkthf615.mealplanner -name '*.sqlite3' 2>/dev/null | head -5 || true)
echo "저장소: $db"
# 화면이 그려지면 첫 실행 때 데이터가 저장된다
for f in $db; do sqlite3 "$f" 'select key, length(value) from ItemTable' 2>/dev/null || true; done | tee test/out/macos-storage.txt
grep -q meal-planner-v1 test/out/macos-storage.txt || { echo "::error::데이터가 저장되지 않았어요"; exit 1; }
pkill -x MealPlanner
