// Kartenauswahl (Aufbau wie im Prototyp): Karten mit allen Werten und der Wirkung ihrer Fähigkeiten,
// Erklärung des Angebots, Mentor-Training als eigener Block, „Bereit“ immer sichtbar unten.
import { S, E, esc, me, partnerOf, can, both } from '../state.js';
import { tip, chip } from '../ui.js';
import { COLORS, ROLE, TIER, STARS, num, abilityText, nightText } from '../texts.js';

const pct = v => Math.round(v * 100) + ' %';

function cardHtml(c, chosen, partner, slot) {
  const [abName, abText] = abilityText(c.ab, E.CFG), [nName, nText] = nightText(c.night, E.CFG), st = c.stats;
  return `<button class="pick ${chosen ? 'on' : ''} ${partner ? 'taken' : ''} ${c.d === 'neu' ? 'neutral' : ''}" data-a="pick" data-card="${c.id}" style="--c:${COLORS[c.d] || '#8a8f99'}">
    <div class="phead"><span class="ini">${esc(c.name.slice(0, 2))}</span>
      <span class="pname"><b>${esc(c.name)}</b><small>${TIER[c.tier]} · ${ROLE[c.role]} · ${esc(E.DNAME[c.d])}</small></span>
      <span class="stars st${c.tier}" aria-label="${TIER[c.tier]}">${STARS[c.tier]}</span></div>
    ${partner ? `<span class="pbadge">👥 ${esc(partner)}</span>` : ''}${slot ? `<span class="pbadge mine">Figur ${slot}</span>` : ''}
    <div class="pstats"><span>❤ ${st.hp} Leben</span><span>⚔ ${num(st.atk)} Angriff</span><span>${num(st.as)} Angriffe/s</span>${st.arm ? `<span>${pct(st.arm)} Rüstung</span>` : ''}</div>
    <p class="pab"><b>Kampf:</b> ${abName ? `${esc(abName)}: ` : ''}${esc(abText)}</p>
    <p class="pab"><b>Nacht:</b> ${esc(nName)}${nText ? `: ${esc(nText)}` : ''}</p>
  </button>`;
}

export function pickView() {
  if (!S.offers) return '<p>Warte auf das Angebot …</p>';
  if (both()) return soloPickView();
  const p = me(), part = partnerOf(p), C = E.CFG, pp = part && S.partnerPick;
  const ppCard = pp && pp.card && S.offers.cards.find(c => c.id === pp.card);
  return `<section class="card pickscreen">
    <h2>Wähle deine Figur</h2>
    <p class="hint">Dein Distrikt: ${chip(p.district)} · ${part ? `Du spielst mit <b>${esc(part.name)}</b>, jeder wählt eine Figur. Ihr dürft nicht dieselbe Karte nehmen.` : 'Die zweite Figur deines Distrikts wählt ein Bot.'}</p>
    ${part ? `<p class="partnerline">👥 <b>${esc(part.name)}</b>: ${ppCard ? `${part.ready ? 'hat' : 'schaut sich'} <b>${esc(ppCard.name)}</b> ${part.ready ? 'gewählt' : 'an'}${pp.train ? ' (mit Training)' : ''}` : 'hat noch keine Karte angetippt'} · ${part.ready ? '<span class="ok">bereit ✓</span>' : 'noch nicht bereit'}</p>` : ''}
    ${S.pickRejected ? '<p class="error">Diese Karte hat dein Partner schon gewählt.</p>' : ''}
    ${tip('auswahl', 'Tippe eine Karte an, um sie dir anzusehen und zu wählen. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz. Jede Figur hat eine Fähigkeit im Kampf und eine für die Nacht.')}
    <p class="hint">Die neutrale Karte (graue Leiste) bekommen alle Distrikte gleich angeboten. Die anderen 3 folgen für alle Distrikte derselben Stärke-Vorlage. Deine Figur kämpft das ganze Match.</p>
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id, ppCard && ppCard.id === c.id ? part.name : null)).join('')}</div>
    ${can('mentor') ? `<div class="block">
      <h3>Mentor-Training</h3>
      <p class="hint">Training gibt deiner Figur dauerhaft +${pct(C.train)} Angriff. Es geht nur jetzt und kostet einen der ${C.mentors} Mentor-Einsätze eures Distrikts. Nicht genutzte Einsätze kannst du nachts für Versorgung nutzen: die geheilte Figur bekommt zusätzlich ${pct(C.mentorHeal)} ihrer Leben.</p>
      <button class="toggle ${S.train ? 'on' : ''}" data-a="train">${S.train ? '✓ ' : ''}Meine Figur trainieren</button></div>` : ''}
    <div class="readybar">
      <button class="primary" data-a="ready" ${S.pick && !S.picked ? '' : 'disabled'}>${S.picked ? 'Bereit ✓' : 'Bereit'}</button>
      <p class="hint">${S.picked ? 'Warte auf die anderen. Du kannst bis zum Ende der Zeit noch wechseln.' : S.pick ? 'Tippe auf „Bereit“, wenn du dich entschieden hast.' : 'Wähle zuerst eine Karte. Läuft die Zeit ab, wählt das Spiel automatisch.'}</p>
    </div>
  </section>`;
}

