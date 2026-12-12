// Anzeigetexte. Nur die Namen aus „Namen im Spiel“ (CLAUDE.md) verwenden: Airdrop, Super Gun, Wurfmesser, Gongschlag.
// Zahlen kommen nie von hier, sondern aus der Engine oder vom Server.

export const COLORS = { erz: '#e0823d', gru: '#4fae5c', sal: '#3f8fd6', fun: '#c95bd1' };
export const ROLE = { N: 'Nahkampf', F: 'Fernkampf' };
export const TIER = { G: 'Gold', S: 'Silber', B: 'Bronze' };
export const ABILITY = {
  cleave: 'Flächenschlag', shield: 'Schild', slow: 'Verlangsamt', execute: 'Trifft die Schwächsten',
  poison: 'Gift', stun: 'Betäubt', trap: 'Falle',
};
export const NIGHT = {
  forge: 'Schmieden', trap: 'Falle stellen', camo: 'Tarnen', heal20: 'Heilen (stark)', heal12: 'Heilen', repair: 'Reparieren',
};
export const ACT = { skill: 'Nachtfähigkeit', rest: 'Ausruhen', partner: 'Partner pflegen' };
export const EVENT = {
  ruhe: 'Ruhiger Tag', fuellhorn: 'Super Gun in der Mitte', feuer: 'Feuer', nebel: 'Nebel', flut: 'Flut',
  mutation: 'Mutation', kaelte: 'Kälte', hunger: 'Hunger', gewitter: 'Gewitter',
};
export const STATE = { aktiv: 'aktiv', kritisch: 'kritisch', gefallen: 'gefallen' };
export const PHASE = {
  lobby: 'Lobby', auswahl: 'Auswahl', tag: 'Kampf', bilanz: 'Bilanz', nacht: 'Nacht', morgen: 'Morgen', ende: 'Ende',
};
export const MODE = { quick: 'Schnell', classic: 'Klassisch' };
export const GIFT = { heal: 'Heil-Geschenk', weapon: 'Wurfmesser', food: 'Essen' };

// ---------- Kartenbeschreibungen (wie im Prototyp) ----------
// Alle Zahlen kommen aus der Engine (CFG wird übergeben); hier stehen nur die Sätze.
export const STARS = { G: '★★★', S: '★★', B: '★' };
const p100 = v => Math.round(v * 100) + ' %';
export const num = v => String(Math.round(v * 10) / 10).replace('.', ','); // 17.4 → „17,4“
// Kampf-Fähigkeit: [Name, Wirkung]
export function abilityText(ab, C) {
  const a = C.ab;
  switch (ab) {
    case 'shield': return [ABILITY.shield, `${p100(a.shield)} der Leben als Schild zu Beginn jedes Tages`];
    case 'cleave': return [ABILITY.cleave, `Gegner direkt neben dem Ziel bekommen ${p100(a.cleave.share)} des Schadens`];
    case 'slow': return [ABILITY.slow, `das Ziel läuft und schlägt ${num(a.slow.sec)} s lang ${p100(1 - a.slow.factor)} langsamer`];
    case 'poison': return [ABILITY.poison, `${num(a.poison.dps)} Schaden pro Sekunde für ${num(a.poison.sec)} s, bis ${a.poison.max}-fach`];
    case 'stun': return [ABILITY.stun, `alle ${num(a.stun.every)} s ist das Ziel ${num(a.stun.sec)} s lang betäubt`];
    case 'trap': return [ABILITY.trap, `betäubt zu Kampfbeginn den nächsten Gegner ${num(a.trap.sec)} s lang`];
    case 'execute': return [ABILITY.execute, 'greift in Reichweite immer den Gegner mit dem wenigsten Leben an'];
    default: return [null, 'keine Fähigkeit'];
  }
}
// Nacht-Fähigkeit: [Name, Wirkung]
export function nightText(n, C) {
  const P = C.prep;
  switch (n) {
    case 'heal20': case 'heal12': return [NIGHT[n], `heilt ${p100(C.night[n])}; solange die Figur lebt, steigt die Heilgrenze eures Distrikts um ${p100(C.healerBonus[n])}`];
    case 'repair': return [NIGHT.repair, `heilt ${p100(C.night.repair)} und gibt ${p100(P.repairShield)} Schild am nächsten Tag`];
    case 'forge': return [NIGHT.forge, `die Figur hat am nächsten Tag ${p100(P.forge - 1)} mehr Angriff`];
    case 'trap': return [NIGHT.trap, `betäubt am nächsten Tag zu Kampfbeginn den nächsten Gegner ${num(P.trapSec)} s lang`];
    case 'camo': return [NIGHT.camo, `die Figur ist am nächsten Tag die ersten ${num(P.camoSec)} s für Gegner unsichtbar`];
    default: return [NIGHT[n] || n, ''];
  }
}
// Nacht-Aktion der eigenen Figur: Wirkung (die Nachtfähigkeit selbst beschreibt nightText)
export function actText(a, C) {
  if (a === 'rest') return `wird sie heute geheilt, kommen ${p100(C.rest)} dazu`;
  if (a === 'partner') return `wird die andere Figur geheilt, kommen ${p100(C.partner)} dazu`;
  return '';
}
// Geschenke: Wirkung (Preis steht in C.gift)
export function giftText(k, C) {
  if (k === 'heal') return `heilt die gewählte Figur zusätzlich um ${p100(C.night.heal20)}`;
  if (k === 'weapon') return `deine Figur hat am nächsten Tag ${p100(C.prep.weapon - 1)} mehr Angriff`;
  if (k === 'food') return `deine Figur greift am nächsten Tag ${p100(C.prep.food - 1)} schneller an`;
  return '';
}
