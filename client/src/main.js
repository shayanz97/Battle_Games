// Browser-Client von Battle Games (Schritt 2.4). Zeigt an, was der Server schickt, und schickt nur Eingaben.
// Keine Spielregeln hier nachbauen: Werte, Preise und Vorschläge kommen vom Server oder aus der Engine.
import * as Engine from '../../engine/arena-engine.js';
import { Arena } from './arena.js';
import { createRoom, joinRoom, resume, forget, errorText } from './net.js';
import { played, finished, seen, dismiss } from './progress.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, PHASE, MODE, GIFT } from './texts.js';

// Entwicklung: Engine setzt window.ArenaEngine; im Build wird sie als CommonJS-Modul eingebunden.
const E = window.ArenaEngine || Engine.default || Engine; // nur Konstanten lesen (Preise, Namen), nie Regeln ausführen
const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = v => Math.round(v * 100) + ' %';

// ---------- Zustand ----------
const saved0 = JSON.parse(sessionStorage.getItem('battlegames.session') || 'null');
const S = {
  room: null, error: '', busy: false,
  form: { name: saved0 ? saved0.name : localStorage.getItem('battlegames.name') || '', code: saved0 ? saved0.code : '', fbtext: '' }, // Eingaben überleben Neuzeichnen
  offers: null, pick: null, train: false, pickRejected: false, picked: false, menu: false, clock: 0,
  board: null, log: [], day: null, dayResult: null, morning: null, result: null,
  partner: null, allyOffers: [], draft: null, sent: false,
  levels: null, lex: false, // Freischalt-Stufen vom Server · Regel-Lexikon offen
  fb: false, fbState: '', // Feedback-Fenster offen · '' | 'senden' | 'danke' | 'fehler'
};
let arena = null;
// 3D-Kampfanzeige (three.js) wird nachgeladen; ohne WebGL oder mit ?view=2d bleibt die 2D-Ansicht
let Arena3D = null, load3d = null;
const want3d = new URLSearchParams(location.search).get('view') !== '2d';
function preload3d() {
  if (!want3d || load3d) return;
  load3d = import('./arena3d.js').then(m => { if (m.webglOk()) Arena3D = m.Arena3D; }).catch(() => {});
}
function makeArena() {
  const cv = document.getElementById('arena'), ov = document.getElementById('fxlayer');
  if (Arena3D) { try { return new Arena3D(cv, ov); } catch { /* WebGL nicht verfügbar */ } }
  return new Arena(cv);
}

// Zustand erst verwenden, wenn der Server ihn geschickt hat (direkt nach dem Beitritt ist er noch leer)
const st = () => (S.room && S.room.state && S.room.state.players && S.room.state.phase ? S.room.state : null);
const me = () => st() && st().players.get(S.room.sessionId);
function players() {
  const out = [];
  if (st()) st().players.forEach((p, id) => out.push({ id, name: p.name, host: p.host, connected: p.connected, district: p.district, fig: p.fig, partner: p.partner, ready: p.ready, level: p.level }));
  return out;
}
const dname = d => (S.board && S.board.districts.find(x => x.d === d) || {}).name || E.DNAME[d] || d;
const myDistrict = () => S.board && me() && S.board.districts.find(x => x.d === me().district);
const partnerOf = p => players().find(q => q.id !== S.room.sessionId && q.district === p.district && p.district);
// Freischalt-Leiter (Skill onboarding-ladder): Stufen kommen vom Server, das Level des Spielers ebenso
const lv = () => (me() ? me().level : played());
const can = k => !!S.levels && lv() >= S.levels[k]; // bis die Stufen vom Server da sind: noch nichts freigeschaltet
// Hinweis beim ersten Vorkommen: höchstens einer pro Bildschirm, wegtippbar, kommt nicht wieder
let tipShown = false;
// Statistik: jeder Einstiegs-Schritt wird einmal als „gezeigt“ gemeldet (der Server zählt je Spieler nur einmal)
const tutSent = new Set();
function tut(id, done = false) {
  const key = id + (done ? ':done' : '');
  if (!S.room || tutSent.has(key)) return;
  tutSent.add(key);
  queueMicrotask(() => S.room && S.room.send('tut', { id, done }));
}
function tip(id, text, when = true) {
  if (!when || tipShown || seen(id)) return '';
  tipShown = true;
  tut(id);
  return `<div class="tip" data-tip="${id}"><p>${text}</p><button class="small" data-a="tip" data-id="${id}">Verstanden</button></div>`;
}
const chip = d => `<span class="chip" style="--c:${COLORS[d] || '#888'}">${esc(dname(d))}</span>`;

