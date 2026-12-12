// Nacht: Entscheidungen des Distrikts, gegliedert in „Deine Figur“, „Gemeinsam“, „Partner“ und „Geschenke“.
// Alle Zahlen kommen aus der Engine (E.CFG) oder vom Server (Board).
import { S, E, esc, pct, me, myDistrict, partnerOf, can, dname, both } from '../state.js';
import { tip, tut, seg, standings } from '../ui.js';
import { NIGHT, ACT, GIFT, nightText, actText, giftText } from '../texts.js';

const hpPct = f => Math.round(f.hp / f.maxHp * 100);
const figLine = f => `<div class="figline s-${f.state}"><b>${esc(f.name)}</b>
  <span class="hp ${f.state === 'kritisch' ? 'kritisch' : ''}"><i style="width:${f.state === 'gefallen' ? 0 : hpPct(f)}%"></i></span>
  <span>${f.state === 'aktiv' ? hpPct(f) + ' %' : f.state === 'gefallen' ? 'gefallen ✝' : 'kritisch'}</span></div>`;
// Wahl des Partners zu einem gemeinsamen Punkt: ✓ gleich, sonst was er gewählt hat
const vs = (po, key, mine, label) => {
  if (!po) return '';
  const same = (po[key] ?? null) === (mine ?? null);
  return `<p class="vs ${same ? 'ok' : 'no'}">${esc(po.name)}: ${label(po[key])} ${same ? '✓' : '≠'}</p>`;
};

