// Bausteine, die mehrere Bildschirme benutzen: Hinweise, Distrikt-Chip, Knopfreihen, Tabellen, Kopfzeile.
import { S, E, esc, st, me, dname } from './state.js';
import { seen } from './progress.js';
import { COLORS, PHASE } from './texts.js';

// Hinweis beim ersten Vorkommen: höchstens einer pro Bildschirm, wegtippbar, kommt nicht wieder
let tipShown = false;
export function resetTips() { tipShown = false; }
// Statistik: jeder Einstiegs-Schritt wird einmal als „gezeigt“ gemeldet (der Server zählt je Spieler nur einmal)
const tutSent = new Set();
export function tut(id, done = false) {
  const key = id + (done ? ':done' : '');
  if (!S.room || tutSent.has(key)) return;
  tutSent.add(key);
  queueMicrotask(() => S.room && S.room.send('tut', { id, done }));
}
export function tip(id, text, when = true) {
  if (!when || tipShown || seen(id)) return '';
  tipShown = true;
  tut(id);
  return `<div class="tip" data-tip="${id}"><p>${text}</p><button class="small" data-a="tip" data-id="${id}">Verstanden</button></div>`;
}
export const chip = d => `<span class="chip" style="--c:${COLORS[d] || '#888'}">${esc(dname(d))}</span>`;

export function seg(action, items, cur, dis = () => false) {
  return `<div class="seg">${items.map(([v, label]) => `<button class="${String(cur) === String(v) ? 'on' : ''}" data-a="${action}" data-v="${esc(v ?? '')}" ${dis(v) ? 'disabled' : ''}>${label}</button>`).join('')}</div>`;
}

export function standings() {
  return `<table class="stand">${S.board.districts.slice().sort((a, b) => b.points - a.points).map(x => `<tr class="${x.alive ? '' : 'out'}">
    <td>${chip(x.d)}</td><td>${x.points} P.</td><td>${x.figs.map(f => `<span class="fig s-${f.state}" title="${esc(f.name)}">${esc(f.name)} ${f.state === 'gefallen' ? '✝' : Math.round(f.hp / f.maxHp * 100) + '%'}</span>`).join(' ')}</td>
    <td>${x.ally ? '🤝 ' + esc(dname(x.ally)) : ''}</td></tr>`).join('')}</table>`;
}

export function logView() {
  return `<details class="log"><summary>Log (${S.log.length})</summary><ul>${S.log.slice().reverse().map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`;
}

export function header() {
  const s = st();
  return `<header><button class="small lexbtn" data-a="menu" aria-label="Menü">☰</button>
    <span class="ph">${esc(PHASE[s.phase] || s.phase)}${s.day ? ' · Tag ' + s.day : ''}</span>
    <span id="timer">${timerText()}</span><button class="small lexbtn" data-a="fb" aria-label="Feedback">💬</button></header>`;
}

// Restzeit der Phase als m:ss, gerechnet mit der Server-Uhr
export function timerText() {
  const s = st();
  if (!s || !s.deadline) return '';
  const left = Math.max(0, Math.ceil((s.deadline - (Date.now() + S.clock)) / 1000));
  return Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
}

// Distrikt-Leiste unter der Kopfzeile (wie im Prototyp): alle 4 Distrikte mit Punkten und den Lebensbalken
// beider Figuren, eigener Distrikt markiert. Feste Reihenfolge, damit jeder Distrikt seinen Platz behält.
// Im Kampf bewegt liveHp() die Balken mit den Snapshots, ohne neu zu zeichnen.
export function districtBar() {
  const b = S.board, s = st(), p = me();
  if (!b || !s || s.phase === 'lobby') return '';
  const figsKnown = s.phase !== 'auswahl'; // in der Auswahl stehen die Figuren noch nicht fest
  const order = E.D.map(d => b.districts.find(x => x.d === d)).filter(Boolean);
  return `<div class="dbar">${order.map(x => `<div class="dist ${x.alive ? '' : 'out'} ${p && x.d === p.district ? 'mine' : ''}" style="--c:${COLORS[x.d] || '#888'}">
    <div class="dtop"><span class="dname">${esc(x.name)}</span><span class="dpts">${x.points}</span></div>
    ${figsKnown ? x.figs.map(f => `<div class="hp ${f.state}" title="${esc(f.name)}"><i id="hp-${f.k}" style="width:${f.state === 'gefallen' ? 0 : Math.max(0, Math.round(f.hp / f.maxHp * 100))}%"></i></div>`).join('') : '<div class="hp"></div><div class="hp"></div>'}
    <div class="dtag">${p && x.d === p.district ? 'Du' : x.alive ? (x.ally ? '🤝 ' + esc(dname(x.ally)) : '') : 'raus'}</div>
  </div>`).join('')}</div>`;
}
// Lebensbalken im Kampf aus einem Snapshot nachführen (f: je Figur [x, y, Leben, …] in der Reihenfolge von S.day.figs)
let hpFrame = 0, hpSnap = null;
export function liveHp(snap) {
  hpSnap = snap;
  if (hpFrame) return;
  hpFrame = requestAnimationFrame(() => {
    hpFrame = 0;
    const figs = S.day && S.day.figs; if (!figs || !hpSnap) return;
    figs.forEach((f, i) => {
      const el = document.getElementById('hp-' + f.k), v = hpSnap.f[i];
      if (el && v) { el.style.width = Math.max(0, Math.round(v[2] / f.maxHp * 100)) + '%'; el.parentElement.classList.toggle('kritisch', v[2] <= 0); }
    });
  });
}
