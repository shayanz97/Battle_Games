// Tests für die Mehrspieler-Erweiterung der Engine. Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine/arena-engine.js');

// Ein Match bis zur ersten Nacht vorspielen (Tag 1 ist ohne Ereignis)
function toNight(opt) {
  const m = E.newMatch(opt);
  const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b);
  return m;
}
const dist = (m, d) => m.districts.find(x => x.d === d);

test('gleicher Seed ergibt gleiches Ergebnis', () => {
  for (const mode of ['classic', 'quick']) {
    const a = E.playMatch({ seed: 7, mode }), b = E.playMatch({ seed: 7, mode });
    assert.deepStrictEqual([a.winner.d, a.day, a.durationSec, a.log], [b.winner.d, b.day, b.durationSec, b.log]);
  }
});

test('opt.humans markiert menschliche Distrikte, ohne den Zufall zu verändern', () => {
  const a = E.newMatch({ seed: 3 }), b = E.newMatch({ seed: 3, humans: ['erz', 'sal'] });
  assert.deepStrictEqual(b.districts.map(x => !!x.isHuman), [true, false, true, false]);
  assert.deepStrictEqual(a.offers, b.offers);
  assert.strictEqual(a.rng(), b.rng());
});

test('validPicks: zwei verschiedene Karten aus dem eigenen Angebot', () => {
  const m = E.newMatch({ seed: 5 }), off = m.offers.erz;
  assert.ok(E.validPicks(m, 'erz', [off[0], off[1]]));
  assert.ok(!E.validPicks(m, 'erz', [off[0], off[0]]), 'gleiche Karte doppelt');
  assert.ok(!E.validPicks(m, 'erz', [off[0], m.offers.gru.find(id => !off.includes(id))]), 'fremde Karte');
  assert.ok(!E.validPicks(m, 'erz', [off[0]]), 'nur eine Karte');
});

test('fillPicks: ergänzt fehlende Karten aus dem Angebot, gewählte bleiben', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const m = E.newMatch({ seed }), off = m.offers.sal;
    const both = E.fillPicks(m, 'sal', [off[2], off[0]]);
    assert.deepStrictEqual(both, [off[2], off[0]]);
    const a = E.fillPicks(m, 'sal', [off[1], null]), b = E.fillPicks(m, 'sal', [null, off[3]]), c = E.fillPicks(m, 'sal', [null, null]);
    assert.strictEqual(a[0], off[1]); assert.strictEqual(b[1], off[3]);
    for (const p of [a, b, c]) assert.ok(E.validPicks(m, 'sal', p), 'gültige Wahl: ' + p);
  }
});

test('mergeOrders: einig beim Heilziel → gilt; uneinig → keine Heilung', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const p0 = { target: 1, act: { 0: 'partner' }, mark: 'gru' }, p1 = { target: 1, act: { 1: 'rest' }, mark: 'gru' };
  const o = E.mergeOrders(m, 'erz', [{ fig: 0, o: p0 }, { fig: 1, o: p1 }]);
  assert.strictEqual(o.target, 1);
  assert.deepStrictEqual(o.act, { 0: 'partner', 1: 'rest' });
  assert.strictEqual(o.mark, 'gru');
  const u = E.mergeOrders(m, 'erz', [{ fig: 0, o: { ...p0, target: 0, mark: 'sal' } }, { fig: 1, o: p1 }]);
  assert.strictEqual(u.target, -1);
  assert.strictEqual(u.mark, undefined, 'uneinig beim Ziel-Distrikt → bisheriges Ziel bleibt');
});

test('mergeOrders: jeder steuert nur die eigene Figur', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const o = E.mergeOrders(m, 'erz', [
    { fig: 0, o: { target: -1, act: { 0: 'skill', 1: 'rest' }, buy: [{ k: 'weapon', i: 1 }, { k: 'food', i: 0 }], rush: [1] } },
    { fig: 1, o: { target: -1, act: {} } },
  ]);
  assert.deepStrictEqual(o.act, { 0: 'skill' }, 'Befehl für fremde Figur wird ignoriert');
  assert.deepStrictEqual(o.buy, [{ k: 'food', i: 0 }], 'Kauf für fremde Figur wird ignoriert');
  assert.strictEqual(o.rush, undefined);
});

test('mergeOrders: Bot-Platz folgt dem Menschen und gibt keine Gunst aus', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const o = E.mergeOrders(m, 'erz', [{ fig: 0, o: { target: 0, act: { 0: 'rest' }, mentor: true, buy: [{ k: 'heal' }, { k: 'heal' }] } }, { fig: 1, o: null }]);
  assert.strictEqual(o.target, 0);
  assert.ok(['skill', 'partner'].includes(o.act[1]));
  assert.strictEqual(o.mentor, true);
  assert.deepStrictEqual(o.buy, [{ k: 'heal' }], 'Heil-Geschenk höchstens einmal');
  assert.strictEqual(E.mergeOrders(m, 'erz', [{ fig: 0, o: null }, { fig: 1, o: null }]), null, 'kein Mensch → normale Bot-Befehle');
});

