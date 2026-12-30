// Bilanz nach dem Kampftag
import { S, st } from '../state.js';
import { tip, chip, standings, nextBtn } from '../ui.js';
import { t } from '../texts.js';

export function bilanzView() {
  const r = S.dayResult || {};
  return `<section class="card"><h2>${t('bilanz.title', { n: st().day })}</h2>
    ${tip('bilanz', t('bilanz.tip'), true, 'points')}
    <ul>${Object.entries(r).sort((a, b) => b[1] - a[1]).map(([d, v]) => `<li>${chip(d)} ${t('bilanz.plus', { n: v })}</li>`).join('')}</ul>
    ${standings()}${nextBtn()}</section>`;
}
