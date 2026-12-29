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
    { fig: 0, o: { target: -1, act: { 0: 'skill', 1: 'rest' }, rush: [1] } },
    { fig: 1, o: { target: -1, act: {} } },
  ]);
  assert.strictEqual(o.act[0], 'skill');
  assert.strictEqual(o.act[1], 'skill', 'Befehl für fremde Figur wird ignoriert; ohne eigene Wahl wählt die Figur wie ein Bot');
  assert.strictEqual(o.rush, undefined);
});

test('mergeOrders: Bot-Platz folgt dem Menschen und gibt keine Gunst aus', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const o = E.mergeOrders(m, 'erz', [{ fig: 0, o: { target: 0, act: { 0: 'rest' }, mentor: true } }, { fig: 1, o: null }]);
  assert.strictEqual(o.target, 0);
  assert.ok(['skill', 'partner'].includes(o.act[1]));
  assert.strictEqual(o.mentor, true);
  assert.strictEqual(o.buy, undefined, 'nachts wird nichts mehr gekauft');
  assert.strictEqual(E.mergeOrders(m, 'erz', [{ fig: 0, o: null }, { fig: 1, o: null }]), null, 'kein Mensch → normale Bot-Befehle');
});

test('mergeOrders: ungültige Werte werden ignoriert', () => {
  const m = toNight({ seed: 11, humans: ['erz'] });
  const o = E.mergeOrders(m, 'erz', [{ fig: 0, o: { target: 9, act: { 0: 'zaubern' } } }]);
  assert.strictEqual(o.target, -1);
  assert.deepStrictEqual(o.act, { 0: 'skill' }, 'ungültige Aktion: wie ein Bot (ohne Heilziel: Nachtfähigkeit)');
});

// Vorbereitung (Jason, 14.12.): Start-Gunst, ein Kauf pro Figur, Vorrat, Sponsoren
test('Start-Gunst und Training kosten Gunst statt Mentor', () => {
  const m = E.newMatch({ seed: 41, humans: ['erz'] }), off = m.offers.erz;
  const x = E.setPicks(m, 'erz', [off[0], off[1]], [0]);
  assert.strictEqual(x.gunst, E.CFG.startGunst - E.CFG.trainCost);
  assert.strictEqual(x.mentor, E.CFG.mentors);
});

test('zu viel Gunst ausgeben geht nicht; ein Kauf pro Figur', () => {
  const m = E.newMatch({ seed: 42, humans: ['erz'] }), x = dist(m, 'erz'); x.gunst = 7;
  const r = E.shop(m, [{ d: 'erz', i: 0, k: 'weapon' }, { d: 'erz', i: 1, k: 'weapon' }, { d: 'erz', i: 0, k: 'food' }], ['erz']);
  assert.deepStrictEqual(r.filter(b => b.d === 'erz').map(b => b.ok), [true, false, false]);
  assert.strictEqual(x.gunst, 1);
  assert.strictEqual(x.figs.filter(f => f.prep.weapon).length, 1);
});

test('Vorrat: wer zuerst kauft, bekommt es; Heiltrank heilt sofort', () => {
  const m = E.newMatch({ seed: 43, humans: ['erz', 'sal'] });
  m.stock.heal = 1;
  const e = dist(m, 'erz'), s = dist(m, 'sal'); e.gunst = s.gunst = 20;
  e.figs[0].hp = e.figs[0].maxHp * 0.5;
  const r = E.shop(m, [{ d: 'erz', i: 0, k: 'heal' }, { d: 'sal', i: 0, k: 'heal' }], ['erz', 'sal']);
  assert.deepStrictEqual(r.slice(0, 2).map(b => b.ok), [true, false]);
  assert.strictEqual(m.stock.heal, 0);
  assert.ok(Math.abs(e.figs[0].hp - e.figs[0].maxHp * (0.5 + E.CFG.shop.heal)) < 1e-6);
  assert.strictEqual(E.canBuy(m, s, 1, 'heal'), 'vorrat');
});

test('Sponsoren: nach der Nacht Angebote zum halben Preis, je einmal', () => {
  const m = toNight({ seed: 44, humans: ['erz'] }); E.night(m, {}); E.morning(m);
  const x = dist(m, 'erz');
  assert.strictEqual(x.sponsor.length, E.CFG.shop.sponsors);
  const k = x.sponsor[0].k;
  assert.strictEqual(E.priceFor(x, k), Math.ceil(E.CFG.gift[k] * E.CFG.shop.sponsorOff));
  x.gunst = 50;
  const i = x.figs.findIndex(f => f.state === 'aktiv');
  assert.ok(E.shop(m, [{ d: 'erz', i, k }], ['erz'])[0].ok);
  assert.strictEqual(E.priceFor(x, k), E.CFG.gift[k], 'Angebot verbraucht');
});

