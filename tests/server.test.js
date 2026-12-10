// Tests für den Mehrspieler-Raum (Schritt 1.5). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { createServer } = require('../server/index.js');
const { assignSeats, cleanName } = require('../server/arena-room.js');
const E = require('../engine/arena-engine.js');

const PORT = 2601, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
const client = () => new Client(URL);
const names = room => [...room.state.players.values()].map(p => p.name).sort();
let server;

test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });

// Raum mit n Spielern: erster erstellt, die anderen treten mit dem Code bei
async function roomWith(n, opt = {}) {
  const host = await client().create('arena', { name: 'Spieler1', ...opt });
  const rooms = [host];
  for (let i = 2; i <= n; i++) rooms.push(await client().joinById(host.roomId, { name: 'Spieler' + i }));
  rooms.forEach(r => { r.onMessage('started', () => {}); r.onMessage('levels', () => {}); r.onMessage('time', () => {}); });
  await wait();
  return rooms;
}
const leaveAll = rooms => Promise.all(rooms.map(r => r.connection.isOpen && r.leave()));

test('Raum-Code ist 4-stellig und Raum startet in der Lobby', async () => {
  const [host] = await roomWith(1);
  assert.match(host.roomId, /^\d{4}$/);
  assert.strictEqual(host.state.code, host.roomId);
  assert.strictEqual(host.state.phase, 'lobby');
  assert.strictEqual(host.state.mode, 'quick');
  await leaveAll([host]);
});

test('4 Spieler treten bei, Host startet, jeder bekommt einen eigenen Distrikt', async () => {
  const rooms = await roomWith(4);
  assert.deepStrictEqual(names(rooms[3]), ['Spieler1', 'Spieler2', 'Spieler3', 'Spieler4']);
  const hosts = [...rooms[0].state.players.values()].filter(p => p.host).map(p => p.name);
  assert.deepStrictEqual(hosts, ['Spieler1']);
  rooms[0].send('start');
  await wait(300);
  for (const r of rooms) assert.strictEqual(r.state.phase, 'auswahl');
  const ps = [...rooms[1].state.players.values()];
  assert.deepStrictEqual(ps.map(p => p.district).sort(), ['erz', 'fun', 'gru', 'sal']);
  assert.ok(ps.every(p => p.fig === 0));
  await leaveAll(rooms);
});

test('8 Spieler: 2 pro Distrikt, Raum ist dann voll', async () => {
  const rooms = await roomWith(8);
  await assert.rejects(client().joinById(rooms[0].roomId, { name: 'Neunter' }));
  rooms[0].send('start');
  await wait(300);
  const ps = [...rooms[0].state.players.values()];
  for (const d of E.D) assert.deepStrictEqual(ps.filter(p => p.district === d).map(p => p.fig).sort(), [0, 1], d);
  await leaveAll(rooms);
});

test('nur der Host kann starten und den Modus wechseln', async () => {
  const rooms = await roomWith(2);
  rooms[1].send('start'); rooms[1].send('mode', 'classic');
  await wait();
  assert.strictEqual(rooms[0].state.phase, 'lobby');
  assert.strictEqual(rooms[0].state.mode, 'quick');
  rooms[0].send('mode', 'unsinn'); await wait();
  assert.strictEqual(rooms[0].state.mode, 'quick');
  rooms[0].send('mode', 'classic'); await wait();
  assert.strictEqual(rooms[1].state.mode, 'classic');
  await leaveAll(rooms);
});

test('ungültiger oder doppelter Name wird abgelehnt', async () => {
  const [host] = await roomWith(1);
  await assert.rejects(client().joinById(host.roomId, { name: '' }));
  await assert.rejects(client().joinById(host.roomId, { name: 'x'.repeat(17) }));
  await assert.rejects(client().joinById(host.roomId, { name: 'spieler1' }));
  await assert.rejects(client().joinById('0000', { name: 'Gast' }), 'falscher Code');
  await leaveAll([host]);
});

