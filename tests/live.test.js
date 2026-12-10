// Laufende Matches für das automatische Update (data/live.json). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
process.env.BG_DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-live-'));
const { Client } = require('@colyseus/sdk');
const { createServer } = require('../server/index.js');
const { TIMING } = require('../server/arena-room.js');

const PORT = 2607, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
const live = () => JSON.parse(fs.readFileSync(path.join(process.env.BG_DATA, 'live.json'), 'utf8'));
let server;
test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });

test('live.json zählt nur Räume mitten im Match mit verbundenen Spielern', async () => {
  const keep = TIMING.auswahl; TIMING.auswahl = 5000;
  const r = await new Client(URL).create('arena', { name: 'Live' });
  for (const m of ['started', 'levels', 'time', 'offers', 'board', 'day', 'snap', 'result']) r.onMessage(m, () => {});
  await wait();
  let l = live();
  assert.strictEqual(l.rooms, 1); assert.strictEqual(l.matches, 0, 'Lobby zählt nicht als Match');
  assert.strictEqual(l.players, 1); assert.strictEqual(l.pid, process.pid);
  assert.ok(Date.now() - l.at < 2000);
  r.send('start');
  await wait(300);
  assert.strictEqual(live().matches, 1, 'Auswahl läuft = Match läuft');
  await r.leave();
  await wait(300);
  assert.strictEqual(live().matches, 0, 'alle weg: kein Match mehr, Update darf neu starten');
  TIMING.auswahl = keep;
});
