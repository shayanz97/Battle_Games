---
name: multiplayer-sync
description: Wie der Mehrspieler-Server von Battle Games mit Colyseus und arena-engine.js gebaut und getestet wird. Nutzen beim Bauen oder Ändern von server/, Räumen, Phasen-Timern, Spieler-Eingaben oder Wiedereinstieg.
---

# Mehrspieler mit Colyseus + arena-engine.js

## Grundsatz
Server-autoritativ: Ein Colyseus-Raum = ein Match. Der Raum hält das Engine-Match `m` und ist der einzige Ort, an dem `stepDay`, `night`, `morning` usw. laufen. Clients schicken nur Eingaben.

## Stand Server (seit 2026-12-06)
- `server/arena-room.js`: Raum `arena`, Code = `roomId` (4 Ziffern), Beitritt mit `client.joinById(code, { name })`, Erstellen mit `client.create('arena', { name, mode })`.
- Lobby-Zustand per Colyseus-Schema: `code`, `phase`, `mode`, `players` (Name, Host, verbunden, Distrikt, Platz).
- Nachrichten an den Server: `partner` (sessionId des Wunschpartners oder `''`), `mode` (nur Host, in der Lobby), `start` (nur Host). Server schickt `started`.
- Plätze beim Start (`assignSeats`): Gegenseitig gewählte Partner teilen sich einen Distrikt, alle anderen spielen allein; reichen die 4 Distrikte nicht, werden Spieler ohne Partner zufällig zu zweit zusammengelegt. Distrikte werden zufällig zugeteilt.
- Phasen (`state.phase`) in der Reihenfolge der Engine: `auswahl` (30 s) → `vorbereitung` → `tag` (bis `stepDay` fertig, 1 Schritt alle 100 ms) → `bilanz` (8 s) → `nacht` (45 s, `CFG.nightSec`) → `morgen` (5 s) → `vorbereitung` (15 s, `CFG.shop.sec`, auch vor Tag 1; Käufe sofort über `E.buy`, am Ende kauft `E.shop` für Bots) → `tag` … → `ende`. Zeiten in `TIMING` (`server/arena-room.js`), dieselben wie in `m.durationSec`. `state.deadline` = Phasenende (ms), `state.day`, `state.winner`.
- Auswahl: Server schickt jedem Spieler `offers` (4 Karten mit Werten). Spieler schickt `pick` `{ card, train }`; Karte des Partners → `rejected`. Fehlende Karten ergänzt `fillPicks` (Bot), Training nur für selbst gewählte Figuren.
- Nacht: Spieler schickt `orders` (Format wie `botOrders`), am Ende `mergeOrders` je Distrikt → `night()`. Tag: `betray`.
- Haben alle verbundenen Spieler abgegeben (`ready`), endet Auswahl bzw. Nacht sofort. Ende: Server schickt `result` `{ winner, places, days }`.
- Start: `npm start` (Port `PORT`, Standard 2567, nur 127.0.0.1). Tests: `npm test`.

## Raum-Ablauf
1. **Lobby**: Raum mit 4-stelligem Code. Spieler wählen Namen und optional einen Partner. Host startet, dann werden Teams und Einzelspieler zufällig auf Distrikte verteilt; leere Plätze = Bots.
2. **Auswahl** (30 s): Server ruft `newMatch({ seed, mode })` auf und schickt jedem Distrikt seine 4 Angebote (`m.offers[d]`). Im Mehrspieler wählt jeder der 2 Spieler eines Distrikts **eine** Figur. Zeit abgelaufen → `botPick`.
3. **Nacht** (45 s): Eingaben sammeln, dann `night(m, ordersBy)`.
4. **Morgen**: `morning(m)`, Ergebnis senden.
5. **Tag**: `setupDay(m)`, dann `stepDay` im Takt von `CFG.dt` (0,1 s) laufen lassen. Verrat-Eingabe → `betray(m, b, d)`.
6. **Bilanz**: `scoreDay(m, b)`, im Schnell-Modus ggf. `finaleEnd(m)`.