// ---------- Verbindung ----------
function attach(room) {
  S.room = room; S.error = '';
  preload3d();
  room.onStateChange(() => render());
  room.onMessage('started', () => {});
  room.onMessage('levels', l => { S.levels = l; render(); });
  room.onMessage('time', t => { S.clock = t - Date.now(); }); // Abstand Server-Uhr zu Handy-Uhr
  room.onMessage('feedbackDone', o => { S.fbState = o.ok ? 'danke' : 'fehler'; if (o.ok) S.form.fbtext = ''; render(); });
  room.onMessage('offers', o => { S.offers = o; S.pick = null; S.train = false; S.pickRejected = false; S.picked = false; render(); });
  room.onMessage('rejected', o => { if (o.type === 'pick') { S.pick = null; S.picked = false; S.pickRejected = true; } else S.error = 'Eingabe ungültig.'; render(); });
  room.onMessage('board', b => {
    S.board = b;
    S.log = b.resync ? b.log : S.log.concat(b.log || []);
    if (b.phase === 'bilanz') S.dayResult = b.dayResult;
    if (b.phase === 'morgen') S.morning = { fallen: b.fallen || [], chute: b.chute, allyBy: b.allyBy || {} };
    if (b.phase === 'nacht' && (!S.draft || S.draft.day !== b.day)) newDraft(b);
    if (b.phase === 'ende') { S.result = { winner: b.winner, places: b.places, days: b.days }; finished(room.roomId); }
    render();
  });
  room.onMessage('day', d => {
    S.day = d; S.partner = null; S.allyOffers = [];
    const p = me(); if (arena) arena.setDay(d, p && p.district + p.fig);
    render();
  });
  room.onMessage('snap', s => { if (arena) arena.push(s); });
  room.onMessage('partnerOrders', o => { S.partner = o; render(); });
  room.onMessage('allyOffer', o => { if (!S.allyOffers.some(a => a.from === o.from)) S.allyOffers.push(o); render(); });
  room.onMessage('result', r => { S.result = r; finished(room.roomId); render(); });
  room.onLeave(code => {
    if (S.room !== room) return;
    S.room = null; S.error = code === 4000 || code === 1000 ? '' : 'Verbindung verloren. Mit Name und Raum-Code kannst du wieder einsteigen.';
    render();
  });
  render();
}
function reset() {
  Object.assign(S, { room: null, menu: false, picked: false, offers: null, pick: null, board: null, log: [], day: null, dayResult: null, morning: null, result: null, partner: null, allyOffers: [], draft: null, sent: false });
}
async function run(fn) {
  S.busy = true; S.error = ''; render();
  try { await fn(); } catch (e) { S.error = errorText(e); }
  S.busy = false; render();
}

// ---------- Nacht-Entwurf ----------
function newDraft(b) {
  const sg = (b.own && b.own.suggest) || {}, p = me();
  S.draft = {
    day: b.day, target: sg.target ?? -1, act: sg.act ? sg.act[p.fig] || 'skill' : 'skill',
    mentor: false, buy: [], mark: sg.mark ?? null, allyOffer: null, allyAccept: null,
  };
  S.sent = false; S.partner = null; S.allyOffers = [];
}
function orders() {
  const d = S.draft, fig = me().fig;
  return { target: d.target, act: { [fig]: d.act }, mentor: d.mentor, buy: d.buy.map(k => (k === 'heal' ? { k } : { k, i: fig })), mark: d.mark, allyOffer: d.allyOffer, allyAccept: d.allyAccept };
}

