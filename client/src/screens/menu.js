// Menü (☰), Feedback und Regel-Lexikon
import { S, E, esc, st } from '../state.js';
import { t, pct, giftName } from '../texts.js';
import { langSwitch } from './start.js';

// Menü (☰): Raum-Code, Regeln, Feedback, Verlassen
export function menuView() {
  const s = st(), inMatch = s.phase !== 'lobby' && s.phase !== 'ende';
  return `<header><span>${t('ui.menu')}</span><button class="small" data-a="menu">${t('ui.close')}</button></header>
    <main><section class="card menu">
    <p class="big">${t('menu.code', { code: esc(s.code) })}</p>
    <button data-a="lex">${t('menu.rules')}</button>
    <button data-a="fb">${t('menu.feedback')}</button>
    <button data-a="menu">${t('menu.continue')}</button>
    ${langSwitch()}
    <p class="version">v${__APP_VERSION__}</p>
    ${inMatch ? `<button class="danger" data-a="quit">${t('menu.quit')}</button><p class="hint">${t('menu.quitHint')}</p>`
      : `<button class="danger" data-a="leave">${t('menu.leave')}</button>`}
    </section></main>`;
}

// Feedback-Knopf: freier Text an den Server (landet in data/feedback.jsonl)
export function feedbackView() {
  const done = S.fbState === 'danke';
  return `<header><span>${t('ui.feedback')}</span><button class="small" data-a="fb">${t('ui.close')}</button></header>
    <main><section class="card">
    ${done ? `<p class="tip">${t('fb.thanks')}</p>` : `<p>${t('fb.ask')}</p>
      <textarea id="fbtext" maxlength="1000" rows="6" placeholder="${t('fb.placeholder')}">${esc(S.form.fbtext)}</textarea>
      ${S.fbState === 'fehler' ? `<p class="error">${t('fb.error')}</p>` : ''}
      <button class="primary" data-a="fbSend" ${S.fbState === 'senden' ? 'disabled' : ''}>${t('fb.send')}</button>`}
    <p class="hint">${t('fb.stored')}</p>
    </section></main>`;
}

// Regel-Lexikon: jederzeit erreichbar, Werte aus der Engine
export function lexView() {
  const C = E.CFG, g = C.gift, base = C.base;
  const items = [
    ['figs', { hpN: base.N.hp, hpF: base.F.hp }],
    ['offer', {}],
    ['fight', { dps: C.edgeDps }],
    ['points', {}],
    ['heal', { cap: pct(C.healCap), decay: pct(C.healDecay) }],
    ['exhausted', { pct: pct(C.exhausted) }],
    ['out', {}],
    ['mentor', { pct: pct(C.mentorHeal), n: C.mentors }],
    ['train', { pct: pct(C.train) }],
    ['gifts', { start: C.startGunst, train: C.trainCost, list: Object.keys(g).map(k => `${giftName(k)} ${g[k]}`).join(', '), sponsors: C.shop.sponsors }],
    ['rescue', { pct: pct(C.rescue.hp), gunst: C.rescue.gunst }],
    ['team', { share: pct(C.team.coverShare), focus: pct(C.team.focus - 1) }],
    ['tactic', { sec: C.tactic.retreat.sec, pct: pct(1 - C.tactic.retreat.dmg) }],
    ['ally', {}],
    ['chute', {}],
    ['partner', {}],
    ['solo', {}],
  ];
  return `<header><span>${t('lex.title')}</span><button class="small" data-a="lex">${t('ui.close')}</button></header>
    <main><section class="card lex">${items.map(([k, p]) => `<h3 id="lex-${k}">${esc(t('lex.' + k, p))}</h3><p>${esc(t('lex.' + k + 'Text', p))}</p>`).join('')}</section></main>`;
}
