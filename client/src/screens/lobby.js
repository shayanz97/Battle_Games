// Lobby: Spieler, Partnerwahl, Modus, Start
import { S, esc, st, me, players, can } from '../state.js';
import { tip } from '../ui.js';
import { t, modeName } from '../texts.js';

export function lobbyView() {
  const s = st(), p = me(), ps = players(), host = p && p.host;
  const mutual = q => q.partner === S.room.sessionId && p.partner === q.id;
  return `<section class="card">
    <p class="big">${t('lobby.code')} <b>${esc(s.code)}</b></p>
    <p class="hint">${t('lobby.share')}</p>
    <ul class="players">${ps.map(q => `<li>
      <span>${q.host ? '★ ' : ''}${esc(q.name)}${q.id === S.room.sessionId ? t('lobby.you') : ''}${q.level === 0 ? t('lobby.new') : ''}${q.connected ? '' : t('lobby.gone')}</span>
      ${q.id === S.room.sessionId ? '' : `<button class="small ${p.partner === q.id ? 'on' : ''}" data-a="partner" data-id="${q.id}">
        ${mutual(q) ? t('lobby.team') : p.partner === q.id ? t('lobby.chosen') : q.partner === S.room.sessionId ? t('lobby.wants') : t('lobby.choose')}</button>`}
    </li>`).join('')}</ul>
    <p>${t('lobby.seats', { n: ps.length })}</p>
    ${host && can('klassisch') ? `${tip('klassisch', t('lobby.tipClassic', { mode: modeName('classic') }))}<div class="row seg">${['quick', 'classic'].map(m => `<button class="${s.mode === m ? 'on' : ''}" data-a="mode" data-mode="${m}">${modeName(m)}</button>`).join('')}</div>`
      : `<p>${t('lobby.mode', { mode: modeName(s.mode) })}${host && S.levels ? t('lobby.classicLater', { mode: modeName('classic'), n: S.levels.klassisch + 1 }) : ''}</p>`}
    ${host ? `<button class="primary go" data-a="start">${t('lobby.start')}</button>` : `<p class="hint">${t('lobby.hostStarts')}</p>`}
    <button class="link" data-a="leave">${t('lobby.leave')}</button>
  </section>`;
}
