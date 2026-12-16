// Ganze Matches über den Server (Schritt 1.6). Phasenzeiten sind hier verkürzt. Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const { Client } = require('@colyseus/sdk');
const { matchMaker } = require('@colyseus/core');
const { createServer } = require('../server/index.js');
const { TIMING } = require('../server/arena-room.js');
const E = require('../engine/arena-engine.js');

Object.assign(TIMING, { auswahl: 40, bilanz: 5, nacht: 40, vorbereitung: 40, morgen: 5, tick: 10, steps: 200 });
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
    r.log = { phases: [], offers: null, result: null, rejected: 0, boards: [], days: [], snaps: [], partner: [], ally: [] };
    r.onStateChange(st => { if (r.log.phases[r.log.phases.length - 1] !== st.phase) r.log.phases.push(st.phase); });
    r.onMessage('started', () => {}); r.onMessage('levels', () => {}); r.onMessage('time', () => {});
    r.onMessage('offers', o => { r.log.offers = o; });
    r.onMessage('result', o => { r.log.result = o; });
    r.onMessage('rejected', () => { r.log.rejected++; });
    r.onMessage('board', o => { r.log.boards.push(o); });
    r.onMessage('day', o => { r.log.days.push(o); r.log.snaps.push([]); });
    r.onMessage('snap', o => { r.log.snaps[r.log.snaps.length - 1].push(o); });
    r.onMessage('partnerOrders', o => { r.log.partner.push(o); });
    r.onMessage('allyOffer', o => { r.log.ally.push(o); });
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
    assert.deepStrictEqual(ph.slice(0, 5), ['lobby', 'auswahl', 'vorbereitung', 'tag', 'bilanz']);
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

// Pflichttest (Schritt 3.3): volles Haus, 4 Teams à 2 Spieler, in beiden Modi
for (const mode of ['quick', 'classic']) {
  test(`${mode}: 8 Spieler in 4 Teams spielen ein ganzes Match, jede Phase endet, weil alle abgeben`, async t => {
    const rooms = await roomWith(8, mode);
    const ids = rooms.map(r => r.sessionId);
    for (let i = 0; i < 8; i += 2) { rooms[i].send('partner', ids[i + 1]); rooms[i + 1].send('partner', ids[i]); }
    await wait();
    Object.assign(TIMING, { auswahl: 5000, nacht: 5000 }); // lange Zeit: Phasen enden nur, weil alle abgeben
    t.after(() => Object.assign(TIMING, { auswahl: 40, nacht: 40 }));
    rooms[0].send('start');
    const room = matchMaker.getLocalRoomById(rooms[0].roomId);
    while (!rooms.every(r => r.log.offers)) await wait(10);
    // Sitzplätze: 4 Distrikte × 2 Figuren, jedes Team gemeinsam in einem Distrikt
    const seat = r => { const p = room.state.players.get(r.sessionId); return p.district + p.fig; };
    assert.strictEqual(new Set(rooms.map(seat)).size, 8, 'jeder Platz genau einmal');
    for (let i = 0; i < 8; i += 2) assert.strictEqual(seat(rooms[i]).slice(0, 3), seat(rooms[i + 1]).slice(0, 3), 'Team im selben Distrikt');
    assert.ok(room.match.districts.every(x => x.isHuman), 'alle Distrikte menschlich');
    // Kartenwahl: jeder nimmt die Karte an seiner Figur-Nummer (Partner also nie dieselbe)
    const chosen = {};
    for (const r of rooms) {
      const p = room.state.players.get(r.sessionId), card = r.log.offers.cards[p.fig].id;
      chosen[p.district + p.fig] = card;
      r.send('pick', { card });
    }
    // Phase immer am Server ablesen: Angebote kommen sofort, der Phasenwechsel beim Client erst mit dem nächsten Patch
    const t0 = Date.now();
    while (room.state.phase === 'auswahl') { assert.ok(Date.now() - t0 < 2000, 'Auswahl endet nicht, obwohl alle gewählt haben'); await wait(10); }
    for (const [k, card] of Object.entries(chosen)) assert.strictEqual(room.match.districts.find(y => y.d === k.slice(0, 3)).figs[+k[3]].id, card);
    // Nächte: alle Spieler lebender Distrikte schicken den Vorschlag → Partner sind sich einig, Nacht endet sofort
    let nights = 0;
    const tEnd = Date.now();
    while (room.state.phase !== 'ende') {
      assert.ok(Date.now() - tEnd < 60000, 'Match endet nicht, Phase ' + room.state.phase);
      if (room.state.phase === 'nacht') {
        const m = room.match, alive = E.aliveDistricts(m);
        for (const r of rooms) {
          const x = m.districts.find(y => y.d === room.state.players.get(r.sessionId).district);
          if (alive.includes(x)) r.send('orders', E.botOrders(m, x, alive, true));
        }
        nights++;
        const tn = Date.now();
        while (room.state.phase === 'nacht') { assert.ok(Date.now() - tn < 2000, 'Nacht endet nicht, obwohl alle abgegeben haben'); await wait(10); }
      }
      await wait(10);
    }
    await wait(100);
    const m = room.match;
    assert.ok(m.ended && m.winner);
    assert.deepStrictEqual(m.districts.map(x => x.place).sort(), [1, 2, 3, 4]);
    assert.ok(nights >= 1 || m.day === 1);
    for (const r of rooms) {
      assert.strictEqual(r.log.result && r.log.result.winner, m.winner.d, 'jeder Client kennt den Sieger');
      assert.strictEqual(r.log.rejected, 0, 'keine Eingabe abgelehnt');
      assert.strictEqual(r.log.days.length, m.day, 'jeder Client hat jeden Kampftag bekommen');
      assert.ok(r.log.snaps.every(day => day.length > 0), 'Snapshots an jedem Tag');
      assert.strictEqual(r.log.boards[r.log.boards.length - 1].phase, 'ende');
    }
    assert.ok(room.state.players.size === 8 && [...room.state.players.values()].every(p => p.connected), 'alle 8 bis zum Ende verbunden');
    await leaveAll(rooms);
  });
}