// Einzelspieler: 2 von 4 Karten, Training je gewählter Figur
function soloPickView() {
  const p = me(), C = E.CFG, n = S.picks.length;
  return `<section class="card pickscreen">
    <h2>Wähle 2 von ${S.offers.cards.length} Karten</h2>
    <p class="hint">Dein Distrikt: ${chip(p.district)} · Du spielst allein und steuerst beide Figuren.</p>
    ${S.pickRejected ? '<p class="error">Diese Wahl ging nicht. Bitte zwei verschiedene Karten wählen.</p>' : ''}
    ${tip('auswahl', 'Tippe zwei Karten an. Tippst du eine gewählte Karte noch einmal an, nimmst du sie zurück. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz.')}
    <p class="hint">Die neutrale Karte (graue Leiste) bekommen alle Distrikte gleich angeboten. Die anderen 3 folgen für alle Distrikte derselben Stärke-Vorlage. Diese 2 Figuren kämpfen das ganze Match.</p>
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.picks.includes(c.id), null, S.picks.indexOf(c.id) + 1)).join('')}</div>
    ${can('mentor') ? `<div class="block">
      <h3>Mentor-Training</h3>
      <p class="hint">Training gibt einer gewählten Figur dauerhaft +${pct(C.train)} Angriff. Es geht nur jetzt und kostet je Figur einen der ${C.mentors} Mentor-Einsätze. Nicht genutzte Einsätze kannst du nachts für Versorgung nutzen: die geheilte Figur bekommt zusätzlich ${pct(C.mentorHeal)} ihrer Leben.</p>
      ${n ? S.picks.map(id => { const c = S.offers.cards.find(x => x.id === id), on = S.trainCards.includes(id); return `<button class="toggle ${on ? 'on' : ''}" data-a="trainCard" data-card="${id}">${on ? '✓ ' : ''}${esc(c.name)} trainieren</button>`; }).join('') : '<p class="hint">Wähle zuerst deine Karten.</p>'}
    </div>` : ''}
    <div class="readybar">
      <button class="primary" data-a="ready" ${n === 2 && !S.picked ? '' : 'disabled'}>${S.picked ? 'Bereit ✓' : `Bereit (${n}/2)`}</button>
      <p class="hint">${S.picked ? 'Gleich geht es los. Bis zum Ende der Zeit kannst du noch wechseln.' : n === 2 ? 'Tippe auf „Bereit“, wenn du dich entschieden hast.' : 'Wähle zwei Karten. Läuft die Zeit ab, wählt das Spiel den Rest automatisch.'}</p>
    </div>
  </section>`;
}
