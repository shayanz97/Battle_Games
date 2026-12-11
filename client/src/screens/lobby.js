// Lobby: Spieler, Partnerwahl, Modus, Start
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function lobbyView() {
  const s = st(), p = me(), ps = players(), host = p && p.host;
  const mutual = q => q.partner === S.room.sessionId && p.partner === q.id;
  return `<section class="card">
    <p class="big">Raum-Code <b>${esc(s.code)}</b></p>
    <p class="hint">Teile den Code mit deinen Freunden. Wer sich gegenseitig als Partner wählt, spielt zusammen in einem Distrikt.</p>
    <ul class="players">${ps.map(q => `<li>
      <span>${q.host ? '★ ' : ''}${esc(q.name)}${q.id === S.room.sessionId ? ' (du)' : ''}${q.level === 0 ? ' · neu' : ''}${q.connected ? '' : ' · getrennt'}</span>
      ${q.id === S.room.sessionId ? '' : `<button class="small ${p.partner === q.id ? 'on' : ''}" data-a="partner" data-id="${q.id}">
        ${mutual(q) ? 'Team ✓' : p.partner === q.id ? 'Partner gewählt' : q.partner === S.room.sessionId ? 'Will mit dir spielen' : 'Als Partner wählen'}</button>`}
    </li>`).join('')}</ul>
    <p>${ps.length} von 8 Plätzen · freie Plätze spielen Bots</p>
    ${host && can('klassisch') ? `${tip('klassisch', `Neu freigeschaltet: ${MODE.classic} – längere Matches.`)}<div class="row seg">${['quick', 'classic'].map(m => `<button class="${s.mode === m ? 'on' : ''}" data-a="mode" data-mode="${m}">${MODE[m]}</button>`).join('')}</div>`
      : `<p>Modus: <b>${MODE[s.mode]}</b>${host && S.levels ? ` · ${MODE.classic} gibt es ab dem ${S.levels.klassisch + 1}. Match.` : ''}</p>`}
    ${host ? `<button class="primary" data-a="start">Match starten</button>` : '<p class="hint">Der Host startet das Match.</p>'}
    <button class="link" data-a="leave">Raum verlassen</button>
  </section>`;
}
