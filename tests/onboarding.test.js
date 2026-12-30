// Einstieg für neue Spieler: Freischalt-Leiter nach Match und Tag (Jason, 29.12.), Betreuer, Bots nur mit Bekanntem.
// Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { matchMaker } = require('@colyseus/core');
const E = require('../engine/arena-engine.js');
const { createServer } = require('../server/index.js');
const { TIMING, LEVEL, LEVEL_DAY } = require('../server/arena-room.js');

Object.assign(TIMING, { auswahl: 3000, bilanz: 5, nacht: 3000, vorbereitung: 40, morgen: 5, tick: 50, steps: 8 });
const PORT = 2604, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
let server;
test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });

const quiet = r => { for (const k of ['levels', 'started', 'board', 'offers', 'day', 'snap', 'result', 'rejected', 'partnerOrders', 'allyOffer']) r.onMessage(k, () => {}); return r; };
async function until(fn, what, ms = 15000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('Zeit abgelaufen: ' + what); await wait(10); }
}
const serverRoom = r => matchMaker.getLocalRoomById(r.roomId);
// Zwei Spieler als Team (gegenseitige Partnerwahl) mit den angegebenen Levels
async function team(levels) {
  const a = quiet(await new Client(URL).create('arena', { name: 'A', mode: 'classic', level: levels[0] }));
  const b = quiet(await new Client(URL).joinById(a.roomId, { name: 'B', level: levels[1] }));
  await wait();
  a.send('partner', b.sessionId); b.send('partner', a.sessionId);
  await wait();
  a.send('start');
  await until(() => a.state.phase === 'auswahl', 'Auswahl');
  return [a, b];
}
const toNight = rooms => until(() => rooms[0].state.phase === 'nacht', 'Nacht', 20000);
const leaveAll = rooms => Promise.all(rooms.map(r => r.connection && r.connection.isOpen && r.leave()));

test('Level kommt vom Client, wird begrenzt; ohne Angabe gilt der Spieler als erfahren', async () => {
  const a = quiet(await new Client(URL).create('arena', { name: 'A', level: 0 }));
  const b = quiet(await new Client(URL).joinById(a.roomId, { name: 'B', level: 999 }));
  const c = quiet(await new Client(URL).joinById(a.roomId, { name: 'C', level: 'viel' }));
  const d = quiet(await new Client(URL).joinById(a.roomId, { name: 'D' }));
  await wait();
  const lv = r => serverRoom(a).state.players.get(r.sessionId).level;
  assert.deepStrictEqual([a, b, c, d].map(lv), [0, 9, 9, 9]);
  await leaveAll([a, b, c, d]);
});

test('Erstes Match: Befehle des Neulings zählen nicht, die Nacht wartet nicht auf ihn, der Partner entscheidet', async () => {
  const rooms = await team([0, 5]);
  const room = serverRoom(rooms[0]);
  await toNight(rooms);
  const [newbie, pro] = rooms;
  newbie.send('orders', { target: -1 });
  await wait(100);
  assert.ok(!room.orders[newbie.sessionId], 'Befehle des Neulings ignoriert');
  const t0 = Date.now();
  pro.send('orders', { target: -1, mark: null });
  await until(() => rooms[0].state.phase !== 'nacht', 'Nacht endet, sobald der erfahrene Spieler fertig ist');
  assert.ok(Date.now() - t0 < 1500, 'nicht bis zum Ablauf der Zeit gewartet');
  await leaveAll(rooms);
});

test('Nur Neulinge im Raum: die Nacht ist kurz und der Bot entscheidet', async t => {
  const calls = [], orig = E.mergeOrders;
  E.mergeOrders = (...a) => { calls.push(a); return orig(...a); };
  t.after(() => { E.mergeOrders = orig; });
  const rooms = await team([0, 0]);
  await toNight(rooms);
  const t0 = Date.now();
  await until(() => rooms[0].state.phase !== 'nacht', 'Nacht endet ohne Eingabe');
  assert.ok(Date.now() - t0 < 1500, 'kurze Nacht');
  const d = serverRoom(rooms[0]).state.players.get(rooms[0].sessionId).district;
  const mine = calls.filter(c => c[1] === d);
  assert.ok(mine.length && mine.every(c => c[2].every(x => x.o === null)), 'keine menschlichen Befehle → Bot-Befehle');
  await leaveAll(rooms);
});

test('Verrat erst ab Match 4', async () => {
  assert.strictEqual(LEVEL.verrat, 3);
  const rooms = await team([2, 2]);
  const room = serverRoom(rooms[0]);
  await until(() => rooms[0].state.phase === 'tag', 'Tag', 20000);
  let called = false; const orig = E.betray;
  E.betray = (...a) => { called = true; return orig(...a); };
  rooms[0].send('betray');
  await wait(100);
  E.betray = orig;
  assert.ok(!called, 'Verrat ignoriert');
  assert.ok(room.match);
  await leaveAll(rooms);
});