export function nightView() {
  const b = S.board, own = b && b.own, x = myDistrict(), p = me();
  if (!own || !x || !S.draft) return '<p>Warte …</p>';
  if (!x.alive) return `<section class="card"><h2>Ausgeschieden</h2><p>Dein Distrikt ist raus. Du kannst weiter zuschauen.</p>${standings()}</section>`;
  const solo = both(), part = solo ? null : partnerOf(p);
  if (!can('nacht')) return guidedNight(b, x, part);
  const C = E.CFG, d = S.draft, myFig = x.figs[p.fig], otherFig = x.figs[1 - p.fig], others = b.districts.filter(y => y.alive && y.d !== x.d);
  const L = S.levels || {}, partNew = part && part.level < L.nacht, allyBoth = can('buendnis') && part && part.level >= L.buendnis;
  const gift = C.gift;
  // Kauf-Schlüssel: 'heal', 'weapon'/'food' (eigene Figur) oder im Einzelspieler 'weapon:1' usw.
  const keyFig = b => { const i = b.split(':')[1]; return i === undefined ? myFig : x.figs[+i]; }, kind = b => b.split(':')[0];
  const cost = d.buy.reduce((s, b) => s + gift[kind(b)], 0);
  const canBuy = b => d.buy.includes(b) || (!own.hunger && cost + gift[kind(b)] <= own.gunst && (b !== 'heal' || d.target >= 0) && (b === 'heal' || keyFig(b).state === 'aktiv'));
  const giftBtn = (b, label) => `<button class="opt ${d.buy.includes(b) ? 'on' : ''}" data-a="buy" data-v="${b}" ${canBuy(b) ? '' : 'disabled'}><b>${label} · ${gift[kind(b)]} Gunst</b><small>${esc(giftText(kind(b), C).replace('deine Figur', solo ? keyFig(b).name : 'deine Figur'))}</small></button>`;
  const po = partNew ? null : S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && same(po.mark, d.mark) && (!allyBoth || (same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept)));
  const hurt = x.figs.some(f => f.state === 'aktiv' && f.hp < f.maxHp), low = x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && f.hp / f.maxHp <= C.exhausted));
  const cheapest = Math.min(...Object.values(gift));
  const figName = i => (i >= 0 ? esc(x.figs[i].name) : 'niemand'), dn = v => (v ? esc(dname(v)) : 'keins');
  // Aktionen einer Figur; im Einzelspieler je Figur (data-fig)
  const actOpts = (f, i, cur) => {
    const [skillName, skillText] = nightText(E.CARD[f.id].night, C), fa = i === null ? '' : ` data-fig="${i}"`;
    const opt = (a, name, text) => `<button class="opt ${cur === a ? 'on' : ''}" data-a="act" data-v="${a}"${fa}><b>${esc(name)}</b>${text ? `<small>${esc(text)}</small>` : ''}</button>`;
    return `<div class="opts">${opt('skill', skillName, skillText)}${opt('rest', ACT.rest, actText('rest', C))}${opt('partner', ACT.partner, actText('partner', C))}</div>`;
  };
  const figBlock = (f, i, cur) => `${figLine(f)}${f.state === 'aktiv' ? `<p class="hint">Was macht ${esc(f.name)} heute Nacht?</p>${actOpts(f, i, cur)}` : `<p class="hint">${esc(f.name)} ist ${esc(f.state)} und kann heute nichts tun.</p>`}`;

  return `<section class="card night">
    <h2>Nacht ${b.day}</h2>
    <div class="stats"><span>Gunst <b>${own.gunst}</b></span><span>Mentor <b>${own.mentor}×</b></span><span>Heilgrenze <b>${pct(own.capPct || 0)}</b></span>${own.kaelte ? '<span class="warn">Kälte: Heilung halbiert</span>' : ''}${own.hunger ? '<span class="warn">Hunger: keine Geschenke</span>' : ''}</div>
    ${tip('heilen', `Heile eine verletzte Figur. Pro Nacht bekommt sie höchstens ${pct(own.capPct || 0)} ihres Lebens zurück (Heilgrenze).`, hurt)}
    ${tip('kritisch', `Unter ${pct(C.exhausted)} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch und fällt am Morgen. Fallen beide Figuren, ist der Distrikt raus.`, low)}

    ${solo ? x.figs.map((f, i) => `<div class="block"><h3>Figur ${i + 1}</h3>${figBlock(f, i, d.acts[i])}</div>`).join('')
      : `<div class="block"><h3>Deine Figur</h3>${figBlock(myFig, null, d.act)}</div>`}

    <div class="block">
      <h3>${solo ? 'Distrikt' : 'Gemeinsam'}</h3>
      <p class="hint">${partNew ? `${esc(part.name)} spielt zum ersten Mal. Heute Nacht entscheidest du allein für euren Distrikt.`
        : part ? `Gilt nur, wenn ${esc(part.name)} dasselbe wählt.` : 'Du entscheidest für deinen Distrikt.'}</p>
      <h4>Wen heilen?</h4>
      ${seg('target', [[-1, 'Niemand'], ...x.figs.map((f, i) => [i, `${esc(f.name)} ${f.state === 'aktiv' ? hpPct(f) + ' %' : '(' + f.state + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
      ${vs(po, 'target', d.target, figName)}
      ${own.mentor > 0 && can('mentor') ? `${tip('mentor', `Der Mentor verstärkt eine Heilung. Ihr könnt ihn in diesem Match noch ${own.mentor}× einsetzen.`)}<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>${d.mentor ? '✓ ' : ''}Mentor hilft: +${pct(C.mentorHeal)} Heilung (noch ${own.mentor}×)</button>` : ''}
      <h4>Ziel-Distrikt morgen</h4>
      ${seg('mark', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.mark)}
      ${vs(po, 'mark', d.mark, dn)}
      ${others.length >= 2 && can('buendnis') ? `${tip('buendnis', 'Bietet einem Distrikt ein Bündnis für den nächsten Tag an. Wer es im Kampf bricht (Verrat), verliert die Hälfte seiner Gunst.')}<h4>Bündnis anbieten</h4>
        ${own.lock > 0 ? '<p class="hint">Nach eurem Verrat seid ihr noch gesperrt.</p>' : seg('allyOffer', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.allyOffer)}
        ${allyBoth ? vs(po, 'allyOffer', d.allyOffer, dn) : ''}` : ''}
      ${S.allyOffers.length && can('buendnis') ? `<h4>Angebote an euch</h4>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${esc(dname(o.from))} (${esc(o.name)}) annehmen</button>`).join('')}` : ''}
    </div>

    ${solo ? '' : `<div class="block">
      <h3>${part ? `Partner: ${esc(part.name)}` : 'Zweite Figur'}</h3>
      ${figLine(otherFig)}
      ${!part ? '<p class="hint">Diese Figur steuert ein Bot.</p>'
        : partNew ? `<p class="hint">${esc(part.name)} schaut heute Nacht zu.</p>`
        : po ? `<p class="hint">${po.act ? `${esc(otherFig.name)} macht: <b>${esc(po.act === 'skill' ? NIGHT[E.CARD[otherFig.id].night] : ACT[po.act])}</b>` : ''}${po.buy && po.buy.length ? ` · kauft: ${po.buy.map(k => GIFT[k]).join(', ')}` : ''}</p>
          <div class="partner ${agreeAll ? 'ok' : 'no'}">${agreeAll ? 'Ihr seid euch einig ✓' : 'Noch uneinig.'} ${agreeAll ? '' : '<button class="small" data-a="agree">Seine Wahl übernehmen</button>'}</div>`
        : `<p class="hint">${esc(part.name)} hat noch nichts abgeschickt.</p>`}
    </div>`}

    <div class="block">
      <h3>Geschenke</h3>
      ${tip('geschenk', 'Ihr habt genug Gunst für ein Geschenk. Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr.', own.gunst >= cheapest && !own.hunger)}
      <p class="hint">${own.hunger ? 'Hunger: heute keine Geschenke.' : `Ihr habt <b>${own.gunst}</b> Gunst${cost ? `, ausgewählt: ${cost}` : ''}.`}</p>
      <div class="opts">${giftBtn('heal', GIFT.heal)}${solo
        ? x.figs.map((f, i) => f.state === 'aktiv' ? giftBtn(`weapon:${i}`, `${GIFT.weapon} für ${esc(f.name)}`) + giftBtn(`food:${i}`, `${GIFT.food} für ${esc(f.name)}`) : '').join('')
        : giftBtn('weapon', GIFT.weapon) + giftBtn('food', GIFT.food)}</div>
    </div>

    <div class="row sticky"><button data-a="suggest">Vorschlag</button><button class="primary" data-a="send">${S.sent ? 'Abgeschickt ✓' : 'Fertig'}</button></div>
    ${S.sent ? '<p class="hint">Du kannst bis zum Ende der Nacht noch ändern.</p>' : ''}
  </section>`;
}

// Erstes Match: Nacht ohne eigene Entscheidungen
export function guidedNight(b, x, part) {
  const who = part && part.connected && part.level >= (S.levels ? S.levels.nacht : 1) ? esc(part.name) : 'Dein Betreuer';
  tut('betreuer');
  return `<section class="card night"><h2>Nacht ${b.day}</h2>
    <p class="tip">${who} entscheidet heute Nacht für euren Distrikt: wer geheilt wird und was eure Figuren tun. Ab dem nächsten Match entscheidest du selbst.</p>
    ${standings()}</section>`;
}
