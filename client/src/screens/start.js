// Startseite: Name, Raum erstellen oder beitreten
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function startView() {
  const f = S.form;
  return `<section class="card start">
    <h1>Battle Games</h1>
    <label>Dein Name<input id="name" maxlength="16" autocomplete="nickname" value="${esc(f.name)}"></label>
    <button class="primary" data-a="solo" ${S.busy ? 'disabled' : ''}>Allein spielen</button>
    <p class="hint">Du steuerst beide Figuren eines Distrikts, die anderen Distrikte spielen Bots.</p>
    <div class="or">mit Freunden</div>
    <button data-a="create" ${S.busy ? 'disabled' : ''}>Raum erstellen</button>
    <div class="or">oder</div>
    <div class="row"><label>Raum-Code<input id="code" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(f.code)}"></label>
      <button data-a="join" ${S.busy ? 'disabled' : ''}>Beitreten</button></div>
    <button class="link" data-a="lex">Regeln</button>
  </section>`;
}