test('Klassisch erst ab Match 4; Levels kommen beim Beitritt an', async () => {
  const got = [];
  const a = quiet(await new Client(URL).create('arena', { name: 'A', mode: 'classic', level: 2 }));
  a.onMessage('levels', l => got.push(l));
  await wait();
  assert.strictEqual(a.state.mode, 'quick', 'Neuling kann nicht Klassisch erstellen');
  a.send('mode', 'classic'); await wait();
  assert.strictEqual(serverRoom(a).state.mode, 'quick');
  const b = quiet(await new Client(URL).create('arena', { name: 'B', mode: 'classic', level: LEVEL.klassisch }));
  await wait();
  assert.strictEqual(serverRoom(b).state.mode, 'classic');
  await leaveAll([a, b]);
});

test('Erstes Match: Empfehlung im Angebot ist die Bot-Wahl aus dem eigenen Angebot', async () => {
  const rooms = await team([0, 5]);
  const room = serverRoom(rooms[0]), d = room.state.players.get(rooms[0].sessionId).district;
  const sg = room.suggest[d], offer = room.match.offers[d];
  assert.strictEqual(sg.length, 2);
  assert.ok(sg.every(id => offer.includes(id)) && sg[0] !== sg[1], 'zwei verschiedene Karten aus dem Angebot');
  await leaveAll(rooms);
});


test('Bündnis ab Match 3 für den ganzen Raum: kennt es einer nicht, zählt kein Angebot', async () => {
  assert.strictEqual(LEVEL.buendnis, 2);
  for (const [levels, kept] of [[[1, 2], false], [[2, 2], true]]) {
    const rooms = await team(levels), room = serverRoom(rooms[0]);
    await toNight(rooms);
    const d = room.state.players.get(rooms[0].sessionId).district;
    const other = E.aliveDistricts(room.match).map(x => x.d).find(x => x !== d);
    rooms[1].send('orders', { target: -1, allyOffer: other });
    await until(() => room.orders[rooms[1].sessionId], 'Befehle angekommen');
    assert.strictEqual(room.orders[rooms[1].sessionId].allyOffer, kept ? other : null, `Levels ${levels}`);
    await leaveAll(rooms);
  }
});

test('Training erst ab Match 4', async () => {
  assert.strictEqual(LEVEL.training, 3);
  const rooms = await team([2, 3]);
  const room = serverRoom(rooms[0]);
  for (const r of rooms) {
    const p = room.state.players.get(r.sessionId);
    r.send('pick', { card: room.match.offers[p.district][p.fig], train: true });
  }
  await until(() => room.state.phase !== 'auswahl', 'Auswahl endet, weil beide gewählt haben');
  const p = room.state.players.get(rooms[0].sessionId);
  assert.deepStrictEqual(room.train[p.district], [false, false], 'Training gilt für den ganzen Raum: Stufe 2 → noch keins');
  await leaveAll(rooms);
});

test('Rückzug ab Match 2 Tag 1, Spezial ab Tag 2, Haltungen ab Match 3; im Raum zählt der Neueste', async t => {
  assert.deepStrictEqual([LEVEL.rueckzug, LEVEL_DAY.rueckzug, LEVEL.spezial, LEVEL_DAY.spezial, LEVEL.haltung], [1, 1, 1, 2, 2]);
  const cmds = [], stances = [], oc = E.command, os = E.setStance;
  E.command = (...a) => { cmds.push(a[4]); return oc(...a); };
  E.setStance = (...a) => { stances.push(a); return os(...a); };
  t.after(() => { E.command = oc; E.setStance = os; });
  let rooms = await team([0, 5]);
  await until(() => rooms[0].state.phase === 'tag', 'Kampf', 20000);
  for (const r of rooms) { r.send('cmd', { fig: 0, k: 'retreat' }); r.send('stance', { fig: 0, s: 'cover' }); }
  await wait(100);
  assert.strictEqual(cmds.length + stances.length, 0, 'Neuling im Raum: für niemanden Taktik oder Haltung');
  await leaveAll(rooms);
  rooms = await team([1, 5]);
  await until(() => rooms[0].state.phase === 'tag', 'Kampf', 20000);
  rooms[1].send('cmd', { fig: 0, k: 'special' }); rooms[1].send('cmd', { fig: 0, k: 'retreat' }); rooms[1].send('stance', { fig: 0, s: 'cover' });
  await wait(100);
  assert.deepStrictEqual(cmds, ['retreat'], 'Match 2, Tag 1: nur Rückzug');
  assert.strictEqual(stances.length, 0, 'Haltung noch nicht');
  await leaveAll(rooms);
});

test('Match 2, Nacht 1: selbst heilen, Aktion und Mentor wählt noch der Betreuer', async () => {
  const rooms = await team([1, 1]), room = serverRoom(rooms[0]);
  await toNight(rooms);
  const p = room.state.players.get(rooms[0].sessionId);
  rooms[0].send('orders', { target: p.fig, act: { [p.fig]: 'rest' }, mentor: true });
  await until(() => room.orders[rooms[0].sessionId], 'Befehle angekommen');
  const o = room.orders[rooms[0].sessionId];
  assert.strictEqual(o.target, p.fig, 'Heilziel zählt');
  assert.deepStrictEqual(o.act, {}, 'Aktion wählt der Betreuer');
  assert.strictEqual(o.mentor, false, 'Mentor noch nicht');
  await leaveAll(rooms);
});

