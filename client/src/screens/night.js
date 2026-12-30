// Nacht: Entscheidungen des Distrikts, gegliedert in „Deine Figur“, „Gemeinsam“, „Partner“ und „Geschenke“.
// Alle Zahlen kommen aus der Engine (E.CFG) oder vom Server (Board).
import { S, E, esc, me, myDistrict, partnerOf, can, canFor, dname, both, firstMatch } from '../state.js';
import { tip, tut, seg, standings, figName, nextBtn } from '../ui.js';
import { t, pct, nightName, actName, stateName, nightText, actText } from '../texts.js';

const hpPct = f => Math.round(f.hp / f.maxHp * 100);
const figLine = f => `<div class="figline s-${f.state}"><b>${esc(figName(f))}</b>
  <span class="hp ${f.state === 'kritisch' ? 'kritisch' : ''}"><i style="width:${f.state === 'gefallen' ? 0 : hpPct(f)}%"></i></span>
  <span>${f.state === 'aktiv' ? pct(f.hp / f.maxHp) : f.state === 'gefallen' ? stateName('gefallen') + ' ✝' : stateName(f.state)}</span></div>`;
// Wahl des Partners zu einem gemeinsamen Punkt: ✓ gleich, sonst was er gewählt hat
const vs = (po, key, mine, label) => {
  if (!po) return '';
  const same = (po[key] ?? null) === (mine ?? null);
  return `<p class="vs ${same ? 'ok' : 'no'}">${esc(po.name)}: ${label(po[key])} ${same ? '✓' : '≠'}</p>`;
};

