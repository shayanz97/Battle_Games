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
