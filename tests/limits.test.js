// Limit für neue Räume pro IP (Schritt 3.2a). Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
process.env.BG_IP_HEADER = 'x-test-ip'; // im Test spielt dieser Header die Rolle von X-Real-IP / CF-Connecting-IP
const { Client } = require('@colyseus/sdk');
const { createServer } = require('../server/index.js');
const limits = require('../server/limits.js');

const PORT = 2606, URL = `http://127.0.0.1:${PORT}`;
const wait = (ms = 150) => new Promise(r => setTimeout(r, ms));
const DEFAULT = { ...limits.LIMITS };
let server;
test.before(async () => { server = createServer(); await server.listen(PORT, '127.0.0.1'); });
test.after(async () => { await server.gracefullyShutdown(false); });
test.beforeEach(() => { Object.assign(limits.LIMITS, DEFAULT, { enabled: true }); limits.reset(); });

const from = ip => new Client(URL, { headers: { 'x-test-ip': ip } });
const quiet = r => { for (const k of ['levels', 'started', 'board', 'offers', 'day', 'snap', 'result', 'rejected', 'partnerOrders', 'allyOffer', 'feedbackDone']) r.onMessage(k, () => {}); return r; };
const create = (ip, name = 'Host') => from(ip).create('arena', { name }).then(quiet);
async function until(fn, what, ms = 5000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error('Zeit abgelaufen: ' + what); await wait(20); }
}

test('ipOf: vertrauter Header, erste Adresse einer Liste, sonst die IP von Colyseus', () => {
  assert.strictEqual(limits.ipOf({ headers: new Headers({ 'x-test-ip': '9.9.9.9, 10.0.0.1' }), ip: '127.0.0.1' }), '9.9.9.9');
  assert.strictEqual(limits.ipOf({ headers: new Headers({}), ip: '127.0.0.1' }), '127.0.0.1');
  assert.strictEqual(limits.ipOf({}), 'unbekannt');
});

test('höchstens 3 offene Räume pro IP; andere IPs und Beitreten sind nicht betroffen', async () => {
  const a = [await create('1.1.1.1'), await create('1.1.1.1'), await create('1.1.1.1')];
  await assert.rejects(create('1.1.1.1'), /schon 3 Räume offen/);
  const b = await create('2.2.2.2');
  const joined = quiet(await from('1.1.1.1').joinById(b.roomId, { name: 'Gast' })); // Beitreten zählt nicht
  await joined.leave(); await b.leave();
  // Ein Raum wird geschlossen → wieder Platz
  await a[0].leave();
  await until(() => limits.checkCreate('1.1.1.1') === null, 'Platz frei nach Schließen');
  const again = await create('1.1.1.1');
  await Promise.all([again, a[1], a[2]].map(r => r.leave()));
});

test('höchstens 10 neue Räume pro IP in 10 Minuten, danach wieder frei', async () => {
  Object.assign(limits.LIMITS, { perWindow: 2 });
  for (let i = 0; i < 2; i++) { const r = await create('3.3.3.3'); await r.leave(); }
  await wait(200);
  await assert.rejects(create('3.3.3.3'), /Zu viele neue Räume/);
  assert.strictEqual(limits.checkCreate('3.3.3.3', Date.now() + limits.LIMITS.windowMs + 1), null, 'nach dem Zeitfenster wieder erlaubt');
  assert.strictEqual(DEFAULT.perWindow, 10);
  assert.strictEqual(DEFAULT.active, 3);
});

test('abgelehnter Raum zählt nicht und verschwindet', async () => {
  Object.assign(limits.LIMITS, { active: 1 });
  const r = await create('4.4.4.4');
  await assert.rejects(create('4.4.4.4'));
  await r.leave();
  await until(() => limits.checkCreate('4.4.4.4') === null, 'Platz frei');
  const again = await create('4.4.4.4');
  await again.leave();
});
