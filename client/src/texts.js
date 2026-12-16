// Namen und Beschreibungen für die Anzeige. Die Sätze stehen in lang/<sprache>.js (über t()),
// die Zahlen kommen aus der Engine (CFG wird übergeben) oder vom Server.
import { t, has, hasOwn, num, pct } from './i18n.js';
import de from './lang/de.js';
export { t, num, pct };

export const COLORS = { erz: '#e0823d', gru: '#4fae5c', sal: '#3f8fd6', fun: '#c95bd1' };
export const STARS = { G: '★★★', S: '★★', B: '★' };

// Namen nach Schlüssel
export const districtName = d => (has('district.' + d) ? t('district.' + d) : d);
// Kartennamen stehen in der Engine (deutsch); eine Sprache kann sie mit card.<id> überschreiben
export const cardName = (id, fallback) => (has('card.' + id) ? t('card.' + id) : fallback || id);
export const roleName = r => t('role.' + r);
export const tierName = x => t('tier.' + x);
export const nightName = n => (has('night.' + n) ? t('night.' + n) : n);
export const actName = a => t('act.' + a);
export const eventName = e => (has('event.' + e) ? t('event.' + e) : e);
export const stateName = s => t('state.' + s);
export const phaseName = p => (has('phase.' + p) ? t('phase.' + p) : p);
export const modeName = m => t('mode.' + m);
export const giftName = k => t('gift.' + k);

// Kampf-Fähigkeit: [Name, Wirkung]
export function abilityText(ab, C) {
  const a = C.ab, T = (k, p) => t('abilityText.' + k, p);
  switch (ab) {
    case 'shield': return [t('ability.shield'), T('shield', { pct: pct(a.shield) })];
    case 'cleave': return [t('ability.cleave'), T('cleave', { pct: pct(a.cleave.share) })];
    case 'slow': return [t('ability.slow'), T('slow', { sec: num(a.slow.sec), pct: pct(1 - a.slow.factor) })];
    case 'poison': return [t('ability.poison'), T('poison', { dps: num(a.poison.dps), sec: num(a.poison.sec), max: a.poison.max })];
    case 'stun': return [t('ability.stun'), T('stun', { every: num(a.stun.every), sec: num(a.stun.sec) })];
    case 'trap': return [t('ability.trap'), T('trap', { sec: num(a.trap.sec) })];
    case 'execute': return [t('ability.execute'), T('execute')];
    default: return [null, t('ability.none')];
  }
}
// Nacht-Fähigkeit: [Name, Wirkung]
export function nightText(n, C) {
  const P = C.prep, T = (k, p) => t('nightText.' + k, p);
  switch (n) {
    case 'heal20': case 'heal12': return [nightName(n), T('heal', { pct: pct(C.night[n]), bonus: pct(C.healerBonus[n]) })];
    case 'repair': return [nightName(n), T('repair', { pct: pct(C.night.repair), shield: pct(P.repairShield) })];
    case 'forge': return [nightName(n), T('forge', { pct: pct(P.forge - 1) })];
    case 'trap': return [nightName(n), T('trap', { sec: num(P.trapSec) })];
    case 'camo': return [nightName(n), T('camo', { sec: num(P.camoSec) })];
    default: return [nightName(n), ''];
  }
}
// Nacht-Aktion der eigenen Figur: Wirkung (die Nachtfähigkeit selbst beschreibt nightText)
export function actText(a, C, who) {
  if (a === 'rest') return t('actText.rest', { pct: pct(C.rest) });
  if (a === 'partner') return t('actText.partner', { pct: pct(C.partner) });
  if (a === 'rescue') return t('actText.rescue', { name: who || '', pct: pct(C.rescue.hp), gunst: C.rescue.gunst });
  return '';
}
// Geschenke: Wirkung (Preis steht in C.gift); who = Name der Figur, sonst „deine Figur“
export function giftText(k, C, who) {
  who = who || t('giftText.you');
  if (k === 'heal') return t('giftText.heal', { who, pct: pct(C.shop.heal) });
  if (k === 'weapon') return t('giftText.weapon', { who, pct: pct(C.prep.weapon - 1) });
  if (k === 'food') return t('giftText.food', { who, pct: pct(C.prep.food - 1) });
  if (k === 'armor') return t('giftText.armor', { who, pct: pct(C.shop.armor) });
  if (k === 'smoke') return t('giftText.smoke', { who, sec: num(C.shop.smokeSec) });
  return '';
}
// Log-Zeile aus einem Engine-Ereignis ({ k, day, … }); alte Text-Zeilen bleiben, wie sie sind
export function logText(e, cardFallback = id => id) {
  if (typeof e === 'string') return e;
  if (!e || !e.k) return '';
  // Hat die Sprache keinen eigenen Log-Text, bleibt die ganze Zeile deutsch (auch die Namen)
  const own = hasOwn('log.' + e.k), dn = d => (own ? districtName(d) : de['district.' + d] || d);
  return t('log.' + e.k, {
    day: e.day, from: dn(e.from), to: dn(e.to), d: dn(e.d),
    n: e.n ?? '', item: e.item ? giftName(e.item) : '', left: e.left ?? '',
    card: e.card ? (own ? cardName(e.card, cardFallback(e.card)) : cardFallback(e.card)) : '', bonus: e.bonus !== undefined ? (own ? pct(e.bonus) : Math.round(e.bonus * 100) + ' %') : '',
  });
}