test('Hungersnot sperrt die nächste Vorbereitung', () => {
  const m = toNight({ seed: 45, humans: ['erz'] }), x = dist(m, 'erz');
  x.hunger = true; E.night(m, {}); E.morning(m); x.gunst = 50;
  const i = x.figs.findIndex(f => f.state === 'aktiv');
  assert.strictEqual(E.canBuy(m, x, i, 'food'), 'hunger');
  E.shop(m, [], ['erz']);
  assert.strictEqual(x.famine, false, 'gilt nur einmal');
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

// Zwischen den Distrikten (Jason, 14.12.)
function allied(seed) {
  const m = toNight({ seed, humans: ['erz', 'sal'] }), e = dist(m, 'erz'), s = dist(m, 'sal');
  e.gunst = s.gunst = 10;
  E.night(m, { erz: { target: -1, act: {}, allyOffer: 'sal' }, sal: { target: -1, act: {}, allyAccept: 'erz' } });
  E.morning(m);
  return { m, e, s };
}

test('Pfand: beim Bündnis legt jeder Gunst ein, friedlich zurück', () => {
  const { m, e, s } = allied(51), P = E.CFG.betrayal.pledge;
  assert.strictEqual(e.ally, 'sal');
  assert.strictEqual(e.pledge, P); assert.strictEqual(s.pledge, P);
  assert.strictEqual(e.gunst, 10 - P);
  const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b);
  const g = e.gunst; E.night(m, {});
  assert.ok(e.gunst >= g + P, 'Pfand zurück');
  assert.strictEqual(e.pledge || 0, 0);
});

test('Verrat: Pfand geht an den Verratenen; geplant stärker, wachsam schwächer', () => {
  const T = E.CFG.betrayal;
  for (const [plan, watch, mul] of [[false, false, T.spont.mul], [true, false, T.planned.mul], [true, true, T.watched]]) {
    const { m, e, s } = allied(52);
    e.plan = plan; s.watch = watch;
    const b = E.setupDay(m), sg = s.gunst;
    assert.ok(E.betray(m, b, 'erz'));
    const v = b.betray[0];
    assert.strictEqual(v.mul, mul);
    assert.strictEqual(v.until, (plan ? T.planned.sec : T.spont.sec));
    assert.strictEqual(s.gunst, sg + 2 * T.pledge, 'beide Pfänder an den Verratenen');
    assert.strictEqual(e.ally, null);
  }
});

test('Gunst an den Verbündeten schenken, höchstens giftMax', () => {
  const { m, e, s } = allied(53);
  const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b);
  e.gunst = 20; const sg = s.gunst;
  for (const f of [...e.figs, ...s.figs]) f.rescued = true; // keine Rettungs-Gunst in dieser Nacht
  E.night(m, { erz: { target: -1, act: {}, giftAlly: 99 } });
  assert.strictEqual(s.gunst, sg + E.CFG.betrayal.pledge + E.CFG.betrayal.giftMax, 'Pfand zurück + Geschenk');
  assert.ok(m.log.some(x => x.k === 'geschenk' && x.n === E.CFG.betrayal.giftMax));
});

test('Wachsam kostet Gunst; Plan und Wachsam gelten nur einen Tag', () => {
  const m = toNight({ seed: 54, humans: ['erz'] }), e = dist(m, 'erz'); e.gunst = 10;
  E.night(m, { erz: { target: -1, act: {}, watch: true, planBetray: true } });
  assert.strictEqual(e.watch, true); assert.strictEqual(e.plan, true);
  assert.strictEqual(e.gunst, 10 - E.CFG.betrayal.watchCost);
  E.morning(m); const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b); E.night(m, {});
  assert.strictEqual(e.watch, false); assert.strictEqual(e.plan, false);
});

