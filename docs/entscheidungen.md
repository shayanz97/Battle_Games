# Entscheidungen

| Datum | Entscheidung | Grund |
|---|---|---|
| 2026-12-06 | Variante B „Arena“ wird weiterentwickelt | Jasons Wahl |
| 2026-12-06 | Reihenfolge: Web-Beta → iOS → Android → später TV-Plattformen | App-Launch zu Weihnachten nicht machbar; erst mit echten Spielern testen |
| 2026-12-06 | Web-Beta bis 24.12. ohne Accounts, Shop, Werbung | Umfang muss in 18 Tage passen |
| 2026-12-06 | Mehrspieler-Server: Colyseus (Node), Engine läuft auf dem Server | Engine ist JavaScript, server-autoritativ gegen Cheats |
| 2026-12-06 | Grafik: Low-Poly-3D mit three.js | Jasons Wahl |
| offen | Beta-Domain | Jason entscheidet |
| 2026-12-10 | Updates kommen automatisch: der VPS holt sich nach jedem Merge in `main` den neuen Stand selbst (Timer, Weg A), statt dass GitHub per SSH auf den Server zugreift | Jasons Wahl: kein neuer Zugang von außen auf den VPS; 2 Minuten Verzögerung sind für die Beta egal |
| 2026-12-09 | Beta-Adresse: `battlegames.tennis-shop24.com` (DNS bei Cloudflare, „nur DNS“). Ausgeliefert wird von `main`. Das zweite VPN (ocserv) bleibt unangetastet | Jasons Wahl |
| 2026-12-09 | Beta läuft auf Jasons vorhandenem VPS hinter dem vorhandenen nginx (Weg C), statt eigenem VPS oder Cloudflare Tunnel. Der VPN-Dienst (xray) wird abgeschaltet | Jasons Wahl; VPN wird nicht mehr genutzt, damit wird Port 80 für das HTTPS-Zertifikat frei |
| 2026-12-06 | Zwei Spieler pro Distrikt müssen sich bei gemeinsamen Entscheidungen einig sein (Heilziel, Ziel-Distrikt, Bündnis). Uneinig: keine Heilung, bisheriges Ziel bleibt, kein Bündnis. Jeder steuert nur die eigene Figur; ein Bot auf dem Partnerplatz folgt dem Menschen und gibt keine Gunst aus | Jasons Wahl statt „letzte Eingabe gewinnt“ |
| 2026-12-06 | Partnerwahl in der Lobby: Wer sich gegenseitig wählt, spielt zusammen in einem Distrikt. Der Distrikt wird zufällig zugeteilt. Spieler ohne Partner spielen allein; reichen die 4 Distrikte nicht, werden sie zufällig zu zweit zusammengelegt | Jasons Wahl: Freunde sollen zusammen spielen können |
| 2026-12-06 | Sichtbare Namen: Airdrop, Super Gun, Wurfmesser, Gongschlag; interne Engine-Namen bleiben | Rechtliche Vorsicht, Prototyp soll nicht brechen |
| 2026-12-12 | Englisch schlank: Bildschirme, Hinweise, Kartenwerte und Fehler auf Englisch; Log und Regel-Seite bleiben vorerst deutsch. Sprache nach Browser, Umschalter DE/EN auf Startseite und im Menü. Englische Namen: Distrikte Orehaven, Greenwood, Saltcoast, Sparkworks; 35 Karten siehe `client/src/lang/en.js`; Begriffe u. a. Favor (Gunst), Heal cap (Heilgrenze), Gong (Gongschlag), Throwing Knife (Wurfmesser), Airdrop, Super Gun | Jasons Wahl („schlank halten“). Bewusst gemieden: „Tesla“ (Marke, daher Coil Tower) und „Hunger“ als Ereignis (daher Famine). „District“ und das Thema prüft vor dem App-Launch der Anwalt |
| 2026-12-12 | Einzelspieler: Wer allein im Raum spielt, wählt 2 Karten und steuert beide Figuren. Spieler ohne Partner im Mehrspieler steuern weiterhin nur ihre eigene Figur, die zweite spielt ein Bot (Jason, 12.12.: „erstmal nicht“; Schalter `BOTH_FIGS` im Server) | Jasons Wunsch nach einem Solo-Modus |
