// Kartenauswahl
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

function cardHtml(c, chosen) {
  return `<button class="pick ${chosen ? 'on' : ''}" data-a="pick" data-card="${c.id}" style="--c:${COLORS[c.d] || '#999'}">
    <b>${esc(c.name)}</b><span class="tier t${c.tier}">${TIER[c.tier]}</span>
    <span>${ROLE[c.role]}${c.ab ? ' · ' + esc(ABILITY[c.ab] || c.ab) : ''}</span>
    <span>Nacht: ${esc(NIGHT[c.night] || c.night)}</span>
    <span class="stats">❤ ${c.stats.hp} · ⚔ ${c.stats.atk}${c.d === 'neu' ? ' · neutral' : ''}</span></button>`;
}

export function pickView() {
  if (!S.offers) return '<p>Warte auf das Angebot …</p>';
  const p = me(), part = partnerOf(p);
  return `<section class="card">
    <h2>Wähle deine Figur</h2>
    <p class="hint">${part ? `Du spielst mit ${esc(part.name)}. Ihr dürft nicht dieselbe Karte nehmen.` : 'Die zweite Figur deines Distrikts wählt ein Bot.'}</p>
    ${S.pickRejected ? '<p class="error">Diese Karte hat dein Partner schon gewählt.</p>' : ''}
    ${tip('auswahl', 'Wähle eine Figur für deinen Distrikt. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz.')}
    <div class="cards">${S.offers.cards.map(c => cardHtml(c, S.pick === c.id)).join('')}</div>
    ${can('mentor') ? `<button class="toggle ${S.train ? 'on' : ''}" data-a="train">Training: +${pct(E.CFG.train)} Angriff, dafür ein Mentor-Einsatz weniger</button>` : ''}
    <button class="primary" data-a="ready" ${S.pick && !S.picked ? '' : 'disabled'}>${S.picked ? 'Bereit ✓' : 'Bereit'}</button>
    <p class="hint">${S.picked ? 'Warte auf die anderen. Du kannst bis zum Ende der Zeit noch wechseln.' : S.pick ? 'Tippe auf „Bereit“, wenn du dich entschieden hast.' : 'Tippe eine Karte an. Ohne Wahl entscheidet am Ende der Zeit ein Bot.'}</p>
  </section>`;
}