test('verlässt der Host die Lobby, wird der nächste Spieler Host', async () => {
  const rooms = await roomWith(3);
  await rooms[0].leave(); await wait();
  const ps = [...rooms[1].state.players.values()];
  assert.strictEqual(ps.length, 2);
  assert.strictEqual(ps.filter(p => p.host).length, 1);
  await leaveAll(rooms.slice(1));
});

test('nach dem Start kann niemand mehr beitreten', async () => {
  const rooms = await roomWith(2);
  rooms[0].send('start'); await wait(300);
  await assert.rejects(client().joinById(rooms[0].roomId, { name: 'Spät' }));
  await leaveAll(rooms);
});

test('assignSeats: ohne Partnerwahl erst ein Distrikt pro Spieler, kein Platz doppelt', () => {
  for (let n = 1; n <= 8; n++) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i), s = Object.values(assignSeats(ids, {}, E.makeRng(n)));
    assert.strictEqual(new Set(s.map(x => x.district + x.fig)).size, n, 'kein Platz doppelt');
    assert.strictEqual(new Set(s.map(x => x.district)).size, Math.min(n, 4));
  }
});

test('assignSeats: gegenseitige Partner teilen sich einen Distrikt, einseitige Wahl zählt nicht', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const ids = ['a', 'b', 'c', 'd', 'e', 'f'];
    const s = assignSeats(ids, { a: 'b', b: 'a', c: 'd', e: 'a' }, E.makeRng(seed));
    assert.strictEqual(s.a.district, s.b.district);
    assert.deepStrictEqual([s.a.fig, s.b.fig].sort(), [0, 1]);
    assert.strictEqual(new Set(Object.values(s).map(x => x.district + x.fig)).size, 6, 'kein Platz doppelt');
    for (const d of E.D) assert.ok(Object.values(s).filter(x => x.district === d).length <= 2);
    assert.notStrictEqual(s.e.district, s.a.district, 'e wollte a, a hat b gewählt');
  }
});

test('assignSeats: 4 Teams belegen alle 8 Plätze', () => {
  const ids = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const s = assignSeats(ids, { a: 'b', b: 'a', c: 'd', d: 'c', e: 'f', f: 'e', g: 'h', h: 'g' }, E.makeRng(9));
  for (const [x, y] of [['a', 'b'], ['c', 'd'], ['e', 'f'], ['g', 'h']]) assert.strictEqual(s[x].district, s[y].district);
  assert.strictEqual(new Set(Object.values(s).map(x => x.district)).size, 4);
});

test('Partnerwahl im Raum: gegenseitig gewählt → gleicher Distrikt', async () => {
  const rooms = await roomWith(4);
  const ids = rooms.map(r => r.sessionId);
  rooms[0].send('partner', ids[2]); rooms[2].send('partner', ids[0]);
  rooms[1].send('partner', ids[1]); rooms[3].send('partner', 'gibtsnicht'); // ungültig: sich selbst, unbekannt
  await wait();
  const pl = id => rooms[0].state.players.get(id);
  assert.strictEqual(pl(ids[0]).partner, ids[2]);
  assert.strictEqual(pl(ids[1]).partner, '');
  assert.strictEqual(pl(ids[3]).partner, '');
  rooms[0].send('start'); await wait(300);
  assert.strictEqual(pl(ids[0]).district, pl(ids[2]).district);
  assert.notStrictEqual(pl(ids[1]).district, pl(ids[0]).district);
  await leaveAll(rooms);
});

test('verlässt der Wunschpartner die Lobby, wird die Wahl gelöscht', async () => {
  const rooms = await roomWith(3);
  rooms[0].send('partner', rooms[1].sessionId); await wait();
  await rooms[1].leave(); await wait();
  assert.strictEqual(rooms[0].state.players.get(rooms[0].sessionId).partner, '');
  await leaveAll([rooms[0], rooms[2]]);
});

test('cleanName', () => {
  assert.strictEqual(cleanName('  Anna   Lena '), 'Anna Lena');
  assert.strictEqual(cleanName('   '), null);
  assert.strictEqual(cleanName(42), null);
});
