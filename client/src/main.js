// Browser-Client von Battle Games (Schritt 2.4). Zeigt an, was der Server schickt, und schickt nur Eingaben.
// Keine Spielregeln hier nachbauen: Werte, Preise und Vorschläge kommen vom Server oder aus der Engine.
import * as Engine from '../../engine/arena-engine.js';
import { Arena } from './arena.js';
import { createRoom, joinRoom, resume, forget, errorText } from './net.js';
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
  form: { name: saved0 ? saved0.name : localStorage.getItem('battlegames.name') || '', code: saved0 ? saved0.code : '', mode: 'quick' }, // Eingaben überleben Neuzeichnen
  offers: null, pick: null, train: false, pickRejected: false,
  board: null, log: [], day: null, dayResult: null, morning: null, result: null,
  partner: null, allyOffers: [], draft: null, sent: false,
};
let arena = null;

// Zustand erst verwenden, wenn der Server ihn geschickt hat (direkt nach dem Beitritt ist er noch leer)
const st = () => (S.room && S.room.state && S.room.state.players && S.room.state.phase ? S.room.state : null);
const me = () => st() && st().players.get(S.room.sessionId);
function players() {
  const out = [];
  if (st()) st().players.forEach((p, id) => out.push({ id, name: p.name, host: p.host, connected: p.connected, district: p.district, fig: p.fig, partner: p.partner, ready: p.ready }));
  return out;
}
const dname = d => (S.board && S.board.districts.find(x => x.d === d) || {}).name || E.DNAME[d] || d;
const myDistrict = () => S.board && me() && S.board.districts.find(x => x.d === me().district);
const partnerOf = p => players().find(q => q.id !== S.room.sessionId && q.district === p.district && p.district);
const chip = d => `<span class="chip" style="--c:${COLORS[d] || '#888'}">${esc(dname(d))}</span>`;

