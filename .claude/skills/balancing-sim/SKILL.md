---
name: balancing-sim
description: Simulation vieler Bot-Matches mit arena-engine.js, um Siegquoten der Distrikte und Matchdauer zu messen. Nutzen nach jeder Änderung an Werten, Karten oder Regeln und bevor Balancing-Vorschläge gemacht werden.
---

# Balancing-Simulation

## Ausführen
Skript `tools/sim.js` (anlegen, falls es fehlt):

```js
const E = require('../engine/arena-engine.js');
const N = +process.argv[2] || 2000, mode = process.argv[3] || 'classic';
const wins = { erz: 0, gru: 0, sal: 0, fun: 0 }; let days = 0, sec = 0, maxSec = 0;
for (let i = 1; i <= N; i++) {
  const m = E.playMatch({ seed: i, mode });
  if (m.winner) wins[m.winner.d]++;
  days += m.day; sec += m.durationSec; maxSec = Math.max(maxSec, m.durationSec);
}
console.log(mode, N, 'Matches');
for (const d of E.D) console.log(E.DNAME[d], (wins[d] / N * 100).toFixed(1) + ' %');
console.log('Ø Tage', (days / N).toFixed(1), '· Ø Min.', (sec / N / 60).toFixed(1), '· max Min.', (maxSec / 60).toFixed(1));
```

Aufruf: `node tools/sim.js 2000 classic` und `node tools/sim.js 2000 quick`.

## Regeln
- Seeds fest (1..N), damit Vorher/Nachher vergleichbar ist.
- Immer beide Modi messen.
- Ergebnis als Tabelle Vorher/Nachher in Antwort und Commit-Nachricht.
- Zielwerte stehen im Agenten `design-lead`. Abweichungen melden.
- Die Simulation misst Bots, nicht echte Spieler. Ergebnisse aus Playtests haben Vorrang.
