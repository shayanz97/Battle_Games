// Einstieg für neue Spieler (Schritt 2.5): erstes Match ohne Nacht-Entscheidungen, Bündnisse erst ab Match 3.
// Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { matchMaker } = require('@colyseus/core');
const E = require('../engine/arena-engine.js');
const { createServer } = require('../server/index.js');
const { TIMING, LEVEL } = require('../server/arena-room.js');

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

test('Bündnis erst ab Match 3: wer es noch nicht kennt, übernimmt die Bündniswahl des Partners', async t => {
  assert.strictEqual(LEVEL.buendnis, 2);
  const calls = [], orig = E.mergeOrders;
  E.mergeOrders = (...a) => { calls.push(a); return orig(...a); };
  t.after(() => { E.mergeOrders = orig; });
  const rooms = await team([1, 2]);
  const room = serverRoom(rooms[0]);
  await toNight(rooms);
  const d = room.state.players.get(rooms[0].sessionId).district;
  const others = E.aliveDistricts(room.match).map(x => x.d).filter(x => x !== d);
  rooms[0].send('orders', { target: -1, allyOffer: others[0] }); // Level 1: sieht Bündnisse noch nicht
  rooms[1].send('orders', { target: -1, allyOffer: others[1] });
  await until(() => rooms[0].state.phase !== 'nacht', 'Nacht endet');
  const parts = calls.find(c => c[1] === d)[2];
  assert.ok(parts.every(x => x.o.allyOffer === others[1]), 'beide bieten dem Wunsch des erfahrenen Partners an');
  await leaveAll(rooms);
});

test('Verrat erst ab Match 3', async () => {
  const rooms = await team([1, 1]);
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

test('Training erst ab Match 2', async () => {
  const rooms = await team([0, 1]);
  const room = serverRoom(rooms[0]);
  for (const r of rooms) {
    const p = room.state.players.get(r.sessionId);
    r.send('pick', { card: room.match.offers[p.district][p.fig], train: true });
  }
  await until(() => room.state.phase !== 'auswahl', 'Auswahl endet, weil beide gewählt haben');
  const p = room.state.players.get(rooms[0].sessionId);
  assert.deepStrictEqual(room.train[p.district], [false, true]);
  await leaveAll(rooms);
});

test('Erstes Match: Empfehlung im Angebot ist die Bot-Wahl aus dem eigenen Angebot', async () => {
  const rooms = await team([0, 5]);
  const room = serverRoom(rooms[0]), d = room.state.players.get(rooms[0].sessionId).district;
  const sg = room.suggest[d], offer = room.match.offers[d];
  assert.strictEqual(sg.length, 2);
  assert.ok(sg.every(id => offer.includes(id)) && sg[0] !== sg[1], 'zwei verschiedene Karten aus dem Angebot');
  await leaveAll(rooms);
});

test('Taktik ab Match 2, Haltungen ab Match 3: frühere Eingaben ignoriert der Server', async t => {
  assert.strictEqual(LEVEL.taktik, 1);
  assert.strictEqual(LEVEL.haltung, 2);
  const cmds = [], stances = [], oc = E.command, os = E.setStance;
  E.command = (...a) => { cmds.push(a); return oc(...a); };
  E.setStance = (...a) => { stances.push(a); return os(...a); };
  t.after(() => { E.command = oc; E.setStance = os; });
  const rooms = await team([0, 1]);
  await until(() => rooms[0].state.phase === 'tag', 'Kampf', 20000);
  const [newbie, second] = rooms;
  newbie.send('cmd', { fig: 0, k: 'retreat' }); newbie.send('stance', { fig: 0, s: 'cover' });
  await wait(100);
  assert.strictEqual(cmds.length + stances.length, 0, 'Neuling: nichts angekommen');
  second.send('cmd', { fig: 0, k: 'special' }); second.send('stance', { fig: 0, s: 'cover' });
  await wait(100);
  assert.strictEqual(cmds.length, 1, 'Match 2: Taktik zählt');
  assert.strictEqual(stances.length, 0, 'Match 2: Haltung noch nicht');
  await leaveAll(rooms);
});
