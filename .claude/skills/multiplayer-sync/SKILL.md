---
name: multiplayer-sync
description: Wie der Mehrspieler-Server von Battle Games mit Colyseus und arena-engine.js gebaut und getestet wird. Nutzen beim Bauen oder Ändern von server/, Räumen, Phasen-Timern, Spieler-Eingaben oder Wiedereinstieg.
---

# Mehrspieler mit Colyseus + arena-engine.js

## Grundsatz
Server-autoritativ: Ein Colyseus-Raum = ein Match. Der Raum hält das Engine-Match `m` und ist der einzige Ort, an dem `stepDay`, `night`, `morning` usw. laufen. Clients schicken nur Eingaben.

## Raum-Ablauf
1. **Lobby**: Raum mit 4-stelligem Code. Spieler wählen Namen, Plätze werden Distrikten zugeteilt (zufällig, 2 Plätze pro Distrikt). Host startet; leere Plätze = Bots.
2. **Auswahl** (30 s): Server ruft `newMatch({ seed, mode })` auf und schickt jedem Distrikt seine 4 Angebote (`m.offers[d]`). Im Mehrspieler wählt jeder der 2 Spieler eines Distrikts **eine** Figur. Zeit abgelaufen → `botPick`.
3. **Nacht** (30 s): Eingaben sammeln, dann `night(m, ordersBy)`.
4. **Morgen**: `morning(m)`, Ergebnis senden.
5. **Tag**: `setupDay(m)`, dann `stepDay` im Takt von `CFG.dt` (0,1 s) laufen lassen. Verrat-Eingabe → `betray(m, b, d)`.
6. **Bilanz**: `scoreDay(m, b)`, im Schnell-Modus ggf. `finaleEnd(m)`.

## Engine-Anpassungen, die nötig sind
Die Engine geht heute von **einem** menschlichen Distrikt aus. Für Mehrspieler:
- `isHuman` pro Distrikt erlauben (mehrere Distrikte menschlich).
- Bündnis-Angebote in `night()` für **alle** menschlichen Distrikte auswerten (Regel aus dem Konzept: gegenseitige Angebote gelten sofort, mehrere Angebote → höchstens eins annehmen, ohne Antwort keins).
- Zwei Spieler pro Distrikt: Befehle beider Spieler zu einem `ordersBy[d]` zusammenführen (jeder steuert die eigene Figur; Heilziel: letzte gültige Eingabe gewinnt).
- Änderungen in der Engine machen, nicht im Server um sie herum bauen. Danach `balancing-sim` laufen lassen – Bot-Matches dürfen sich nicht verändern.

## Was an Clients geht
- Während des Tages: alle 100 ms ein kompakter Snapshot (Position, Leben, Zustand, Schild je Figur, Radius, Effekte). Nicht das ganze `m`-Objekt senden (enthält Funktionen und Zirkelbezüge wie `weapon.holder`).
- Zwischen Phasen: Phase, Restzeit, Punkte, Gunst, Bündnisse, Log-Zeilen.
- Clients interpolieren zwischen Snapshots für flüssige Bewegung.

## Verbindungsabbruch
- Abbruch → Platz wird sofort von einem Bot gespielt (Befehle über `botOrders`).
- Wiedereinstieg mit gleichem Namen + Raum-Code innerhalb des Matches übernimmt den Platz wieder.

## Pflicht-Tests vor jedem Merge
- 4 und 8 Test-Clients spielen ein ganzes Match (Schnell und Klassisch) ohne Fehler.
- Ein Client trennt mitten im Tag und kommt in der Nacht zurück.
- Gleicher Seed + gleiche Eingaben → gleiches Ergebnis (Determinismus).
- Ein Client schickt ungültige Eingaben (falsche Figur, zu viel Gunst) → Server ignoriert sie.
