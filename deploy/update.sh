#!/bin/bash
# Automatisches Update der Beta (Weg A): läuft alle 2 Minuten als Nutzer battlegames
# (deploy/battle-games-update.timer). Ablauf:
#   1. Gibt es auf main einen neuen Stand? Sonst Ende.
#   2. Neuen Stand in /opt/battle-games/next holen, npm ci, npm test, Build.
#      Schlägt etwas fehl: alte Version läuft weiter, dieser Stand wird nicht noch einmal versucht.
#   3. Warten, bis kein Match läuft (data/live.json vom Server).
#   4. Umschalten: app → prev, next → app, Neustart anfordern (root führt nur
#      „systemctl restart battle-games“ aus, siehe battle-games-restart.path).
#   5. Antwortet der neue Server nicht, zurück auf prev.
# Dieses Skript braucht keine Admin-Rechte.
set -euo pipefail

BASE=${BG_BASE:-/opt/battle-games}   # BG_BASE/BG_BRANCH nur zum lokalen Testen
APP=$BASE/app NEXT=$BASE/next PREV=$BASE/prev DATA=$BASE/data
BRANCH=${BG_BRANCH:-main}
FAILED=$BASE/update.failed      # Stand, der beim Testen/Bauen durchgefallen ist
REQUEST=$BASE/restart.request   # Änderung an dieser Datei löst den Neustart aus
log() { echo "[update] $*"; }

exec 9>"$BASE/update.lock"
flock -n 9 || exit 0            # läuft schon

cd "$APP"
git fetch -q origin "$BRANCH"
CUR=$(git rev-parse HEAD)
NEW=$(git rev-parse "origin/$BRANCH")
[ "$CUR" = "$NEW" ] && exit 0
if [ -f "$FAILED" ] && [ "$(cat "$FAILED")" = "$NEW" ]; then exit 0; fi

# 2. Neuen Stand vorbereiten (nur einmal je Stand)
if [ ! -f "$NEXT/.ready" ] || [ "$(cat "$NEXT/.ready")" != "$NEW" ]; then
  log "neuer Stand ${NEW:0:7} ($(git log -1 --format=%s "$NEW")), baue und teste …"
  rm -rf "$NEXT"
  git clone -q --branch "$BRANCH" --single-branch "$(git remote get-url origin)" "$NEXT"
  git -C "$NEXT" checkout -q "$NEW"
  if ! (cd "$NEXT" && npm ci --no-audit --no-fund --loglevel=error && npm test && npm run build); then
    echo "$NEW" > "$FAILED"
    log "FEHLER: Tests oder Build für ${NEW:0:7} fehlgeschlagen – alte Version ${CUR:0:7} läuft weiter."
    exit 1
  fi
  git -C "$NEXT" checkout -q -B "$BRANCH" "$NEW"
  git -C "$NEXT" branch -q --set-upstream-to="origin/$BRANCH" "$BRANCH"
  echo "$NEW" > "$NEXT/.ready"
  log "Stand ${NEW:0:7} getestet und gebaut."
fi

# 3. Nicht mitten im Match neu starten (Datei älter als 60 s = Server läuft nicht → kein Match)
live() { # Feld aus data/live.json; leer, wenn die Datei fehlt oder älter als 60 s ist
  node -e '
    try { const l = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
          if (Date.now() - l.at < 60000) console.log(l[process.argv[2]]); } catch {}' "$DATA/live.json" "$1"
}
busy=$(live matches); busy=${busy:-0}
if [ "$busy" != "0" ]; then
  log "warte: $busy Match(es) laufen, Update ${NEW:0:7} folgt danach."
  exit 0
fi

# 4. Umschalten und Neustart anfordern
OLDPID=$(live pid)
rm -f "$NEXT/.ready"
rm -rf "$PREV"
mv "$APP" "$PREV"
mv "$NEXT" "$APP"
date +%s > "$REQUEST"
log "umgeschaltet auf ${NEW:0:7}, Neustart angefordert."

# 5. Läuft ein neuer Prozess und antwortet er? Sonst zurück
for _ in $(seq 1 30); do
  sleep 2
  pid=$(live pid)
  [ -n "$pid" ] && [ "$pid" != "$OLDPID" ] || continue
  if node -e 'fetch("http://127.0.0.1:2567/").then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))'; then
    log "fertig: ${NEW:0:7} läuft."
    exit 0
  fi
done
log "FEHLER: neuer Server antwortet nicht – zurück auf ${CUR:0:7}."
rm -rf "$NEXT"; mv "$APP" "$NEXT"; mv "$PREV" "$APP"; rm -rf "$NEXT"
echo "$NEW" > "$FAILED"
date +%s > "$REQUEST"
exit 1
