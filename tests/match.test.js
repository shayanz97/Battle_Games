// Ganze Matches über den Server (Schritt 1.6). Phasenzeiten sind hier verkürzt. Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { matchMaker } = require('@colyseus/core');
const { createServer } = require('../server/index.js');
const { TIMING } = require('../server/arena-room.js');
const E = require('../engine/arena-engine.js');

Object.assign(TIMING, { auswahl: 40, bilanz: 5, nacht: 40, morgen: 5, tick: 10, steps: 200 });
const PORT = 2602, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
let server;

test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });

// Raum mit n Spielern; jeder Client sammelt Phasen und Nachrichten
async function roomWith(n, mode) {
  const rooms = [await new Client(URL).create('arena', { name: 'S1', mode })];
  for (let i = 2; i <= n; i++) rooms.push(await new Client(URL).joinById(rooms[0].roomId, { name: 'S' + i }));
  for (const r of rooms) {
    r.log = { phases: [], offers: null, result: null, rejected: 0 };
    r.onStateChange(st => { if (r.log.phases[r.log.phases.length - 1] !== st.phase) r.log.phases.push(st.phase); });
    r.onMessage('started', () => {});
    r.onMessage('offers', o => { r.log.offers = o; });
    r.onMessage('result', o => { r.log.result = o; });
    r.onMessage('rejected', () => { r.log.rejected++; });
  }
  await wait();
  return rooms;
}
async function untilEnd(room, ms = 20000) {
  const t0 = Date.now();
  while (room.state.phase !== 'ende') { if (Date.now() - t0 > ms) throw new Error('Match endet nicht, Phase ' + room.state.phase); await wait(20); }
  await wait(50);
}
const leaveAll = rooms => Promise.all(rooms.map(r => r.connection.isOpen && r.leave()));

for (const mode of ['quick', 'classic']) {
  test(`${mode}: ein Spieler ohne Eingaben – ganzes Match läuft mit Bots durch`, async () => {
    const [r] = await roomWith(1, mode);
    r.send('start');
    await untilEnd(r);
    const room = matchMaker.getLocalRoomById(r.roomId), m = room.match;
    assert.ok(m.ended && m.winner);
    assert.strictEqual(r.state.winner, m.winner.d);
    assert.strictEqual(r.log.result.winner, m.winner.d);
    const ph = room.phaseLog;
    assert.deepStrictEqual(ph.slice(0, 4), ['lobby', 'auswahl', 'tag', 'bilanz']);
    assert.strictEqual(ph[ph.length - 1], 'ende');
    if (m.day > 1 || mode === 'classic') assert.ok(ph.includes('nacht') && ph.includes('morgen'));
    assert.deepStrictEqual(m.districts.map(x => x.place).sort(), [1, 2, 3, 4]);
    await leaveAll([r]);
  });
}

test('4 Spieler mit 2 Teams: Kartenwahl und Nachtbefehle werden übernommen, Match endet', async t => {
  const rooms = await roomWith(4, 'quick');
  const ids = rooms.map(r => r.sessionId);
  rooms[0].send('partner', ids[1]); rooms[1].send('partner', ids[0]);
  rooms[2].send('partner', ids[3]); rooms[3].send('partner', ids[2]);
  await wait();
  Object.assign(TIMING, { auswahl: 5000, nacht: 5000 }); // lange Zeit: Phasen enden nur, weil alle abgeben
  t.after(() => Object.assign(TIMING, { auswahl: 40, nacht: 40 }));
  rooms[0].send('start');
  await wait(200);
  assert.strictEqual(rooms[0].state.phase, 'auswahl');
  const room = matchMaker.getLocalRoomById(rooms[0].roomId);
  // Jeder wählt eine andere Karte als sein Partner; Spieler 2 versucht die Karte des Partners → abgelehnt
  const chosen = {};
  const pickFor = async (i, r) => {
    const me = r.state.players.get(r.sessionId), cards = r.log.offers.cards.map(c => c.id);
    assert.strictEqual(r.log.offers.district, me.district);
    const card = cards[me.fig];
    chosen[me.district + me.fig] = card;
    r.send('pick', { card, train: i === 0 });
    await wait(60);
  };
  for (const i of [0, 1, 2]) await pickFor(i, rooms[i]);
  const p1 = rooms[1].state.players.get(rooms[1].sessionId);
  rooms[1].send('pick', { card: chosen[p1.district + (1 - p1.fig)] }); // Karte von Spieler 1
  await wait(100);
  assert.strictEqual(rooms[0].state.phase, 'auswahl', 'Spieler 4 hat noch nicht gewählt');
  await pickFor(3, rooms[3]);
  await wait(300);
  for (const [k, card] of Object.entries(chosen)) {
    const x = room.match.districts.find(y => y.d === k.slice(0, 3));
    assert.strictEqual(x.figs[+k[3]].id, card, 'gewählte Karte ist im Match');
  }
  // Nachtbefehle: alle schicken den Bot-Vorschlag ihres Distrikts → Nacht endet sofort
  let nights = 0;
  while (rooms[0].state.phase !== 'ende') {
    if (rooms[0].state.phase === 'nacht') {
      const m = room.match, alive = E.aliveDistricts(m);
      for (const r of rooms) {
        const x = m.districts.find(y => y.d === r.state.players.get(r.sessionId).district);
        r.send('orders', alive.includes(x) ? E.botOrders(m, x, alive, true) : {});
      }
      nights++;
      const t0 = Date.now();
      while (rooms[0].state.phase === 'nacht') { assert.ok(Date.now() - t0 < 2000, 'Nacht endet nicht, obwohl alle abgegeben haben'); await wait(10); }
    }
    await wait(10);
  }
  assert.ok(room.match.ended);
  assert.ok(nights >= 1);
  assert.ok(rooms[0].log.rejected === 0 && rooms[1].log.rejected === 1, 'Karte des Partners wird abgelehnt');
  await leaveAll(rooms);
});

test('Eingaben in der falschen Phase werden ignoriert', async () => {
  const [r] = await roomWith(1, 'quick');
  r.send('pick', { card: 'e1' }); r.send('orders', { target: 0 }); r.send('betray');
  await wait();
  assert.strictEqual(r.state.phase, 'lobby');
  r.send('start');
  await untilEnd(r);
  await leaveAll([r]);
});
