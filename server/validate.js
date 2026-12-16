// Eingaben der Clients prüfen (Schritt 2.2). Alles, was nicht exakt passt, wird verworfen.
// Regeln (Gunst reicht? Figur aktiv? Heilgrenze?) prüft danach die Engine selbst; hier geht es um Form und Zuständigkeit:
// jeder Spieler darf nur für seinen Distrikt und nur für seine eigene Figur entscheiden.
const E = require('../engine/arena-engine.js');

const ACTS = ['skill', 'rest', 'partner', 'rescue'];
const MAX_BUY = 3;
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

// Ein anderer, noch lebender Distrikt?
function otherAlive(m, d, v) { return typeof v === 'string' && v !== d && m.districts.some(x => x.d === v && x.alive); }

// Kartenwahl: { card, train }
function cleanPick(m, d, msg) {
  if (!isObj(msg) || typeof msg.card !== 'string' || !m.offers[d] || !m.offers[d].includes(msg.card)) return null;
  return { card: msg.card, train: msg.train === true };
}

// Kartenwahl im Einzelspieler: { cards: [Karte, Karte], train: [bool, bool] }, 1–2 verschiedene Karten aus dem Angebot
function cleanPicks(m, d, msg) {
  if (!isObj(msg) || !Array.isArray(msg.cards) || !m.offers[d]) return null;
  const cards = msg.cards.slice(0, 2);
  if (!cards.length || !cards.every(c => typeof c === 'string' && m.offers[d].includes(c)) || cards[0] === cards[1]) return null;
  const tr = Array.isArray(msg.train) ? msg.train : [];
  return { cards, train: [tr[0] === true, tr[1] === true] };
}

// Nachtbefehle eines Spielers (Format wie botOrders). Rückgabe: sauberes Objekt oder null.
// Fehlende Angaben bedeuten: keine Heilung, kein Bündnis, Ziel-Distrikt ohne Meinung.
// fig: Index der eigenen Figur, im Einzelspieler [0, 1] (beide Figuren)
function cleanOrders(m, d, fig, msg) {
  const figs = [].concat(fig), x = m.districts.find(y => y.d === d);
  if (!isObj(msg) || !x) return null;
  const o = { target: -1, act: {}, mentor: msg.mentor === true, buy: [], allyOffer: null, allyAccept: null };
  if (Number.isInteger(msg.target) && msg.target >= 0 && msg.target < x.figs.length) o.target = msg.target;
  if (isObj(msg.act)) for (const f of figs) if (ACTS.includes(msg.act[f])) o.act[f] = msg.act[f];
  if (Array.isArray(msg.buy)) {
    for (const b of msg.buy.slice(0, MAX_BUY)) {
      if (!isObj(b)) continue;
      if (b.k === 'heal' && !o.buy.some(c => c.k === 'heal')) o.buy.push({ k: 'heal' });
      else if ((b.k === 'weapon' || b.k === 'food') && figs.includes(b.i)) o.buy.push({ k: b.k, i: b.i }); // nur für eigene Figuren
    }
  }
  if (msg.mark === null || otherAlive(m, d, msg.mark)) o.mark = msg.mark; // sonst: keine Meinung zum Ziel-Distrikt
  if (otherAlive(m, d, msg.allyOffer)) o.allyOffer = msg.allyOffer;
  if (otherAlive(m, d, msg.allyAccept)) o.allyAccept = msg.allyAccept;
  if (Array.isArray(msg.rush)) { const r = figs.filter(f => msg.rush.includes(f)); if (r.length) o.rush = r; }
  return o;
}

module.exports = { cleanPick, cleanPicks, cleanOrders, otherAlive, MAX_BUY };
