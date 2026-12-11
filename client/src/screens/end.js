// Ende des Matches
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function endView() {
  const r = S.result; if (!r) return '<p>Auswertung …</p>';
  const p = me(), order = Object.entries(r.places).sort((a, b) => a[1] - b[1]);
  return `<section class="card"><h2>${r.winner === (p && p.district) ? 'Gewonnen! 🏆' : 'Match vorbei'}</h2>
    <ol>${order.map(([d]) => `<li>${chip(d)}${d === r.winner ? ' 🏆' : ''}</li>`).join('')}</ol>
    <p>${r.days} Tage</p>
    ${p && S.levels && p.level < S.levels.nacht ? '<p class="tip">Gut gemacht! Im nächsten Match triffst du die Nacht-Entscheidungen selbst.</p>' : ''}
    <button class="primary" data-a="leave">Zurück zum Start</button>
    <button data-a="fb">Wie war's? Feedback geben</button></section>`;
}
