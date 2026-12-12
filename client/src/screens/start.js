// Startseite: Name, allein spielen, Raum erstellen oder beitreten
import { S, esc } from '../state.js';
import { t } from '../texts.js';

export function startView() {
  const f = S.form;
  return `<section class="card start">
    <h1>Battle Games</h1>
    <label>${t('start.name')}<input id="name" maxlength="16" autocomplete="nickname" value="${esc(f.name)}"></label>
    <button class="primary" data-a="solo" ${S.busy ? 'disabled' : ''}>${t('start.solo')}</button>
    <p class="hint">${t('start.soloHint')}</p>
    <div class="or">${t('start.friends')}</div>
    <button data-a="create" ${S.busy ? 'disabled' : ''}>${t('start.create')}</button>
    <div class="or">${t('start.or')}</div>
    <div class="row"><label>${t('start.code')}<input id="code" inputmode="numeric" maxlength="4" pattern="[0-9]*" value="${esc(f.code)}"></label>
      <button data-a="join" ${S.busy ? 'disabled' : ''}>${t('start.join')}</button></div>
    <button class="link" data-a="lex">${t('start.rules')}</button>
  </section>`;
}
