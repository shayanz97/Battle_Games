// Zustand des Clients und Hilfen zum Lesen. Keine Spielregeln: Werte kommen vom Server oder aus der Engine.
import * as Engine from '../../engine/arena-engine.js';
import { played } from './progress.js';
import { districtName } from './texts.js';
export { pct } from './i18n.js';

// Entwicklung: Engine setzt window.ArenaEngine; im Build wird sie als CommonJS-Modul eingebunden.
export const E = window.ArenaEngine || Engine.default || Engine; // nur Konstanten lesen (Werte, Namen), nie Regeln ausführen

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const saved0 = JSON.parse(sessionStorage.getItem('battlegames.session') || 'null');
export const S = {
  room: null, error: '', busy: false,
  form: { name: saved0 ? saved0.name : localStorage.getItem('battlegames.name') || '', code: saved0 ? saved0.code : '', fbtext: '' }, // Eingaben überleben Neuzeichnen
  offers: null, pick: null, train: false, picks: [], trainCards: [], pickRejected: false, picked: false, menu: false, clock: 0,
  board: null, log: [], day: null, dayResult: null, morning: null, result: null,
  partner: null, partnerPick: null, allyOffers: [], draft: null, sent: false,
  levels: null, lex: false, // Freischalt-Stufen vom Server · Regel-Lexikon offen
  fb: false, fbState: '', // Feedback-Fenster offen · '' | 'senden' | 'danke' | 'fehler'
};
// Laufende Kampfanzeige (2D oder 3D), gesetzt von main.js
export const view = { arena: null };

export function reset() {
  Object.assign(S, { room: null, menu: false, picked: false, offers: null, pick: null, picks: [], trainCards: [], partnerPick: null, board: null, log: [], day: null, dayResult: null, morning: null, result: null, partner: null, allyOffers: [], draft: null, sent: false, stance: null });
}

// Zustand erst verwenden, wenn der Server ihn geschickt hat (direkt nach dem Beitritt ist er noch leer)
export const st = () => (S.room && S.room.state && S.room.state.players && S.room.state.phase ? S.room.state : null);
export const me = () => st() && st().players.get(S.room.sessionId);
export function players() {
  const out = [];
  if (st()) st().players.forEach((p, id) => out.push({ id, name: p.name, host: p.host, connected: p.connected, district: p.district, fig: p.fig, partner: p.partner, ready: p.ready, level: p.level }));
  return out;
}
export const dname = d => districtName(d);
export const both = () => !!(me() && me().both); // Einzelspieler: steuert beide Figuren
export const myDistrict = () => S.board && me() && S.board.districts.find(x => x.d === me().district);
export const partnerOf = p => players().find(q => q.id !== S.room.sessionId && q.district === p.district && p.district);
// Freischalt-Leiter (Skill onboarding-ladder): Stufen kommen vom Server, das Level des Spielers ebenso.
// S.levels = { Schlüssel: ab Match, day: { Schlüssel: ab Tag in diesem Match }, room: [Schlüssel, die für den ganzen Raum gelten] }
const lv = () => (me() ? me().level : played());
// Macht ein Spieler mit diesem Level k heute schon selbst? (wie unlocked() im Server)
export const canFor = (level, k) => {
  const L = S.levels; if (!L || !(k in L)) return false;
  const s = st(), day = s ? s.day : 0;
  return level > L[k] || (level === L[k] && day >= ((L.day || {})[k] || 0));
};
export const can = k => { // bis die Stufen vom Server da sind: noch nichts freigeschaltet
  const L = S.levels, s = st(), room = L && (L.room || []).includes(k) && s && s.phase !== 'lobby';
  return canFor(room ? s.level : lv(), k);
};
// Erstes Match: Schritt-Leiste, Empfehlung, keine Karten-Details
export const firstMatch = () => lv() === 0;
