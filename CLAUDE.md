# Battle Games – Projektregeln für Claude Code

## Was das ist
Handy-Spiel mit Battle-Royale-Thema in einer **eigenen Spielwelt**. Keine Namen, Figuren oder markanten Details aus bekannten Filmen oder Büchern verwenden (siehe „Namen im Spiel“).
Arbeitstitel: „Battle Games“. 4 Distrikte: Erzhafen (`erz`), Grünwald (`gru`), Salzküste (`sal`), Funkenwerk (`fun`), dazu neutrale Karten (`neu`).

Wir entwickeln **Variante B „Arena“** weiter. Variante A (Auto-Battler) ist geparkt.

## Aktuelles Ziel: Web-Beta bis 24.12.2026
Freunde spielen über einen Link zusammen online im Browser.

**Drin:**
- Mehrspieler mit Raum-Code: bis 4 Distrikte, 2 Spieler pro Distrikt (je 1 Figur), freie Plätze füllen Bots
- Spieler, die die Verbindung verlieren, übernimmt ein Bot; Wiedereinstieg möglich
- Neue Grafik (Low-Poly-3D mit three.js oder hochwertiges 2D – Entscheidung steht in `docs/entscheidungen.md`)
- Einfacher Einstieg: erstes Match nur Auswahl + Aufstellung + Kampf, weitere Systeme werden erklärt, wenn sie zum ersten Mal vorkommen
- Feedback-Knopf und einfache Statistik (Match-Start, Match-Ende, Abbruch, Tutorial-Schritte)
- Seit 14.12.: Mentor mit Gunst-Budget, Taktik im Kampf (Rückzug, Spezial-Knopf), mehr zwischen Distrikten (Geschenke, geheimer Verrat, Bündnis mit Pfand) – Details in `docs/plan.md` Abschnitt 5

**Nicht drin (nicht anfangen, auch wenn es naheliegt):**
- Login/Accounts (Spielername reicht), Shop, Season Pass, Werbung
- Echte Zuschauer, Nachtüberfall
- Super Gun (bleibt im echten Spiel zunächst aus, kommt später als Überraschung)

## Roadmap danach
Januar: Playtests auswerten, App-Client (Godot) + Nakama · Februar: TestFlight + Google-Pflichttest (12 Tester, 14 Tage) · März: Soft-Launch iOS + Android in einem kleinen Land · danach weltweit + Werbung · später Party-Modus für TV-Plattformen.

## Technik
- `engine/arena-engine.js` – die komplette Spiellogik von Variante B. **Einzige Quelle der Wahrheit für Regeln und Werte.** Läuft in Node und im Browser.
  - Zufall über `makeRng(seed)` → mit gleichem Seed und gleichen Befehlen deterministisch.
  - Ablauf eines Matches: `newMatch` → (`setPicks` für Menschen) → Schleife: `setupDay` → `stepDay`/`runDay` → `scoreDay` → `night(m, ordersBy)` → `morning`; im Schnell-Modus Finale mit `finaleEnd`.
  - Mehrspieler: `newMatch({ humans: [...] })` markiert menschliche Distrikte, `mergeOrders` führt die Befehle der zwei Spieler eines Distrikts zusammen, `validPicks` prüft die Kartenwahl, `night()` wertet Bündnisse für alle Menschen aus (`allyOffer`, `allyAccept`).
  - Tests: `npm test`. Balancing: `npm run sim`.
- `server/` – Mehrspieler-Server mit **Colyseus** (Node). Der Server rechnet, die Clients zeigen nur an (server-autoritativ).
- `client/` – Browser-Client.
- Deploy auf Jasons eigenen Debian-VPS (siehe Skill `deploy-vps`).

## Namen im Spiel (rechtliche Vorsicht)
Alles, was Spieler sehen (UI, Texte, Log, Marketing), nutzt nur diese Namen:

| Im Spiel sichtbar | Interner Name in der Engine (nicht umbenennen, sonst bricht der Prototyp) |
|---|---|
| Airdrop | `parachute`, `chute` |
| Super Gun | `fuellhorn`, `weapon` (Match), Ereignis `'fuellhorn'` |
| Wurfmesser (Geschenk) | `gift.weapon`, Kauf `{ k: 'weapon' }` |
| Gongschlag (Morgen-Liste, wenn eine Figur fällt) | – (nur Anzeige) |

- Im Marketing nie „wie Hunger Games“ o. Ä. schreiben.
- Vor dem App-Launch prüft ein Anwalt Namen und Thema.
- Geplant, aber nicht für die Beta: Auslosung per Rad mit Distrikt-Wappen, Moderator als eigene Figur (Hologramm/Roboter, Name offen).

## Arbeitsregeln
- Regeländerungen nur in `engine/arena-engine.js`, nie doppelt im Client nachbauen.
- Nach jeder Änderung an Werten oder Regeln: Balancing-Simulation laufen lassen (Skill `balancing-sim`) und das Ergebnis in den Commit schreiben.
- Kleine Commits, verständliche Commit-Nachrichten auf Deutsch.
- Jede PR erhöht die Version in `package.json` um 1 in der letzten Stelle (`npm version patch --no-git-tag-version`) und nennt sie im Titel, z. B. „v0.0.8: …“. Die Webseite zeigt sie auf der Startseite und im Menü; GitHub prüft es (`tools/check-version.js`).
- Keine erfundenen Zahlen in Doku oder UI: Werte kommen aus der Engine oder aus Messungen.
- Entscheidungen, die Jason getroffen hat, kommen nach `docs/entscheidungen.md` (Datum, Entscheidung, Grund).
- Bei Unklarheiten zu Regeln: im Konzept nachsehen oder Jason fragen, nicht raten.

## Agenten (Phase 1: Prototyp / Web-Beta)
- `game-director` – plant, verteilt Aufgaben, prüft Ergebnisse gegen dieses Dokument
- `design-lead` – Regeln, Balancing, Einstieg für neue Spieler
- `tech-lead` – Server, Client, Mehrspieler, Deploy
Weitere Leads (Art & UX, QA, Growth, später LiveOps/Infra) kommen erst in späteren Phasen dazu.