// ---------- Aktionen (Klicks) ----------
const actions = {
  create: () => { const { name } = form(); run(async () => { if (!name) throw new Error('Bitte einen Namen eingeben.'); attach(await createRoom(name, 'quick')); }); },
  join: () => { const { name, code } = form(); run(async () => { if (!name || !code) throw new Error('Bitte Name und Raum-Code eingeben.'); attach(await joinRoom(code, name)); }); },
  partner: el => S.room.send('partner', me().partner === el.dataset.id ? '' : el.dataset.id),
  mode: el => S.room.send('mode', el.dataset.mode),
  start: () => S.room.send('start'),
  // Antippen wählt nur aus (zählt, falls die Zeit abläuft); erst „Bereit“ schließt die Wahl ab
  pick: el => { S.pick = el.dataset.card; S.picked = false; S.pickRejected = false; S.room.send('pick', { card: S.pick, train: S.train, ready: false }); render(); },
  train: () => { S.train = !S.train; S.picked = false; if (S.pick) S.room.send('pick', { card: S.pick, train: S.train, ready: false }); render(); },
  ready: () => { if (!S.pick) return; S.picked = true; S.room.send('pick', { card: S.pick, train: S.train }); render(); },
  menu: () => { S.menu = !S.menu; render(); },
  quit: () => { if (confirm('Match verlassen? Ein Bot spielt für dich weiter. Mit deinem Namen und dem Raum-Code kannst du später wieder einsteigen.')) actions.leave(); },
  target: el => setDraft({ target: +el.dataset.v }),
  act: el => setDraft({ act: el.dataset.v }),
  mentor: () => setDraft({ mentor: !S.draft.mentor }),
  buy: el => { const k = el.dataset.v, b = S.draft.buy; setDraft({ buy: b.includes(k) ? b.filter(x => x !== k) : b.concat(k) }); },
  mark: el => setDraft({ mark: el.dataset.v || null }),
  allyOffer: el => setDraft({ allyOffer: el.dataset.v || null }),
  allyAccept: el => setDraft({ allyAccept: S.draft.allyAccept === el.dataset.v ? null : el.dataset.v }),
  suggest: () => { newDraft(S.board); render(); },
  agree: () => { const o = S.partner; setDraft({ target: o.target ?? -1, mark: o.mark ?? null, allyOffer: o.allyOffer, allyAccept: o.allyAccept }); },
  send: () => { S.room.send('orders', orders()); S.sent = true; render(); },
  betray: () => { if (confirm('Bündnis wirklich brechen? Ihr verliert die Hälfte eurer Gunst.')) S.room.send('betray'); },
  tip: el => { dismiss(el.dataset.id); tut(el.dataset.id, true); render(); },
  fb: () => { S.fb = !S.fb; S.menu = false; S.fbState = ''; render(); },
  fbSend: () => {
    const text = S.form.fbtext.trim();
    if (!text || !S.room) return;
    S.fbState = 'senden'; S.room.send('feedback', { text }); render();
  },
  lex: () => { S.lex = !S.lex; S.menu = false; render(); },
  leave: async () => { const r = S.room; reset(); forget(); if (r) await r.leave(); render(); },
};
function setDraft(patch) { Object.assign(S.draft, patch); S.sent = false; render(); }
const form = () => {
  const f = { name: S.form.name.trim(), code: S.form.code.trim() };
  if (f.name) localStorage.setItem('battlegames.name', f.name);
  return f;
};
app.addEventListener('input', e => { if (e.target.id in S.form) S.form[e.target.id] = e.target.value; });
app.addEventListener('change', e => { if (e.target.id in S.form) S.form[e.target.id] = e.target.value; });
app.addEventListener('click', e => {
  const el = e.target.closest('[data-a]');
  if (el && !el.disabled && actions[el.dataset.a]) { e.preventDefault(); actions[el.dataset.a](el); }
});
app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'code') actions.join(); });