// ---------- Verbindung ----------
function attach(room) {
  S.room = room; S.error = '';
  room.onStateChange(() => render());
  room.onMessage('started', () => {});
  room.onMessage('offers', o => { S.offers = o; S.pick = null; S.train = false; S.pickRejected = false; render(); });
  room.onMessage('rejected', o => { if (o.type === 'pick') { S.pick = null; S.pickRejected = true; } else S.error = 'Eingabe ungültig.'; render(); });
  room.onMessage('board', b => {
    S.board = b;
    S.log = b.resync ? b.log : S.log.concat(b.log || []);
    if (b.phase === 'bilanz') S.dayResult = b.dayResult;
    if (b.phase === 'morgen') S.morning = { fallen: b.fallen || [], chute: b.chute, allyBy: b.allyBy || {} };
    if (b.phase === 'nacht' && (!S.draft || S.draft.day !== b.day)) newDraft(b);
    if (b.phase === 'ende') S.result = { winner: b.winner, places: b.places, days: b.days };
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
  room.onMessage('result', r => { S.result = r; render(); });
  room.onLeave(code => {
    if (S.room !== room) return;
    S.room = null; S.error = code === 4000 || code === 1000 ? '' : 'Verbindung verloren. Mit Name und Raum-Code kannst du wieder einsteigen.';
    render();
  });
  render();
}
function reset() {
  Object.assign(S, { room: null, offers: null, pick: null, board: null, log: [], day: null, dayResult: null, morning: null, result: null, partner: null, allyOffers: [], draft: null, sent: false });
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
  create: () => { const { name, mode } = form(); run(async () => { if (!name) throw new Error('Bitte einen Namen eingeben.'); attach(await createRoom(name, mode)); }); },
  join: () => { const { name, code } = form(); run(async () => { if (!name || !code) throw new Error('Bitte Name und Raum-Code eingeben.'); attach(await joinRoom(code, name)); }); },
  partner: el => S.room.send('partner', me().partner === el.dataset.id ? '' : el.dataset.id),
  mode: el => S.room.send('mode', el.dataset.mode),
  start: () => S.room.send('start'),
  pick: el => { S.pick = el.dataset.card; S.pickRejected = false; S.room.send('pick', { card: S.pick, train: S.train }); render(); },
  train: () => { S.train = !S.train; if (S.pick) S.room.send('pick', { card: S.pick, train: S.train }); render(); },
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
  leave: async () => { const r = S.room; reset(); forget(); if (r) await r.leave(); render(); },
};
function setDraft(patch) { Object.assign(S.draft, patch); S.sent = false; render(); }
const form = () => {
  const f = { name: S.form.name.trim(), code: S.form.code.trim(), mode: S.form.mode };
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
  const s = st(), phase = s ? s.phase : 'start';
  if (phase !== 'tag' && arena) { arena.stop(); arena = null; }
  if (S.room && !s) { app.innerHTML = '<main><p>Verbinde …</p></main>'; app.dataset.screen = 'verbinde'; return; }
  if (phase === 'tag' && app.dataset.screen === 'tag') { document.getElementById('side').innerHTML = tagSide(); return; }
  app.dataset.screen = phase;
  const view = { start: startView, lobby: lobbyView, auswahl: pickView, tag: tagView, bilanz: bilanzView, nacht: nightView, morgen: morningView, ende: endView }[phase] || startView;
  app.innerHTML = (s ? header() : '') + `<main>${S.error ? `<p class="error">${esc(S.error)}</p>` : ''}${view()}</main>` + (s && s.phase !== 'lobby' ? logView() : '');
  if (phase === 'tag') {
    const p = me();
    arena = new Arena(document.getElementById('arena'));
    if (S.day) arena.setDay(S.day, p && p.district + p.fig);
    arena.start();
  }
}
function header() {
  const s = st(), p = me();
  return `<header><span class="code">Raum ${esc(s.code)}</span><span>${esc(PHASE[s.phase] || s.phase)}${s.day ? ' · Tag ' + s.day : ''}</span>
    <span id="timer"></span>${p && p.district ? chip(p.district) : ''}</header>`;
}
setInterval(() => {
  const el = document.getElementById('timer'), s = st();
  if (el) el.textContent = s && s.deadline ? Math.max(0, Math.ceil((s.deadline - Date.now()) / 1000)) + ' s' : '';
}, 250);

function startView() {
  const f = S.form;
  return `<section class="card start">
    <h1>Battle Games</h1>
    <label>Dein Name<input id="name" maxlength="16" autocomplete="nickname" value="${esc(f.name)}"></label>
    <div class="row"><label>Modus<select id="mode">${['quick', 'classic'].map(m => `<option value="${m}" ${f.mode === m ? 'selected' : ''}>${MODE[m]}</option>`).join('')}</select></label>
      <button data-a="create" ${S.busy ? 'disabled' : ''}>Raum erstellen</button></div>
    <div class="or">oder</div>
    <div class="row"><label>Raum-Code<input id="code" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(f.code)}"></label>
      <button data-a="join" ${S.busy ? 'disabled' : ''}>Beitreten</button></div>
  </section>`;
}

function lobbyView() {
  const s = st(), p = me(), ps = players(), host = p && p.host;
  const mutual = q => q.partner === S.room.sessionId && p.partner === q.id;
  return `<section class="card">
    <p class="big">Raum-Code <b>${esc(s.code)}</b></p>
    <p class="hint">Teile den Code mit deinen Freunden. Wer sich gegenseitig als Partner wählt, spielt zusammen in einem Distrikt.</p>
    <ul class="players">${ps.map(q => `<li>
      <span>${q.host ? '★ ' : ''}${esc(q.name)}${q.id === S.room.sessionId ? ' (du)' : ''}${q.connected ? '' : ' · getrennt'}</span>
      ${q.id === S.room.sessionId ? '' : `<button class="small ${p.partner === q.id ? 'on' : ''}" data-a="partner" data-id="${q.id}">
        ${mutual(q) ? 'Team ✓' : p.partner === q.id ? 'Partner gewählt' : q.partner === S.room.sessionId ? 'Will mit dir spielen' : 'Als Partner wählen'}</button>`}
    </li>`).join('')}</ul>
    <p>${ps.length} von 8 Plätzen · freie Plätze spielen Bots</p>
    <div class="row seg">${['quick', 'classic'].map(m => `<button class="${s.mode === m ? 'on' : ''}" data-a="mode" data-mode="${m}" ${host ? '' : 'disabled'}>${MODE[m]}</button>`).join('')}</div>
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
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id)).join('')}</div>
    <button class="toggle ${S.train ? 'on' : ''}" data-a="train">Training: +${pct(E.CFG.train)} Angriff, dafür ein Mentor-Einsatz weniger</button>
    <p class="hint">${S.pick ? 'Gewählt – du kannst bis zum Ende der Zeit noch wechseln.' : 'Ohne Wahl entscheidet ein Bot.'}</p>
  </section>`;
}

function tagView() {
  return `<section class="tag"><canvas id="arena"></canvas><div id="side">${tagSide()}</div></section>`;
}
function tagSide() {
  const d = S.day, p = me(); if (!d) return '';
  const ev = d.event ? EVENT[d.event.id] || d.event.id : '', ally = p && d.allies[p.district];
  return `<p class="banner">${d.finale ? 'Finale! ' : ''}${esc(ev)}${d.event && d.event.target ? ' – trifft ' + chip(d.event.target) : ''}</p>
    <p class="legend">● Nahkampf ▲ Fernkampf · weiß umrandet: deine Figur</p>
    ${ally ? `<p>Bündnis mit ${chip(ally)}</p><button class="danger" data-a="betray">Verrat!</button>` : ''}`;
}

function standings() {
  return `<table class="stand">${S.board.districts.slice().sort((a, b) => b.points - a.points).map(x => `<tr class="${x.alive ? '' : 'out'}">
    <td>${chip(x.d)}</td><td>${x.points} P.</td><td>${x.figs.map(f => `<span class="fig s-${f.state}" title="${esc(f.name)}">${esc(f.name)} ${f.state === 'gefallen' ? '✝' : Math.round(f.hp / f.maxHp * 100) + '%'}</span>`).join(' ')}</td>
    <td>${x.ally ? '🤝 ' + esc(dname(x.ally)) : ''}</td></tr>`).join('')}</table>`;
}
function bilanzView() {
  const r = S.dayResult || {};
  return `<section class="card"><h2>Bilanz Tag ${st().day}</h2>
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
  const d = S.draft, myFig = x.figs[p.fig], part = partnerOf(p), others = b.districts.filter(y => y.alive && y.d !== x.d);
  const gift = E.CFG.gift, cost = d.buy.reduce((s, k) => s + gift[k], 0);
  const canBuy = k => d.buy.includes(k) || (!own.hunger && cost + gift[k] <= own.gunst && (k !== 'heal' || d.target >= 0) && (k === 'heal' || myFig.state === 'aktiv'));
  const po = S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && same(po.mark, d.mark) && same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept);
  return `<section class="card night">
    <h2>Nacht ${b.day}</h2>
    <p>Gunst: <b>${own.gunst}</b> · Mentor: ${own.mentor}× · Heilgrenze heute: ${pct(own.capPct || 0)}${own.kaelte ? ' · Kälte: Heilung halbiert' : ''}${own.hunger ? ' · Hunger: keine Geschenke' : ''}</p>
    ${part ? `<p class="hint">Heilziel, Ziel-Distrikt und Bündnis gelten nur, wenn ${esc(part.name)} dasselbe wählt.</p>` : ''}
    <h3>Wen heilen?</h3>
    ${seg('target', [[-1, 'Niemand'], ...x.figs.map((f, i) => [i, `${esc(f.name)} ${f.state === 'aktiv' ? Math.round(f.hp / f.maxHp * 100) + '%' : '(' + f.state + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
    ${myFig.state === 'aktiv' ? `<h3>${esc(myFig.name)} (deine Figur) macht</h3>
      ${seg('act', [['skill', esc(NIGHT[E.CARD[myFig.id].night])], ['rest', ACT.rest], ['partner', ACT.partner]], d.act)}` : `<p>Deine Figur ist ${esc(myFig.state)}.</p>`}
    ${own.mentor > 0 ? `<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>Mentor hilft beim Heilen (noch ${own.mentor}×)</button>` : ''}
    <h3>Geschenke</h3>
    <div class="seg">${['heal', 'weapon', 'food'].map(k => `<button class="${d.buy.includes(k) ? 'on' : ''}" data-a="buy" data-v="${k}" ${canBuy(k) ? '' : 'disabled'}>${GIFT[k]} (${gift[k]})</button>`).join('')}</div>
    <h3>Ziel-Distrikt morgen</h3>
    ${seg('mark', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.mark)}
    ${others.length >= 2 ? `<h3>Bündnis anbieten</h3>
      ${own.lock > 0 ? '<p class="hint">Nach eurem Verrat seid ihr noch gesperrt.</p>' : seg('allyOffer', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.allyOffer)}` : ''}
    ${S.allyOffers.length ? `<h3>Angebote an euch</h3>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${esc(dname(o.from))} (${esc(o.name)}) annehmen</button>`).join('')}` : ''}
    ${po ? `<div class="partner ${agreeAll ? 'ok' : 'no'}"><b>${esc(po.name)} hat gewählt:</b>
      Heilen: ${po.target >= 0 ? esc(x.figs[po.target].name) : 'niemand'} · Ziel: ${po.mark ? esc(dname(po.mark)) : 'keins'} · Bündnis: ${po.allyOffer ? esc(dname(po.allyOffer)) : po.allyAccept ? 'nimmt ' + esc(dname(po.allyAccept)) + ' an' : 'keins'}
      — ${agreeAll ? 'ihr seid euch einig ✓' : 'noch uneinig'} ${agreeAll ? '' : '<button class="small" data-a="agree">Übernehmen</button>'}</div>` : ''}
    <div class="row"><button data-a="suggest">Vorschlag</button><button class="primary" data-a="send">${S.sent ? 'Abgeschickt ✓' : 'Fertig'}</button></div>
    ${S.sent ? '<p class="hint">Du kannst bis zum Ende der Nacht noch ändern.</p>' : ''}
  </section>`;
}

function morningView() {
  const m = S.morning || { fallen: [] };
  return `<section class="card"><h2>Morgen</h2>
    ${m.fallen.length ? m.fallen.map(f => `<p class="gong">🔔 Gongschlag: ${esc(f.name)} (${chip(f.d)}) ist gefallen.</p>`).join('') : '<p>Niemand ist gefallen.</p>'}
    ${m.chute ? `<p>🪂 Ein Airdrop rettet eine Figur von ${chip(m.chute.d)}.</p>` : ''}
    ${standings()}</section>`;
}

function endView() {
  const r = S.result; if (!r) return '<p>Auswertung …</p>';
  const p = me(), order = Object.entries(r.places).sort((a, b) => a[1] - b[1]);
  return `<section class="card"><h2>${r.winner === (p && p.district) ? 'Gewonnen! 🏆' : 'Match vorbei'}</h2>
    <ol>${order.map(([d]) => `<li>${chip(d)}${d === r.winner ? ' 🏆' : ''}</li>`).join('')}</ol>
    <p>${r.days} Tage</p>
    <button class="primary" data-a="leave">Zurück zum Start</button></section>`;
}

function logView() {
  return `<details class="log"><summary>Log (${S.log.length})</summary><ul>${S.log.slice().reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
}

// ---------- Start ----------
render();
resume().then(room => { if (room) attach(room); }).catch(() => {});
