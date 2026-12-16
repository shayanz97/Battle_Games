// Kompakte Sicht auf das Engine-Match für die Clients (Schritt 2.1).
// Nie das ganze m-Objekt senden: es enthält Funktionen (rng) und Zirkelbezüge (weapon.holder, fig.c).
const E = require('../engine/arena-engine.js');

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;

// Schlüssel einer Figur: Distrikt + Index in x.figs, z. B. 'erz0'
function figKey(m, f) { const x = m.districts.find(y => y.d === f.d); return f.d + x.figs.indexOf(f); }

// Zustände einer Figur im Kampf als Bits
const FLAG = { stun: 1, slow: 2, poison: 4, camo: 8, kritisch: 16 };
function flags(f) {
  return (f.stun > 0 ? FLAG.stun : 0) | (f.slow > 0 ? FLAG.slow : 0) | (f.poison && f.poison.length ? FLAG.poison : 0) |
    (f.camo > 0 ? FLAG.camo : 0) | (f.state !== 'aktiv' ? FLAG.kritisch : 0);
}

// Einmal zu Tagesbeginn: wer kämpft, Ereignis, Bündnisse
function dayInfo(m, b) {
  return {
    day: m.day, finale: b.finale, radius: r2(b.radius),
    event: m.eventToday ? { id: m.eventToday.id, target: m.eventToday.target || null } : null,
    allies: Object.fromEntries(E.aliveDistricts(m).map(x => [x.d, x.ally || null])),
    figs: b.fs.map(f => ({ k: figKey(m, f), d: f.d, id: f.id, name: f.c.name, role: f.c.role, maxHp: Math.round(f.maxHp), range: f.range })),
  };
}

// Alle 100 ms während des Tages. f: je Figur [x, y, Leben, Schild, Zustands-Bits] in der Reihenfolge von dayInfo.figs.
// fx: nur Effekte, die seit dem letzten Snapshot neu sind (sent merkt sich, was schon raus ist).
function snapshot(b, sent) {
  const fx = [];
  for (const e of b.fx) {
    if (sent.has(e)) continue;
    sent.add(e);
    if (e.k === 'line') fx.push({ k: 'line', x1: r2(e.x1), y1: r2(e.y1), x2: r2(e.x2), y2: r2(e.y2), d: e.d, ranged: e.ranged });
    else fx.push({ k: e.k, x: r2(e.x), y: r2(e.y), v: e.v, d: e.d || null });
  }
  return { t: r1(b.t), r: r2(b.radius), f: b.fs.map(f => [r2(f.x), r2(f.y), Math.round(f.hp), Math.round(f.shield || 0), flags(f)]), fx };
}

// Bei jedem Phasenwechsel, für jeden Spieler einzeln: öffentliche Lage aller Distrikte + private Werte des eigenen.
function board(m, d, phase, extra = {}) {
  const pub = m.districts.map(x => ({
    d: x.d, name: E.DNAME[x.d], points: x.points, alive: x.alive, place: x.place, ally: x.ally || null, human: !!x.isHuman,
    figs: x.figs.map((f, i) => ({ k: x.d + i, id: f.id, name: f.c.name, role: f.c.role, hp: Math.round(f.hp), maxHp: Math.round(f.maxHp), state: f.state, trained: f.trained, rescued: !!f.rescued, ...(x.d === d ? { stance: f.stance || 'attack' } : {}) })),
  }));
  const x = m.districts.find(y => y.d === d);
  let own = null;
  if (x) {
    own = { d: x.d, gunst: x.gunst, mentor: x.mentor, lock: x.lock, mark: x.mark, kaelte: x.kaelte, hunger: x.hunger, famine: !!x.famine, plan: !!x.plan, watch: !!x.watch, pledge: x.pledge || 0 };
    if (phase === 'vorbereitung' && x.alive) {
      // Preise (mit Sponsoren-Angeboten) und was jede eigene Figur heute schon gekauft hat
      own.prices = Object.fromEntries(Object.keys(E.CFG.gift).map(k => [k, E.priceFor(x, k)]));
      own.sponsor = (x.sponsor || []).filter(o => !o.used).map(o => o.k);
      own.bought = x.figs.map(f => f.boughtDay === m.day + 1);
    }
    if (phase === 'nacht' && x.alive) {
      const alive = E.aliveDistricts(m);
      own.capPct = E.capFor(m, x, alive);
      // Vorschlag für die Nachtbefehle. Ohne Super Gun verbraucht botOrders keinen Zufall (Determinismus bleibt).
      if (!m.weapon) own.suggest = E.botOrders(m, x, alive, true);
    }
  }
  return { phase, day: m.day, districts: pub, own, stock: { ...m.stock }, ...extra };
}

module.exports = { figKey, dayInfo, snapshot, board, FLAG };
