// Ende des Matches
import { S, me } from '../state.js';
import { chip } from '../ui.js';
import { t } from '../texts.js';

export function endView() {
  const r = S.result; if (!r) return `<p>${t('end.wait')}</p>`;
  const p = me(), order = Object.entries(r.places).sort((a, b) => a[1] - b[1]);
  return `<section class="card"><h2>${r.winner === (p && p.district) ? t('end.won') : t('end.over')}</h2>
    <ol>${order.map(([d]) => `<li>${chip(d)}${d === r.winner ? ' 🏆' : ''}</li>`).join('')}</ol>
    <p>${t('end.days', { n: r.days })}</p>
    ${p && S.levels && p.level < S.levels.nacht ? `<p class="tip">${t('end.nextNight')}</p>` : ''}
    <button class="primary" data-a="leave">${t('end.back')}</button>
    <button data-a="fb">${t('end.feedback')}</button></section>`;
}