## Mehrspieler in der Engine (seit 2026-12-06 vorhanden)
- `newMatch({ seed, mode, humans: ['erz', ...] })` markiert menschliche Distrikte (`isHuman`).
- `validPicks(m, d, picks)` prüft die Kartenwahl (2 verschiedene Karten aus `m.offers[d]`), danach `setPicks`.
- `mergeOrders(m, d, [{ fig, o }, ...])` führt die Befehle der zwei Spieler eines Distrikts zu einem `ordersBy[d]` zusammen. Jeder steuert nur die eigene Figur. Heilziel, Ziel-Distrikt und Bündnis gelten nur, wenn beide sich einig sind (Entscheidung Jason). `o: null` = Platz spielt ein Bot. Rückgabe `null` = alle Plätze Bots.
- `night()` wertet Bündnisse für alle Menschen aus: `allyOffer` (anbieten) und `allyAccept` (Angebot annehmen). Gegenseitige Angebote gelten sofort, höchstens ein Bündnis pro Distrikt, ohne Antwort keins. Ergebnis je Distrikt in `res.allyBy`.
- Während der Nacht schickt der Server offene Bündnis-Angebote und die Wahl des Partners live an die Spieler, damit sie annehmen bzw. sich einigen können.
- Änderungen in der Engine machen, nicht im Server um sie herum bauen. Danach `npm test` und `balancing-sim` laufen lassen – Bot-Matches dürfen sich nicht verändern.

## Was an Clients geht
Umgesetzt in `server/views.js` (seit 2026-12-06):
- `board` bei jedem Phasenwechsel, an jeden Spieler einzeln: `phase`, `day`, `districts` (öffentlich: Punkte, lebt, Platz, Bündnis, Figuren mit Leben/Zustand), `own` (privat: Gunst, Mentor, Sperre, Ziel; in der Nacht zusätzlich `capPct` und `suggest` = Bot-Vorschlag), `log` (neue Zeilen). Je Phase zusätzlich: `bilanz` → `dayResult`, `morgen` → `fallen` (Gongschlag), `chute` (Airdrop), `allyBy`; `ende` → `winner`, `places`.
- `day` zu Tagesbeginn: `figs` (Schlüssel `k` = Distrikt + Index, z. B. `erz0`), `event`, `finale`, `allies`, `radius`.
- `snap` alle 100 ms: `t`, `r` (Radius), `f` = je Figur `[x, y, Leben, Schild, Bits]` in der Reihenfolge von `day.figs` (Bits: 1 betäubt, 2 verlangsamt, 4 vergiftet, 8 getarnt, 16 kritisch), `fx` = neue Effekte. Gemessen: Ø 222 Bytes, max. 1000 Bytes → Ø 2,2 kB/s pro Spieler.
- Nacht live: `partnerOrders` an den Partner (Heilziel, Ziel-Distrikt, Bündnis), `allyOffer` an die Spieler des angefragten Distrikts.

Ursprüngliche Vorgaben:
- Während des Tages: alle 100 ms ein kompakter Snapshot (Position, Leben, Zustand, Schild je Figur, Radius, Effekte). Nicht das ganze `m`-Objekt senden (enthält Funktionen und Zirkelbezüge wie `weapon.holder`).
- Zwischen Phasen: Phase, Restzeit, Punkte, Gunst, Bündnisse, Log-Zeilen.
- Clients interpolieren zwischen Snapshots für flüssige Bewegung.

## Eingaben prüfen (seit 2026-12-06, `server/validate.js`)
- `cleanPick` / `cleanOrders` übersetzen jede Eingabe streng in ein sauberes Format; alles Unbekannte fliegt raus, ungültige Eingaben → `rejected`.
- Jeder Spieler entscheidet nur für den eigenen Distrikt und die eigene Figur (Aktion, Wurfmesser/Essen, Super Gun). Höchstens 3 Käufe, Heil-Geschenk einmal. Ziel-Distrikt und Bündnis nur für andere, lebende Distrikte.
- Gunst, Heilgrenze, aktive Figur prüft danach die Engine (`applyOrders`). `mergeOrders` übersteht zusätzlich auch ungeprüften Müll (zweite Sicherung).
- Ausgeschiedene Distrikte können keine Befehle geben und nicht verraten.
- Mehr als 20 Nachrichten pro Sekunde oder ein unbekannter Nachrichtentyp → Client wird getrennt (Colyseus).
- Fehler in Nachrichten oder Timern werden protokolliert (`onUncaughtException`).
- Stresstest in `tests/match.test.js`: 4 Clients schicken ein ganzes Match lang Müll, gezielt auch als letzten Nachtbefehl.

