// Menü (☰), Feedback und Regel-Lexikon
import { S, E, esc, pct, st, me, players, myDistrict, partnerOf, can, dname, view } from '../state.js';
import { tip, tut, chip, seg, standings } from '../ui.js';
import { COLORS, ROLE, TIER, ABILITY, NIGHT, ACT, EVENT, MODE, GIFT } from '../texts.js';

// Menü (☰): Raum-Code, Regeln, Feedback, Verlassen
export function menuView() {
  const s = st(), inMatch = s.phase !== 'lobby' && s.phase !== 'ende';
  return `<header><span>Menü</span><button class="small" data-a="menu">Schließen</button></header>
    <main><section class="card menu">
    <p class="big">Raum-Code <b>${esc(s.code)}</b></p>
    <button data-a="lex">Regeln</button>
    <button data-a="fb">Feedback geben</button>
    <button data-a="menu">Weiterspielen</button>
    ${inMatch ? '<button class="danger" data-a="quit">Match verlassen</button><p class="hint">Ein Bot spielt für dich weiter. Mit Name und Raum-Code kommst du wieder rein.</p>'
      : '<button class="danger" data-a="leave">Raum verlassen</button>'}
    </section></main>`;
}

// Feedback-Knopf: freier Text an den Server (landet in data/feedback.jsonl)
export function feedbackView() {
  const done = S.fbState === 'danke';
  return `<header><span>Feedback</span><button class="small" data-a="fb">Schließen</button></header>
    <main><section class="card">
    ${done ? '<p class="tip">Danke! Dein Feedback ist angekommen.</p>' : `<p>Was gefällt dir, was nervt, was ist kaputt? Jason liest alles.</p>
      <textarea id="fbtext" maxlength="1000" rows="6" placeholder="Dein Feedback">${esc(S.form.fbtext)}</textarea>
      ${S.fbState === 'fehler' ? '<p class="error">Das hat nicht geklappt (leer oder zu viele Nachrichten).</p>' : ''}
      <button class="primary" data-a="fbSend" ${S.fbState === 'senden' ? 'disabled' : ''}>Senden</button>`}
    <p class="hint">Mit deinem Spielernamen und dem aktuellen Spielstand gespeichert.</p>
    </section></main>`;
}

// Regel-Lexikon: jederzeit erreichbar, Werte aus der Engine
export function lexView() {
  const C = E.CFG, g = C.gift, base = C.base;
  const items = [
    ['Figuren', `Jeder Distrikt hat zwei Figuren. Nahkampf (●) hat ${base.N.hp} Leben als Grundwert, Fernkampf (▲) ${base.F.hp}, trifft dafür aus größerer Entfernung. Gold-, Silber- und Bronze-Karten sind unterschiedlich stark.`],
    ['Kampf', `Der Kampf läuft von selbst. Außerhalb des roten Rings verliert eine Figur ${C.edgeDps} Leben pro Sekunde, und der Ring wird kleiner.`],
    ['Punkte', 'Nach jedem Kampftag: die meisten Punkte für den Distrikt mit dem wenigsten Schaden, dazu je ein Punkt für den meisten Schaden und für jeden K.o.'],
    ['Heilen und Heilgrenze', `In der Nacht wird eine Figur geheilt. Pro Nacht bekommt sie höchstens ${pct(C.healCap)} ihres Lebens zurück; ab Tag 3 sinkt die Grenze jede Nacht um ${pct(C.healDecay)}. Heilkarten heben sie etwas an.`],
    [`${pct(C.exhausted)}-Regel`, `Unter ${pct(C.exhausted)} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch, kämpft nicht mehr und fällt am Morgen (Gongschlag).`],
    ['Ausscheiden', 'Fallen beide Figuren eines Distrikts, ist er raus.'],
    ['Mentor', `Der Mentor verstärkt eine Heilung um ${pct(C.mentorHeal)}, aber nie über die Heilgrenze hinaus. Jeder Distrikt hat ihn zweimal pro Match.`],
    ['Training', `Eine trainierte Figur hat +${pct(C.train)} Angriff, dafür hat der Distrikt einen Mentor-Einsatz weniger.`],
    ['Gunst und Geschenke', `Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr. Geschenke: ${GIFT.food} ${g.food}, ${GIFT.weapon} ${g.weapon}, ${GIFT.heal} ${g.heal} Gunst.`],
    ['Bündnis und Verrat', 'Ein Bündnis gilt für den nächsten Tag, wenn der andere Distrikt annimmt. Wer es im Kampf bricht, verliert die Hälfte seiner Gunst und kann zwei Nächte lang kein neues Bündnis schließen.'],
    ['Airdrop', 'Ab Tag 3 kann einmal pro Match ein Airdrop eine Figur in Not retten.'],
    ['Partner', 'Zwei Spieler in einem Distrikt steuern je eine Figur. Heilziel, Ziel-Distrikt und Bündnis gelten nur, wenn beide dasselbe wählen.'],
  ];
  return `<header><span>Regeln</span><button class="small" data-a="lex">Schließen</button></header>
    <main><section class="card lex">${items.map(([h, t]) => `<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('')}</section></main>`;
}