test('Eingaben in der falschen Phase werden ignoriert', async () => {
  const [r] = await roomWith(1, 'quick');
  r.send('pick', { card: 'e1' }); r.send('orders', { target: 0 }); r.send('betray');
  await wait();
  assert.strictEqual(r.state.phase, 'lobby');
  r.send('start');
  await untilEnd(r);
  await leaveAll([r]);
});

test('Snapshots: kompakt, eine Zeile je Figur, nie das Engine-Objekt', async () => {
  const [r] = await roomWith(1, 'quick');
  r.send('start');
  await untilEnd(r);
  const m = matchMaker.getLocalRoomById(r.roomId).match;
  assert.strictEqual(r.log.days.length, m.day, 'ein day je Kampftag');
  for (const [i, day] of r.log.days.entries()) {
    const snaps = r.log.snaps[i];
    assert.ok(snaps.length > 0, 'Tag ' + day.day + ' hat Snapshots');
    assert.ok(day.figs.every(f => /^(erz|gru|sal|fun)[01]$/.test(f.k) && f.maxHp > 0));
    for (const sn of snaps) {
      assert.strictEqual(sn.f.length, day.figs.length);
      assert.ok(sn.f.every(row => row.length === 5 && row.every(Number.isFinite)));
      assert.ok(JSON.stringify(sn).length < 4000, 'Snapshot klein: ' + JSON.stringify(sn).length + ' Zeichen');
    }
    const last = snaps[snaps.length - 1];
    assert.ok(last.t > 0 && last.r > 0);
  }
  assert.ok(r.log.snaps.flat().some(sn => sn.fx.length > 0), 'Treffer-Effekte kommen an');
  const all = JSON.stringify([r.log.days, r.log.snaps, r.log.boards]);
  for (const k of ['"rng"', '"holder"', '"prep"', '"stats"']) assert.ok(!all.includes(k), 'kein internes Feld ' + k);
  await leaveAll([r]);
});

test('board: bei jedem Phasenwechsel, privater Teil nur für den eigenen Distrikt, Log vollständig', async () => {
  const [r] = await roomWith(1, 'classic');
  r.send('start');
  await untilEnd(r);
  const room = matchMaker.getLocalRoomById(r.roomId), m = room.match, me = r.state.players.get(r.sessionId);
  assert.deepStrictEqual(r.log.boards.map(b => b.phase), room.phaseLog.slice(1));
  for (const b of r.log.boards) {
    assert.strictEqual(b.own.d, me.district);
    assert.strictEqual(b.districts.length, 4);
    assert.ok(b.districts.every(x => !('gunst' in x) && !('mentor' in x)), 'Gunst/Mentor anderer Distrikte bleiben privat');
  }
  const night = r.log.boards.find(b => b.phase === 'nacht' && b.own.suggest);
  assert.ok(night && night.own.capPct >= 0, 'Nacht-Vorschlag und Heilgrenze');
  assert.ok(r.log.boards.some(b => b.phase === 'bilanz' && b.dayResult));
  assert.ok(r.log.boards.some(b => b.phase === 'morgen' && Array.isArray(b.fallen)));
  assert.deepStrictEqual(r.log.boards.flatMap(b => b.log), m.log, 'alle Log-Zeilen kommen genau einmal an');
  const end = r.log.boards[r.log.boards.length - 1];
  assert.strictEqual(end.winner, m.winner.d);
  await leaveAll([r]);
});

