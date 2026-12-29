// Kartenauswahl: Karten zeigen zuerst nur Name, Rolle, ❤ und ⚔; Tempo, Rüstung und Fähigkeiten ab dem 2. Match,
// wenn die Karte gewählt ist. Erstes Match (Jason, 29.12.): kein Hinweis-Kasten, nur die Überschrift mit ❤/⚔,
// Antippen zeigt keinen Text, „Empfohlen“ markiert die Wahl des Bots (kommt vom Server).
// Mentor-Training als eigener Block, „Bereit“ immer sichtbar unten und leuchtet, sobald die Wahl steht.
import { S, E, esc, me, partnerOf, can, both, firstMatch } from '../state.js';
import { tip, chip } from '../ui.js';
import { t, num, pct, COLORS, STARS, abilityText, nightText, cardName, roleName, tierName, districtName } from '../texts.js';

const ROLE_ICON = { N: '●', F: '▲' };
// Empfehlung nur im ersten Match: die Karten, die der Bot an deiner Stelle wählen würde
const recommended = id => firstMatch() && S.offers && Array.isArray(S.offers.suggest)
  && (both() ? S.offers.suggest.includes(id) : S.offers.suggest[S.offers.fig] === id);

function cardHtml(c, chosen, partner, slot) {
  const [abName, abText] = abilityText(c.ab, E.CFG), [nName, nText] = nightText(c.night, E.CFG), st = c.stats, name = cardName(c.id, c.name);
  const rec = !chosen && !partner && recommended(c.id), details = chosen && !firstMatch();
  return `<button class="pick ${chosen ? 'on' : 'compact'} ${partner ? 'taken' : ''} ${c.d === 'neu' ? 'neutral' : ''}" data-a="pick" data-card="${c.id}" style="--c:${COLORS[c.d] || '#8a8f99'}">
    <div class="phead"><span class="ini">${esc(name.slice(0, 2))}</span>
      <span class="pname"><b>${esc(name)}</b><small>${ROLE_ICON[c.role] || ''} ${roleName(c.role)} · ${tierName(c.tier)} · ${esc(districtName(c.d))}</small></span>
      <span class="stars st${c.tier}" aria-label="${tierName(c.tier)}">${STARS[c.tier]}</span></div>
    ${partner ? `<span class="pbadge">👥 ${esc(partner)}</span>` : ''}${slot ? `<span class="pbadge mine">${t('pick.figN', { n: slot })}</span>` : ''}${rec ? `<span class="pbadge rec">${t('pick.recommended')}</span>` : ''}
    <div class="pstats main"><span>${t('pick.hp', { n: st.hp })}</span><span>${t('pick.atk', { n: num(st.atk) })}</span></div>
    ${details ? `<div class="pstats"><span>${t('pick.as', { n: num(st.as) })}</span>${st.arm ? `<span>${t('pick.arm', { n: pct(st.arm) })}</span>` : ''}</div>
    <p class="pab"><b>${t('pick.fight')}</b> ${abName ? `${esc(abName)}: ` : ''}${esc(abText)}</p>
    <p class="pab"><b>${t('pick.night')}</b> ${esc(nName)}${nText ? `: ${esc(nText)}` : ''}</p>` : ''}
  </button>`;
}
const cardOf = id => S.offers.cards.find(c => c.id === id);

