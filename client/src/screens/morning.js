// Morgen: Gongschlag, Airdrop
import { S, esc, firstMatch } from '../state.js';
import { tip, chip, standings, nextBtn } from '../ui.js';
import { t, cardName } from '../texts.js';

export function morningView() {
  const m = S.morning || { fallen: [] };
  const figId = k => { const x = S.board && S.board.districts.find(y => k.startsWith(y.d)), f = x && x.figs.find(g => g.k === k); return f && f.id; };
  return `<section class="card"><h2>${t('morning.title')}</h2>
    ${m.fallen.length ? m.fallen.map(f => `<p class="gong">${t('morning.gong', { name: esc(cardName(figId(f.k), f.name)), chip: chip(f.d) })}</p>`).join('') : `<p>${t('morning.nobody')}</p>`}
    ${tip('ablauf_morgen', t('flow.tip.morgen'), firstMatch(), 'exhausted')}${tip('gong', t('morning.tipGong'), m.fallen.length > 0, 'out')}
    ${m.chute ? `<p>${t('morning.chute', { chip: chip(m.chute.d) })}</p>` : ''}
    ${standings()}${nextBtn()}</section>`;
}