// Zusammenspiel im Distrikt (Jason, 16.12.)
test('Haltung: Partner decken fängt Schaden ab und merkt sich den Angreifer', () => {
  const m = E.newMatch({ seed: 61, humans: ['erz'] }), b = E.setupDay(m), [a, c] = dist(m, 'erz').figs;
  assert.ok(E.setStance(m, b, 'erz', 1, 'cover'));
  assert.ok(!E.setStance(m, b, 'erz', 1, 'tanzen'), 'unbekannte Haltung');
  const enemy = b.fs.find(f => f.d !== 'erz'), share = E.CFG.team.coverShare;
  Object.assign(c, { x: a.x + 0.5, y: a.y, shield: 0, hp: c.maxHp, stun: 1, poison: [] });
  // genau 100 Schaden auf a in einem Schritt (Gift mit Quelle), beide betäubt, damit sonst nichts passiert
  Object.assign(a, { shield: 0, hp: a.maxHp, stun: 1, poison: [{ dps: 100 / E.CFG.dt, t: E.CFG.dt / 2, src: enemy }] });
  E.stepDay(m, b);
  assert.ok(Math.abs((a.maxHp - a.hp) - 100 * (1 - share)) < 1e-6, 'Partner nimmt weniger');
  assert.ok(Math.abs((c.maxHp - c.hp) - 100 * share) < 1e-6, 'deckende Figur fängt ab');
  assert.strictEqual(a.lastHitBy, enemy, 'Angreifer gemerkt (für Rache)');
});

test('Haltung bleibt über Nacht, Bots wählen selbst', () => {
  const m = E.newMatch({ seed: 62, humans: ['erz'] }); let b = E.setupDay(m);
  E.setStance(m, b, 'erz', 0, 'revenge');
  E.runDay(m, b); E.scoreDay(m, b); E.night(m, {}); E.morning(m); E.shop(m);
  b = E.setupDay(m);
  const f = dist(m, 'erz').figs[0];
  if (f.state !== 'gefallen') assert.strictEqual(f.stance, 'revenge');
  E.runDay(m, b);
  assert.ok(m.districts.filter(x => x.d !== 'erz').flatMap(x => x.figs).some(g => g.stance), 'Bots haben eine Haltung');
});

// Einstieg (Jason, 29.12.): Bots nutzen nur, was die Spieler schon kennen
test('m.feat: ohne Freigabe kein Rückzug, kein Spezial, keine Haltung, kein Bündnis, kein Training', () => {
  const feat = { retreat: false, special: false, stance: false, mark: false, ally: false, betray: false, train: false, mentor: false };
  for (let seed = 1; seed <= 40; seed++) {
    const m = E.newMatch({ seed, mode: 'quick', feat });
    assert.ok(m.districts.every(x => x.figs.every(f => !f.trained)), 'kein Training');
    for (let g = 0; g < 30 && !m.ended; g++) {
      E.shop(m); const b = E.setupDay(m);
      while (!b.done) {
        E.stepDay(m, b);
        for (const f of b.fs) assert.ok(!f.usedRetreat && !f.usedSpecial && f.stance === 'attack', 'keine Taktik, Haltung Angriff');
      }
      E.scoreDay(m, b); if (b.finale) { E.finaleEnd(m); break; }
      const mentors = m.districts.map(x => x.mentor);
      E.night(m);
      assert.ok(m.districts.every(x => !x.ally && !x.mark), 'kein Bündnis, kein Ziel-Distrikt');
      assert.deepStrictEqual(m.districts.map(x => x.mentor), mentors, 'kein Mentor');
      E.morning(m);
    }
    assert.ok(!m.log.some(l => l.k === 'verrat'), 'kein Verrat');
  }
});

// Fehler (Jason, 29.12.): Figur mit „Partner decken“ pendelte zwischen Partner und Ziel, ohne anzugreifen
test('Partner decken: Figur bleibt beim Partner statt hin und her zu laufen', () => {
  let swings = 0, ticks = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const m = E.newMatch({ seed, mode: 'quick' });
    for (let g = 0; g < 30 && !m.ended; g++) {
      E.shop(m); const b = E.setupDay(m);
      const last = new Map();
      while (!b.done) {
        E.stepDay(m, b);
        for (const f of b.fs) {
          if (f.stance !== 'cover' || f.state !== 'aktiv') { last.delete(f); continue; }
          const prev = last.get(f), v = prev && [f.x - prev.x, f.y - prev.y];
          if (prev && prev.v && v) { ticks++; if (v[0] * prev.v[0] + v[1] * prev.v[1] < -1e-4) swings++; }
          last.set(f, { x: f.x, y: f.y, v });
        }
      }
      E.scoreDay(m, b); if (b.finale) { E.finaleEnd(m); break; } E.night(m); E.morning(m);
    }
  }
  assert.ok(ticks > 100, 'genug Ticks mit „Partner decken“');
  assert.ok(swings / ticks < 0.1, `Richtungswechsel bei ${(swings / ticks * 100).toFixed(1)} % der Ticks`);
});
