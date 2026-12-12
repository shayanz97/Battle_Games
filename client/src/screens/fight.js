// Kampftag: Arena (2D/3D) und Seitenleiste
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function tagView() {
  return `<section class="tag"><div class="stage"><canvas id="arena"></canvas><div id="fxlayer"></div></div><div id="side">${tagSide()}</div></section>`;
}

export function tagSide() {
  const d = S.day, p = me(); if (!d) return '';
  const ev = d.event ? EVENT[d.event.id] || d.event.id : '', ally = p && d.allies[p.district];
  return `${tip('tag', `Der Kampf läuft von selbst. ${p && p.both ? 'Deine Figuren sind' : 'Deine Figur ist'} weiß markiert. Außerhalb des roten Rings verliert man Leben, und der Ring wird kleiner.`)}
    <p class="banner">${d.finale ? 'Finale! ' : ''}${esc(ev)}${d.event && d.event.target ? ' – trifft ' + chip(d.event.target) : ''}</p>
    <p class="legend">${view.arena && view.arena.is3d ? 'Säule mit Schild: Nahkampf · Spitze mit Bogen: Fernkampf · weißer Ring: ' + (p && p.both ? 'deine Figuren' : 'deine Figur') : '● Nahkampf ▲ Fernkampf · weiß umrandet: ' + (p && p.both ? 'deine Figuren' : 'deine Figur')}</p>
    ${ally ? `<p>Bündnis mit ${chip(ally)}</p>${can('buendnis') ? '<button class="danger" data-a="betray">Verrat!</button>' : ''}` : ''}`;
}
