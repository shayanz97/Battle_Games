// Verbindungsabbruch und Wiedereinstieg (Schritt 2.3). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { matchMaker } = require('@colyseus/core');
const { createServer } = require('../server/index.js');
const { TIMING } = require('../server/arena-room.js');

// Lange Auswahl/Nacht, damit Tests in Ruhe handeln können; Kampf im Zeitraffer
Object.assign(TIMING, { auswahl: 3000, bilanz: 5, nacht: 3000, vorbereitung: 40, morgen: 5, tick: 50, steps: 8 });
const PORT = 2603, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
let server;

test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });

function listen(r) {
  r.log = { boards: [], offers: 0, days: 0, result: null };
  r.onMessage('started', () => {}); r.onMessage('levels', () => {}); r.onMessage('time', () => {});
  r.onMessage('board', o => r.log.boards.push(o));
  r.onMessage('offers', () => { r.log.offers++; });
  r.onMessage('day', () => { r.log.days++; });
  r.onMessage('snap', () => {});
  r.onMessage('result', o => { r.log.result = o; });
  r.onMessage('rejected', () => {});
  r.onMessage('partnerOrders', () => {});
  r.onMessage('partnerPick', o => { r.log.partnerPick = o; });
  r.onMessage('allyOffer', () => {});
  return r;
}
async function roomWith(n) {
  const rooms = [listen(await new Client(URL).create('arena', { name: 'S1', mode: 'classic' }))];
  for (let i = 2; i <= n; i++) rooms.push(listen(await new Client(URL).joinById(rooms[0].roomId, { name: 'S' + i })));
  await wait();
  return rooms;
}
async function until(fn, what, ms = 15000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('Zeit abgelaufen: ' + what); await wait(10); }
}
const serverRoom = r => matchMaker.getLocalRoomById(r.roomId);
const player = (room, name) => [...room.state.players.entries()].find(([, p]) => p.name === name);
const leaveAll = rooms => Promise.all(rooms.map(r => r.connection && r.connection.isOpen && r.leave()));
// Auswahl überspringen: alle verbundenen Spieler wählen ihre erste freie Karte
async function pickAll(rooms) {
  await until(() => rooms[0].state.phase === 'auswahl', 'Auswahl');
  await wait(50);
  for (const r of rooms) if (r.connection.isOpen) {
    const me = r.state.players.get(r.sessionId);
    r.send('pick', { card: serverRoom(rooms[0]).match.offers[me.district][me.fig] });
  }
}

test('Pflichttest: Spieler trennt mitten im Tag, Bot übernimmt, Rückkehr in der Nacht mit Wiederverbindungs-Schlüssel', async () => {
  const rooms = await roomWith(2);
  rooms[1].reconnection.enabled = false; // automatische Rückkehr aus, damit der Test den Zeitpunkt bestimmt
  rooms[0].send('start');
  await pickAll(rooms);
  await until(() => rooms[0].state.phase === 'tag', 'Tag');
  const room = serverRoom(rooms[0]), token = rooms[1].reconnectionToken, sid = rooms[1].sessionId;
  rooms[1].leave(false); // Abbruch ohne Abmeldung
  await until(() => room.state.players.get(sid).connected === false, 'getrennt');
  await until(() => rooms[0].state.phase === 'nacht', 'Nacht');
  const back = listen(await new Client(URL).reconnect(token));
  assert.strictEqual(back.sessionId, sid, 'gleicher Platz');
  await until(() => room.state.players.get(sid).connected === true, 'wieder verbunden');
  await until(() => back.log.boards.some(b => b.resync), 'Stand nachgeschickt');
  const b = back.log.boards.find(x => x.resync);
  assert.strictEqual(b.phase, 'nacht');
  assert.strictEqual(b.own.d, room.state.players.get(sid).district);
  assert.deepStrictEqual(b.log, room.match.log, 'ganzes Log');
  back.send('orders', { target: -1, mark: null });
  await wait(100);
  assert.ok(room.orders[sid], 'Befehle nach Rückkehr zählen');
  await leaveAll([rooms[0], back]);
});

