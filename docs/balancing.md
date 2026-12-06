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
