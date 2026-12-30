// Browser-Test (Schritt 2.4): Zwei Handy-Browser spielen ein ganzes Match zusammen.
// Aufruf: npm run e2e   (baut den Client, startet Server mit BG_FAST=1 und Vite-Vorschau)
// Screenshots landen in E2E_SHOTS (Standard: tests/e2e/shots, nicht im Repo).
const { spawn, execSync } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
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
  const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'bg-e2e-')); // Statistik und Feedback dieses Laufs
  const server = spawn(process.execPath, ['server/index.js'], { cwd: ROOT, env: { ...process.env, BG_FAST: '1', PORT: String(PORT), BG_DATA: DATA }, stdio: ['ignore', 'pipe', 'pipe'] });
  const web = spawn(process.execPath, [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', 'client', '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
  let serverErr = '';
  server.stderr.on('data', d => { serverErr += d; });
  const browser = await chromium.launch();
  let ok = false, pages = [];
  const errors = [];
  try {
    await waitHttp(`http://127.0.0.1:${PORT}/matchmake/`).catch(() => {});
    await waitHttp(WEB);
    // Anna spielt auf Deutsch, Ben auf Englisch (Sprache aus dem Browser)
    const open = async (name, locale) => {
      const ctx = await browser.newContext({ ...devices['Pixel 7'], deviceScaleFactor: 1, locale });
      const page = await ctx.newPage();
      page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
      page.on('console', m => { if (m.type() === 'error' || /WebGL context/i.test(m.text())) errors.push(`${name}: ${m.text()}`); });
      await page.goto(WEB);
      return page;
    };
    const a = await open('Anna', 'de-DE'), b = await open('Ben', 'en-US');
    pages = [a, b];
    // Bei jedem Screenshot: kein unübersetzter Text-Schlüssel (z. B. „night.title“) sichtbar
    const KEYS = /\b(?:ui|start|lobby|pick|fight|bilanz|night|morning|end|menu|fb|lex|log|err|confirm|district|role|tier|ability|abilityText|nightText|actText|giftText|act|event|state|phase|mode|gift)\.[a-zA-Z]+\b/;
    const shot = async (p, n) => {
      const text = await p.evaluate(() => document.body.innerText);
      const m = text.match(KEYS); if (m) throw new Error(`Unübersetzter Schlüssel auf ${n}: ${m[0]}`);
      return p.screenshot({ path: path.join(SHOTS, n + '.png') });
    };

    // Offene Hinweis-Fenster wegtippen (sie liegen über allem)
    const closeTips = async p => { for (let k = 0; k < 5 && await p.locator('.modal-bg [data-a=tip]').count(); k++) { await p.click('.modal-bg [data-a=tip] >> nth=0').catch(() => {}); await sleep(120); } };
    // Ein Match von der Lobby bis zum Ende. nr = 1: erstes Match (Betreuer übernimmt die Nacht)
    const playMatch = async nr => {
      const tag = n => `${nr}-${n}`;
      await a.fill('#name', 'Anna'); await a.click('[data-a=create]');
      await a.waitForSelector('.big b');
      const code = (await a.textContent('.big b')).trim();
      console.log(`Match ${nr}, Raum-Code ${code}`);
      await b.fill('#name', 'Ben'); await b.fill('#code', code); await b.click('[data-a=join]');
      await a.waitForFunction(() => document.querySelectorAll('.players li').length === 2);
      // Partnerwahl gegenseitig → ein Team
      await a.click('[data-a=partner]'); await b.click('[data-a=partner]');
      await a.waitForSelector('text=Team ✓');
      await shot(a, tag('lobby'));
      await a.click('[data-a=start]');

      // Kartenwahl: jeder nimmt eine andere Karte
      await a.waitForSelector('.pick'); await b.waitForSelector('.pick');
      const hasTip = await a.locator('[data-tip=auswahl]').count();
      // Hinweis als Fenster (Jason, 30.12.), Schritt-Leiste nur im ersten Match
      if (nr === 1 && !hasTip) throw new Error('Hinweis-Fenster zur Kartenwahl fehlt');
      if (nr === 1 && !(await a.locator('.modal-bg [data-a=tip]').count())) throw new Error('Hinweis ist kein Fenster');
      if ((await a.locator('.flow li.on').count()) !== (nr === 1 ? 1 : 0)) throw new Error('Schritt-Leiste falsch');
      if (nr === 1 && await a.locator('[data-a=train]').count()) throw new Error('Training im ersten Match sichtbar');
      await shot(a, tag('auswahl'));
      await closeTips(a); await closeTips(b);
      await a.click('.pick >> nth=0'); await b.click('.pick >> nth=1');
      // Antippen allein startet nichts: erst „Bereit“ schließt die Wahl ab
      await sleep(400);
      if (await a.evaluate(() => document.getElementById('app').dataset.screen) !== 'auswahl') throw new Error('Auswahl endet schon beim Antippen');
      // Partner sichtbar: A sieht die von B angetippte Karte mit Namens-Marke
      await a.waitForSelector('.pick:nth-child(2) .pbadge', { timeout: 3000 });
      if (!(await a.textContent('.partnerline')).includes('schaut sich')) throw new Error('Partner-Zeile fehlt');
      await shot(a, tag('auswahl-partner'));
      if (nr === 1) {
        // Menü: Raum-Code sichtbar, Weiterspielen führt zurück
        await a.click('[data-a=menu]'); await a.waitForSelector('.menu .big b');
        if ((await a.textContent('.menu .big b')).trim() !== code) throw new Error('Raum-Code im Menü fehlt');
        await shot(a, tag('menu'));
        await a.click('.menu [data-a=menu]'); await a.waitForSelector('.pick');
      }
      await a.click('[data-a=ready]'); await b.click('[data-a=ready]');

      const seen = new Set(['lobby', 'auswahl']); // oben schon durchlaufen (die Auswahl endet sofort, wenn beide gewählt haben)
      let sent = 0;
      const t0 = Date.now();
      for (;;) {
        if (Date.now() - t0 > 240000) throw new Error('Match dauert zu lange');
        const screen = await a.evaluate(() => document.getElementById('app').dataset.screen);
        if (!seen.has(screen)) {
          seen.add(screen);
          console.log('Bildschirm:', screen);
          if (screen === 'tag') {
            await sleep(1500); await shot(a, tag('kampf'));
            const cmds = await a.locator('[data-a=cmd]').count();
            if (nr === 1 && cmds) throw new Error('Taktik-Knöpfe im ersten Match');
            if (nr === 2 && !cmds) throw new Error('Rückzug fehlt im zweiten Match');
          }
          if (['bilanz', 'nacht', 'morgen'].includes(screen)) await shot(a, tag(screen));
        }
        await closeTips(a); await closeTips(b);
        if (screen === 'nacht') {
          for (const p of [a, b]) {
            const btn = p.locator('[data-a=send]');
            if (await btn.count() && !(await btn.textContent()).includes('✓')) { await btn.click(); sent++; }
          }
        }
        if (screen === 'ende') break;
        await sleep(300);
      }
      await closeTips(a); await closeTips(b);
      await b.waitForSelector('main [data-a=leave]');
      if (!(await b.textContent('main')).includes('Back to start')) throw new Error('Ben sieht den Endbildschirm nicht auf Englisch');
      await shot(a, tag('ende')); await shot(b, tag('ende-ben'));
      // gleiche Platzierung (Reihenfolge der Distrikt-Farben), unabhängig von der Sprache
      const order = p => p.$$eval('main ol li .chip', els => els.map(e => e.getAttribute('style')).join());
      const resultA = await order(a), resultB = await order(b);
      if (resultA !== resultB) throw new Error('Unterschiedliches Ergebnis in den zwei Browsern');
      for (const s of ['lobby', 'auswahl', 'tag', 'bilanz', 'ende']) if (!seen.has(s)) throw new Error('Bildschirm nie gesehen: ' + s);
      if (nr === 1 && sent) throw new Error('Im ersten Match gab es Nacht-Befehle');
      if (nr === 2 && seen.has('nacht') && !sent) throw new Error('Im zweiten Match keine Nacht-Befehle');
      const played = await a.evaluate(() => JSON.parse(localStorage.getItem('battlegames.progress')).played);
      if (played !== nr) throw new Error(`Gespielte Matches ${played}, erwartet ${nr}`);
      if (nr === 1) { // Feedback-Knopf auf dem Endbildschirm
        await a.click('main [data-a=fb]');
        await a.fill('#fbtext', 'Test-Feedback aus dem Browser');
        await a.click('[data-a=fbSend]');
        await a.waitForSelector('text=Danke!');
        await shot(a, '1-feedback');
        await a.click('[data-a=fb]');
        await a.waitForSelector('text=Zurück zum Start');
      }
      console.log(`Match ${nr} OK: ${[...seen].join(' → ')}${nr === 2 ? `, ${sent} Nacht-Befehle` : ''}`);
      await a.click('[data-a=leave]'); await b.click('[data-a=leave]');
      await a.waitForSelector('[data-a=create]'); await b.waitForSelector('[data-a=join]');
    };
    await playMatch(1);
    await playMatch(2);
    if (errors.length) throw new Error('Fehler im Browser:\n' + errors.join('\n'));
    // Statistik und Feedback auf dem Server
    const read = f => fs.existsSync(path.join(DATA, f)) ? fs.readFileSync(path.join(DATA, f), 'utf8').trim().split('\n').map(l => JSON.parse(l)) : [];
    const ev = read('stats.jsonl'), fb = read('feedback.jsonl'), count = e => ev.filter(x => x.ev === e).length;
    if (count('match_start') !== 2 || count('match_end') !== 2) throw new Error('Match-Start/-Ende fehlen in der Statistik: ' + count('match_start') + '/' + count('match_end'));
    const tuts = ev.filter(x => x.ev === 'tutorial_step');
    if (!tuts.some(x => x.id === 'auswahl' && x.done) || !tuts.some(x => x.id === 'betreuer')) throw new Error('Einstiegs-Schritte fehlen in der Statistik');
    if (tuts.some(x => x.id === 'klassisch')) throw new Error('Hinweis „Klassisch“ vor der Freischaltung gezeigt');
    if (fb.length !== 1 || fb[0].text !== 'Test-Feedback aus dem Browser' || fb[0].name !== 'Anna') throw new Error('Feedback nicht angekommen');
    console.log(`Statistik: ${ev.length} Ereignisse (${[...new Set(ev.map(x => x.ev))].join(', ')}), Feedback: ${fb.length}`);
    if (/Error|Fehler/.test(serverErr)) throw new Error('Fehler im Server:\n' + serverErr);
    console.log('OK: zwei Browser haben zwei Matches zusammen gespielt (erstes Match mit Betreuer).');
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