test('automatische Rückkehr nach kurzem Wackler', async () => {
  const rooms = await roomWith(2);
  rooms[0].send('start');
  await pickAll(rooms);
  await until(() => rooms[0].state.phase === 'tag', 'Tag');
  const room = serverRoom(rooms[0]), sid = rooms[1].sessionId;
  let reconnected = false;
  rooms[1].onReconnect(() => { reconnected = true; });
  rooms[1].reconnection.minUptime = 0; // Standard: erst nach 5 s Verbindung; der Test ist schneller
  rooms[1].leave(false); // Verbindung bricht ab, ohne Abmeldung
  await until(() => reconnected, 'SDK verbindet sich selbst neu');
  await until(() => room.state.players.get(sid).connected === true, 'Server sieht Rückkehr');
  await leaveAll(rooms);
});

test('Wiedereinstieg per Name und Raum-Code übernimmt Platz, Host und Befehle', async () => {
  const rooms = await roomWith(3);
  rooms[0].send('start');
  await pickAll(rooms);
  await until(() => rooms[0].state.phase === 'tag', 'Tag');
  const room = serverRoom(rooms[0]), [oldId, before] = player(room, 'S1');
  const seat = { district: before.district, fig: before.fig };
  await rooms[0].leave(); // Host schließt den Tab
  await until(() => !before.connected, 'getrennt');
  await until(() => rooms[1].state.phase === 'nacht', 'Nacht');
  const again = listen(await new Client(URL).joinById(rooms[1].roomId, { name: 's1' })); // Groß/Klein egal
  const [newId, p] = player(room, 'S1');
  assert.notStrictEqual(newId, oldId);
  assert.ok(!room.state.players.has(oldId), 'alter Eintrag entfernt');
  assert.deepStrictEqual({ district: p.district, fig: p.fig }, seat);
  assert.ok(p.host && p.connected);
  assert.strictEqual(room.seatOf[seat.district][seat.fig], newId);
  await until(() => again.log.boards.some(b => b.resync && b.phase === 'nacht'), 'Stand nachgeschickt');
  again.send('orders', { target: -1 });
  await wait(100);
  assert.ok(room.orders[newId]);
  await leaveAll([again, rooms[1], rooms[2]]);
});

test('Wiedereinstieg in der Auswahl: Angebot kommt neu, Wahl zählt', async () => {
  const rooms = await roomWith(2);
  rooms[0].send('start');
  await until(() => rooms[0].state.phase === 'auswahl', 'Auswahl');
  const room = serverRoom(rooms[0]);
  await rooms[1].leave();
  await wait(100);
  const again = listen(await new Client(URL).joinById(rooms[0].roomId, { name: 'S2' }));
  await until(() => again.log.offers === 1, 'Angebot');
  const me = again.state.players.get(again.sessionId);
  const card = room.match.offers[me.district][3];
  again.send('pick', { card });
  rooms[0].send('pick', { card: room.match.offers[room.state.players.get(rooms[0].sessionId).district][0] });
  await until(() => rooms[0].state.phase !== 'auswahl', 'Auswahl endet, weil alle gewählt haben');
  assert.strictEqual(room.match.districts.find(x => x.d === me.district).figs[me.fig].id, card);
  await leaveAll([rooms[0], again]);
});

test('im Match abgelehnt: fremder Name und Name eines noch verbundenen Spielers', async () => {
  const rooms = await roomWith(2);
  rooms[0].send('start');
  await until(() => rooms[0].state.phase === 'auswahl', 'Auswahl');
  await assert.rejects(new Client(URL).joinById(rooms[0].roomId, { name: 'Fremd' }), /err\.running/);
  await assert.rejects(new Client(URL).joinById(rooms[0].roomId, { name: 'S2' }), /err\.stillConnected/);
  await leaveAll(rooms);
});

test('zwei von vier Spielern gehen für immer: Bots spielen das Match zu Ende', async t => {
  Object.assign(TIMING, { auswahl: 40, nacht: 40 });
  t.after(() => Object.assign(TIMING, { auswahl: 3000, nacht: 3000 }));
  const rooms = await roomWith(4);
  rooms[0].send('start');
  await until(() => rooms[0].state.phase === 'tag', 'Tag');
  await rooms[2].leave(); await rooms[3].leave();
  await until(() => rooms[0].state.phase === 'ende', 'Ende', 30000);
  const room = serverRoom(rooms[0]);
  assert.ok(room.match.ended && room.match.winner);
  assert.strictEqual([...room.state.players.values()].filter(p => !p.connected).length, 2);
  await leaveAll(rooms.slice(0, 2));
});

