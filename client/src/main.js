// Browser-Client von Battle Games: Verbindung, Aktionen (Klicks) und welcher Bildschirm gezeigt wird.
// Zeigt an, was der Server schickt, und schickt nur Eingaben. Keine Spielregeln hier nachbauen.
// Bildschirme: screens/*.js · Bausteine: ui.js · Zustand: state.js · Texte: texts.js
import { Arena } from './arena.js';
import { createRoom, joinRoom, resume, forget, errorText } from './net.js';
import { finished, dismiss } from './progress.js';
import { S, esc, st, me, view, reset } from './state.js';
import { tut, resetTips, logView, header, timerText, districtBar, liveHp } from './ui.js';
import { startView } from './screens/start.js';
import { lobbyView } from './screens/lobby.js';
import { pickView } from './screens/pick.js';
import { tagView, tagSide } from './screens/fight.js';
import { bilanzView } from './screens/bilanz.js';
import { nightView } from './screens/night.js';
import { morningView } from './screens/morning.js';
import { endView } from './screens/end.js';
import { menuView, feedbackView, lexView } from './screens/menu.js';

const app = document.getElementById('app');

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
function stopArena() { if (view.arena) { view.arena.stop(); view.arena = null; } }

// ---------- Verbindung ----------
function attach(room) {
  S.room = room; S.error = '';
  preload3d();
  room.onStateChange(() => render());
  room.onMessage('started', () => {});
  room.onMessage('levels', l => { S.levels = l; render(); });
  room.onMessage('time', t => { S.clock = t - Date.now(); }); // Abstand Server-Uhr zu Handy-Uhr
  room.onMessage('feedbackDone', o => { S.fbState = o.ok ? 'danke' : 'fehler'; if (o.ok) S.form.fbtext = ''; render(); });
  room.onMessage('offers', o => { S.offers = o; S.partnerPick = null; S.pick = null; S.train = false; S.pickRejected = false; S.picked = false; render(); });
  room.onMessage('partnerPick', o => { S.partnerPick = o; render(); });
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
    const p = me(); if (view.arena) view.arena.setDay(d, p && p.district + p.fig);
    render();
  });
  room.onMessage('snap', s => { if (view.arena) view.arena.push(s); liveHp(s); });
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
const SCREENS = { start: startView, lobby: lobbyView, auswahl: pickView, tag: tagView, bilanz: bilanzView, nacht: nightView, morgen: morningView, ende: endView };
function render() {
  resetTips();
  const s = st(), phase = s ? s.phase : 'start';
  if (S.lex || (S.fb && S.room) || (S.menu && S.room && s)) {
    stopArena();
    app.dataset.screen = S.lex ? 'lexikon' : S.fb ? 'feedback' : 'menu';
    app.innerHTML = S.lex ? lexView() : S.fb ? feedbackView() : menuView(); return;
  }
  if (phase !== 'tag') stopArena();
  if (S.room && !s) { app.innerHTML = '<main><p>Verbinde …</p></main>'; app.dataset.screen = 'verbinde'; return; }
  if (phase === 'tag' && app.dataset.screen === 'tag') { document.getElementById('side').innerHTML = tagSide(); return; }
  app.dataset.screen = phase;
  const screen = SCREENS[phase] || startView;
  app.innerHTML = (s ? `<div class="top">${header()}${districtBar()}</div>` : '') + `<main>${S.error ? `<p class="error">${esc(S.error)}</p>` : ''}${screen()}</main>` + (s && s.phase !== 'lobby' ? logView() : '');
  if (phase === 'tag') {
    const p = me();
    view.arena = makeArena();
    if (S.day) view.arena.setDay(S.day, p && p.district + p.fig);
    view.arena.start();
    resetTips(); // Seitenleiste wird neu gebaut; ihr Hinweis soll erhalten bleiben
    document.getElementById('side').innerHTML = tagSide();
  }
}
// Countdown oben rechts, ohne den ganzen Bildschirm neu zu zeichnen
setInterval(() => {
  const el = document.getElementById('timer'); if (!el) return;
  el.textContent = timerText();
  const s = st(), left = s && s.deadline ? s.deadline - (Date.now() + S.clock) : Infinity;
  el.classList.toggle('low', left < 5500);
}, 250);

// ---------- Start ----------
render();
resume().then(room => { if (room) attach(room); }).catch(() => {});