test('Nacht live: Partner sieht die Wahl, angefragter Distrikt sieht das Bündnis-Angebot', async t => {
  const rooms = await roomWith(4, 'classic');
  const ids = rooms.map(r => r.sessionId);
  rooms[0].send('partner', ids[1]); rooms[1].send('partner', ids[0]);
  rooms[2].send('partner', ids[3]); rooms[3].send('partner', ids[2]);
  await wait();
  Object.assign(TIMING, { nacht: 3000 });
  t.after(() => Object.assign(TIMING, { nacht: 40 }));
  rooms[0].send('start');
  const t0 = Date.now();
  while (rooms[0].state.phase !== 'nacht') { assert.ok(Date.now() - t0 < 10000, 'keine Nacht'); await wait(10); }
  const other = rooms[2].state.players.get(ids[2]).district;
  const fig0 = rooms[0].state.players.get(ids[0]).fig;
  rooms[0].send('orders', { target: 1, mark: other, allyOffer: other, act: { [fig0]: 'rest' } });
  await wait(200);
  assert.deepStrictEqual(rooms[1].log.partner[0], { name: 'S1', target: 1, mark: other, allyOffer: other, allyAccept: null, giftAlly: 0, planBetray: false, act: 'rest' });
  assert.strictEqual(rooms[0].log.partner.length, 0);
  for (const i of [2, 3]) assert.deepStrictEqual(rooms[i].log.ally[0], { from: rooms[0].state.players.get(ids[0]).district, name: 'S1' });
  assert.strictEqual(rooms[1].log.ally.length, 0);
  await leaveAll(rooms);
});

// ---------- Schritt 2.2: Eingaben prüfen ----------
const JUNK = [undefined, null, 0, -1, 1.5, 99, '', 'x', 'erz', true, [], [1, 2], {}, { card: 'e1' }, { k: 'weapon', i: 0 },
  { target: 'a', act: 'x', buy: 'abc', rush: 5 }, { target: 1, act: { 0: 'rest', 1: 'rest' }, buy: [null, { k: 'heal' }], mark: {}, allyOffer: 7 }];
const TYPES = ['pick', 'orders', 'betray', 'partner', 'mode', 'start'];

test('Stresstest: 4 Spieler schicken ein ganzes Match lang Müll, das Match endet trotzdem sauber', async t => {
  const errors = [], origError = console.error;
  console.error = (...a) => { errors.push(a.join(' ')); };
  Object.assign(TIMING, { auswahl: 400, nacht: 600 }); // lang genug, dass Müll in jeder Auswahl und Nacht ankommt
  t.after(() => { console.error = origError; Object.assign(TIMING, { auswahl: 40, nacht: 40 }); });
  const rooms = await roomWith(4, 'classic');
  rooms[0].send('start');
  let n = 0;
  const rng = E.makeRng(123);
  const spam = setInterval(() => {
    for (const r of rooms) if (r.connection.isOpen) { r.send(rng.pick(TYPES), rng.pick(JUNK)); n++; }
  }, 100); // 10 Nachrichten pro Sekunde je Client, unter dem Limit
  // Zusätzlich gezielt: in jeder Nacht ist die letzte Eingabe jedes Spielers ein anderer Müll-Befehl
  let k = 0, nights = 0, last = '';
  const aimed = setInterval(() => {
    const ph = rooms[0].state.phase;
    if (ph === 'nacht' && last !== 'nacht') {
      nights++;
      setTimeout(() => { for (const r of rooms) if (r.connection.isOpen) r.send('orders', JUNK[k++ % JUNK.length]); }, 150);
    }
    last = ph;
  }, 20);
  try { await untilEnd(rooms[0], 60000); } finally { clearInterval(spam); clearInterval(aimed); }
  assert.ok(k >= JUNK.length, `jeder Müll-Wert mindestens einmal als Nachtbefehl (${k} gesendet, ${nights} Nächte)`);
  const m = matchMaker.getLocalRoomById(rooms[0].roomId).match;
  assert.ok(m.ended && m.winner, 'Match hat einen Sieger');
  assert.ok(n > 50, `${n} Müll-Nachrichten geschickt`);
  assert.deepStrictEqual(errors, [], 'keine Fehler im Server');
  assert.ok(rooms.every(r => r.connection.isOpen), 'niemand wurde wegen Müll getrennt');
  await leaveAll(rooms);
});

test('Nachrichtenflut: wer mehr als 20 Nachrichten pro Sekunde schickt, wird getrennt', async () => {
  const rooms = await roomWith(2, 'quick');
  let left = false;
  rooms[1].onLeave(() => { left = true; });
  for (let i = 0; i < 60; i++) rooms[1].send('partner', '');
  await wait(400);
  assert.ok(left, 'Flut-Client getrennt');
  assert.ok(rooms[0].connection.isOpen, 'die anderen bleiben');
  await leaveAll(rooms);
});

