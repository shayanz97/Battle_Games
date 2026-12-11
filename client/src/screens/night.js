// Nacht: Entscheidungen des Distrikts
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

export function nightView() {
  const b = S.board, own = b && b.own, x = myDistrict(), p = me();
  if (!own || !x || !S.draft) return '<p>Warte …</p>';
  if (!x.alive) return `<section class="card"><h2>Ausgeschieden</h2><p>Dein Distrikt ist raus. Du kannst weiter zuschauen.</p>${standings()}</section>`;
  const part = partnerOf(p);
  if (!can('nacht')) return guidedNight(b, x, part);
  const d = S.draft, myFig = x.figs[p.fig], others = b.districts.filter(y => y.alive && y.d !== x.d);
  const L = S.levels || {}, partNew = part && part.level < L.nacht, allyBoth = can('buendnis') && part && part.level >= L.buendnis;
  const gift = E.CFG.gift, cost = d.buy.reduce((s, k) => s + gift[k], 0);
  const canBuy = k => d.buy.includes(k) || (!own.hunger && cost + gift[k] <= own.gunst && (k !== 'heal' || d.target >= 0) && (k === 'heal' || myFig.state === 'aktiv'));
  const po = S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && same(po.mark, d.mark) && (!allyBoth || (same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept)));
  const hurt = x.figs.some(f => f.state === 'aktiv' && f.hp < f.maxHp), low = x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && f.hp / f.maxHp <= E.CFG.exhausted));
  const cheapest = Math.min(...Object.values(gift));
  return `<section class="card night">
    <h2>Nacht ${b.day}</h2>
    <p>Gunst: <b>${own.gunst}</b> · Mentor: ${own.mentor}× · Heilgrenze heute: ${pct(own.capPct || 0)}${own.kaelte ? ' · Kälte: Heilung halbiert' : ''}${own.hunger ? ' · Hunger: keine Geschenke' : ''}</p>
    ${partNew ? `<p class="hint">${esc(part.name)} spielt zum ersten Mal. Heute Nacht entscheidest du allein für euren Distrikt.</p>`
      : part ? `<p class="hint">${allyBoth ? 'Heilziel, Ziel-Distrikt und Bündnis' : 'Heilziel und Ziel-Distrikt'} gelten nur, wenn ${esc(part.name)} dasselbe wählt.</p>` : ''}
    ${tip('heilen', `Heile eine verletzte Figur. Pro Nacht bekommt sie höchstens ${pct(own.capPct || 0)} ihres Lebens zurück (Heilgrenze).`, hurt)}
    ${tip('kritisch', `Unter ${pct(E.CFG.exhausted)} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch und fällt am Morgen. Fallen beide Figuren, ist der Distrikt raus.`, low)}
    <h3>Wen heilen?</h3>
    ${seg('target', [[-1, 'Niemand'], ...x.figs.map((f, i) => [i, `${esc(f.name)} ${f.state === 'aktiv' ? Math.round(f.hp / f.maxHp * 100) + '%' : '(' + f.state + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
    ${myFig.state === 'aktiv' ? `<h3>${esc(myFig.name)} (deine Figur) macht</h3>
      ${seg('act', [['skill', esc(NIGHT[E.CARD[myFig.id].night])], ['rest', ACT.rest], ['partner', ACT.partner]], d.act)}` : `<p>Deine Figur ist ${esc(myFig.state)}.</p>`}
    ${own.mentor > 0 && can('mentor') ? `${tip('mentor', `Der Mentor verstärkt eine Heilung. Ihr könnt ihn in diesem Match noch ${own.mentor}× einsetzen.`)}<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>Mentor hilft beim Heilen (noch ${own.mentor}×)</button>` : ''}
    <h3>Geschenke</h3>
    ${tip('geschenk', 'Ihr habt genug Gunst für ein Geschenk. Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr.', own.gunst >= cheapest && !own.hunger)}
    <div class="seg">${['heal', 'weapon', 'food'].map(k => `<button class="${d.buy.includes(k) ? 'on' : ''}" data-a="buy" data-v="${k}" ${canBuy(k) ? '' : 'disabled'}>${GIFT[k]} (${gift[k]})</button>`).join('')}</div>
    <h3>Ziel-Distrikt morgen</h3>
    ${seg('mark', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.mark)}
    ${others.length >= 2 && can('buendnis') ? `${tip('buendnis', 'Bietet einem Distrikt ein Bündnis für den nächsten Tag an. Wer es im Kampf bricht (Verrat), verliert die Hälfte seiner Gunst.')}<h3>Bündnis anbieten</h3>
      ${own.lock > 0 ? '<p class="hint">Nach eurem Verrat seid ihr noch gesperrt.</p>' : seg('allyOffer', [[null, 'Keins'], ...others.map(y => [y.d, esc(y.name)])], d.allyOffer)}` : ''}
    ${S.allyOffers.length && can('buendnis') ? `<h3>Angebote an euch</h3>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${esc(dname(o.from))} (${esc(o.name)}) annehmen</button>`).join('')}` : ''}
    ${po ? `<div class="partner ${agreeAll ? 'ok' : 'no'}"><b>${esc(po.name)} hat gewählt:</b>
      Heilen: ${po.target >= 0 ? esc(x.figs[po.target].name) : 'niemand'} · Ziel: ${po.mark ? esc(dname(po.mark)) : 'keins'}${allyBoth ? ` · Bündnis: ${po.allyOffer ? esc(dname(po.allyOffer)) : po.allyAccept ? 'nimmt ' + esc(dname(po.allyAccept)) + ' an' : 'keins'}` : ''}
      — ${agreeAll ? 'ihr seid euch einig ✓' : 'noch uneinig'} ${agreeAll ? '' : '<button class="small" data-a="agree">Übernehmen</button>'}</div>` : ''}
    <div class="row"><button data-a="suggest">Vorschlag</button><button class="primary" data-a="send">${S.sent ? 'Abgeschickt ✓' : 'Fertig'}</button></div>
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
