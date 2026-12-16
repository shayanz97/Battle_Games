// Kampftag: Arena (2D/3D) und Seitenleiste
import { S, E, esc, me, can, view } from '../state.js';
import { tip, chip } from '../ui.js';
import { t, eventName, abilityText, cardName } from '../texts.js';

export function tagView() {
  return `<section class="tag"><div class="stage"><canvas id="arena"></canvas><div id="fxlayer"></div></div><div id="side">${tagSide()}</div></section>`;
}

export function tagSide() {
  const d = S.day, p = me(); if (!d) return '';
  const ev = d.event ? eventName(d.event.id) : '', ally = p && d.allies[p.district], mine = t(p && p.both ? 'fight.mineSolo' : 'fight.mine');
  return `${tip('tag', t(p && p.both ? 'fight.tipSolo' : 'fight.tip'))}
    <p class="banner">${d.finale ? t('fight.finale') : ''}${esc(ev)}${d.event && d.event.target ? t('fight.hits', { chip: chip(d.event.target) }) : ''}</p>
    <p class="legend">${t(view.arena && view.arena.is3d ? 'fight.legend3d' : 'fight.legend2d', { mine })}</p>
    ${tactics(p)}
    ${ally ? `<p>${t('fight.ally', { chip: chip(ally) })}</p>${can('buendnis') ? `<button class="danger" data-a="betray">${t(S.board && S.board.own && S.board.own.plan ? 'fight.betrayPlanned' : 'fight.betray')}</button>` : ''}` : ''}`;
}

// Taktik-Knöpfe: je eigene Figur einmal pro Tag Rückzug und Spezial
function tactics(p) {
  const d = S.day; if (!p || !d) return '';
  const mine = d.figs.filter(f => f.d === p.district && (p.both || f.k === p.district + p.fig));
  if (!mine.length) return '';
  const C = E.CFG, R = C.tactic.retreat, used = S.used || {};
  const row = f => {
    const i = +f.k.slice(-1), ab = E.CARD[f.id].ab, sp = ab ? abilityText(ab, C)[0] : t('fight.rage');
    const btn = (k, label) => `<button class="small ${used[f.k + k] ? 'on' : ''}" data-a="cmd" data-fig="${i}" data-v="${k}" ${used[f.k + k] ? 'disabled' : ''}>${label}</button>`;
    const cur = (S.stance || {})[f.k] || stanceOf(f.k);
    const st = s => `<button class="small ${cur === s ? 'on-stance' : ''}" data-a="stance" data-fig="${i}" data-v="${s}">${t('fight.stance.' + s)}</button>`;
    return `<div class="tactic"><b>${esc(cardName(f.id, f.name))}</b> ${btn('retreat', t('fight.retreat'))} ${btn('special', t('fight.special', { name: esc(sp) }))}
      <div class="seg stance">${['attack', 'cover', 'revenge'].map(st).join('')}</div></div>`;
  };
  const T = C.team;
  return `${tip('haltung', t('fight.tipStance', { share: Math.round(T.coverShare * 100) + ' %', focus: Math.round((T.focus - 1) * 100) + ' %' }), p.both || !!d.figs.find(f => f.d === p.district && f.k !== p.district + p.fig))}${tip('taktik', t('fight.tipTactic', { sec: R.sec, pct: Math.round((1 - R.dmg) * 100) + ' %' }))}${mine.map(row).join('')}`;
}

// Haltung einer eigenen Figur laut letztem Board (Standard: Angriff)
function stanceOf(k) {
  const x = S.board && S.board.districts.find(y => k.startsWith(y.d)), f = x && x.figs.find(g => g.k === k);
  return (f && f.stance) || 'attack';
}