export function pickView() {
  if (!S.offers) return `<p>${t('pick.waitOffer')}</p>`;
  if (both()) return soloPickView();
  const p = me(), part = partnerOf(p), C = E.CFG, pp = part && S.partnerPick;
  const ppCard = pp && pp.card && cardOf(pp.card), ppName = ppCard && esc(cardName(ppCard.id, ppCard.name));
  return `<section class="card pickscreen">
    <h2>${t(firstMatch() ? 'pick.titleNew' : 'pick.title')}</h2>${firstMatch() ? `<p class="legend big">${t('pick.legend')}</p>` : ''}
    ${firstMatch() ? '' : `<p class="hint">${t('pick.district', { chip: chip(p.district) })} · ${part ? t('pick.withPartner', { name: esc(part.name) }) : t('pick.botPartner')}</p>`}
    ${part ? `<p class="partnerline">👥 <b>${esc(part.name)}</b>: ${ppCard ? `${t(part.ready ? 'pick.partnerHas' : 'pick.partnerLooks', { card: ppName })}${pp.train ? t('pick.withTraining') : ''}` : t('pick.partnerNone')} · ${part.ready ? `<span class="ok">${t('pick.partnerReady')}</span>` : t('pick.partnerNotReady')}</p>` : ''}
    ${S.pickRejected ? `<p class="error">${t('pick.rejected')}</p>` : ''}
    ${firstMatch() ? '' : tip('auswahl', t('pick.tip'), true, 'figs')}
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id, ppCard && ppCard.id === c.id ? part.name : null)).join('')}</div>
    ${can('training') ? `<div class="block">
      <h3>${t('pick.mentorTitle')}</h3>
      <p class="hint">${t('pick.mentorText', { train: pct(C.train), cost: C.trainCost, start: C.startGunst })}</p>
      <button class="toggle ${S.train ? 'on' : ''}" data-a="train">${S.train ? '✓ ' : ''}${t('pick.trainMe')}</button></div>` : ''}
    <div class="readybar">
      <button class="primary ${S.pick && !S.picked ? 'go' : ''}" data-a="ready" ${S.pick && !S.picked ? '' : 'disabled'}>${t(S.picked ? 'pick.readyDone' : 'pick.ready')}</button>
      ${firstMatch() && !S.picked ? '' : `<p class="hint">${t(S.picked ? 'pick.waitOthers' : S.pick ? 'pick.pressReady' : 'pick.chooseCard')}</p>`}
    </div>
  </section>`;
}

// Einzelspieler: 2 von 4 Karten, Training je gewählter Figur
function soloPickView() {
  const p = me(), C = E.CFG, n = S.picks.length;
  return `<section class="card pickscreen">
    <h2>${t(firstMatch() ? 'pick.titleSoloNew' : 'pick.titleSolo', { n: S.offers.cards.length })}</h2>${firstMatch() ? `<p class="legend big">${t('pick.legend')}</p>` : ''}
    ${firstMatch() ? '' : `<p class="hint">${t('pick.district', { chip: chip(p.district) })} · ${t('pick.solo')}</p>`}
    ${S.pickRejected ? `<p class="error">${t('pick.rejectedSolo')}</p>` : ''}
    ${firstMatch() ? '' : tip('auswahl', t('pick.tipSolo'), true, 'figs')}
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.picks.includes(c.id), null, S.picks.indexOf(c.id) + 1)).join('')}</div>
    ${can('training') ? `<div class="block">
      <h3>${t('pick.mentorTitle')}</h3>
      <p class="hint">${t('pick.mentorTextSolo', { train: pct(C.train), cost: C.trainCost, start: C.startGunst })}</p>
      ${n ? S.picks.map(id => { const c = cardOf(id), on = S.trainCards.includes(id); return `<button class="toggle ${on ? 'on' : ''}" data-a="trainCard" data-card="${id}">${on ? '✓ ' : ''}${t('pick.trainCard', { name: esc(cardName(c.id, c.name)) })}</button>`; }).join('') : `<p class="hint">${t('pick.chooseFirst')}</p>`}
    </div>` : ''}
    <div class="readybar">
      <button class="primary ${n === 2 && !S.picked ? 'go' : ''}" data-a="ready" ${n === 2 && !S.picked ? '' : 'disabled'}>${S.picked ? t('pick.readyDone') : t('pick.readyN', { n })}</button>
      ${firstMatch() && !S.picked ? '' : `<p class="hint">${t(S.picked ? 'pick.soonSolo' : n === 2 ? 'pick.pressReady' : 'pick.chooseTwo')}</p>`}
    </div>
  </section>`;
}
