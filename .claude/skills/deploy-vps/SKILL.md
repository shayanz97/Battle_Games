---
name: deploy-vps
description: Auslieferung von Server und Client von Battle Games auf Jasons Debian-VPS mit HTTPS. Nutzen, wenn die Beta online gestellt, aktualisiert oder ein Fehler im Betrieb untersucht wird.
---

# Deploy auf den VPS

## Wichtig vorab
- Weg C (Jasons Wahl, 09.12.): Beta läuft auf Jasons vorhandenem VPS (Debian 13) hinter dem **vorhandenen nginx**. Kein Caddy.
- Der VPN-Dienst xray (belegte Port 80) wird laut Jason nicht mehr genutzt und darf abgeschaltet werden. Vorher prüfen, ob nginx-Einstellungen an xray hängen (z. B. `stream`/`ssl_preread` auf 443) und diese mit Jasons Okay entfernen.
- Andere Seiten in nginx nicht anfassen. Vor jeder Änderung an Systemdiensten Jason fragen. Vor Änderungen an nginx: Sicherung von `/etc/nginx` und `sudo nginx -t`.

## Aufbau
- Node 22 + Server als systemd-Dienst `battle-games` (`deploy/battle-games.service`), Benutzer `battlegames`, lauscht nur auf `127.0.0.1:2567`.
- Ordner: Code in `/opt/battle-games/app` (git), Statistik und Feedback in `/opt/battle-games/data` (überlebt Updates, wird nie ausgeliefert).
- nginx-Seite `deploy/nginx-battle-games.conf`: gebaute Dateien aus `client/dist`, alles andere (Matchmaking, WebSocket) an `127.0.0.1:2567`, setzt `X-Real-IP`.
- HTTPS: `certbot --nginx -d <domain>` (Paket `python3-certbot-nginx`), erneuert sich selbst.
- Raum-Limit pro IP liest `BG_IP_HEADER=x-real-ip` (im Dienst gesetzt).
- Code kommt per `git pull` (Lese-Schlüssel des VPS als Deploy Key im GitHub-Repo).

## Ablauf Update
1. Lokal: Tests grün, `balancing-sim` unverändert oder bewusst geändert.
2. Auf dem VPS (als `battlegames` in `/opt/battle-games/app`): `git pull`, `npm ci`, `npm run build`, dann `sudo systemctl restart battle-games`.
3. Prüfen: Seite lädt, ein Test-Match mit 2 Browsern läuft.
4. Laufende Matches gehen beim Neustart verloren → Updates nicht zur Hauptspielzeit.

## Fehlersuche
- Logs: `journalctl -u battle-games -n 200` (Statistik-Zeilen beginnen mit `[stats]`, Feedback mit `[feedback]`)
- Statistik und Feedback liegen zusätzlich als JSON-Zeilen in `BG_DATA` (Standard `data/` im Projekt; auf dem VPS einen festen Ordner setzen, der Updates überlebt). Auswerten: `BG_DATA=… npm run stats`. Ordner nicht öffentlich ausliefern (enthält Feedback mit Spielernamen).
- nginx: `sudo tail -n 100 /var/log/nginx/error.log`, Konfiguration prüfen mit `sudo nginx -t`

## Sicherheit
- `.env` nur auf dem Server, nie im Repo.
- Server prüft jede Eingabe (siehe `multiplayer-sync`).
- Einfaches Limit für neue Räume pro IP gegen Missbrauch.