// ---------- Bildschirme ----------
function render() {
  tipShown = false;
  const s = st(), phase = s ? s.phase : 'start';
  if (S.lex || (S.fb && S.room) || (S.menu && S.room && s)) {
    if (arena) { arena.stop(); arena = null; }
    app.dataset.screen = S.lex ? 'lexikon' : S.fb ? 'feedback' : 'menu';
    app.innerHTML = S.lex ? lexView() : S.fb ? feedbackView() : menuView(); return;
  }
  if (phase !== 'tag' && arena) { arena.stop(); arena = null; }
  if (S.room && !s) { app.innerHTML = '<main><p>Verbinde …</p></main>'; app.dataset.screen = 'verbinde'; return; }
  if (phase === 'tag' && app.dataset.screen === 'tag') { document.getElementById('side').innerHTML = tagSide(); return; }
  app.dataset.screen = phase;
  const view = { start: startView, lobby: lobbyView, auswahl: pickView, tag: tagView, bilanz: bilanzView, nacht: nightView, morgen: morningView, ende: endView }[phase] || startView;
  app.innerHTML = (s ? header() : '') + `<main>${S.error ? `<p class="error">${esc(S.error)}</p>` : ''}${view()}</main>` + (s && s.phase !== 'lobby' ? logView() : '');
  if (phase === 'tag') {
    const p = me();
    arena = makeArena();
    if (S.day) arena.setDay(S.day, p && p.district + p.fig);
    arena.start();
    tipShown = false; // Seitenleiste wird neu gebaut; ihr Hinweis soll erhalten bleiben
    document.getElementById('side').innerHTML = tagSide();
  }
}
function header() {
  const s = st(), p = me();
  return `<header><button class="small lexbtn" data-a="menu" aria-label="Menü">☰</button>
    <span class="ph">${esc(PHASE[s.phase] || s.phase)}${s.day ? ' · Tag ' + s.day : ''}</span>
    <span id="timer">${timerText()}</span>${p && p.district ? chip(p.district) : ''}<button class="small lexbtn" data-a="fb" aria-label="Feedback">💬</button></header>`;
}
// Restzeit der Phase als m:ss, gerechnet mit der Server-Uhr
function timerText() {
  const s = st();
  if (!s || !s.deadline) return '';
  const left = Math.max(0, Math.ceil((s.deadline - (Date.now() + S.clock)) / 1000));
  return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
}
setInterval(() => {
  const el = document.getElementById('timer'); if (!el) return;
  el.textContent = timerText();
  const s = st(), left = s && s.deadline ? s.deadline - (Date.now() + S.clock) : Infinity;
  el.classList.toggle('low', left < 5500);
}, 250);

function startView() {
  const f = S.form;
  return `<section class="card start">
    <h1>Battle Games</h1>
    <label>Dein Name<input id="name" maxlength="16" autocomplete="nickname" value="${esc(f.name)}"></label>
    <button data-a="create" ${S.busy ? 'disabled' : ''}>Raum erstellen</button>
    <div class="or">oder</div>
    <div class="row"><label>Raum-Code<input id="code" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(f.code)}"></label>
      <button data-a="join" ${S.busy ? 'disabled' : ''}>Beitreten</button></div>
    <button class="link" data-a="lex">Regeln</button>
  </section>`;
}

function lobbyView() {
  const s = st(), p = me(), ps = players(), host = p && p.host;
  const mutual = q => q.partner === S.room.sessionId && p.partner === q.id;
  return `<section class="card">
    <p class="big">Raum-Code <b>${esc(s.code)}</b></p>
    <p class="hint">Teile den Code mit deinen Freunden. Wer sich gegenseitig als Partner wählt, spielt zusammen in einem Distrikt.</p>
    <ul class="players">${ps.map(q => `<li>
      <span>${q.host ? '★ ' : ''}${esc(q.name)}${q.id === S.room.sessionId ? ' (du)' : ''}${q.level === 0 ? ' · neu' : ''}${q.connected ? '' : ' · getrennt'}</span>
      ${q.id === S.room.sessionId ? '' : `<button class="small ${p.partner === q.id ? 'on' : ''}" data-a="partner" data-id="${q.id}">
        ${mutual(q) ? 'Team ✓' : p.partner === q.id ? 'Partner gewählt' : q.partner === S.room.sessionId ? 'Will mit dir spielen' : 'Als Partner wählen'}</button>`}
    </li>`).join('')}</ul>
    <p>${ps.length} von 8 Plätzen · freie Plätze spielen Bots</p>
    ${host && can('klassisch') ? `${tip('klassisch', `Neu freigeschaltet: ${MODE.classic} – längere Matches.`)}<div class="row seg">${['quick', 'classic'].map(m => `<button class="${s.mode === m ? 'on' : ''}" data-a="mode" data-mode="${m}">${MODE[m]}</button>`).join('')}</div>`
      : `<p>Modus: <b>${MODE[s.mode]}</b>${host && S.levels ? ` · ${MODE.classic} gibt es ab dem ${S.levels.klassisch + 1}. Match.` : ''}</p>`}
    ${host ? `<button class="primary" data-a="start">Match starten</button>` : '<p class="hint">Der Host startet das Match.</p>'}
    <button class="link" data-a="leave">Raum verlassen</button>
  </section>`;
}

