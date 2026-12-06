---
name: deploy-vps
description: Auslieferung von Server und Client von Battle Games auf Jasons Debian-VPS mit HTTPS. Nutzen, wenn die Beta online gestellt, aktualisiert oder ein Fehler im Betrieb untersucht wird.
---

# Deploy auf den VPS

## Wichtig vorab
Auf dem VPS laufen bereits andere Dienste (u. a. VPN). Nichts davon ändern, keine bestehenden Ports übernehmen, keine Firewall-Regeln löschen. Vor jeder Änderung an Systemdiensten Jason fragen.

## Aufbau
- Node (LTS) + Server als systemd-Dienst `battle-games`, lauscht nur auf `127.0.0.1:2567`.
- Caddy als Reverse-Proxy mit automatischem HTTPS für die Beta-Domain:
  - `/` → statische Dateien aus `client/dist`
  - WebSocket-Verbindungen → `127.0.0.1:2567`
- Code kommt per `git pull` aus dem Repo.

## Ablauf Update
1. Lokal: Tests grün, `balancing-sim` unverändert oder bewusst geändert.
2. Auf dem VPS: `git pull`, `npm ci`, Client bauen, `sudo systemctl restart battle-games`.
3. Prüfen: Seite lädt, ein Test-Match mit 2 Browsern läuft.
4. Laufende Matches gehen beim Neustart verloren → Updates nicht zur Hauptspielzeit.

## Fehlersuche
- Logs: `journalctl -u battle-games -n 200` (Statistik-Zeilen beginnen mit `[stats]`, Feedback mit `[feedback]`)
- Statistik und Feedback liegen zusätzlich als JSON-Zeilen in `BG_DATA` (Standard `data/` im Projekt; auf dem VPS einen festen Ordner setzen, der Updates überlebt). Auswerten: `BG_DATA=… npm run stats`. Ordner nicht öffentlich ausliefern (enthält Feedback mit Spielernamen).
- Caddy: `journalctl -u caddy -n 200`

## Sicherheit
- `.env` nur auf dem Server, nie im Repo.
- Server prüft jede Eingabe (siehe `multiplayer-sync`).
- Einfaches Limit für neue Räume pro IP gegen Missbrauch.
