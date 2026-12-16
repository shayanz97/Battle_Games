# Balancing-Messungen

Gemessen mit `npm run sim` (= `node tools/sim.js 2000 classic` und `… quick`), Seeds 1–2000, nur Bots.
Zielwerte (Agent `design-lead`): jeder Distrikt 20–30 % Siegquote, Klassisch Ø 6–7 Min., Schnell Ø 4–5 Min.

## 2026-12-06 – Ist-Stand (Engine unverändert aus dem Prototyp)

| | Klassisch | Schnell |
|---|---|---|
| Erzhafen | 25.9 % | 22.8 % |
| Grünwald | 21.9 % | 24.6 % |
| Salzküste | 24.7 % | 25.1 % |
| Funkenwerk | 27.5 % | 27.5 % |
| Ø Tage | 6.0 | 3.9 |
| Ø Minuten | 6.8 | 4.6 |
| max Minuten | 8.9 | 6.4 |

Bewertung: alle Werte im Zielbereich. Diese Tabelle ist die Referenz für die Mehrspieler-Erweiterung der Engine (Schritt 1.4): Bot-Matches müssen danach exakt dieselben Werte liefern.

## 2026-12-14 – Angriff -25 %, Nacht 45 s

Jason: das Spiel ist zu schnell, Figuren sterben zu früh. Änderung: Grundangriff N 18 → 13,5, F 15 → 11,25; Nacht 30 → 45 s (`CFG.nightSec`, gilt für Server und Matchdauer).

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 25.9 % | 23.4 % | 22.8 % | 25.7 % |
| Grünwald | 21.9 % | 22.9 % | 24.6 % | 24.7 % |
| Salzküste | 24.7 % | 25.5 % | 25.1 % | 26.3 % |
| Funkenwerk | 27.5 % | 28.1 % | 27.5 % | 23.4 % |
| Ø Tage | 6.0 | 7.5 | 3.9 | 4.0 |
| Ø Minuten | 6.8 | 10.3 | 4.6 | 6.1 |
| max Minuten | 8.9 | 14.8 | 6.4 | 7.4 |

Zusatzmessung (1000 Seeds, eigenes Skript): erste gefallene Figur im Schnitt an Tag 1,7 → 2,3 (Schnell) und 2,9 → 4,3 (Klassisch). Der Schnell-Modus bleibt bei 4 Tagen, weil das Finale fest an Tag 4 liegt. Minuten sind Obergrenzen: ist eine Nacht früher fertig (alle bereit), wird das Match kürzer.

## 2026-12-16 – Partner retten, Gunst für K.o.

Kritische Figur kann nachts vom Partner gerettet werden (15 % Leben, einmal pro Figur, +2 Gunst), jeder K.o. bringt +2 Gunst. Bots retten immer, wenn es geht.

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 23.4 % | 23.1 % | 25.7 % | 25.3 % |
| Grünwald | 22.9 % | 23.4 % | 24.7 % | 24.6 % |
| Salzküste | 25.5 % | 25.3 % | 26.3 % | 24.9 % |
| Funkenwerk | 28.1 % | 28.2 % | 23.4 % | 25.3 % |
| Ø Tage | 7.5 | 7.7 | 4.0 | 4.0 |
| Ø Minuten | 10.3 | 10.5 | 6.1 | 6.1 |
| max Minuten | 14.8 | 16.1 | 7.4 | 7.4 |

Erste gefallene Figur (1000 Seeds): Schnell Tag 2,3 → 2,8, Klassisch 4,3 → 5,3.

## 2026-12-16 – Taktik im Kampf (Rückzug, Spezial)

Je Figur und Tag einmal Rückzug (5 s, halber Schaden, keine Angriffe) und einmal Spezial (Werte in `CFG.tactic`). Bots drücken selbst: Rückzug unter 25 % Leben, solange noch mehr als ein gegnerischer Distrikt kämpft; Spezial beim nächsten Angriff, Schild unter 60 %, Betäuben/Falle wenn ein Gegner nah ist. Figuren im Rückzug werden nur angegriffen, wenn sie schon in Reichweite sind.

Erste Messung ohne Ausgleich (Klassisch): Grünwald 14,7 %, Funkenwerk 35,3 %, max 30 Tage (Schild-Spezial mit 20 % zog Duelle endlos). Darum Schild-Spezial 10 %, Grünwald-Karten Leben und Angriff × 1,06, Funkenwerk-Karten × 0,96.

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 23.1 % | 24.4 % | 25.3 % | 24.3 % |
| Grünwald | 23.4 % | 22.8 % | 24.6 % | 26.2 % |
| Salzküste | 25.3 % | 23.4 % | 24.9 % | 26.7 % |
| Funkenwerk | 28.2 % | 29.4 % | 25.3 % | 22.8 % |
| Ø Tage | 7.7 | 8.7 | 4.0 | 4.0 |
| Ø Minuten | 10.5 | 11.9 | 6.1 | 6.3 |
| max Minuten | 16.1 | 21.3 | 7.4 | 7.4 |

