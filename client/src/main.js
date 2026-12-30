// Browser-Client von Battle Games: Verbindung, Aktionen (Klicks) und welcher Bildschirm gezeigt wird.
// Zeigt an, was der Server schickt, und schickt nur Eingaben. Keine Spielregeln hier nachbauen.
// Bildschirme: screens/*.js · Bausteine: ui.js · Zustand: state.js · Texte: texts.js
import { Arena } from './arena.js';
import { createRoom, joinRoom, resume, forget, errorText } from './net.js';
import { finished, dismiss } from './progress.js';
import { S, esc, st, me, both, view, reset, firstMatch } from './state.js';
import { t, has, setLang } from './i18n.js';
import { tut, resetTips, logView, header, timerText, districtBar, liveHp, flowBar } from './ui.js';
import { startView } from './screens/start.js';
import { lobbyView } from './screens/lobby.js';
import { pickView } from './screens/pick.js';
import { tagView, tagSide } from './screens/fight.js';
import { bilanzView } from './screens/bilanz.js';
import { nightView } from './screens/night.js';
import { prepView } from './screens/prep.js';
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
  room.onMessage('offers', o => { S.offers = o; S.partnerPick = null; S.pick = null; S.train = false; S.picks = []; S.trainCards = []; S.pickRejected = false; S.picked = false; render(); });
  room.onMessage('partnerPick', o => { S.partnerPick = o; render(); });
  room.onMessage('rejected', o => { if (o.type === 'pick') { S.pick = null; S.picks = []; S.picked = false; S.pickRejected = true; } else S.error = o.type === 'buy' ? t('err.buy') : t('err.input'); render(); });
  room.onMessage('board', b => {
    S.board = b;
    S.log = b.resync ? b.log : S.log.concat(b.log || []);
    if (b.phase === 'bilanz') S.dayResult = b.dayResult;
    if (b.phase === 'vorbereitung' && b.guidedBuys) S.guidedBuys = { day: b.day, buys: b.guidedBuys }; // was der Betreuer gekauft hat
    if (b.phase === 'morgen') S.morning = { fallen: b.fallen || [], chute: b.chute, allyBy: b.allyBy || {} };
    if (b.phase === 'nacht' && (!S.draft || S.draft.day !== b.day)) newDraft(b);
    if (b.phase === 'ende') { S.result = { winner: b.winner, places: b.places, days: b.days }; finished(room.roomId); }
    render();
  });
  room.onMessage('day', d => {
    S.day = d; S.lastSnap = null; S.partner = null; S.allyOffers = []; S.used = {};
    const p = me(); if (view.arena) view.arena.setDay(d, p && p.district + p.fig);
    render();
  });
  room.onMessage('snap', s => { (s.fx || []).forEach(e => { if (e.k === 'txt' && has('fx.' + e.v)) e.v = t('fx.' + e.v); }); S.lastSnap = s; if (view.arena) view.arena.push(s); liveHp(s); });
  room.onMessage('partnerOrders', o => { S.partner = o; render(); });
  room.onMessage('allyOffer', o => { if (!S.allyOffers.some(a => a.from === o.from)) S.allyOffers.push(o); render(); });
  room.onMessage('result', r => { S.result = r; finished(room.roomId); render(); });
  room.onLeave(code => {
    if (S.room !== room) return;
    S.room = null; S.error = code === 4000 || code === 1000 ? '' : t('err.lost');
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
    acts: { 0: (sg.act && sg.act[0]) || 'skill', 1: (sg.act && sg.act[1]) || 'skill' }, // Einzelspieler: beide Figuren
    mentor: false, mark: sg.mark ?? null, allyOffer: null, allyAccept: null, giftAlly: 0, planBetray: false, watch: false,
  };
  S.sent = false; S.partner = null; S.allyOffers = [];
}
// Käufe im Entwurf: 'heal' oder 'weapon'/'food' (eigene Figur), im Einzelspieler 'weapon:0', 'food:1' usw.
function orders() {
  const d = S.draft, fig = me().fig, solo = both();
  return { target: d.target, act: solo ? { ...d.acts } : { [fig]: d.act }, mentor: d.mentor, mark: d.mark, allyOffer: d.allyOffer, allyAccept: d.allyAccept, giftAlly: d.giftAlly || 0, planBetray: !!d.planBetray, watch: !!d.watch };
}
// Einzelspieler: beide Karten und Training schicken
function sendPicks(ready) {
  S.room.send('pick', { cards: S.picks, train: S.picks.map(c => S.trainCards.includes(c)), ...(ready ? {} : { ready: false }) });
}

