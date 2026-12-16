// Kartenauswahl (Aufbau wie im Prototyp): Karten mit allen Werten und der Wirkung ihrer Fähigkeiten,
// Erklärung des Angebots, Mentor-Training als eigener Block, „Bereit“ immer sichtbar unten.
import { S, E, esc, me, partnerOf, can, both } from '../state.js';
import { tip, chip } from '../ui.js';
import { t, num, pct, COLORS, STARS, abilityText, nightText, cardName, roleName, tierName, districtName } from '../texts.js';

function cardHtml(c, chosen, partner, slot) {
  const [abName, abText] = abilityText(c.ab, E.CFG), [nName, nText] = nightText(c.night, E.CFG), st = c.stats, name = cardName(c.id, c.name);
  return `<button class="pick ${chosen ? 'on' : ''} ${partner ? 'taken' : ''} ${c.d === 'neu' ? 'neutral' : ''}" data-a="pick" data-card="${c.id}" style="--c:${COLORS[c.d] || '#8a8f99'}">
    <div class="phead"><span class="ini">${esc(name.slice(0, 2))}</span>
      <span class="pname"><b>${esc(name)}</b><small>${tierName(c.tier)} · ${roleName(c.role)} · ${esc(districtName(c.d))}</small></span>
      <span class="stars st${c.tier}" aria-label="${tierName(c.tier)}">${STARS[c.tier]}</span></div>
    ${partner ? `<span class="pbadge">👥 ${esc(partner)}</span>` : ''}${slot ? `<span class="pbadge mine">${t('pick.figN', { n: slot })}</span>` : ''}
    <div class="pstats"><span>${t('pick.hp', { n: st.hp })}</span><span>${t('pick.atk', { n: num(st.atk) })}</span><span>${t('pick.as', { n: num(st.as) })}</span>${st.arm ? `<span>${t('pick.arm', { n: pct(st.arm) })}</span>` : ''}</div>
    <p class="pab"><b>${t('pick.fight')}</b> ${abName ? `${esc(abName)}: ` : ''}${esc(abText)}</p>
    <p class="pab"><b>${t('pick.night')}</b> ${esc(nName)}${nText ? `: ${esc(nText)}` : ''}</p>
  </button>`;
}
const cardOf = id => S.offers.cards.find(c => c.id === id);

export function pickView() {
  if (!S.offers) return `<p>${t('pick.waitOffer')}</p>`;
  if (both()) return soloPickView();
  const p = me(), part = partnerOf(p), C = E.CFG, pp = part && S.partnerPick;
  const ppCard = pp && pp.card && cardOf(pp.card), ppName = ppCard && esc(cardName(ppCard.id, ppCard.name));
  return `<section class="card pickscreen">
    <h2>${t('pick.title')}</h2>
    <p class="hint">${t('pick.district', { chip: chip(p.district) })} · ${part ? t('pick.withPartner', { name: esc(part.name) }) : t('pick.botPartner')}</p>
    ${part ? `<p class="partnerline">👥 <b>${esc(part.name)}</b>: ${ppCard ? `${t(part.ready ? 'pick.partnerHas' : 'pick.partnerLooks', { card: ppName })}${pp.train ? t('pick.withTraining') : ''}` : t('pick.partnerNone')} · ${part.ready ? `<span class="ok">${t('pick.partnerReady')}</span>` : t('pick.partnerNotReady')}</p>` : ''}
    ${S.pickRejected ? `<p class="error">${t('pick.rejected')}</p>` : ''}
    ${tip('auswahl', t('pick.tip'))}
    <p class="hint">${t('pick.offer')}</p>
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id, ppCard && ppCard.id === c.id ? part.name : null)).join('')}</div>
    ${can('mentor') ? `<div class="block">
      <h3>${t('pick.mentorTitle')}</h3>
      <p class="hint">${t('pick.mentorText', { train: pct(C.train), n: C.mentors, heal: pct(C.mentorHeal), cost: C.trainCost, start: C.startGunst })}</p>
      <button class="toggle ${S.train ? 'on' : ''}" data-a="train">${S.train ? '✓ ' : ''}${t('pick.trainMe')}</button></div>` : ''}
    <div class="readybar">
      <button class="primary" data-a="ready" ${S.pick && !S.picked ? '' : 'disabled'}>${t(S.picked ? 'pick.readyDone' : 'pick.ready')}</button>
      <p class="hint">${t(S.picked ? 'pick.waitOthers' : S.pick ? 'pick.pressReady' : 'pick.chooseCard')}</p>
    </div>
  </section>`;
}

// Einzelspieler: 2 von 4 Karten, Training je gewählter Figur
function soloPickView() {
  const p = me(), C = E.CFG, n = S.picks.length;
  return `<section class="card pickscreen">
    <h2>${t('pick.titleSolo', { n: S.offers.cards.length })}</h2>
    <p class="hint">${t('pick.district', { chip: chip(p.district) })} · ${t('pick.solo')}</p>
    ${S.pickRejected ? `<p class="error">${t('pick.rejectedSolo')}</p>` : ''}
    ${tip('auswahl', t('pick.tipSolo'))}
    <p class="hint">${t('pick.offerSolo')}</p>
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.picks.includes(c.id), null, S.picks.indexOf(c.id) + 1)).join('')}</div>
    ${can('mentor') ? `<div class="block">
      <h3>${t('pick.mentorTitle')}</h3>
      <p class="hint">${t('pick.mentorTextSolo', { train: pct(C.train), n: C.mentors, heal: pct(C.mentorHeal), cost: C.trainCost, start: C.startGunst })}</p>
      ${n ? S.picks.map(id => { const c = cardOf(id), on = S.trainCards.includes(id); return `<button class="toggle ${on ? 'on' : ''}" data-a="trainCard" data-card="${id}">${on ? '✓ ' : ''}${t('pick.trainCard', { name: esc(cardName(c.id, c.name)) })}</button>`; }).join('') : `<p class="hint">${t('pick.chooseFirst')}</p>`}
    </div>` : ''}
    <div class="readybar">
      <button class="primary" data-a="ready" ${n === 2 && !S.picked ? '' : 'disabled'}>${S.picked ? t('pick.readyDone') : t('pick.readyN', { n })}</button>
      <p class="hint">${t(S.picked ? 'pick.soonSolo' : n === 2 ? 'pick.pressReady' : 'pick.chooseTwo')}</p>
    </div>
  </section>`;
}