Funkenwerk liegt im Klassisch-Modus knapp unter der 30-%-Grenze. Die Messung zeigt nur Bots; echte Spieler drücken die Knöpfe anders.

## 2026-12-16 – Mentor mit Budget (Vorbereitung, Vorrat, Sponsoren)

Start mit 10 Gunst, Training kostet 5 Gunst (statt eines Mentor-Einsatzes). Vor jedem Kampftag 15 s Vorbereitung: ein Gegenstand pro Figur (Werte in `CFG.gift` und `CFG.shop`). Vorrat für alle zusammen pro Match: 4 Wurfmesser, 4 Rüstungen, 3 Rauchbomben, 3 Heiltränke. Nachts wird nichts mehr gekauft. Bots kauften vorher jede Nacht mit 60 % ein Wurfmesser, jetzt ist es knapp: dadurch wird weniger Schaden gemacht und Matches dauern länger. Ausgleich: Grünwald-Karten × 1,03, Funkenwerk × 0,98.

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 24.4 % | 23.8 % | 24.3 % | 23.7 % |
| Grünwald | 22.8 % | 20.9 % | 26.2 % | 27.6 % |
| Salzküste | 23.4 % | 27.9 % | 26.7 % | 26.8 % |
| Funkenwerk | 29.4 % | 27.5 % | 22.8 % | 21.9 % |
| Ø Tage | 8.7 | 9.4 | 4.0 | 4.0 |
| Ø Minuten | 11.9 | 15.0 | 6.3 | 7.5 |
| max Minuten | 21.3 | 29.9 | 7.4 | 8.4 |

Erste gefallene Figur (1000 Seeds): Schnell Tag 2,9, Klassisch Tag 6,9. Minuten sind Obergrenzen (jede Vorbereitung und Nacht endet früher, wenn alle fertig sind). Der Klassisch-Modus ist damit deutlich länger als früher; Jason entscheidet nach Testrunde 2.

## 2026-12-16 – Pfand, geheimer Verrat, wachsam, Geschenke an Verbündete

Bündnis: jeder legt 3 Gunst Pfand ein, friedlich zurück, beim Verrat an den Verratenen. Verrat geplant +75 % für 5 s, spontan +50 % für 3 s, gegen „wachsam“ (2 Gunst) nur +10 %. Nachts bis 5 Gunst an den Verbündeten. Bots planen nicht, sind nicht wachsam und schenken nichts; die Messung zeigt nur den Pfand.

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 23.8 % | 25.8 % | 23.7 % | 24.2 % |
| Grünwald | 20.9 % | 20.9 % | 27.6 % | 29.4 % |
| Salzküste | 27.9 % | 25.9 % | 26.8 % | 24.6 % |
| Funkenwerk | 27.5 % | 27.5 % | 21.9 % | 21.9 % |
| Ø Tage | 9.4 | 9.4 | 4.0 | 4.0 |
| Ø Minuten | 15.0 | 15.0 | 7.5 | 7.5 |
| max Minuten | 29.9 | 26.9 | 8.4 | 8.4 |

## 2026-12-16 – Haltungen (Angriff, Partner decken, Rache) und Fokus

Haltung je Figur, jederzeit umschaltbar (Werte in `CFG.team`): Decken fängt 30 % des Schadens am Partner ab, Rache greift den Angreifer des Partners an, Fokus +15 %, wenn beide dasselbe Ziel treffen. Bots wählen selbst (decken, wenn der Partner unter 40 % und sie selbst über 50 % liegen; Rache, wenn der Partner gerade getroffen wurde). Erste Messung ohne Ausgleich: Grünwald 30,1 % (Klassisch) / 33,7 % (Schnell). Ausgleich: Grünwald-Karten × 0,95, Funkenwerk × 1,02.

| | Klassisch vorher | Klassisch nachher | Schnell vorher | Schnell nachher |
|---|---|---|---|---|
| Erzhafen | 25.8 % | 22.4 % | 24.2 % | 28.2 % |
| Grünwald | 20.9 % | 24.9 % | 29.4 % | 28.0 % |
| Salzküste | 25.9 % | 24.4 % | 24.6 % | 21.6 % |
| Funkenwerk | 27.5 % | 28.2 % | 21.9 % | 22.2 % |
| Ø Tage | 9.4 | 8.6 | 4.0 | 4.0 |
| Ø Minuten | 15.0 | 13.8 | 7.5 | 7.1 |
| max Minuten | 26.9 | 26.9 | 8.4 | 8.4 |
