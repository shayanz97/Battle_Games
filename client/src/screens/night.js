// Nacht: Entscheidungen des Distrikts, gegliedert in „Deine Figur“, „Gemeinsam“, „Partner“ und „Geschenke“.
// Alle Zahlen kommen aus der Engine (E.CFG) oder vom Server (Board).
import { S, E, esc, me, myDistrict, partnerOf, can, dname, both } from '../state.js';
import { tip, tut, seg, standings, figName } from '../ui.js';
import { t, pct, nightName, actName, giftName, stateName, nightText, actText, giftText } from '../texts.js';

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
  const L = S.levels || {}, partNew = part && part.level < L.nacht, allyBoth = can('buendnis') && part && part.level >= L.buendnis;
  const gift = C.gift;
  // Kauf-Schlüssel: 'heal', 'weapon'/'food' (eigene Figur) oder im Einzelspieler 'weapon:1' usw.
  const keyFig = k => { const i = k.split(':')[1]; return i === undefined ? myFig : x.figs[+i]; }, kind = k => k.split(':')[0];
  const cost = d.buy.reduce((s, k) => s + gift[kind(k)], 0);
  const canBuy = k => d.buy.includes(k) || (!own.hunger && cost + gift[kind(k)] <= own.gunst && (k !== 'heal' || d.target >= 0) && (k === 'heal' || keyFig(k).state === 'aktiv'));
  const giftBtn = (k, label) => `<button class="opt ${d.buy.includes(k) ? 'on' : ''}" data-a="buy" data-v="${k}" ${canBuy(k) ? '' : 'disabled'}><b>${t('night.giftBtn', { gift: label, n: gift[kind(k)] })}</b><small>${esc(giftText(kind(k), C, solo ? figName(keyFig(k)) : null))}</small></button>`;
  const po = partNew ? null : S.partner, same = (a, c) => (a ?? null) === (c ?? null);
  const agreeAll = po && same(po.target, d.target) && same(po.mark, d.mark) && (!allyBoth || (same(po.allyOffer, d.allyOffer) && same(po.allyAccept, d.allyAccept)));
  const hurt = x.figs.some(f => f.state === 'aktiv' && f.hp < f.maxHp), low = x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && f.hp / f.maxHp <= C.exhausted));
  const cheapest = Math.min(...Object.values(gift));
  const figLabel = i => (i >= 0 ? esc(figName(x.figs[i])) : t('night.nobodyLower')), dn = v => (v ? esc(dname(v)) : t('night.noneLower'));
  // Aktionen einer Figur; im Einzelspieler je Figur (data-fig)
  const actOpts = (f, i, cur) => {
    const [skillName, skillText] = nightText(E.CARD[f.id].night, C), fa = i === null ? '' : ` data-fig="${i}"`;
    const opt = (a, name, text) => `<button class="opt ${cur === a ? 'on' : ''}" data-a="act" data-v="${a}"${fa}><b>${esc(name)}</b>${text ? `<small>${esc(text)}</small>` : ''}</button>`;
    // Liegt die andere Figur kritisch und wurde noch nie gerettet, kann diese Figur sie retten
    const down = x.figs.find(g => g !== f && g.state === 'kritisch' && !g.rescued);
    const save = down ? opt('rescue', actName('rescue'), actText('rescue', C, figName(down))) : '';
    return `${down ? tip('retten', t('night.tipRescue', { name: esc(figName(down)), pct: pct(C.rescue.hp) })) : ''}<div class="opts">${save}${opt('skill', skillName, skillText)}${opt('rest', actName('rest'), actText('rest', C))}${opt('partner', actName('partner'), actText('partner', C))}</div>`;
  };
  const figBlock = (f, i, cur) => `${figLine(f)}${f.state === 'aktiv' ? `<p class="hint">${t('night.whatDoes', { name: esc(figName(f)) })}</p>${actOpts(f, i, cur)}` : `<p class="hint">${t('night.cannot', { name: esc(figName(f)), state: esc(stateName(f.state)) })}</p>`}`;
  const noneOr = list => [[null, t('night.none')], ...list];

  return `<section class="card night">
    <h2>${t('night.title', { n: b.day })}</h2>
    <div class="stats"><span>${t('night.gunst', { n: own.gunst })}</span><span>${t('night.mentor', { n: own.mentor })}</span><span>${t('night.cap', { pct: pct(own.capPct || 0) })}</span>${own.kaelte ? `<span class="warn">${t('night.kaelte')}</span>` : ''}${own.hunger ? `<span class="warn">${t('night.hunger')}</span>` : ''}</div>
    ${tip('heilen', t('night.tipHeal', { pct: pct(own.capPct || 0) }), hurt)}
    ${tip('kritisch', t('night.tipCritical', { pct: pct(C.exhausted) }), low)}

    ${solo ? x.figs.map((f, i) => `<div class="block"><h3>${t('night.figN', { n: i + 1 })}</h3>${figBlock(f, i, d.acts[i])}</div>`).join('')
      : `<div class="block"><h3>${t('night.myFig')}</h3>${figBlock(myFig, null, d.act)}</div>`}

    <div class="block">
      <h3>${t(solo ? 'night.district' : 'night.together')}</h3>
      <p class="hint">${partNew ? t('night.partnerNew', { name: esc(part.name) }) : part ? t('night.onlyIfSame', { name: esc(part.name) }) : t('night.youDecide')}</p>
      <h4>${t('night.whomHeal')}</h4>
      ${seg('target', [[-1, t('night.nobody')], ...x.figs.map((f, i) => [i, `${esc(figName(f))} ${f.state === 'aktiv' ? pct(f.hp / f.maxHp) : '(' + esc(stateName(f.state)) + ')'}`])], d.target, v => v >= 0 && x.figs[v].state !== 'aktiv')}
      ${vs(po, 'target', d.target, figLabel)}
      ${own.mentor > 0 && can('mentor') ? `${tip('mentor', t('night.tipMentor', { n: own.mentor }))}<button class="toggle ${d.mentor ? 'on' : ''}" data-a="mentor" ${d.target < 0 ? 'disabled' : ''}>${d.mentor ? '✓ ' : ''}${t('night.mentorBtn', { pct: pct(C.mentorHeal), n: own.mentor })}</button>` : ''}
      <h4>${t('night.mark')}</h4>
      ${seg('mark', noneOr(others.map(y => [y.d, esc(dname(y.d))])), d.mark)}
      ${vs(po, 'mark', d.mark, dn)}
      ${others.length >= 2 && can('buendnis') ? `${tip('buendnis', t('night.tipAlly'))}<h4>${t('night.allyOffer')}</h4>
        ${own.lock > 0 ? `<p class="hint">${t('night.locked')}</p>` : seg('allyOffer', noneOr(others.map(y => [y.d, esc(dname(y.d))])), d.allyOffer)}
        ${allyBoth ? vs(po, 'allyOffer', d.allyOffer, dn) : ''}` : ''}
      ${S.allyOffers.length && can('buendnis') ? `<h4>${t('night.offers')}</h4>${S.allyOffers.map(o => `<button class="toggle ${d.allyAccept === o.from ? 'on' : ''}" data-a="allyAccept" data-v="${o.from}">${t('night.accept', { d: esc(dname(o.from)), name: esc(o.name) })}</button>`).join('')}` : ''}
    </div>

    ${solo ? '' : `<div class="block">
      <h3>${part ? t('night.partner', { name: esc(part.name) }) : t('night.secondFig')}</h3>
      ${figLine(otherFig)}
      ${!part ? `<p class="hint">${t('night.bot')}</p>`
        : partNew ? `<p class="hint">${t('night.partnerWatches', { name: esc(part.name) })}</p>`
        : po ? `<p class="hint">${po.act ? t('night.partnerDoes', { fig: esc(figName(otherFig)), act: esc(po.act === 'skill' ? nightName(E.CARD[otherFig.id].night) : actName(po.act)) }) : ''}${po.buy && po.buy.length ? t('night.partnerBuys', { gifts: po.buy.map(giftName).join(', ') }) : ''}</p>
          <div class="partner ${agreeAll ? 'ok' : 'no'}">${t(agreeAll ? 'night.agree' : 'night.disagree')} ${agreeAll ? '' : `<button class="small" data-a="agree">${t('night.take')}</button>`}</div>`
        : `<p class="hint">${t('night.partnerNothing', { name: esc(part.name) })}</p>`}
    </div>`}

    <div class="block">
      <h3>${t('night.gifts')}</h3>
      ${tip('geschenk', t('night.tipGift'), own.gunst >= cheapest && !own.hunger)}
      <p class="hint">${own.hunger ? t('night.noGifts') : t('night.youHave', { n: own.gunst, sel: cost ? t('night.selected', { n: cost }) : '' })}</p>
      <div class="opts">${giftBtn('heal', giftName('heal'))}${solo
        ? x.figs.map((f, i) => f.state === 'aktiv' ? giftBtn(`weapon:${i}`, t('night.giftFor', { gift: giftName('weapon'), name: esc(figName(f)) })) + giftBtn(`food:${i}`, t('night.giftFor', { gift: giftName('food'), name: esc(figName(f)) })) : '').join('')
        : giftBtn('weapon', giftName('weapon')) + giftBtn('food', giftName('food'))}</div>
    </div>

    <div class="row sticky"><button data-a="suggest">${t('night.suggest')}</button><button class="primary" data-a="send">${t(S.sent ? 'night.sent' : 'night.done')}</button></div>
    ${S.sent ? `<p class="hint">${t('night.canChange')}</p>` : ''}
  </section>`;
}

// Erstes Match: Nacht ohne eigene Entscheidungen
export function guidedNight(b, x, part) {
  const who = part && part.connected && part.level >= (S.levels ? S.levels.nacht : 1) ? esc(part.name) : t('night.coach');
  tut('betreuer');
  return `<section class="card night"><h2>${t('night.title', { n: b.day })}</h2>
    <p class="tip">${t('night.guided', { who })}</p>
    ${standings()}</section>`;
}