// ---------- Aktionen (Klicks) ----------
const actions = {
  create: () => { const { name } = form(); run(async () => { if (!name) throw new Error(t('err.name')); attach(await createRoom(name, 'quick')); }); },
  // Einzelspieler: eigener Raum, sofort starten; die anderen 3 Distrikte spielen Bots
  solo: () => { const { name } = form(); run(async () => { if (!name) throw new Error(t('err.name')); const room = await createRoom(name, 'quick'); attach(room); room.send('start'); }); },
  join: () => { const { name, code } = form(); run(async () => { if (!name || !code) throw new Error(t('err.nameCode')); attach(await joinRoom(code, name)); }); },
  partner: el => S.room.send('partner', me().partner === el.dataset.id ? '' : el.dataset.id),
  mode: el => S.room.send('mode', el.dataset.mode),
  start: () => S.room.send('start'),
  // Antippen wählt nur aus (zählt, falls die Zeit abläuft); erst „Bereit“ schließt die Wahl ab
  pick: el => {
    if (both()) { // 2 von 4: antippen wählt oder nimmt zurück; bei 2 gewählten ersetzt die neue die zweite
      const c = el.dataset.card, p = S.picks;
      S.picks = p.includes(c) ? p.filter(x => x !== c) : p.length < 2 ? p.concat(c) : [p[0], c];
      S.trainCards = S.trainCards.filter(x => S.picks.includes(x));
      S.picked = false; S.pickRejected = false; if (S.picks.length) sendPicks(false); render(); return;
    }
    S.pick = el.dataset.card; S.picked = false; S.pickRejected = false; S.room.send('pick', { card: S.pick, train: S.train, ready: false }); render(); },
  trainCard: el => { const c = el.dataset.card; S.trainCards = S.trainCards.includes(c) ? S.trainCards.filter(x => x !== c) : S.trainCards.concat(c); S.picked = false; sendPicks(false); render(); },
  train: () => { S.train = !S.train; S.picked = false; if (S.pick) S.room.send('pick', { card: S.pick, train: S.train, ready: false }); render(); },
  ready: () => {
    if (both()) { if (S.picks.length !== 2) return; S.picked = true; sendPicks(true); render(); return; }
    if (!S.pick) return; S.picked = true; S.room.send('pick', { card: S.pick, train: S.train }); render(); },
  menu: () => { S.menu = !S.menu; render(); },
  quit: () => { if (confirm(t('confirm.quit'))) actions.leave(); },
  target: el => setDraft({ target: +el.dataset.v }),
  act: el => (el.dataset.fig !== undefined ? setDraft({ acts: { ...S.draft.acts, [el.dataset.fig]: el.dataset.v } }) : setDraft({ act: el.dataset.v })),
  mentor: () => setDraft({ mentor: !S.draft.mentor }),
  mark: el => setDraft({ mark: el.dataset.v || null }),
  allyOffer: el => setDraft({ allyOffer: el.dataset.v || null }),
  allyAccept: el => setDraft({ allyAccept: S.draft.allyAccept === el.dataset.v ? null : el.dataset.v }),
  giftAlly: el => setDraft({ giftAlly: +el.dataset.v }),
  planBetray: () => setDraft({ planBetray: !S.draft.planBetray }),
  watch: () => setDraft({ watch: !S.draft.watch }),
  suggest: () => { newDraft(S.board); render(); },
  agree: () => { const o = S.partner; setDraft({ target: o.target ?? -1, mark: o.mark ?? null, allyOffer: o.allyOffer, allyAccept: o.allyAccept, giftAlly: o.giftAlly || 0, planBetray: !!o.planBetray }); },
  send: () => { S.room.send('orders', orders()); S.sent = true; render(); },
  stance: el => { const p = me(), i = +el.dataset.fig; S.stance = { ...(S.stance || {}), [p.district + i]: el.dataset.v }; S.room.send('stance', { fig: i, s: el.dataset.v }); render(); },
  cmd: el => { const p = me(), i = +el.dataset.fig; S.used = { ...(S.used || {}), [p.district + i + el.dataset.v]: true }; S.room.send('cmd', { fig: i, k: el.dataset.v }); render(); },
  shop: el => S.room.send('buy', { i: +el.dataset.fig, k: el.dataset.v }),
  shopDone: () => S.room.send('shopDone'),
  next: () => S.room.send('next'),
  betray: () => { if (confirm(t('confirm.betray'))) S.room.send('betray'); },
  lang: el => { setLang(el.dataset.v); render(); },
  tip: el => { dismiss(el.dataset.id); tut(el.dataset.id, true); render(); },
  fb: () => { S.fb = !S.fb; S.menu = false; S.fbState = ''; render(); },
  fbSend: () => {
    const text = S.form.fbtext.trim();
    if (!text || !S.room) return;
    S.fbState = 'senden'; S.room.send('feedback', { text }); render();
  },
  lex: () => { S.lex = !S.lex; S.menu = false; render(); },
  // „Mehr“ an einem Hinweis: Lexikon öffnen und zum passenden Eintrag springen
  lexAt: el => { S.lex = el.dataset.k; S.menu = false; render(); },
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
const SCREENS = { start: startView, lobby: lobbyView, auswahl: pickView, tag: tagView, bilanz: bilanzView, vorbereitung: prepView, nacht: nightView, morgen: morningView, ende: endView };
function render() {
  resetTips();
  const s = st(), phase = s ? s.phase : 'start';
  if (S.lex || (S.fb && S.room) || (S.menu && S.room && s)) {
    stopArena();
    app.dataset.screen = S.lex ? 'lexikon' : S.fb ? 'feedback' : 'menu';
    app.innerHTML = S.lex ? lexView() : S.fb ? feedbackView() : menuView();
    if (typeof S.lex === 'string') { const h = document.getElementById('lex-' + S.lex); if (h) h.scrollIntoView(); S.lex = true; }
    return;
  }
  if (phase !== 'tag') stopArena();
  if (S.room && !s) { app.innerHTML = `<main><p>${t('ui.connecting')}</p></main>`; app.dataset.screen = 'verbinde'; return; }
  if (phase === 'tag' && app.dataset.screen === 'tag') { document.getElementById('side').innerHTML = tagSide(); reportHold(); return; }
  app.dataset.screen = phase;
  const screen = SCREENS[phase] || startView;
  app.innerHTML = (s ? `<div class="top">${header()}${districtBar()}${firstMatch() ? flowBar() : ''}</div>` : '') + `<main>${S.error ? `<p class="error">${esc(S.error)}</p>` : ''}${screen()}</main>` + (s && s.phase !== 'lobby' ? logView() : '');
  if (phase === 'tag') {
    const p = me();
    view.arena = makeArena();
    if (S.day) view.arena.setDay(S.day, p && (p.both ? [p.district + 0, p.district + 1] : p.district + p.fig));
    if (S.lastSnap && S.day) view.arena.push(S.lastSnap); // Startaufstellung, falls der Kampf noch wartet
    view.arena.start();
    resetTips(); // Seitenleiste wird neu gebaut; ihr Hinweis soll erhalten bleiben
    document.getElementById('side').innerHTML = tagSide();
  }
  reportHold();
}
// Allein-Spielen: dem Server melden, ob gerade ein Hinweis-Fenster offen ist (dann hält er Uhr und Kampf an)
let lastHold = '';
function reportHold() {
  const s = st(), p = me();
  if (!S.room || !s || !p || !p.both) return;
  const on = !!app.querySelector('[data-tip]'), key = `${s.phase}:${s.day}:${on}`;
  if (key === lastHold) return;
  lastHold = key;
  S.room.send('hold', { on, phase: s.phase, day: s.day });
}
// Countdown oben rechts, ohne den ganzen Bildschirm neu zu zeichnen
setInterval(() => {
  const el = document.getElementById('timer'); if (!el) return;
  el.textContent = timerText();
  const s = st(), left = s && s.deadline ? s.deadline - (Date.now() + S.clock) : Infinity;
  el.classList.toggle('low', !!(s && !s.paused) && left < 5500);
  el.classList.toggle('paused', !!(s && s.paused));
}, 250);

// ---------- Start ----------
render();
resume().then(room => { if (room) attach(room); }).catch(() => {});
