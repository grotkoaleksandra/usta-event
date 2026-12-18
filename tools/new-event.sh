#!/bin/bash
# Starts a new event for this client (same domain, same Supabase, same email setup).
#   tools/new-event.sh <event-slug>                 blank event from the template
#   tools/new-event.sh <event-slug> <copy-from>     copy an earlier event's settings (and photo) to edit
# Then: edit events/<event-slug>/invite.json and run  node tools/build.mjs <event-slug>
set -e
cd "$(dirname "$0")/.."
SLUG="$1"; FROM="$2"
if [ -z "$SLUG" ]; then echo "usage: tools/new-event.sh <event-slug> [copy-from-slug]"; exit 1; fi
if ! [[ "$SLUG" =~ ^[a-z0-9][a-z0-9-]{2,39}$ ]]; then echo "✗ \"$SLUG\": use 3–40 lowercase letters, digits and dashes, e.g. wigilia-2027"; exit 1; fi
case "$SLUG" in kit|templates|tools|supabase|events|demo|img|originals) echo "✗ \"$SLUG\" is taken by the template, pick another"; exit 1;; esac
if [ -e "events/$SLUG" ] || [ -e "$SLUG" ]; then echo "✗ an event called \"$SLUG\" already exists"; exit 1; fi
[ -f client.json ] || { echo "✗ no client.json here. Is this a client folder? (made with tools/new-client.sh)"; exit 1; }
mkdir -p "events/$SLUG"
if [ -n "$FROM" ]; then
  [ -f "events/$FROM/invite.json" ] || { echo "✗ no event called \"$FROM\" (look in events/)"; rmdir "events/$SLUG"; exit 1; }
  # copy settings and photo, never the built pages or images
  find "events/$FROM" -maxdepth 1 -type f ! -name '.DS_Store' -exec cp {} "events/$SLUG/" \;
  echo "✓ events/$SLUG/ started as a copy of $FROM. Change at least: title, date, time, place, note, card."
else
  cp templates/invite.json.example "events/$SLUG/invite.json"
  echo "✓ events/$SLUG/invite.json started from the template."
fi
cat <<MSG

Next:
  1. Edit events/$SLUG/invite.json  (every field is explained in SETTINGS.md)
  2. Photo (optional): swift tools/photo.swift originals/<file>.jpg events/$SLUG/photo.jpg
     and set "card": { "photo": "photo.jpg" }
  3. node tools/build.mjs $SLUG
  4. Preview: python3 -m http.server 8890  →  http://localhost:8890/$SLUG/?demo=1
  Then follow "Next event for an existing client" in CHECKLIST.md.
MSG
