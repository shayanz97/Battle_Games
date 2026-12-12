// Kampftag: Arena (2D/3D) und Seitenleiste
import { S, esc, me, can, view } from '../state.js';
import { tip, chip } from '../ui.js';
import { t, eventName } from '../texts.js';

export function tagView() {
  return `<section class="tag"><div class="stage"><canvas id="arena"></canvas><div id="fxlayer"></div></div><div id="side">${tagSide()}</div></section>`;
}

export function tagSide() {
  const d = S.day, p = me(); if (!d) return '';
  const ev = d.event ? eventName(d.event.id) : '', ally = p && d.allies[p.district], mine = t(p && p.both ? 'fight.mineSolo' : 'fight.mine');
  return `${tip('tag', t(p && p.both ? 'fight.tipSolo' : 'fight.tip'))}
    <p class="banner">${d.finale ? t('fight.finale') : ''}${esc(ev)}${d.event && d.event.target ? t('fight.hits', { chip: chip(d.event.target) }) : ''}</p>
    <p class="legend">${t(view.arena && view.arena.is3d ? 'fight.legend3d' : 'fight.legend2d', { mine })}</p>
    ${ally ? `<p>${t('fight.ally', { chip: chip(ally) })}</p>${can('buendnis') ? `<button class="danger" data-a="betray">${t('fight.betray')}</button>` : ''}` : ''}`;
}
