// Browser-Test (Schritt 2.4): Zwei Handy-Browser spielen ein ganzes Match zusammen.
// Aufruf: npm run e2e   (baut den Client, startet Server mit BG_FAST=1 und Vite-Vorschau)
// Screenshots landen in E2E_SHOTS (Standard: tests/e2e/shots, nicht im Repo).
const { spawn, execSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium, devices } = require('playwright');

const ROOT = path.join(__dirname, '..', '..');
const SHOTS = process.env.E2E_SHOTS || path.join(__dirname, 'shots');
const PORT = 2567, WEB = 'http://127.0.0.1:4173';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function waitHttp(url, ms = 20000) {
  const t0 = Date.now();
  for (;;) { try { await fetch(url); return; } catch { if (Date.now() - t0 > ms) throw new Error('nicht erreichbar: ' + url); await sleep(200); } }
}

(async () => {
  fs.mkdirSync(SHOTS, { recursive: true });
  execSync('npx vite build client --logLevel error', { cwd: ROOT, stdio: 'inherit' });
  const server = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: { ...process.env, BG_FAST: '1', PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe'] });
  const web = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', 'client', '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  let serverErr = '';
  server.stderr.on('data', d => { serverErr += d; });
  const browser = await chromium.launch();
  let ok = false, pages = [];
  const errors = [];
  try {
    await waitHttp(`http://127.0.0.1:${PORT}/matchmake/`).catch(() => {});
    await waitHttp(WEB);
    const open = async name => {
      const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
      page.on('console', m => { if (m.type() === 'error') errors.push(`${name}: ${m.text()}`); });
      await page.goto(WEB);
      return page;
    };
    const a = await open('Anna'), b = await open('Ben');
    pages = [a, b];
    const shot = async (p, n) => p.screenshot({ path: path.join(SHOTS, n + '.png') });

    await a.fill('#name', 'Anna'); await a.click('[data-a=create]');
    await a.waitForSelector('.big b');
    const code = (await a.textContent('.big b')).trim();
    console.log('Raum-Code', code);
    await b.fill('#name', 'Ben'); await b.fill('#code', code); await b.click('[data-a=join]');
    await a.waitForFunction(() => document.querySelectorAll('.players li').length === 2);
    // Partnerwahl gegenseitig → ein Team
    await a.click('[data-a=partner]'); await b.click('[data-a=partner]');
    await a.waitForSelector('text=Team ✓');
    await shot(a, '1-lobby');
    await a.click('[data-a=start]');

    // Kartenwahl: jeder nimmt eine andere Karte
    await a.waitForSelector('.pick'); await b.waitForSelector('.pick');
    await shot(a, '2-auswahl');
    await a.click('.pick >> nth=0'); await b.click('.pick >> nth=1');

    const seen = new Set(['lobby']); // Lobby wurde oben schon durchlaufen
    const t0 = Date.now();
    for (;;) {
      if (Date.now() - t0 > 240000) throw new Error('Match dauert zu lange');
      const screen = await a.evaluate(() => document.getElementById('app').dataset.screen);
      if (!seen.has(screen)) {
        seen.add(screen);
        console.log('Bildschirm:', screen);
        if (screen === 'tag') { await sleep(1500); await shot(a, '3-kampf'); }
        if (['bilanz', 'nacht', 'morgen'].includes(screen)) await shot(a, `4-${screen}`);
      }
      if (screen === 'nacht') {
        for (const p of [a, b]) {
          const btn = p.locator('[data-a=send]');
          if (await btn.count() && !(await btn.textContent()).includes('✓')) await btn.click();
        }
      }
      if (screen === 'ende') break;
      await sleep(300);
    }
    await b.waitForSelector('text=Zurück zum Start');
    await shot(a, '5-ende'); await shot(b, '5-ende-ben');
    const resultA = await a.textContent('main'), resultB = await b.textContent('main');
    if (resultA !== resultB) throw new Error('Unterschiedliches Ergebnis in den zwei Browsern');
    const must = ['lobby', 'auswahl', 'tag', 'bilanz', 'ende'];
    for (const s of must) if (!seen.has(s)) throw new Error('Bildschirm nie gesehen: ' + s);
    if (errors.length) throw new Error('Fehler im Browser:\n' + errors.join('\n'));
    if (/Error|Fehler/.test(serverErr)) throw new Error('Fehler im Server:\n' + serverErr);
    console.log('OK: zwei Browser haben ein Match zusammen gespielt. Bildschirme:', [...seen].join(' → '));
    ok = true;
  } catch (e) {
    // Bei Fehler: Bildschirm und Text beider Seiten festhalten
    for (const [i, p] of pages.entries()) {
      await p.screenshot({ path: path.join(SHOTS, `fehler-${i}.png`) }).catch(() => {});
      console.error(`Seite ${i}:`, (await p.textContent('#app').catch(() => '')).slice(0, 400));
    }
    if (errors.length) console.error('Fehler im Browser:\n' + errors.join('\n'));
    throw e;
  } finally {
    await browser.close(); server.kill(); web.kill();
    if (!ok && serverErr) console.error(serverErr);
    process.exitCode = ok ? 0 : 1;
  }
})().catch(e => { console.error('FEHLER:', e.message); process.exitCode = 1; });
