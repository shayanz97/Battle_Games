// Vorbereitung vor jedem Kampftag: pro eigener Figur ein Gegenstand. Kauf gilt sofort (wer zuerst kauft, bekommt ihn).
// Preise, Vorrat und Sponsoren kommen vom Server (Board), Wirkungen aus der Engine (E.CFG).
import { S, E, esc, me, myDistrict, partnerOf, can, both } from '../state.js';
import { tip, tut, standings, figName } from '../ui.js';
import { t, pct, giftName, giftText, stateName } from '../texts.js';

const ITEMS = ['weapon', 'armor', 'smoke', 'food', 'heal'];

export function prepView() {
  const b = S.board, own = b && b.own, x = myDistrict(), p = me();
  if (!own || !x || !p) return `<p>${t('ui.wait')}</p>`;
  if (!x.alive) return `<section class="card"><h2>${t('night.out')}</h2>${standings()}</section>`;
  const solo = both(), part = solo ? null : partnerOf(p);
  if (!can('nacht')) {
    tut('betreuer');
    return `<section class="card"><h2>${t('prep.title', { n: b.day + 1 })}</h2><p class="tip">${t('prep.guided')}</p>${standings()}</section>`;
  }
  const C = E.CFG, stock = b.stock || {}, prices = own.prices || C.gift, sponsor = own.sponsor || [], bought = own.bought || [];
  const mine = solo ? x.figs.map((f, i) => i) : [p.fig];
  const itemBtn = (i, k) => {
    const f = x.figs[i], left = k in stock ? stock[k] : null, sp = sponsor.includes(k);
    const why = f.state !== 'aktiv' ? 'figur' : own.famine ? 'hunger' : bought[i] ? 'schon' : left === 0 ? 'vorrat' : own.gunst < prices[k] ? 'gunst' : '';
    const meta = [t('prep.price', { n: prices[k] }), sp ? t('prep.sponsor') : '', left === null ? '' : left ? t('prep.left', { n: left }) : t('prep.soldOut')].filter(Boolean).join(' · ');
    return `<button class="opt ${sp ? 'sponsor' : ''}" data-a="shop" data-fig="${i}" data-v="${k}" ${why ? 'disabled' : ''}><b>${esc(giftName(k))}</b><small>${esc(meta)}</small><small>${esc(giftText(k, C, solo ? figName(f) : null))}</small></button>`;
  };
  const figBlock = i => {
    const f = x.figs[i];
    return `<div class="block"><h3>${esc(figName(f))} ${f.state === 'aktiv' ? pct(f.hp / f.maxHp) : '(' + esc(stateName(f.state)) + ')'}</h3>
      ${bought[i] ? `<p class="ok">${t('prep.bought')}</p>` : f.state === 'aktiv' ? `<div class="opts">${ITEMS.map(k => itemBtn(i, k)).join('')}</div>` : ''}</div>`;
  };
  return `<section class="card night">
    <h2>${t('prep.title', { n: b.day + 1 })}</h2>
    <div class="stats"><span>${t('night.gunst', { n: own.gunst })}</span>${own.famine ? `<span class="warn">${t('prep.famine')}</span>` : ''}</div>
    ${tip('vorbereitung', t('prep.tip'), true, 'gifts')}
    <p class="hint">${t('prep.oneEach')}${part ? ' ' + t('prep.shared', { name: esc(part.name) }) : ''}</p>
    ${mine.map(figBlock).join('')}
    <div class="row sticky"><button class="primary ${p.ready ? '' : 'go'}" data-a="shopDone">${t(p.ready ? 'night.sent' : 'prep.done')}</button></div>
  </section>`;
}