test('mergeOrders: ungültige Werte werden ignoriert', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const o = E.mergeOrders(m, 'erz', [{ fig: 0, o: { target: 9, act: { 0: 'zaubern' }, buy: [{ k: 'gold', i: 0 }] } }]);
  assert.strictEqual(o.target, -1);
  assert.deepStrictEqual(o.act, {});
  assert.deepStrictEqual(o.buy, []);
});

test('zu viel Gunst ausgeben geht nicht', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const x = dist(m, 'erz'); x.gunst = 7; x.hunger = false;
  const o = E.mergeOrders(m, 'erz', [
    { fig: 0, o: { target: -1, act: {}, buy: [{ k: 'weapon', i: 0 }] } },
    { fig: 1, o: { target: -1, act: {}, buy: [{ k: 'weapon', i: 1 }] } },
  ]);
  E.night(m, { erz: o });
  assert.strictEqual(x.gunst, 1, 'nur ein Wurfmesser (6 Gunst) bezahlbar');
  assert.strictEqual(x.figs.filter(f => f.prep.weapon).length, 1);
});

test('Bündnis zwischen Menschen: gegenseitiges Angebot gilt sofort', () => {
  const m = toNight({ seed: 21, humans: ['erz', 'gru'] });
  const r = E.night(m, { erz: { target: -1, act: {}, allyOffer: 'gru' }, gru: { target: -1, act: {}, allyOffer: 'erz' } });
  assert.strictEqual(dist(m, 'erz').ally, 'gru');
  assert.strictEqual(dist(m, 'gru').ally, 'erz');
  assert.strictEqual(r.allyBy.erz, true);
});

test('Bündnis zwischen Menschen: Annahme gilt, ohne Antwort keins', () => {
  let m = toNight({ seed: 21, humans: ['erz', 'gru'] });
  E.night(m, { erz: { target: -1, act: {}, allyOffer: 'gru' }, gru: { target: -1, act: {}, allyAccept: 'erz' } });
  assert.strictEqual(dist(m, 'erz').ally, 'gru');
  m = toNight({ seed: 21, humans: ['erz', 'gru'] });
  E.night(m, { erz: { target: -1, act: {}, allyOffer: 'gru' }, gru: { target: -1, act: {} } });
  assert.notStrictEqual(dist(m, 'erz').ally, 'gru');
});

test('Bündnis: höchstens eins pro Distrikt', () => {
  const m = toNight({ seed: 21, humans: ['erz', 'gru', 'sal'] });
  E.night(m, {
    erz: { target: -1, act: {}, allyOffer: 'gru' },
    sal: { target: -1, act: {}, allyOffer: 'gru' },
    gru: { target: -1, act: {}, allyAccept: 'sal' },
  });
  assert.strictEqual(dist(m, 'gru').ally, 'sal');
  assert.strictEqual(dist(m, 'sal').ally, 'gru');
  assert.notStrictEqual(dist(m, 'erz').ally, 'gru');
});

test('ganzes Match mit 4 menschlichen Distrikten zu je 2 Spielern läuft durch', () => {
  for (const mode of ['classic', 'quick']) {
    const m = E.newMatch({ seed: 99, mode, humans: E.D.slice() });
    for (let g = 0; g < 30 && !m.ended; g++) {
      const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b);
      if (b.finale) { E.finaleEnd(m); break; }
      const alive = E.aliveDistricts(m), ordersBy = {};
      for (const x of alive) {
        const sug = E.botOrders(m, x, alive, true); // Vorschlag, den beide Spieler übernehmen
        ordersBy[x.d] = E.mergeOrders(m, x.d, [0, 1].map(i => ({ fig: i, o: x.figs[i].state === 'aktiv' ? sug : null })));
      }
      E.night(m, ordersBy); E.morning(m);
    }
    assert.ok(m.ended && m.winner, mode + ': Match endet mit Sieger');
  }
});

// Partner retten (Jason, 14.12.)
function downOne(m, d, i) { const f = dist(m, d).figs[i]; f.hp = 0; f.state = 'kritisch'; return f; }

test('Partner retten: kritische Figur steht mit Rettungs-Leben auf, Distrikt bekommt Gunst', () => {
  const m = toNight({ seed: 11, humans: ['erz'] }), x = dist(m, 'erz'), f = downOne(m, 'erz', 1), g0 = x.gunst;
  E.night(m, { erz: { target: -1, act: { 0: 'rescue' }, buy: [] } });
  E.morning(m);
  assert.strictEqual(f.state, 'aktiv');
  assert.strictEqual(Math.round(f.hp), Math.round(E.CFG.rescue.hp * f.maxHp));
  assert.strictEqual(x.gunst, g0 + E.CFG.rescue.gunst);
  assert.ok(m.log.some(e => e.k === 'rettung' && e.d === 'erz'));
});