test('unbekannter Nachrichtentyp: Client wird getrennt', async () => {
  const rooms = await roomWith(2, 'quick');
  let left = false;
  rooms[1].onLeave(() => { left = true; });
  rooms[1].send('cheat', { gunst: 999 });
  await wait(300);
  assert.ok(left);
  assert.ok(rooms[0].connection.isOpen);
  await leaveAll(rooms);
});

test('Vorbereitung: beide Partner kaufen ein Wurfmesser, Gunst reicht nur für eins', async t => {
  const rooms = await roomWith(2, 'classic');
  const ids = rooms.map(r => r.sessionId);
  rooms[0].send('partner', ids[1]); rooms[1].send('partner', ids[0]);
  await wait();
  Object.assign(TIMING, { vorbereitung: 5000 });
  t.after(() => Object.assign(TIMING, { vorbereitung: 40 }));
  rooms[0].send('start');
  const t0 = Date.now();
  while (rooms[0].state.phase !== 'vorbereitung') { assert.ok(Date.now() - t0 < 10000, 'keine Vorbereitung'); await wait(10); }
  const room = matchMaker.getLocalRoomById(rooms[0].roomId), d = rooms[0].state.players.get(ids[0]).district;
  const x = room.match.districts.find(y => y.d === d);
  x.gunst = 7;
  for (const r of rooms) r.send('buy', { i: r.state.players.get(r.sessionId).fig, k: 'weapon' });
  await wait(100);
  assert.strictEqual(x.gunst, 1, '6 Gunst für ein Wurfmesser, nicht mehr');
  assert.strictEqual(x.figs.filter(f => f.prep.weapon).length, 1);
  assert.strictEqual(rooms.reduce((n, r) => n + (r.log.rejected || 0), 0), 1, 'der zweite Kauf wird abgelehnt');
  const t1 = Date.now();
  for (const r of rooms) r.send('shopDone');
  while (rooms[0].state.phase === 'vorbereitung') await wait(10);
  assert.ok(Date.now() - t1 < 2000, 'alle fertig → Kampf beginnt sofort, ohne die 5 s abzuwarten');
  await leaveAll(rooms);
});

test('Einzelspieler: wählt 2 Karten mit Training und gibt beiden Figuren Nachtbefehle', async t => {
  const [r] = await roomWith(1, 'quick');
  Object.assign(TIMING, { auswahl: 5000, nacht: 5000 }); // Phasen enden nur, weil der Spieler abgibt
  t.after(() => Object.assign(TIMING, { auswahl: 40, nacht: 40 }));
  r.send('start');
  await wait(200);
  const me = r.state.players.get(r.sessionId), room = matchMaker.getLocalRoomById(r.roomId);
  assert.strictEqual(me.both, true, 'allein im Raum: steuert beide Figuren');
  const cards = r.log.offers.cards.map(c => c.id);
  r.send('pick', { cards: [cards[1], cards[1]] }); // zweimal dieselbe Karte → abgelehnt
  await wait(60);
  assert.strictEqual(r.log.rejected, 1);
  r.send('pick', { cards: [cards[0], cards[2]], train: [true, true], ready: false });
  await wait(100);
  assert.strictEqual(r.state.phase, 'auswahl', 'nur angetippt');
  r.send('pick', { cards: [cards[0], cards[2]], train: [true, true] });
  await wait(200);
  const x = room.match.districts.find(y => y.d === me.district);
  assert.deepStrictEqual(x.figs.map(f => f.id), [cards[0], cards[2]]);
  assert.ok(x.figs.every(f => f.trained), 'beide Figuren trainiert (kostet Gunst, siehe engine.test.js)');
  const t0 = Date.now();
  while (r.state.phase !== 'nacht' && r.state.phase !== 'ende') { assert.ok(Date.now() - t0 < 10000, 'keine Nacht'); await wait(10); }
  if (r.state.phase === 'nacht' && x.alive) {
    r.send('orders', { target: 0, act: { 0: 'rest', 1: 'partner' } });
    await wait(60);
    assert.deepStrictEqual(room.orders[r.sessionId].act, { 0: 'rest', 1: 'partner' }, 'Befehle für beide Figuren angenommen');
  }
  await untilEnd(r);
  await leaveAll([r]);
});

test('Mehrspieler: Spieler ohne Partner steuern nur ihre eigene Figur', async () => {
  const rooms = await roomWith(2, 'quick');
  rooms[0].send('start');
  await wait(200);
  for (const r of rooms) assert.strictEqual(r.state.players.get(r.sessionId).both, false);
  await untilEnd(rooms[0]);
  await leaveAll(rooms);
});
