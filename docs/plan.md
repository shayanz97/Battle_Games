# Plan Web-Beta (Stand 2026-12-06)

Ziel aus `CLAUDE.md`: Freunde spielen bis **24.12.2026** über einen Link online im Browser (Variante B „Arena“).

## 0. Blocker zuerst
- [ ] **`engine/arena-engine.js` fehlt im Repo.** Jason legt sie aus dem Claude-Projekt nach `engine/arena-engine.js`. Ohne Engine geht nichts von unten.
- [ ] Entscheidung Grafik: Low-Poly-3D (three.js) oder 2D → `docs/entscheidungen.md`
- [ ] Entscheidung Beta-Domain → `docs/entscheidungen.md`

## 1. Grundlage (Woche 1: 07.–13.12.)
| # | Schritt | Wer | Fertig, wenn … |
|---|---|---|---|
| 1.1 | `package.json` im Root anlegen, Node LTS festlegen | tech-lead | `npm ci` läuft |
| 1.2 | `tools/sim.js` laut Skill `balancing-sim` anlegen | tech-lead | `node tools/sim.js 2000 classic` und `… quick` laufen |
| 1.3 | Ist-Stand messen und als Tabelle in `docs/balancing.md` festhalten | design-lead | Siegquote je Distrikt, Ø Tage, Ø/max Minuten für beide Modi stehen drin |
| 1.4 | Engine für Mehrspieler erweitern: `isHuman` pro Distrikt, Bündnisse für alle Menschen, 2 Spieler je Distrikt → ein `ordersBy[d]` | tech-lead + design-lead | `sim.js` liefert für Bot-Matches exakt dieselben Werte wie in 1.3 |
| 1.5 | Colyseus-Server: Raum mit 4-stelligem Code, Lobby, Plätze zuteilen, Host startet, leere Plätze = Bots | tech-lead | 4 Test-Clients können einem Raum beitreten und starten |
| 1.6 | Phasen im Raum: Auswahl (30 s) → Nacht (30 s) → Morgen → Tag (`stepDay` alle 0,1 s) → Bilanz | tech-lead | Ein ganzes Match läuft mit Bots auf dem Server durch |

## 2. Mehrspieler fertig (Woche 2: 14.–19.12.)
| # | Schritt | Fertig, wenn … |
|---|---|---|
| 2.1 | Snapshots (100 ms) + Phasen-Daten an Clients | Client erhält kompakte Daten, nie das ganze `m` |
| 2.2 | Eingaben prüfen (falsche Figur, zu viel Gunst → ignorieren) | Test mit ungültigen Eingaben grün |
| 2.3 | Verbindungsabbruch → Bot übernimmt; Wiedereinstieg mit Name + Code | Test „trennt im Tag, kommt in der Nacht zurück“ grün |
| 2.4 | Browser-Client: Lobby, Auswahl, Nacht-Befehle, Tag-Anzeige mit Interpolation | 2 Browser spielen ein Match zusammen |
| 2.5 | Einstieg Match 1 (Skill `onboarding-ladder`, Schritt 1) | Erstes Match nur Auswahl + Aufstellung + Kampf |
| 2.6 | Feedback-Knopf + Statistik-Ereignisse (Start, Ende, Abbruch, `tutorial_step`) | Ereignisse landen im Server-Log |

## 3. Online (20.–23.12.)
| # | Schritt | Fertig, wenn … |
|---|---|---|
| 3.1 | Grafik nach Entscheidung einbauen | Läuft flüssig auf Mittelklasse-Handy |
| 3.2 | Deploy auf VPS (Skill `deploy-vps`): systemd-Dienst, Caddy, HTTPS | Seite über Beta-Domain erreichbar; **vorher Jason fragen** |
| 3.3 | Pflicht-Tests: 4 und 8 Clients, beide Modi, Abbruch, Determinismus | Alle grün |
| 3.4 | Testrunde mit 2–3 Freunden | Link funktioniert, Feedback gesammelt |

**24.12.: Link an Freunde.**

## Wenn die Zeit knapp wird (streichen statt anbauen)
1. Grafik zuerst einfach halten (Platzhalter), Verbesserung im Januar
2. Onboarding nur Schritt 1
3. Statistik nur Match-Start/-Ende

## Erster Befehl an Claude Code (sobald die Engine da ist)
> Lies CLAUDE.md. Game-Director: Plane Woche 1 (Mehrspieler-Server mit Colyseus). Tech-Lead: Lege zuerst tools/sim.js an und miss den Ist-Stand mit balancing-sim, dann baue den Raum mit Lobby und Raum-Code.
