// Tests für die Eingabeprüfung (Schritt 2.2). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine/arena-engine.js');
const { cleanPick, cleanPicks, cleanOrders } = require('../server/validate.js');

// Match bis zur ersten Nacht
function toNight(seed = 11) {
  const m = E.newMatch({ seed, humans: ['erz', 'gru'] });
  const b = E.setupDay(m); E.runDay(m, b); E.scoreDay(m, b);
  return m;
}
// Typische Müll-Werte, wie sie ein kaputter oder böswilliger Client schicken könnte
const JUNK = [undefined, null, 0, -1, 1.5, 99, NaN, '', 'x', '1', true, [], [1], {}, { k: 'weapon' }, 'erz', '__proto__'];

test('cleanPick: nur Karten aus dem eigenen Angebot, train nur bei true', () => {
  const m = E.newMatch({ seed: 4 }), off = m.offers.erz, fremd = m.offers.gru.find(id => !off.includes(id));
  assert.deepStrictEqual(cleanPick(m, 'erz', { card: off[2], train: true }), { card: off[2], train: true });
  assert.deepStrictEqual(cleanPick(m, 'erz', { card: off[2], train: 'ja' }), { card: off[2], train: false });
  assert.strictEqual(cleanPick(m, 'erz', { card: fremd }), null);
  for (const j of JUNK) { assert.strictEqual(cleanPick(m, 'erz', j), null); assert.strictEqual(cleanPick(m, 'erz', { card: j }), null); }
});

test('cleanOrders: gültige Befehle bleiben erhalten', () => {
  const m = toNight();
  const o = cleanOrders(m, 'erz', 1, { target: 0, act: { 1: 'partner' }, mentor: true, buy: [{ k: 'heal' }], mark: 'sal', allyOffer: 'gru', allyAccept: 'fun', rush: [1] });
  assert.deepStrictEqual(o, { target: 0, act: { 1: 'partner' }, mentor: true, mark: 'sal', allyOffer: 'gru', allyAccept: 'fun', rush: [1] });
});

test('cleanOrders: fremde Figur, fremder oder eigener Distrikt und Käufe (gibt es nachts nicht mehr) werden verworfen', () => {
  const m = toNight();
  const o = cleanOrders(m, 'erz', 0, {
    target: 5, act: { 0: 'zaubern', 1: 'rest' }, mentor: 'ja',
    buy: [{ k: 'weapon', i: 1 }, { k: 'heal' }, { k: 'heal' }, { k: 'food', i: 0 }, { k: 'food', i: 0 }],
    mark: 'erz', allyOffer: 'xyz', allyAccept: 'erz', rush: [1],
  });
  assert.deepStrictEqual(o, { target: -1, act: {}, mentor: false, allyOffer: null, allyAccept: null });
});

test('cleanOrders: ausgeschiedene Distrikte sind kein Ziel und kein Bündnispartner', () => {
  const m = toNight();
  m.districts.find(x => x.d === 'fun').alive = false;
  const o = cleanOrders(m, 'erz', 0, { mark: 'fun', allyOffer: 'fun' });
  assert.ok(!('mark' in o));
  assert.strictEqual(o.allyOffer, null);
});

test('cleanOrders: Müll führt nie zu einem Fehler', () => {
  const m = toNight();
  for (const j of JUNK) {
    const r = cleanOrders(m, 'erz', 0, j); assert.ok(r === null || typeof r === 'object');
    for (const k of ['target', 'act', 'mentor', 'buy', 'mark', 'allyOffer', 'allyAccept', 'rush']) {
      const o = cleanOrders(m, 'erz', 0, { [k]: j });
      assert.ok(o && typeof o === 'object', k);
      const merged = E.mergeOrders(m, 'erz', [{ fig: 0, o }, { fig: 1, o: null }]);
      assert.ok(merged && merged.target >= -1);
    }
  }
  for (const j of [null, [], 'x', 5, true]) assert.strictEqual(cleanOrders(m, 'erz', 0, j), null);
});

test('Engine übersteht ungeprüfte Müll-Befehle (zweite Sicherung)', () => {
  for (const o of [{ buy: 'abc' }, { rush: 5 }, { buy: [null, 7, 'x'] }, { act: 'x', target: '1' }, { act: null }, 'text', 42]) {
    const m = toNight();
    const merged = E.mergeOrders(m, 'erz', [{ fig: 0, o }, { fig: 1, o: null }]);
    assert.doesNotThrow(() => { E.night(m, merged ? { erz: merged } : {}); E.morning(m); }, JSON.stringify(o));
  }
});

test('cleanPicks (Einzelspieler): 1–2 verschiedene Karten aus dem eigenen Angebot', () => {
  const m = E.newMatch({ seed: 4 }), off = m.offers.erz, fremd = m.offers.gru.find(id => !off.includes(id));
  assert.deepStrictEqual(cleanPicks(m, 'erz', { cards: [off[0], off[3]], train: [true, 'ja'] }), { cards: [off[0], off[3]], train: [true, false] });
  assert.deepStrictEqual(cleanPicks(m, 'erz', { cards: [off[1]] }), { cards: [off[1]], train: [false, false] });
  assert.strictEqual(cleanPicks(m, 'erz', { cards: [off[1], off[1]] }), null);
  assert.strictEqual(cleanPicks(m, 'erz', { cards: [off[1], fremd] }), null);
  assert.strictEqual(cleanPicks(m, 'erz', { cards: [] }), null);
  for (const j of JUNK) { assert.strictEqual(cleanPicks(m, 'erz', j), null); assert.strictEqual(cleanPicks(m, 'erz', { cards: [j] }), null); }
});

test('cleanOrders mit beiden Figuren (Einzelspieler): Aktionen für beide', () => {
  const m = toNight();
  const o = cleanOrders(m, 'erz', [0, 1], { target: 1, act: { 0: 'skill', 1: 'rest', 2: 'rest' }, buy: [{ k: 'weapon', i: 0 }, { k: 'food', i: 1 }, { k: 'food', i: 2 }] });
  assert.deepStrictEqual(o.act, { 0: 'skill', 1: 'rest' });
  assert.ok(!('buy' in o));
});

test('cleanOrders: Geschenk an Verbündeten, Verratsplan und wachsam', () => {
  const m = toNight(), max = E.CFG.betrayal.giftMax;
  const o = cleanOrders(m, 'erz', 0, { giftAlly: max, planBetray: true, watch: true });
  assert.strictEqual(o.giftAlly, max); assert.strictEqual(o.planBetray, true); assert.strictEqual(o.watch, true);
  for (const g of [max + 1, -1, 1.5, '3']) assert.ok(!('giftAlly' in cleanOrders(m, 'erz', 0, { giftAlly: g })), String(g));
  assert.ok(!('planBetray' in cleanOrders(m, 'erz', 0, { planBetray: 'ja' })));
});