function cardHtml(c, chosen) {
  return `<button class="pick ${chosen ? 'on' : ''}" data-a="pick" data-card="${c.id}" style="--c:${COLORS[c.d] || '#999'}">
    <b>${esc(c.name)}</b><span class="tier t${c.tier}">${TIER[c.tier]}</span>
    <span>${ROLE[c.role]}${c.ab ? ' · ' + esc(ABILITY[c.ab] || c.ab) : ''}</span>
    <span>Nacht: ${esc(NIGHT[c.night] || c.night)}</span>
    <span class="stats">❤ ${c.stats.hp} · ⚔ ${c.stats.atk}${c.d === 'neu' ? ' · neutral' : ''}</span></button>`;
}
function pickView() {
  if (!S.offers) return '<p>Warte auf das Angebot …</p>';
  const p = me(), part = partnerOf(p);
  return `<section class="card">
    <h2>Wähle deine Figur</h2>
    <p class="hint">${part ? `Du spielst mit ${esc(part.name)}. Ihr dürft nicht dieselbe Karte nehmen.` : 'Die zweite Figur deines Distrikts wählt ein Bot.'}</p>
    ${S.pickRejected ? '<p class="error">Diese Karte hat dein Partner schon gewählt.</p>' : ''}
    ${tip('auswahl', 'Wähle eine Figur für deinen Distrikt. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz.')}
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id)).join('')}</div>
    ${can('mentor') ? `<button class="toggle ${S.train ? 'on' : ''}" data-a="train">Training: +${pct(E.CFG.train)} Angriff, dafür ein Mentor-Einsatz weniger</button>` : ''}
    <button class="primary" data-a="ready" ${S.pick && !S.picked ? '' : 'disabled'}>${S.picked ? 'Bereit ✓' : 'Bereit'}</button>
    <p class="hint">${S.picked ? 'Warte auf die anderen. Du kannst bis zum Ende der Zeit noch wechseln.' : S.pick ? 'Tippe auf „Bereit“, wenn du dich entschieden hast.' : 'Tippe eine Karte an. Ohne Wahl entscheidet am Ende der Zeit ein Bot.'}</p>
  </section>`;
}

function tagView() {
  return `<section class="tag"><div class="stage"><canvas id="arena"></canvas><div id="fxlayer"></div></div><div id="side">${tagSide()}</div></section>`;
}
function tagSide() {
  const d = S.day, p = me(); if (!d) return '';
  const ev = d.event ? EVENT[d.event.id] || d.event.id : '', ally = p && d.allies[p.district];
  return `${tip('tag', 'Der Kampf läuft von selbst. Deine Figur ist weiß markiert. Außerhalb des roten Rings verliert man Leben, und der Ring wird kleiner.')}
    <p class="banner">${d.finale ? 'Finale! ' : ''}${esc(ev)}${d.event && d.event.target ? ' – trifft ' + chip(d.event.target) : ''}</p>
    <p class="legend">${arena && arena.is3d ? 'Säule mit Schild: Nahkampf · Spitze mit Bogen: Fernkampf · weißer Ring: deine Figur' : '● Nahkampf ▲ Fernkampf · weiß umrandet: deine Figur'}</p>
    ${ally ? `<p>Bündnis mit ${chip(ally)}</p>${can('buendnis') ? '<button class="danger" data-a="betray">Verrat!</button>' : ''}` : ''}`;
}

function standings() {
  return `<table class="stand">${S.board.districts.slice().sort((a, b) => b.points - a.points).map(x => `<tr class="${x.alive ? '' : 'out'}">
    <td>${chip(x.d)}</td><td>${x.points} P.</td><td>${x.figs.map(f => `<span class="fig s-${f.state}" title="${esc(f.name)}">${esc(f.name)} ${f.state === 'gefallen' ? '✝' : Math.round(f.hp / f.maxHp * 100) + '%'}</span>`).join(' ')}</td>
    <td>${x.ally ? '🤝 ' + esc(dname(x.ally)) : ''}</td></tr>`).join('')}</table>`;
}
function bilanzView() {
  const r = S.dayResult || {};
  return `<section class="card"><h2>Bilanz Tag ${st().day}</h2>
    ${tip('bilanz', 'Nach jedem Kampftag gibt es Punkte: die meisten für den Distrikt, der am wenigsten Schaden genommen hat. Extra-Punkte gibt es für den meisten Schaden und für jeden K.o.')}
    <ul>${Object.entries(r).sort((a, b) => b[1] - a[1]).map(([d, v]) => `<li>${chip(d)} +${v} Punkte</li>`).join('')}</ul>
    ${standings()}</section>`;
}

