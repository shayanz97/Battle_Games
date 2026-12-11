// Bilanz nach dem Kampftag
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function bilanzView() {
  const r = S.dayResult || {};
  return `<section class="card"><h2>Bilanz Tag ${st().day}</h2>
    ${tip('bilanz', 'Nach jedem Kampftag gibt es Punkte: die meisten für den Distrikt, der am wenigsten Schaden genommen hat. Extra-Punkte gibt es für den meisten Schaden und für jeden K.o.')}
    <ul>${Object.entries(r).sort((a, b) => b[1] - a[1]).map(([d, v]) => `<li>${chip(d)} +${v} Punkte</li>`).join('')}</ul>
    ${standings()}</section>`;
}
