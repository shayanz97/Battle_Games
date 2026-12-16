// Statistik-Ereignisse und Feedback (Schritt 2.6). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.BG_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-stats-'));
const { Client } = require('@colyseus/sdk');
const { createServer } = require('../server/index.js');
const { TIMING } = require('../server/arena-room.js');
const stats = require('../server/stats.js');

Object.assign(TIMING, { auswahl: 40, bilanz: 5, nacht: 40, vorbereitung: 40, morgen: 5, tick: 50, steps: 8 });
const PORT = 2605, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
let server;
test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); fs.rmSync(process.env.BG_DATA, { recursive: true, force: true }); });

const quiet = r => { for (const k of ['levels', 'started', 'board', 'offers', 'day', 'snap', 'result', 'rejected', 'partnerOrders', 'allyOffer', 'feedbackDone']) r.onMessage(k, () => {}); return r; };
async function until(fn, what, ms = 20000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('Zeit abgelaufen: ' + what); await wait(10); }
}
const lines = (file, room) => {
  const f = path.join(process.env.BG_DATA, file);
  if (!fs.existsSync(f)) return [];
  return fs.readFileSync(f, 'utf8').trim().split('\n').map(l => JSON.parse(l)).filter(r => !room || r.room === room);
};
async function two(opt = {}) {
  const a = quiet(await new Client(URL).create('arena', { name: 'Anna', mode: 'quick', level: 3, device: 'geraeta1', ...opt }));
  const b = quiet(await new Client(URL).joinById(a.roomId, { name: 'Ben', level: 0, device: 'geraetb2' }));
  await wait();
  return [a, b];
}
const leaveAll = rooms => Promise.all(rooms.map(r => r.connection && r.connection.isOpen && r.leave()));

test('Match-Start und Match-Ende landen in der Statistik, ohne Spielernamen', async () => {
  const rooms = await two();
  rooms[0].send('start');
  await until(() => rooms[0].state.phase === 'ende', 'Ende', 60000);
  await wait();
  const ev = lines('stats.jsonl', rooms[0].roomId);
  const start = ev.find(e => e.ev === 'match_start'), end = ev.find(e => e.ev === 'match_end');
  assert.ok(start && end, 'Start und Ende protokolliert');
  assert.deepStrictEqual([start.players, start.newbies, start.mode], [2, 1, 'quick']);
  assert.deepStrictEqual(start.devices.sort(), ['geraeta1', 'geraetb2']);
  assert.ok(end.days >= 1 && end.ms > 0 && end.winner);
  assert.ok(!ev.some(e => e.ev === 'match_abort'), 'kein Abbruch bei regulärem Ende');
  const raw = fs.readFileSync(path.join(process.env.BG_DATA, 'stats.jsonl'), 'utf8');
  assert.ok(!/Anna|Ben/.test(raw), 'keine Namen in der Statistik');
  await leaveAll(rooms);
});

test('Abbruch: alle verlassen ein laufendes Match → match_abort; Trennen und Rückkehr werden gezählt', async () => {
  Object.assign(TIMING, { auswahl: 3000 });
  try {
    const rooms = await two();
    const code = rooms[0].roomId;
    rooms[1].reconnection.enabled = false;
    rooms[0].send('start');
    await until(() => rooms[0].state.phase === 'auswahl', 'Auswahl');
    const token = rooms[1].reconnectionToken;
    rooms[1].leave(false);
    await until(() => lines('stats.jsonl', code).some(e => e.ev === 'player_drop'), 'player_drop');
    const back = quiet(await new Client(URL).reconnect(token));
    await until(() => lines('stats.jsonl', code).some(e => e.ev === 'player_back' && e.how === 'auto'), 'player_back');
    await leaveAll([rooms[0], back]);
    await until(() => lines('stats.jsonl', code).some(e => e.ev === 'match_abort'), 'match_abort');
    const ab = lines('stats.jsonl', code).find(e => e.ev === 'match_abort');
    assert.strictEqual(ab.phase, 'auswahl');
    assert.ok(lines('stats.jsonl', code).some(e => e.ev === 'player_leave' && e.device === 'geraeta1'));
  } finally { Object.assign(TIMING, { auswahl: 40 }); }
});

test('Einstiegs-Schritte: gezeigt und erledigt je einmal, unbekannte Hinweise ignoriert', async () => {
  const rooms = await two();
  const [, b] = rooms;
  b.send('tut', { id: 'auswahl' }); b.send('tut', { id: 'auswahl' });
  b.send('tut', { id: 'auswahl', done: true });
  b.send('tut', { id: 'heilen' });
  b.send('tut', { id: 'gibtsnicht' }); b.send('tut', { id: '__proto__' }); b.send('tut', 'kaputt');
  await wait(300);
  const ev = lines('stats.jsonl', b.roomId).filter(e => e.ev === 'tutorial_step');
  assert.deepStrictEqual(ev.map(e => [e.id, e.step, e.done, e.level, e.device]), [
    ['auswahl', 1, false, 0, 'geraetb2'], ['auswahl', 1, true, 0, 'geraetb2'], ['heilen', 2, false, 0, 'geraetb2'],
  ]);
  assert.ok(b.connection.isOpen, 'Müll trennt nicht');
  await leaveAll(rooms);
});

test('Feedback: gespeichert mit Name und Spielstand, gesäubert, begrenzt', async () => {
  const rooms = await two();
  const [a] = rooms, answers = [];
  a.onMessage('feedbackDone', o => answers.push(o.ok));
  a.send('feedback', { text: '  Super Spiel!\u0007 ' });
  a.send('feedback', { text: '   ' });
  a.send('feedback', { text: 'x'.repeat(1500) }); // mehr als ~4 kB lehnt Colyseus schon beim Transport ab
  for (let i = 0; i < 5; i++) a.send('feedback', { text: 'noch ' + i });
  await until(() => answers.length === 8, 'Antworten');
  assert.deepStrictEqual(answers, [true, false, true, true, true, true, false, false]);
  const fb = lines('feedback.jsonl', a.roomId);
  assert.strictEqual(fb.length, stats.FEEDBACK_PER_PLAYER);
  assert.deepStrictEqual([fb[0].text, fb[0].name, fb[0].phase, fb[0].device], ['Super Spiel!', 'Anna', 'lobby', 'geraeta1']);
  assert.strictEqual(fb[1].text.length, stats.FEEDBACK_MAX);
  await leaveAll(rooms);
});

test('Geräte-Kennung: nur kurze Kleinbuchstaben/Ziffern', () => {
  assert.strictEqual(stats.cleanDevice('abc12345'), 'abc12345');
  for (const v of ['kurz', 'MIT-GROSS', '<script>', 42, null, 'a'.repeat(40)]) assert.strictEqual(stats.cleanDevice(v), '');
});
