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

## Ablauf Update (automatisch, Weg A – Jasons Wahl 10.12.)
- PR auf GitHub: Workflow `.github/workflows/test.yml` lässt `npm test` + Build laufen (kein Zugang zum Server).
- Nach dem Merge in `main` holt sich der VPS den Stand selbst: Timer `battle-games-update.timer` startet alle 2 Minuten `deploy/update.sh` als `battlegames` (ohne Admin-Rechte):
  neuer Stand → Klon in `/opt/battle-games/next` → `npm ci`, `npm test`, `npm run build` → warten, bis `data/live.json` kein laufendes Match zeigt → `app`→`prev`, `next`→`app` → Neustart anfordern → prüfen, ob ein neuer Prozess antwortet, sonst zurück auf `prev`.
- Neustart: `update.sh` schreibt `/opt/battle-games/restart.request`; `battle-games-restart.path` (root) führt dann nur `systemctl restart battle-games` aus. Nichts aus dem Repo läuft als root.
- Durchgefallener Stand steht in `/opt/battle-games/update.failed` und wird nicht erneut versucht; der nächste Commit auf `main` wird wieder probiert.
- Log: `journalctl -u battle-games-update -n 50` (Zeilen `[update] …`), Timer: `systemctl list-timers | grep battle`.
- Lokal geprüft (10.12., nachgebautes Repo + Neustart-Beobachter): normales Update, Warten während eines Matches, kaputter Test wird nicht eingespielt, Server startet nicht → automatisch zurück.
- **Nicht automatisch:** Änderungen an `deploy/*.service|*.timer|*.path` und an der nginx-Seite müssen von Hand nach `/etc/systemd/system/` bzw. `/etc/nginx/` kopiert werden (mit Jasons Okay).
- Von Hand (Notfall): `runuser -u battlegames -- /opt/battle-games/app/deploy/update.sh`. Zurück auf die Vorversion: `mv app next && mv prev app && date +%s > restart.request` (in `/opt/battle-games`, als battlegames).

### Einmalige Einrichtung (als root auf dem VPS)
```bash
cd /opt/battle-games/app && runuser -u battlegames -- git pull && runuser -u battlegames -- npm ci && runuser -u battlegames -- npm run build
systemctl restart battle-games
runuser -u battlegames -- touch /opt/battle-games/restart.request
cp deploy/battle-games-update.service deploy/battle-games-update.timer deploy/battle-games-restart.path deploy/battle-games-restart.service /etc/systemd/system/
systemctl daemon-reload && systemctl enable --now battle-games-restart.path battle-games-update.timer
```

## Fehlersuche
- Logs: `journalctl -u battle-games -n 200` (Statistik-Zeilen beginnen mit `[stats]`, Feedback mit `[feedback]`)
- Statistik und Feedback liegen zusätzlich als JSON-Zeilen in `BG_DATA` (Standard `data/` im Projekt; auf dem VPS einen festen Ordner setzen, der Updates überlebt). Auswerten: `BG_DATA=… npm run stats`. Ordner nicht öffentlich ausliefern (enthält Feedback mit Spielernamen).
- nginx: `sudo tail -n 100 /var/log/nginx/error.log`, Konfiguration prüfen mit `sudo nginx -t`

## Sicherheit
- `.env` nur auf dem Server, nie im Repo.
- Server prüft jede Eingabe (siehe `multiplayer-sync`).
- Einfaches Limit für neue Räume pro IP gegen Missbrauch.
