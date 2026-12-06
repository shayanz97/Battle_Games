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