function seg(action, items, cur, dis = () => false) {
  return `<div class="seg">${items.map(([v, label]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-a="${action}" data-v="${esc(v ?? '')}" ${dis(v) ? 'disabled' : ''}>${label}</button>`).join('')}</div>`;
}
function nightView() {
  const b = S.board, own = b && b.own, x = myDistrict(), p = me();
  if (!own || !x || !S.draft) return '<p>Warte …</p>';
  if (!x.alive) return `<section class="card"><h2>Ausgeschieden</h2><p>Dein Distrikt ist raus. Du kannst weiter zuschauen.</p>${standings()}</section>`;
  const part = partnerOf(p);
  if (!can('nacht')) return guidedNight(b, x, part);
  const d = S.draft, myFig = x.figs[p.fig], others = b.districts.filter(y => y.alive && y.d !== x.d);
  const L = S.levels || {}, partNew = part && part.level < L.nacht, allyBoth = can('buendnis') && part && part.level >= L.buendnis;
  const gift = E.CFG.gift, cost = d.buy.reduce((s, k) => s + gift[k], 0);
  const canBuy = k => d.buy.includes(k) || (!own.hunger && cost + gift[k] <= own.gunst && (k !== 'heal' || d.target >= 0) && (k === 'heal' || myFig.state === 'aktiv'));
  const po = S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && same(po.mark, d.mark) && (!allyBoth || (same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept)));
  const hurt = x.figs.some(f => f.state === 'aktiv' && f.hp < f.maxHp), low = x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && f.hp / f.maxHp <= E.CFG.exhausted));
  const cheapest = Math.min(...Object.values(gift));
  return `<section class="card night">
    <h2>Nacht ${b.day}</h2>
    <p>Gunst: <b>${own.gunst}</b> · Mentor: ${own.mentor}× · Heilgrenze heute: ${pct(own.capPct || 0)}${own.kaelte ? ' · Kälte: Heilung halbiert' : ''}${own.hunger ? ' · Hunger: keine Geschenke' : ''}</p>
    ${partNew ? `<p class="hint">${esc(part.name)} spielt zum ersten Mal. Heute Nacht entscheidest du allein für euren Distrikt.</p>`
      : part ? `<p class="hint">${allyBoth ? 'Heilziel, Ziel-Distrikt und Bündnis' : 'Heilziel und Ziel-Distrikt'} gelten nur, wenn ${esc(part.name)} dasselbe wählt.</p>` : ''}
    ${tip('heilen', `Heile eine verletzte Figur. Pro Nacht bekommt sie höchstens ${pct(own.capPct || 0)} ihres Lebens zurück (Heilgrenze).`, hurt)}
    ${tip('kritisch', `Unter ${pct(E.CFG.exhausted)} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch und fällt am Morgen. Fallen beide Figuren, ist der Distrikt raus.`, low)}
    <h3>Wen heilen?</h3>
    ${seg('target', [[-1, 'Niemand'], ...x.figs.map((f, i) => [i, `${esc(f.name)} ${f.state === 'aktiv' ? Math.round(f.hp / f.maxHp * 100) + '%' : '(' + f.state + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
    ${myFig.state === 'aktiv' ? `<h3>${esc(myFig.name)} (deine Figur) macht</h3>
      ${seg('act', [['skill', esc(NIGHT[E.CARD[myFig.id].night])], ['rest', ACT.rest], ['partner', ACT.partner]], d.act)}` : `<p>Deine Figur ist ${esc(myFig.state)}.</p>`}
    ${own.mentor > 0 && can('mentor') ? `${tip('mentor', `Der Mentor verstärkt eine Heilung. Ihr könnt ihn in diesem Match noch ${own.mentor}× einsetzen.`)}<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>Mentor hilft beim Heilen (noch ${own.mentor}×)</button>` : ''}
    <h3>Geschenke</h3>
    ${tip('geschenk', 'Ihr habt genug Gunst für ein Geschenk. Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr.', own.gunst >= cheapest && !own.hunger)}
    <div class="seg">${['heal', 'weapon', 'food'].map(k => `<button class="${d.buy.includes(k) ? 'on' : ''}" data-a="buy" data-v="${k}" ${canBuy(k) ? '' : 'disabled'}>${GIFT[k]} (${gift[k]})</button>`).join('')}</div>
    <h3>Ziel-Distrikt morgen</h3>
    ${seg('mark', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.mark)}
    ${others.length >= 2 && can('buendnis') ? `${tip('buendnis', 'Bietet einem Distrikt ein Bündnis für den nächsten Tag an. Wer es im Kampf bricht (Verrat), verliert die Hälfte seiner Gunst.')}<h3>Bündnis anbieten</h3>
      ${own.lock > 0 ? '<p class="hint">Nach eurem Verrat seid ihr noch gesperrt.</p>' : seg('allyOffer', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.allyOffer)}` : ''}
    ${S.allyOffers.length && can('buendnis') ? `<h3>Angebote an euch</h3>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${esc(dname(o.from))} (${esc(o.name)}) annehmen</button>`).join('')}` : ''}
    ${po ? `<div class="partner ${agreeAll ? 'ok' : 'no'}"><b>${esc(po.name)} hat gewählt:</b>
      Heilen: ${po.target >= 0 ? esc(x.figs[po.target].name) : 'niemand'} · Ziel: ${po.mark ? esc(dname(po.mark)) : 'keins'}${allyBoth ? ` · Bündnis: ${po.allyOffer ? esc(dname(po.allyOffer)) : po.allyAccept ? 'nimmt ' + esc(dname(po.allyAccept)) + ' an' : 'keins'}` : ''}
      — ${agreeAll ? 'ihr seid euch einig ✓' : 'noch uneinig'} ${agreeAll ? '' : '<button class="small" data-a="agree">Übernehmen</button>'}</div>` : ''}
    <div class="row"><button data-a="suggest">Vorschlag</button><button class="primary" data-a="send">${S.sent ? 'Abgeschickt ✓' : 'Fertig'}</button></div>
    ${S.sent ? '<p class="hint">Du kannst bis zum Ende der Nacht noch ändern.</p>' : ''}
  </section>`;
}

// Erstes Match: Nacht ohne eigene Entscheidungen
function guidedNight(b, x, part) {
  const who = part && part.connected && part.level >= (S.levels ? S.levels.nacht : 1) ? esc(part.name) : 'Dein Betreuer';
  tut('betreuer');
  return `<section class="card night"><h2>Nacht ${b.day}</h2>
    <p class="tip">${who} entscheidet heute Nacht für euren Distrikt: wer geheilt wird und was eure Figuren tun. Ab dem nächsten Match entscheidest du selbst.</p>
    ${standings()}</section>`;
}

function morningView() {
  const m = S.morning || { fallen: [] };
  return `<section class="card"><h2>Morgen</h2>
    ${m.fallen.length ? m.fallen.map(f => `<p class="gong">🔔 Gongschlag: ${esc(f.name)} (${chip(f.d)}) ist gefallen.</p>`).join('') : '<p>Niemand ist gefallen.</p>'}
    ${tip('gong', 'Beim Gongschlag fällt eine Figur endgültig. Fallen beide Figuren eines Distrikts, ist er raus.', m.fallen.length > 0)}
    ${m.chute ? `<p>🪂 Ein Airdrop rettet eine Figur von ${chip(m.chute.d)}.</p>` : ''}
    ${standings()}</section>`;
}

function endView() {
  const r = S.result; if (!r) return '<p>Auswertung …</p>';
  const p = me(), order = Object.entries(r.places).sort((a, b) => a[1] - b[1]);
  return `<section class="card"><h2>${r.winner === (p && p.district) ? 'Gewonnen! 🏆' : 'Match vorbei'}</h2>
    <ol>${order.map(([d]) => `<li>${chip(d)}${d === r.winner ? ' 🏆' : ''}</li>`).join('')}</ol>
    <p>${r.days} Tage</p>
    ${p && S.levels && p.level < S.levels.nacht ? '<p class="tip">Gut gemacht! Im nächsten Match triffst du die Nacht-Entscheidungen selbst.</p>' : ''}
    <button class="primary" data-a="leave">Zurück zum Start</button>
    <button data-a="fb">Wie war's? Feedback geben</button></section>`;
}

// Menü (☰): Raum-Code, Regeln, Feedback, Verlassen
function menuView() {
  const s = st(), inMatch = s.phase !== 'lobby' && s.phase !== 'ende';
  return `<header><span>Menü</span><button class="small" data-a="menu">Schließen</button></header>
    <main><section class="card menu">
    <p class="big">Raum-Code <b>${esc(s.code)}</b></p>
    <button data-a="lex">Regeln</button>
    <button data-a="fb">Feedback geben</button>
    <button data-a="menu">Weiterspielen</button>
    ${inMatch ? '<button class="danger" data-a="quit">Match verlassen</button><p class="hint">Ein Bot spielt für dich weiter. Mit Name und Raum-Code kommst du wieder rein.</p>'
      : '<button class="danger" data-a="leave">Raum verlassen</button>'}
    </section></main>`;
}

// Feedback-Knopf: freier Text an den Server (landet in data/feedback.jsonl)
function feedbackView() {
  const done = S.fbState === 'danke';
  return `<header><span>Feedback</span><button class="small" data-a="fb">Schließen</button></header>
    <main><section class="card">
    ${done ? '<p class="tip">Danke! Dein Feedback ist angekommen.</p>' : `<p>Was gefällt dir, was nervt, was ist kaputt? Jason liest alles.</p>
      <textarea id="fbtext" maxlength="1000" rows="6" placeholder="Dein Feedback">${esc(S.form.fbtext)}</textarea>
      ${S.fbState === 'fehler' ? '<p class="error">Das hat nicht geklappt (leer oder zu viele Nachrichten).</p>' : ''}
      <button class="primary" data-a="fbSend" ${S.fbState === 'senden' ? 'disabled' : ''}>Senden</button>`}
    <p class="hint">Mit deinem Spielernamen und dem aktuellen Spielstand gespeichert.</p>
    </section></main>`;
}

// Regel-Lexikon: jederzeit erreichbar, Werte aus der Engine
function lexView() {
  const C = E.CFG, g = C.gift, base = C.base;
  const items = [
    ['Figuren', `Jeder Distrikt hat zwei Figuren. Nahkampf (●) hat ${base.N.hp} Leben als Grundwert, Fernkampf (▲) ${base.F.hp}, trifft dafür aus größerer Entfernung. Gold-, Silber- und Bronze-Karten sind unterschiedlich stark.`],
    ['Kampf', `Der Kampf läuft von selbst. Außerhalb des roten Rings verliert eine Figur ${C.edgeDps} Leben pro Sekunde, und der Ring wird kleiner.`],
    ['Punkte', 'Nach jedem Kampftag: die meisten Punkte für den Distrikt mit dem wenigsten Schaden, dazu je ein Punkt für den meisten Schaden und für jeden K.o.'],
    ['Heilen und Heilgrenze', `In der Nacht wird eine Figur geheilt. Pro Nacht bekommt sie höchstens ${pct(C.healCap)} ihres Lebens zurück; ab Tag 3 sinkt die Grenze jede Nacht um ${pct(C.healDecay)}. Heilkarten heben sie etwas an.`],
    [`${pct(C.exhausted)}-Regel`, `Unter ${pct(C.exhausted)} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch, kämpft nicht mehr und fällt am Morgen (Gongschlag).`],
    ['Ausscheiden', 'Fallen beide Figuren eines Distrikts, ist er raus.'],
    ['Mentor', `Der Mentor verstärkt eine Heilung um ${pct(C.mentorHeal)}, aber nie über die Heilgrenze hinaus. Jeder Distrikt hat ihn zweimal pro Match.`],
    ['Training', `Eine trainierte Figur hat +${pct(C.train)} Angriff, dafür hat der Distrikt einen Mentor-Einsatz weniger.`],
    ['Gunst und Geschenke', `Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr. Geschenke: ${GIFT.food} ${g.food}, ${GIFT.weapon} ${g.weapon}, ${GIFT.heal} ${g.heal} Gunst.`],
    ['Bündnis und Verrat', 'Ein Bündnis gilt für den nächsten Tag, wenn der andere Distrikt annimmt. Wer es im Kampf bricht, verliert die Hälfte seiner Gunst und kann zwei Nächte lang kein neues Bündnis schließen.'],
    ['Airdrop', 'Ab Tag 3 kann einmal pro Match ein Airdrop eine Figur in Not retten.'],
    ['Partner', 'Zwei Spieler in einem Distrikt steuern je eine Figur. Heilziel, Ziel-Distrikt und Bündnis gelten nur, wenn beide dasselbe wählen.'],
  ];
  return `<header><span>Regeln</span><button class="small" data-a="lex">Schließen</button></header>
    <main><section class="card lex">${items.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('')}</section></main>`;
}

function logView() {
  return `<details class="log"><summary>Log (${S.log.length})</summary><ul>${S.log.slice().reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
}

// ---------- Start ----------
render();
resume().then(room => { if (room) attach(room); }).catch(() => {});