test('Seite neu geladen: Rückkehr per Name, obwohl die alte Verbindung noch auf Rückkehr wartet', async () => {
  const rooms = await roomWith(2);
  rooms[1].reconnection.enabled = false;
  rooms[0].send('start');
  await until(() => rooms[0].state.phase === 'auswahl', 'Auswahl');
  const room = serverRoom(rooms[0]), token = rooms[1].reconnectionToken, oldId = rooms[1].sessionId;
  rooms[1].leave(false);
  await until(() => room.state.players.get(oldId).connected === false, 'getrennt');
  assert.ok(room.pending[oldId], 'wartet auf automatische Rückkehr');
  const again = listen(await new Client(URL).joinById(rooms[0].roomId, { name: 'S2' }));
  const [newId, p] = player(room, 'S2');
  assert.strictEqual(newId, again.sessionId);
  assert.ok(p.connected);
  assert.ok(!room.pending[oldId], 'alte Rückkehr abgebrochen');
  await assert.rejects(new Client(URL).reconnect(token), 'alter Schlüssel gilt nicht mehr');
  await wait(100);
  assert.ok(room.state.players.get(newId).connected, 'neuer Platz bleibt verbunden');
  await leaveAll([rooms[0], again]);
});

test('Kartenwahl: Antippen (ready: false) beendet die Auswahl nicht, erst „Bereit“; Server schickt seine Uhrzeit', async () => {
  const times = [];
  const solo = listen(await new Client(URL).create('arena', { name: 'Solo' }));
  solo.onMessage('time', t => times.push(t));
  await wait();
  solo.send('start');
  await until(() => solo.state.phase === 'auswahl', 'Auswahl');
  await wait(50);
  const room = serverRoom(solo), me = solo.state.players.get(solo.sessionId);
  const card = room.match.offers[me.district][me.fig];
  solo.send('pick', { card, ready: false });
  await wait(300);
  assert.strictEqual(room.state.phase, 'auswahl', 'nur angetippt: Auswahl läuft weiter');
  assert.strictEqual(room.picks[me.district][me.fig], card, 'angetippte Karte zählt, falls die Zeit abläuft');
  solo.send('pick', { card });
  await until(() => room.state.phase === 'tag', 'Tag nach „Bereit“', 2000);
  assert.ok(times.length >= 1 && Math.abs(times[0] - Date.now()) < 5000, 'Server-Uhrzeit beim Beitritt');
  await solo.leave();
});

test('Kartenwahl im Team: der Partner sieht die angetippte Karte und ob man bereit ist', async () => {
  const [a, b] = await roomWith(2);
  a.send('partner', b.sessionId); b.send('partner', a.sessionId);
  await wait();
  a.send('start');
  await until(() => a.state.phase === 'auswahl', 'Auswahl');
  await wait(50);
  const room = serverRoom(a), pa = a.state.players.get(a.sessionId), pb = a.state.players.get(b.sessionId);
  assert.strictEqual(pa.district, pb.district, 'gegenseitige Wahl: gleicher Distrikt');
  const card = room.match.offers[pa.district][pa.fig];
  a.send('pick', { card, ready: false });
  await until(() => b.log.partnerPick && b.log.partnerPick.card === card, 'Partner sieht die Karte', 2000);
  assert.strictEqual(b.log.partnerPick.name, 'S1');
  assert.strictEqual(b.state.players.get(a.sessionId).ready, false, 'nur angetippt: nicht bereit');
  a.send('pick', { card });
  await until(() => b.state.players.get(a.sessionId).ready === true, 'Partner sieht „bereit“', 2000);
  assert.strictEqual(a.log.partnerPick, undefined, 'ohne eigene Wahl des Partners keine Meldung');
  await leaveAll([a, b]);
});
