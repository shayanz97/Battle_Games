---
name: deploy-vps
description: Auslieferung von Server und Client von Battle Games auf Jasons Debian-VPS mit HTTPS. Nutzen, wenn die Beta online gestellt, aktualisiert oder ein Fehler im Betrieb untersucht wird.
---

# Deploy auf den VPS

## Wichtig vorab
- Weg C (Jasons Wahl, 09.12.): Beta läuft auf Jasons vorhandenem VPS (Debian 13) hinter dem **vorhandenen nginx**. Kein Caddy.
- Der VPN-Dienst xray (belegt Port 80) wird laut Jason nicht mehr genutzt und darf abgeschaltet werden (`systemctl disable --now xray`). Dadurch wird Port 80 frei für die Zertifikats-Prüfung.
- **Port 443 ist eine Weiche:** `/etc/nginx/ocserv-stream.conf` (`stream` + `ssl_preread`) schickt `vpn.…` und Anfragen ohne Namen an **ocserv** (zweites VPN, läuft, bleibt unangetastet) und alles andere mit Proxy Protocol an `127.0.0.1:9443`. Die Spiel-Seite hängt sich per `server_name` an 9443 – Weiche und andere Seiten (`xray-cdn`, `xray-sub`, `conf.d/xhttp-diagnostic.conf`) nicht ändern.
- Beta-Adresse: `battlegames.tennis-shop24.com`, ausgeliefert von `main`. **Online seit 10.12.** Auf dem VPS ist man `root` (kein sudo); Befehle als Dienst-Nutzer mit `runuser -u battlegames -- …`.
- Offen (nur mit Jasons Okay): alte xray-Seiten (`xray-cdn`, `xray-sub`, `conf.d/xhttp-diagnostic.conf`) und das alte Zertifikat `live/198.105.123.205` (enthält inzwischen den Spiel-Namen) zusammen stilllegen.
- DNS der Domain liegt bei **Cloudflare** (nicht IONOS): A-Record der Spiel-Subdomain auf die VPS-IP, Proxy-Status „nur DNS“ (graue Wolke), damit Let's Encrypt und die echte Spieler-IP funktionieren.
- Andere Seiten in nginx nicht anfassen. Vor jeder Änderung an Systemdiensten Jason fragen. Vor Änderungen an nginx: Sicherung von `/etc/nginx` und `sudo nginx -t`.

## Aufbau
- Node 22 + Server als systemd-Dienst `battle-games` (`deploy/battle-games.service`), Benutzer `battlegames`, lauscht nur auf `127.0.0.1:2567`.
- Ordner: Code in `/opt/battle-games/app` (git), Statistik und Feedback in `/opt/battle-games/data` (überlebt Updates, wird nie ausgeliefert).
- nginx-Seite `deploy/nginx-battle-games.conf`: Port 80 nur für Let's Encrypt + Umleitung; HTTPS auf `127.0.0.1:9443 ssl proxy_protocol` hinter der Weiche; gebaute Dateien aus `client/dist`, alles andere (Matchmaking, WebSocket) an `127.0.0.1:2567`, setzt `X-Real-IP` aus `$proxy_protocol_addr`.
- HTTPS in zwei Stufen (kein `certbot --nginx`, das würde mit der Weiche auf 443 kollidieren):
  1. `deploy/nginx-battle-games-http.conf` einspielen, `mkdir -p /var/www/letsencrypt`, `nginx -t`, reload
  2. `certbot certonly --webroot -w /var/www/letsencrypt --cert-name <domain> -d <domain> --agree-tos --deploy-hook "systemctl reload nginx"` (`--cert-name` ist Pflicht: ohne lief certbot auf dem VPS in den alten Ordner `live/198.105.123.205`), dann `deploy/nginx-battle-games.conf` einspielen, `nginx -t`, reload. Erneuerung läuft über den certbot-Timer, danach `systemctl reload nginx` (deploy-hook).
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