## Verbindungsabbruch
- Abbruch → Platz wird sofort von einem Bot gespielt (Befehle über `botOrders`).
- Wiedereinstieg mit gleichem Namen + Raum-Code innerhalb des Matches übernimmt den Platz wieder.

Umgesetzt (seit 2026-12-06):
- `onDrop`: `connected = false`, Bot spielt sofort (Auswahl: `fillPicks`, Nacht: `mergeOrders` mit `o: null`), automatische Rückkehr 30 s erlaubt (`RECONNECT_SEC`). Die SDK verbindet sich selbst neu (Standard: erst nach 5 s Verbindungsdauer, `reconnection.minUptime`).
- Per Name: im laufenden Match lässt `onAuth` nur den Namen eines getrennten Spielers zu (Groß/Klein egal). `rejoin` zieht den Platz (Distrikt, Figur, Host, Nachtbefehle) auf die neue sessionId um und bricht eine offene automatische Rückkehr ab.
- Der Raum wird nach dem Start nicht gesperrt (`lock` würde auch den Wiedereinstieg blockieren); `maxClients` steigt auf 16.
- Nach Rückkehr schickt `resync`: `board` mit ganzem Log und `resync: true`, in der Auswahl `offers`, im Kampf `day`, am Ende `result`.
- Tests: `tests/reconnect.test.js`.

## Browser-Client (`client/`)
- Vite; `npm run dev` startet Server + Client (Port 5173), `npm run build` baut nach `client/dist`.
- Der Client zeigt nur an: Bildschirm = `state.phase`, Daten aus `offers`, `board`, `day`, `snap`, `result`. Die Engine wird nur für Konstanten gelesen (Preise, Namen).
- Engine-Import: im Entwicklungsmodus setzt sie `window.ArenaEngine`, im Build ist sie ein CommonJS-Modul → `window.ArenaEngine || Engine.default`.
- Kampf: `client/src/arena3d.js` (Low-Poly-3D, three.js, wird beim Betreten eines Raums nachgeladen), Ersatz ohne WebGL oder mit `?view=2d`: `client/src/arena.js` (2D). Beide zeigen 150 ms in der Vergangenheit und interpolieren mit `sampleSnaps`.
- 3D: alle Modelle im Code, Schadenszahlen als HTML (`#fxlayer`), Auflösung sinkt automatisch, wenn ein Bild länger als 24 ms braucht. Messwerte in `window.__arenaStats` (fps-Grundlage, Zeichenaufrufe, Dreiecke). Beim Verlassen des Kampfs wird der WebGL-Kontext freigegeben (Browser erlauben nur wenige).
- Browser-Test: `npm run e2e` (2 Handy-Browser spielen ein Match, Server mit `BG_FAST=1`). Port 2567 und 4173 müssen frei sein. Bei Fehler: `fehler-*.png` und Seitentext in `E2E_SHOTS`.

## Statistik und Feedback (`server/stats.js`)
- Ereignisse: `match_start`, `match_end`, `match_abort` (Raum aufgelöst ohne Ende), `player_drop`, `player_back`, `player_leave` (nur im laufenden Match), `tutorial_step` (Client meldet Hinweis gezeigt/weggetippt, Server zählt je Spieler und Hinweis einmal).
- Keine Namen in der Statistik, nur eine zufällige Geräte-Kennung (`device`, im Browser erzeugt). Feedback speichert den Spielernamen, damit Jason nachfragen kann.
- Nachrichten `tut` und `feedback`; Feedback höchstens 1000 Zeichen und 5 pro Spieler und Raum.
- Tests: `tests/stats.test.js`; `npm run e2e` prüft auch Statistik und Feedback.

## Pflicht-Tests vor jedem Merge
- 4 und 8 Test-Clients spielen ein ganzes Match (Schnell und Klassisch) ohne Fehler.
- Ein Client trennt mitten im Tag und kommt in der Nacht zurück.
- Gleicher Seed + gleiche Eingaben → gleiches Ergebnis (Determinismus).
- Ein Client schickt ungültige Eingaben (falsche Figur, zu viel Gunst) → Server ignoriert sie.
- `npm run e2e`: zwei Browser spielen ein Match zusammen.
