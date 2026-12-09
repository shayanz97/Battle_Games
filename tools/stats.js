// Auswertung von Statistik und Feedback (Schritt 2.6). Aufruf: npm run stats  [Ordner, Standard: BG_DATA oder data/]
// Auf dem VPS: BG_DATA=/pfad/zu/data npm run stats
const fs = require('node:fs');
const path = require('node:path');
const { dataDir, TUTORIAL } = require('../server/stats.js');

const dir = process.argv[2] || dataDir();
const read = f => {
  const file = path.join(dir, f);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(l => { try { return [JSON.parse(l)]; } catch { return []; } });
};
const ev = read('stats.jsonl'), fb = read('feedback.jsonl');
const of = e => ev.filter(x => x.ev === e);
const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0);
const pct = (a, b) => (b ? Math.round((a / b) * 100) + ' %' : '–');

console.log(`Daten aus ${dir}: ${ev.length} Ereignisse, ${fb.length} Feedbacks`);
if (!ev.length && !fb.length) process.exit(0);
const days = new Set(ev.map(x => x.t.slice(0, 10)));
console.log(`Zeitraum: ${[...days].sort()[0]} bis ${[...days].sort().pop()}, Geräte: ${new Set(ev.map(x => x.device).concat(...of('match_start').map(x => x.devices || [])).filter(Boolean)).size}`);

const starts = of('match_start'), ends = of('match_end'), aborts = of('match_abort');
console.log(`\nMatches: ${starts.length} gestartet, ${ends.length} beendet, ${aborts.length} abgebrochen (${pct(aborts.length, starts.length)})`);
for (const mode of ['quick', 'classic']) {
  const e = ends.filter(x => x.mode === mode); if (!e.length) continue;
  console.log(`  ${mode === 'quick' ? 'Schnell' : 'Klassisch'}: ${e.length} beendet, Ø ${(avg(e.map(x => x.ms)) / 60000).toFixed(1)} min, Ø ${avg(e.map(x => x.days)).toFixed(1)} Tage, Menschen gewinnen ${pct(e.filter(x => x.humanWinner).length, e.length)}`);
}
if (starts.length) console.log(`  Ø ${avg(starts.map(x => x.players)).toFixed(1)} Spieler, ${pct(starts.filter(x => x.teams > 0).length, starts.length)} mit Team, ${pct(starts.filter(x => x.newbies > 0).length, starts.length)} mit Neuling`);
if (aborts.length) {
  const by = {}; aborts.forEach(a => { const k = `${a.phase} Tag ${a.day}`; by[k] = (by[k] || 0) + 1; });
  console.log('  Abbrüche nach Phase:', Object.entries(by).map(([k, n]) => `${k}: ${n}`).join(', '));
}
console.log(`\nVerbindung: ${of('player_drop').length}× getrennt, ${of('player_back').length}× zurück, ${of('player_leave').length}× im Match verlassen`);

// Einstieg: wie viele Geräte haben jeden Schritt gesehen und weggetippt?
const tut = of('tutorial_step');
if (tut.length) {
  console.log('\nEinstieg (Geräte: gezeigt / weggetippt):');
  for (const [id, step] of Object.entries(TUTORIAL).sort((a, b) => a[1] - b[1])) {
    const shown = new Set(tut.filter(x => x.id === id && !x.done).map(x => x.device)).size;
    const done = new Set(tut.filter(x => x.id === id && x.done).map(x => x.device)).size;
    if (shown || done) console.log(`  Schritt ${step} ${id.padEnd(10)} ${shown} / ${done}`);
  }
}
if (fb.length) {
  console.log(`\nFeedback (neueste zuerst):`);
  fb.slice().reverse().slice(0, 20).forEach(f => console.log(`  ${f.t.slice(0, 16).replace('T', ' ')} ${f.name} (${f.phase}${f.day ? ' Tag ' + f.day : ''}): ${f.text.replace(/\s+/g, ' ')}`));
  if (fb.length > 20) console.log(`  … ${fb.length - 20} ältere in ${path.join(dir, 'feedback.jsonl')}`);
}