export function nightView() {
  const b = S.board, own = b && b.own, x = myDistrict(), p = me();
  if (!own || !x || !S.draft) return `<p>${t('ui.wait')}</p>`;
  if (!x.alive) return `<section class="card"><h2>${t('night.out')}</h2><p>${t('night.outText')}</p>${standings()}</section>`;
  const solo = both(), part = solo ? null : partnerOf(p);
  if (!can('nacht')) return guidedNight(b, x, part);
  const C = E.CFG, d = S.draft, myFig = x.figs[p.fig], otherFig = x.figs[1 - p.fig], others = b.districts.filter(y => y.alive && y.d !== x.d);
  const partNew = part && !canFor(part.level, 'nacht'), allyBoth = can('buendnis') && part && !partNew;
  const po = partNew ? null : S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && (!can('ziel') || same(po.mark, d.mark)) && (!allyBoth || (same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept)));
  const hurt = x.figs.some(f => f.state === 'aktiv' && f.hp < f.maxHp), low = x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && f.hp / f.maxHp <= C.exhausted));
  const figLabel = i => (i >= 0 ? esc(figName(x.figs[i])) : t('night.nobodyLower')), dn = v => (v ? esc(dname(v)) : t('night.noneLower'));
  // Aktionen einer Figur; im Einzelspieler je Figur (data-fig)
  const actOpts = (f, i, cur) => {
    const [skillName, skillText] = nightText(E.CARD[f.id].night, C), fa = i === null ? '' : ` data-fig="${i}"`;
    const opt = (a, name, text) => `<button class="opt ${cur === a ? 'on' : ''}" data-a="act" data-v="${a}"${fa}><b>${esc(name)}</b>${text ? `<small>${esc(text)}</small>` : ''}</button>`;
    // Liegt die andere Figur kritisch und wurde noch nie gerettet, kann diese Figur sie retten
    const down = x.figs.find(g => g !== f && g.state === 'kritisch' && !g.rescued);
    const save = down ? opt('rescue', actName('rescue'), actText('rescue', C, figName(down))) : '';
    return `${down ? tip('retten', t('night.tipRescue', { name: esc(figName(down)) }), true, 'rescue') : ''}<div class="opts">${save}${opt('skill', skillName, skillText)}${opt('rest', actName('rest'), actText('rest', C))}${opt('partner', actName('partner'), actText('partner', C))}</div>`;
  };
  // Aktion der Figur: erst ab Nacht 2 im 2. Match selbst, vorher entscheidet der Betreuer
  const figBlock = (f, i, cur) => `${figLine(f)}${f.state !== 'aktiv' ? `<p class="hint">${t('night.cannot', { name: esc(figName(f)), state: esc(stateName(f.state)) })}</p>`
    : can('aktion') ? `${tip('aktion', t('night.tipAct'), true, 'heal')}<p class="hint">${t('night.whatDoes', { name: esc(figName(f)) })}</p>${actOpts(f, i, cur)}` : `<p class="coach">${t('night.coachAct')}</p>`}`;
  const noneOr = list => [[null, t('night.none')], ...list];

  return `<section class="card night">
    <h2>${t('night.title', { n: b.day })}</h2>
    <div class="stats"><span>${t('night.gunst', { n: own.gunst })}</span>${can('mentor') ? `<span>${t('night.mentor', { n: own.mentor })}</span>` : ''}<span>${t('night.cap', { pct: pct(own.capPct || 0) })}</span>${own.kaelte ? `<span class="warn">${t('night.kaelte')}</span>` : ''}${own.hunger ? `<span class="warn">${t('night.hunger')}</span>` : ''}</div>
    ${tip('uhr', t('flow.tip.uhr'))}${tip('heilen', t('night.tipHeal'), hurt, 'heal')}
    ${tip('kritisch', t('night.tipCritical', { pct: pct(C.exhausted) }), low, 'exhausted')}

    ${solo && !can('aktion') ? `<div class="block">${x.figs.map(figLine).join('')}<p class="coach">${t('night.coachAct')}</p></div>`
      : solo ? x.figs.map((f, i) => `<div class="block"><h3>${t('night.figN', { n: i + 1 })}</h3>${figBlock(f, i, d.acts[i])}</div>`).join('')
      : `<div class="block"><h3>${t('night.myFig')}</h3>${figBlock(myFig, null, d.act)}</div>`}

    <div class="block">
      <h3>${t(solo ? 'night.district' : 'night.together')}</h3>
      <p class="hint">${partNew ? t('night.partnerNew', { name: esc(part.name) }) : part ? t('night.onlyIfSame', { name: esc(part.name) }) : solo ? '' : t('night.youDecide')}</p>
      <h4>${t('night.whomHeal')}</h4>
      ${seg('target', [[-1, t('night.nobody')], ...x.figs.map((f, i) => [i, `${esc(figName(f))} ${f.state === 'aktiv' ? pct(f.hp / f.maxHp) : '(' + esc(stateName(f.state)) + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
      ${vs(po, 'target', d.target, figLabel)}
      ${own.mentor > 0 && can('mentor') ? `${tip('mentor', t('night.tipMentor', { n: own.mentor }), true, 'mentor')}<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>${d.mentor ? '✓ ' : ''}${t('night.mentorBtn', { pct: pct(C.mentorHeal), n: own.mentor })}</button>` : ''}
      ${can('ziel') ? `${tip('ziel', t('night.tipMark'), true, 'points')}<h4>${t('night.mark')}</h4>
      ${seg('mark', noneOr(others.map(y => [y.d, esc(dname(y.d))])), d.mark)}
      ${vs(po, 'mark', d.mark, dn)}` : ''}
      ${others.length >= 2 && can('buendnis') ? `${tip('buendnis', t('night.tipAlly'), true, 'ally')}<h4>${t('night.allyOffer')}</h4>
        ${own.lock > 0 ? `<p class="hint">${t('night.locked')}</p>` : seg('allyOffer', noneOr(others.map(y => [y.d, esc(dname(y.d))])), d.allyOffer)}
        ${allyBoth ? vs(po, 'allyOffer', d.allyOffer, dn) : ''}` : ''}
      ${between(x, own, d, po, allyBoth, C)}
      ${S.allyOffers.length && can('buendnis') ? `<h4>${t('night.offers')}</h4>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${t('night.accept', { d: esc(dname(o.from)), name: esc(o.name) })}</button>`).join('')}` : ''}
    </div>

    ${solo ? '' : `<div class="block">
      <h3>${part ? t('night.partner', { name: esc(part.name) }) : t('night.secondFig')}</h3>
      ${figLine(otherFig)}
      ${!part ? `<p class="hint">${t('night.bot')}</p>`
        : partNew ? `<p class="hint">${t('night.partnerWatches', { name: esc(part.name) })}</p>`
        : po ? `<p class="hint">${po.act ? t('night.partnerDoes', { fig: esc(figName(otherFig)), act: esc(po.act === 'skill' ? nightName(E.CARD[otherFig.id].night) : actName(po.act)) }) : ''}</p>
          <div class="partner ${agreeAll ? 'ok' : 'no'}">${t(agreeAll ? 'night.agree' : 'night.disagree')} ${agreeAll ? '' : `<button class="small" data-a="agree">${t('night.take')}</button>`}</div>`
        : `<p class="hint">${t('night.partnerNothing', { name: esc(part.name) })}</p>`}
    </div>`}

    <div class="row sticky"><button data-a="suggest">${t('night.suggest')}</button><button class="primary ${S.sent ? '' : 'go'}" data-a="send">${t(S.sent ? 'night.sent' : 'night.done')}</button></div>
    ${S.sent ? `<p class="hint">${t('night.canChange')}</p>` : ''}
  </section>`;
}

