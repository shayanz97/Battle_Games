// Morgen: Gongschlag, Airdrop
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function morningView() {
  const m = S.morning || { fallen: [] };
  return `<section class="card"><h2>Morgen</h2>
    ${m.fallen.length ? m.fallen.map(f => `<p class="gong">🔔 Gongschlag: ${esc(f.name)} (${chip(f.d)}) ist gefallen.</p>`).join('') : '<p>Niemand ist gefallen.</p>'}
    ${tip('gong', 'Beim Gongschlag fällt eine Figur endgültig. Fallen beide Figuren eines Distrikts, ist er raus.', m.fallen.length > 0)}
    ${m.chute ? `<p>🪂 Ein Airdrop rettet eine Figur von ${chip(m.chute.d)}.</p>` : ''}
    ${standings()}</section>`;
}