test('Partner retten: nur einmal pro Figur, ohne Rettung fällt sie am Morgen', () => {
  const m = toNight({ seed: 12, humans: ['erz'] }), f = downOne(m, 'erz', 0);
  f.rescued = true;
  E.night(m, { erz: { target: -1, act: { 1: 'rescue' }, buy: [] } });
  E.morning(m);
  assert.strictEqual(f.state, 'gefallen');
});

test('Partner retten: Bots und Bot-Platz retten von selbst', () => {
  const m = toNight({ seed: 13 }), x = dist(m, 'gru');
  downOne(m, 'gru', 0);
  assert.strictEqual(E.botOrders(m, x, E.aliveDistricts(m), true).act[1], 'rescue');
  const o = E.mergeOrders(m, 'gru', [{ fig: 0, o: { target: -1, act: {} } }, { fig: 1, o: null }]);
  assert.strictEqual(o.act[1], 'rescue');
});

test('K.o. bringt zusätzliche Gunst', () => {
  const m = E.newMatch({ seed: 21 }), b = E.setupDay(m); E.runDay(m, b);
  const before = Object.fromEntries(m.districts.map(x => [x.d, x.gunst]));
  b.kos = ['sal'];
  const res = E.scoreDay(m, b), x = dist(m, 'sal');
  const votes = x.gunst - before.sal - res.sal - E.CFG.gunstKo;
  assert.ok(votes >= 1 && votes <= 3, 'Rest sind die Stimmen (1–3)');
});

// Taktik im Kampf (Jason, 14.12.)
test('Taktik: Rückzug halbiert Schaden, nur einmal pro Tag, Figur greift nicht an', () => {
  const m = E.newMatch({ seed: 31, humans: ['erz'] }), b = E.setupDay(m), f = dist(m, 'erz').figs[0];
  assert.strictEqual(f.auto, false, 'Figur eines Menschen drückt nicht selbst');
  assert.ok(E.command(m, b, 'erz', 0, 'retreat'));
  assert.ok(!E.command(m, b, 'erz', 0, 'retreat'), 'zweimal geht nicht');
  const dealt = f.stats.dealt;
  for (let k = 0; k < 10; k++) E.stepDay(m, b);
  assert.strictEqual(f.stats.dealt, dealt, 'greift im Rückzug nicht an');
  // Gift-Tick als genau bekannter Schaden: 10 pro Sekunde, im Rückzug × dmg
  Object.assign(f, { state: 'aktiv', hp: f.maxHp, shield: 0, retreat: 1, stun: 1, poison: [{ dps: 10, t: 1, src: null }] });
  E.stepDay(m, b);
  assert.ok(Math.abs((f.maxHp - f.hp) - 10 * E.CFG.dt * E.CFG.tactic.retreat.dmg) < 1e-6);
});

test('Taktik: Spezial einmal pro Tag; Schild sofort, Wutschlag beim nächsten Treffer', () => {
  const m = E.newMatch({ seed: 32, humans: ['erz', 'gru', 'sal', 'fun'] }), b = E.setupDay(m);
  const all = m.districts.flatMap(x => x.figs.map((f, i) => ({ x, f, i })));
  const sh = all.find(o => o.f.c.ab === 'shield'), none = all.find(o => !o.f.c.ab);
  if (sh) { const s0 = sh.f.shield; assert.ok(E.command(m, b, sh.x.d, sh.i, 'special')); assert.ok(Math.abs(sh.f.shield - s0 - E.CFG.tactic.special.shield * sh.f.maxHp) < 1e-6); }
  if (none) { assert.ok(E.command(m, b, none.x.d, none.i, 'special')); assert.strictEqual(none.f.spec, 'rage'); assert.ok(!E.command(m, b, none.x.d, none.i, 'special')); }
  assert.ok(sh || none);
});

test('Taktik: neuer Tag setzt die Knöpfe zurück, Bots nutzen sie selbst', () => {
  const m = E.newMatch({ seed: 33 });
  let b = E.setupDay(m); E.runDay(m, b);
  const used = m.districts.flatMap(x => x.figs).filter(f => f.usedSpecial).length;
  assert.ok(used > 0, 'Bots lösen Spezial aus');
  E.scoreDay(m, b); E.night(m); E.morning(m);
  b = E.setupDay(m);
  assert.ok(b.fs.every(f => !f.usedSpecial && !f.usedRetreat));
});