// Erstes Match: Nacht ohne eigene Entscheidungen
// Noch nicht selbst entscheiden (Jason, 29.12.): man sieht die Wahl, kann aber nicht tippen. Markiert ist,
// wen der Betreuer heilt: der erfahrene Partner (sobald er gewählt hat) oder der Bot-Vorschlag vom Server.
export function guidedNight(b, x, part) {
  const lead = part && part.connected && canFor(part.level, 'nacht');
  const who = lead ? esc(part.name) : t('night.coach'), src = lead ? S.partner : b.own.suggest;
  const target = src && typeof src.target === 'number' ? src.target : null;
  tut('betreuer');
  const items = [[-1, t('night.nobody')], ...x.figs.map((f, i) => [i, `${esc(figName(f))} ${f.state === 'aktiv' ? pct(f.hp / f.maxHp) : '(' + esc(stateName(f.state)) + ')'}`])];
  return `<section class="card night"><h2>${t('night.title', { n: b.day })}</h2>
    ${tip('ablauf_nacht', t('flow.tip.nacht'), firstMatch())}${tip('uhr', t('flow.tip.uhr'))}
    <div class="block">${x.figs.map(figLine).join('')}
      <h4>${t('night.whomHeal')}</h4>
      ${seg('none', items, target, () => true)}
      <p class="coach">${target === null ? t('night.coachWait', { who }) : target >= 0 ? t('night.coachHeals', { who, name: esc(figName(x.figs[target])) }) : t('night.coachNobody', { who })}</p>
    </div>
    ${standings()}${nextBtn()}</section>`;
}

// Zwischen den Distrikten: Gunst an den heutigen Verbündeten, Verrat für morgen planen (geheim), wachsam sein
function between(x, own, d, po, allyBoth, C) {
  const T = C.betrayal, ally = x.ally, max = Math.min(T.giftMax, own.gunst);
  const gift = ally && can('geschenk') ? `<h4>${t('night.giftAlly', { d: esc(dname(ally)) })}</h4>
    ${seg('giftAlly', Array.from({ length: T.giftMax + 1 }, (_, n) => [n, String(n)]), d.giftAlly || 0, v => v > max)}
    ${allyBoth ? vs(po, 'giftAlly', d.giftAlly || 0, v => String(v || 0)) : ''}` : '';
  if (!can('verrat')) return gift;
  const plan = `${tip('verratplan', t('night.tipPlan'), true, 'ally')}
    <button class="toggle ${d.planBetray ? 'on' : ''}" data-a="planBetray">${d.planBetray ? '✓ ' : ''}${t('night.planBetray', { mul: pct(T.planned.mul - 1) })}</button>
    ${allyBoth ? vs(po, 'planBetray', !!d.planBetray, v => (v ? t('night.yes') : t('night.no'))) : ''}
    <button class="toggle ${d.watch ? 'on' : ''}" data-a="watch" ${own.gunst < T.watchCost && !d.watch ? 'disabled' : ''}>${d.watch ? '✓ ' : ''}${t('night.watch', { n: T.watchCost })}</button>`;
  return gift + plan;
}
