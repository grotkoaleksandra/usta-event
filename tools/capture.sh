#!/bin/bash
# Renders one event's link-preview image and the card images used in the emails,
# from the real page, into <event-slug>/img/.
#   tools/capture.sh <event-slug>
# Needs the local preview running from this folder:
#   python3 -m http.server 8890        (another port: PORT=8891 tools/capture.sh <slug>)
# Re-run after any change to the photo, seal, colours or card text, then commit <slug>/img/.
set -e
cd "$(dirname "$0")/.."
SLUG="$1"
[ -n "$SLUG" ] && [ -f "$SLUG/event.json" ] || { echo "usage: tools/capture.sh <event-slug>   (build it first: node tools/build.mjs <event-slug>)"; exit 1; }
CHROME="${CHROME:-/Applications/Google Chrome.app/Contents/MacOS/Google Chrome}"
[ -x "$CHROME" ] || { echo "✗ Google Chrome not found at $CHROME"; exit 1; }
PORT="${PORT:-8890}"
BASE="${BASE:-http://localhost:$PORT}/$SLUG/"
curl -sf "$BASE" >/dev/null || { echo "✗ the local preview isn't running at $BASE  (start it with: python3 -m http.server $PORT)"; exit 1; }
mkdir -p "$SLUG/img"
LANGS=$(node -e 'const j=require("./'"$SLUG"'/event.json");console.log((j.languages&&j.languages.length?j.languages:["pl"]).join(" "))')
FIRST=${LANGS%% *}
shot() { # name width height query  (demo=1: rendering never touches the live guest list)
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --virtual-time-budget=6000 --window-size="$2,$3" --screenshot="$SLUG/img/$1.png" "$BASE?demo=1&$4" >/dev/null 2>&1
}
shot og 1200 630 "capture=og&lang=$FIRST"
shot card-front 640 1070 "capture=front&lang=$FIRST"
for L in pl en; do
  # the email asks for card-back-<guest's language>; one-language invites get the same image twice
  if [[ " $LANGS " == *" $L "* ]]; then shot "card-back-$L" 640 1070 "capture=back&lang=$L"; else shot "card-back-$L" 640 1070 "capture=back&lang=$FIRST"; fi
done
for f in "$SLUG"/img/*.png; do sips -s format jpeg -s formatOptions 82 "$f" --out "${f%.png}.jpg" >/dev/null && rm "$f"; done
ls "$SLUG/img"