test('Erster Einkauf: der Betreuer kauft gleich zu Beginn, nur für die Figur des Neulings', async () => {
  const rooms = await team([0, 5]), room = serverRoom(rooms[0]);
  await until(() => room.state.phase === 'vorbereitung', 'Vorbereitung');
  const p = room.state.players.get(rooms[0].sessionId), q = room.state.players.get(rooms[1].sessionId);
  const buys = room.guidedBuys[p.district] || {};
  assert.ok(!(q.fig in buys), 'für den erfahrenen Partner kauft niemand');
  const x = room.match.districts.find(y => y.d === p.district);
  for (const i of Object.keys(buys)) assert.strictEqual(x.figs[i].boughtDay, 1, 'gekauft, bevor der Tag beginnt');
  await leaveAll(rooms);
});

test('Bots nutzen nur, was der Raum kennt (m.feat)', async () => {
  let rooms = await team([0, 5]);
  await until(() => rooms[0].state.phase === 'tag', 'Kampf', 20000);
  assert.ok(Object.values(serverRoom(rooms[0]).match.feat).every(v => v === false), 'erstes Match: nichts');
  await leaveAll(rooms);
  rooms = await team([3, 5]);
  await until(() => rooms[0].state.phase === 'tag', 'Kampf', 20000);
  assert.ok(Object.values(serverRoom(rooms[0]).match.feat).every(v => v === true), 'ab Match 4: alles');
  await leaveAll(rooms);
});

// Allein-Spielen (Jason, 30.12.): Hinweis-Fenster halten Uhr und Kampf an, erste Runde ohne Zeitdruck
async function solo(level) {
  const r = quiet(await new Client(URL).create('arena', { name: 'S', level }));
  await wait(); r.send('start');
  await until(() => r.state.phase === 'auswahl', 'Auswahl');
  return r;
}

test('Allein, erstes Match: erste Runde ohne Zeitdruck, „Weiter“ statt Uhr', async () => {
  const r = await solo(0), room = serverRoom(r);
  assert.ok(room.state.paused > 0 && room.state.deadline === 0, 'Uhr steht in der Auswahl');
  await wait(TIMING.auswahl + 300);
  assert.strictEqual(room.state.phase, 'auswahl', 'Zeit abgelaufen, aber Auswahl bleibt');
  const d = room.state.players.get(r.sessionId).district;
  r.send('pick', { cards: room.match.offers[d].slice(0, 2), train: [false, false] });
  await until(() => room.state.phase === 'vorbereitung', 'Vorbereitung nach „Bereit“');
  assert.ok(room.state.paused > 0 && room.state.deadline === 0, 'Uhr steht im ersten Einkauf');
  r.send('next');
  await until(() => room.state.phase !== 'vorbereitung', '„Weiter“ beendet den Einkauf');
  await until(() => room.state.phase === 'bilanz', 'Punkte', 20000);
  await wait(TIMING.bilanz + 200);
  assert.strictEqual(room.state.phase, 'bilanz', 'Punkte warten auf „Weiter“');
  r.send('next');
  await until(() => room.state.phase === 'nacht', 'Nacht');
  assert.ok(room.state.deadline > 0, 'ab der ersten Nacht läuft die Uhr');
  await r.leave();
});

test('Allein: offenes Hinweis-Fenster hält Uhr und Kampf an', async () => {
  const r = await solo(5), room = serverRoom(r);
  r.send('hold', { on: true, phase: 'auswahl', day: 0 });
  await until(() => room.state.deadline === 0 && room.state.paused > 0, 'Uhr angehalten');
  await wait(TIMING.auswahl + 300);
  assert.strictEqual(room.state.phase, 'auswahl', 'Auswahl wartet auf „Verstanden“');
  r.send('hold', { on: false, phase: 'auswahl', day: 0 });
  await until(() => room.state.deadline > 0, 'Uhr läuft wieder');
  await until(() => room.state.phase === 'tag', 'Kampf', 20000);
  r.send('hold', { on: true, phase: 'tag', day: 1 });
  await wait(150);
  const t0 = room.battle.t;
  await wait(400);
  assert.strictEqual(room.battle.t, t0, 'Kampf steht still');
  r.send('hold', { on: false, phase: 'tag', day: 1 });
  await until(() => room.battle.t > t0, 'Kampf läuft weiter');
  await r.leave();
});

test('Mit Freunden hält ein Hinweis-Fenster nichts an', async () => {
  const rooms = await team([0, 5]), room = serverRoom(rooms[0]);
  rooms[0].send('hold', { on: true, phase: 'auswahl', day: 0 });
  await wait(150);
  assert.ok(room.state.deadline > 0 && room.state.paused === 0, 'Uhr läuft weiter');
  await leaveAll(rooms);
});
