// Deutsch: alle sichtbaren Texte des Clients. Schlüssel → Text oder Funktion (für Sätze mit Werten).
// Platzhalter {name} werden von t() ersetzt; Zahlen kommen nie von hier, sondern aus Engine oder Server.
// Nur die Namen aus „Namen im Spiel“ (CLAUDE.md) verwenden: Airdrop, Super Gun, Wurfmesser, Gongschlag.
// Kartennamen stehen in der Engine (deutsch); eine andere Sprache überschreibt sie mit card.<id>.
export default {
  // Zahlen
  'fmt.decimal': ',',
  'fmt.pct': '{v} %',

  // Namen
  'district.erz': 'Erzhafen', 'district.gru': 'Grünwald', 'district.sal': 'Salzküste', 'district.fun': 'Funkenwerk', 'district.neu': 'Neutral',
  'role.N': 'Nahkampf', 'role.F': 'Fernkampf',
  'tier.G': 'Gold', 'tier.S': 'Silber', 'tier.B': 'Bronze',
  'ability.cleave': 'Flächenschlag', 'ability.shield': 'Schild', 'ability.slow': 'Verlangsamt', 'ability.execute': 'Trifft die Schwächsten',
  'ability.poison': 'Gift', 'ability.stun': 'Betäubt', 'ability.trap': 'Falle', 'ability.none': 'keine Fähigkeit',
  'night.forge': 'Schmieden', 'night.trap': 'Falle stellen', 'night.camo': 'Tarnen', 'night.heal20': 'Heilen (stark)', 'night.heal12': 'Heilen', 'night.repair': 'Reparieren',
  'act.skill': 'Nachtfähigkeit', 'act.rest': 'Ausruhen', 'act.partner': 'Partner pflegen',
  'event.ruhe': 'Ruhiger Tag', 'event.fuellhorn': 'Super Gun in der Mitte', 'event.feuer': 'Feuer', 'event.nebel': 'Nebel', 'event.flut': 'Flut',
  'event.mutation': 'Mutation', 'event.kaelte': 'Kälte', 'event.hunger': 'Hunger', 'event.gewitter': 'Gewitter',
  'state.aktiv': 'aktiv', 'state.kritisch': 'kritisch', 'state.gefallen': 'gefallen',
  'phase.lobby': 'Lobby', 'phase.auswahl': 'Auswahl', 'phase.tag': 'Kampf', 'phase.bilanz': 'Bilanz', 'phase.nacht': 'Nacht', 'phase.morgen': 'Morgen', 'phase.ende': 'Ende',
  'mode.quick': 'Schnell', 'mode.classic': 'Klassisch',
  'gift.heal': 'Heil-Geschenk', 'gift.weapon': 'Wurfmesser', 'gift.food': 'Essen',

  // Wirkung der Fähigkeiten (Werte aus der Engine)
  'abilityText.shield': '{pct} der Leben als Schild zu Beginn jedes Tages',
  'abilityText.cleave': 'Gegner direkt neben dem Ziel bekommen {pct} des Schadens',
  'abilityText.slow': 'das Ziel läuft und schlägt {sec} s lang {pct} langsamer',
  'abilityText.poison': '{dps} Schaden pro Sekunde für {sec} s, bis {max}-fach',
  'abilityText.stun': 'alle {every} s ist das Ziel {sec} s lang betäubt',
  'abilityText.trap': 'betäubt zu Kampfbeginn den nächsten Gegner {sec} s lang',
  'abilityText.execute': 'greift in Reichweite immer den Gegner mit dem wenigsten Leben an',
  'nightText.heal': 'heilt {pct}; solange die Figur lebt, steigt die Heilgrenze eures Distrikts um {bonus}',
  'nightText.repair': 'heilt {pct} und gibt {shield} Schild am nächsten Tag',
  'nightText.forge': 'die Figur hat am nächsten Tag {pct} mehr Angriff',
  'nightText.trap': 'betäubt am nächsten Tag zu Kampfbeginn den nächsten Gegner {sec} s lang',
  'nightText.camo': 'die Figur ist am nächsten Tag die ersten {sec} s für Gegner unsichtbar',
  'actText.rest': 'wird sie heute geheilt, kommen {pct} dazu',
  'actText.partner': 'wird die andere Figur geheilt, kommen {pct} dazu',
  'giftText.heal': 'heilt die gewählte Figur zusätzlich um {pct}',
  'giftText.weapon': '{who} hat am nächsten Tag {pct} mehr Angriff',
  'giftText.food': '{who} greift am nächsten Tag {pct} schneller an',
  'giftText.you': 'deine Figur',

  // Log (Ereignisse aus der Engine)
  'log.verrat': 'Tag {day}: {from} verrät {to}.',
  'log.superGun': 'Tag {day}: {card} ({d}) holt die Super Gun (+{bonus} Schaden).',
  'log.airdrop': 'Nacht {day}: Ein Airdrop rettet {card} ({d}).',
  'log.superGunDrop': 'Tag {day}: Die Super Gun von {card} liegt jetzt in der Arena.',
  'log.title': 'Log ({n})',

  // Allgemein
  'ui.ok': 'Verstanden', 'ui.close': 'Schließen', 'ui.menu': 'Menü', 'ui.feedback': 'Feedback', 'ui.dayN': 'Tag {n}',
  'ui.you': 'Du', 'ui.out': 'raus', 'ui.points': '{n} P.', 'ui.wait': 'Warte …', 'ui.connecting': 'Verbinde …',
  'ui.lang': 'Sprache',

  // Fehler
  'err.name': 'Bitte einen Namen eingeben.',
  'err.nameCode': 'Bitte Name und Raum-Code eingeben.',
  'err.lost': 'Verbindung verloren. Mit Name und Raum-Code kannst du wieder einsteigen.',
  'err.input': 'Eingabe ungültig.',
  'err.unknown': 'Unbekannter Fehler',
  'err.notFound': 'Raum nicht gefunden. Stimmt der Code?',
  'err.offline': 'Server nicht erreichbar.',
  'err.roomsFull': 'Gerade sind alle Räume belegt.',
  'err.nameLength': 'Bitte einen Namen mit 1 bis {n} Zeichen angeben.',
  'err.roomsOpen': 'Von deiner Verbindung sind schon {n} Räume offen. Schließe einen oder tritt einem bestehenden bei.',
  'err.roomsRecent': 'Zu viele neue Räume in kurzer Zeit. Bitte ein paar Minuten warten.',
  'err.nameTaken': 'Der Name ist in diesem Raum schon vergeben.',
  'err.running': 'Das Match läuft schon. Wiedereinstieg nur mit deinem Namen aus diesem Match.',
  'err.stillConnected': 'Dieser Spieler ist noch verbunden.',

  // Bestätigungen
  'confirm.quit': 'Match verlassen? Ein Bot spielt für dich weiter. Mit deinem Namen und dem Raum-Code kannst du später wieder einsteigen.',
  'confirm.betray': 'Bündnis wirklich brechen? Ihr verliert die Hälfte eurer Gunst.',

  // Start
  'start.name': 'Dein Name', 'start.solo': 'Allein spielen',
  'start.soloHint': 'Du steuerst beide Figuren eines Distrikts, die anderen Distrikte spielen Bots.',
  'start.friends': 'mit Freunden', 'start.create': 'Raum erstellen', 'start.or': 'oder', 'start.code': 'Raum-Code', 'start.join': 'Beitreten', 'start.rules': 'Regeln',

  // Lobby
  'lobby.code': 'Raum-Code', 'lobby.share': 'Teile den Code mit deinen Freunden. Wer sich gegenseitig als Partner wählt, spielt zusammen in einem Distrikt.',
  'lobby.you': ' (du)', 'lobby.new': ' · neu', 'lobby.gone': ' · getrennt',
  'lobby.team': 'Team ✓', 'lobby.chosen': 'Partner gewählt', 'lobby.wants': 'Will mit dir spielen', 'lobby.choose': 'Als Partner wählen',
  'lobby.seats': '{n} von 8 Plätzen · freie Plätze spielen Bots',
  'lobby.tipClassic': 'Neu freigeschaltet: {mode} – längere Matches.',
  'lobby.mode': 'Modus: <b>{mode}</b>', 'lobby.classicLater': ' · {mode} gibt es ab dem {n}. Match.',
  'lobby.start': 'Match starten', 'lobby.hostStarts': 'Der Host startet das Match.', 'lobby.leave': 'Raum verlassen',

  // Auswahl
  'pick.title': 'Wähle deine Figur', 'pick.titleSolo': 'Wähle 2 von {n} Karten',
  'pick.district': 'Dein Distrikt: {chip}',
  'pick.withPartner': 'Du spielst mit <b>{name}</b>, jeder wählt eine Figur. Ihr dürft nicht dieselbe Karte nehmen.',
  'pick.botPartner': 'Die zweite Figur deines Distrikts wählt ein Bot.',
  'pick.solo': 'Du spielst allein und steuerst beide Figuren.',
  'pick.rejected': 'Diese Karte hat dein Partner schon gewählt.',
  'pick.rejectedSolo': 'Diese Wahl ging nicht. Bitte zwei verschiedene Karten wählen.',
  'pick.tip': 'Tippe eine Karte an, um sie dir anzusehen und zu wählen. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz. Jede Figur hat eine Fähigkeit im Kampf und eine für die Nacht.',
  'pick.tipSolo': 'Tippe zwei Karten an. Tippst du eine gewählte Karte noch einmal an, nimmst du sie zurück. ❤ ist Leben, ⚔ ist Angriff. Nahkampf hält mehr aus, Fernkampf trifft aus der Distanz.',
  'pick.offer': 'Die neutrale Karte (graue Leiste) bekommen alle Distrikte gleich angeboten. Die anderen 3 folgen für alle Distrikte derselben Stärke-Vorlage. Deine Figur kämpft das ganze Match.',
  'pick.offerSolo': 'Die neutrale Karte (graue Leiste) bekommen alle Distrikte gleich angeboten. Die anderen 3 folgen für alle Distrikte derselben Stärke-Vorlage. Diese 2 Figuren kämpfen das ganze Match.',
  'pick.partnerLooks': 'schaut sich <b>{card}</b> an', 'pick.partnerHas': 'hat <b>{card}</b> gewählt', 'pick.withTraining': ' (mit Training)',
  'pick.partnerNone': 'hat noch keine Karte angetippt', 'pick.partnerReady': 'bereit ✓', 'pick.partnerNotReady': 'noch nicht bereit',
  'pick.hp': '❤ {n} Leben', 'pick.atk': '⚔ {n} Angriff', 'pick.as': '{n} Angriffe/s', 'pick.arm': '{n} Rüstung',
  'pick.fight': 'Kampf:', 'pick.night': 'Nacht:', 'pick.figN': 'Figur {n}',
  'pick.mentorTitle': 'Mentor-Training',
  'pick.mentorText': 'Training gibt deiner Figur dauerhaft +{train} Angriff. Es geht nur jetzt und kostet einen der {n} Mentor-Einsätze eures Distrikts. Nicht genutzte Einsätze kannst du nachts für Versorgung nutzen: die geheilte Figur bekommt zusätzlich {heal} ihrer Leben.',
  'pick.mentorTextSolo': 'Training gibt einer gewählten Figur dauerhaft +{train} Angriff. Es geht nur jetzt und kostet je Figur einen der {n} Mentor-Einsätze. Nicht genutzte Einsätze kannst du nachts für Versorgung nutzen: die geheilte Figur bekommt zusätzlich {heal} ihrer Leben.',
  'pick.trainMe': 'Meine Figur trainieren', 'pick.trainCard': '{name} trainieren', 'pick.chooseFirst': 'Wähle zuerst deine Karten.',
  'pick.ready': 'Bereit', 'pick.readyDone': 'Bereit ✓', 'pick.readyN': 'Bereit ({n}/2)',
  'pick.waitOthers': 'Warte auf die anderen. Du kannst bis zum Ende der Zeit noch wechseln.',
  'pick.soonSolo': 'Gleich geht es los. Bis zum Ende der Zeit kannst du noch wechseln.',
  'pick.pressReady': 'Tippe auf „Bereit“, wenn du dich entschieden hast.',
  'pick.chooseCard': 'Wähle zuerst eine Karte. Läuft die Zeit ab, wählt das Spiel automatisch.',
  'pick.chooseTwo': 'Wähle zwei Karten. Läuft die Zeit ab, wählt das Spiel den Rest automatisch.',
  'pick.waitOffer': 'Warte auf das Angebot …',

  // Kampf
  'fight.tip': 'Der Kampf läuft von selbst. Deine Figur ist weiß markiert. Außerhalb des roten Rings verliert man Leben, und der Ring wird kleiner.',
  'fight.tipSolo': 'Der Kampf läuft von selbst. Deine Figuren sind weiß markiert. Außerhalb des roten Rings verliert man Leben, und der Ring wird kleiner.',
  'fight.finale': 'Finale! ', 'fight.hits': ' – trifft {chip}',
  'fight.legend3d': 'Säule mit Schild: Nahkampf · Spitze mit Bogen: Fernkampf · weißer Ring: {mine}',
  'fight.legend2d': '● Nahkampf ▲ Fernkampf · weiß umrandet: {mine}',
  'fight.mine': 'deine Figur', 'fight.mineSolo': 'deine Figuren',
  'fight.ally': 'Bündnis mit {chip}', 'fight.betray': 'Verrat!',

  // Bilanz
  'bilanz.title': 'Bilanz Tag {n}',
  'bilanz.tip': 'Nach jedem Kampftag gibt es Punkte: die meisten für den Distrikt, der am wenigsten Schaden genommen hat. Extra-Punkte gibt es für den meisten Schaden und für jeden K.o.',
  'bilanz.plus': '+{n} Punkte',

  // Nacht
  'night.title': 'Nacht {n}',
  'night.out': 'Ausgeschieden', 'night.outText': 'Dein Distrikt ist raus. Du kannst weiter zuschauen.',
  'night.gunst': 'Gunst <b>{n}</b>', 'night.mentor': 'Mentor <b>{n}×</b>', 'night.cap': 'Heilgrenze <b>{pct}</b>',
  'night.kaelte': 'Kälte: Heilung halbiert', 'night.hunger': 'Hunger: keine Geschenke',
  'night.tipHeal': 'Heile eine verletzte Figur. Pro Nacht bekommt sie höchstens {pct} ihres Lebens zurück (Heilgrenze).',
  'night.tipCritical': 'Unter {pct} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch und fällt am Morgen. Fallen beide Figuren, ist der Distrikt raus.',
  'night.myFig': 'Deine Figur', 'night.figN': 'Figur {n}',
  'night.whatDoes': 'Was macht {name} heute Nacht?', 'night.cannot': '{name} ist {state} und kann heute nichts tun.',
  'night.together': 'Gemeinsam', 'night.district': 'Distrikt',
  'night.partnerNew': '{name} spielt zum ersten Mal. Heute Nacht entscheidest du allein für euren Distrikt.',
  'night.onlyIfSame': 'Gilt nur, wenn {name} dasselbe wählt.', 'night.youDecide': 'Du entscheidest für deinen Distrikt.',
  'night.whomHeal': 'Wen heilen?', 'night.nobody': 'Niemand', 'night.none': 'Keins', 'night.noneLower': 'keins', 'night.nobodyLower': 'niemand',
  'night.mentorBtn': 'Mentor hilft: +{pct} Heilung (noch {n}×)',
  'night.tipMentor': 'Der Mentor verstärkt eine Heilung. Ihr könnt ihn in diesem Match noch {n}× einsetzen.',
  'night.mark': 'Ziel-Distrikt morgen',
  'night.tipAlly': 'Bietet einem Distrikt ein Bündnis für den nächsten Tag an. Wer es im Kampf bricht (Verrat), verliert die Hälfte seiner Gunst.',
  'night.allyOffer': 'Bündnis anbieten', 'night.locked': 'Nach eurem Verrat seid ihr noch gesperrt.',
  'night.offers': 'Angebote an euch', 'night.accept': '{d} ({name}) annehmen',
  'night.partner': 'Partner: {name}', 'night.secondFig': 'Zweite Figur', 'night.bot': 'Diese Figur steuert ein Bot.',
  'night.partnerWatches': '{name} schaut heute Nacht zu.',
  'night.partnerDoes': '{fig} macht: <b>{act}</b>', 'night.partnerBuys': ' · kauft: {gifts}',
  'night.agree': 'Ihr seid euch einig ✓', 'night.disagree': 'Noch uneinig.', 'night.take': 'Seine Wahl übernehmen',
  'night.partnerNothing': '{name} hat noch nichts abgeschickt.',
  'night.gifts': 'Geschenke',
  'night.tipGift': 'Ihr habt genug Gunst für ein Geschenk. Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr.',
  'night.noGifts': 'Hunger: heute keine Geschenke.', 'night.youHave': 'Ihr habt <b>{n}</b> Gunst{sel}.', 'night.selected': ', ausgewählt: {n}',
  'night.giftBtn': '{gift} · {n} Gunst', 'night.giftFor': '{gift} für {name}',
  'night.suggest': 'Vorschlag', 'night.done': 'Fertig', 'night.sent': 'Abgeschickt ✓', 'night.canChange': 'Du kannst bis zum Ende der Nacht noch ändern.',
  'night.guided': '{who} entscheidet heute Nacht für euren Distrikt: wer geheilt wird und was eure Figuren tun. Ab dem nächsten Match entscheidest du selbst.',
  'night.coach': 'Dein Betreuer',

  // Morgen
  'morning.title': 'Morgen', 'morning.gong': '🔔 Gongschlag: {name} ({chip}) ist gefallen.', 'morning.nobody': 'Niemand ist gefallen.',
  'morning.tipGong': 'Beim Gongschlag fällt eine Figur endgültig. Fallen beide Figuren eines Distrikts, ist er raus.',
  'morning.chute': '🪂 Ein Airdrop rettet eine Figur von {chip}.',

  // Ende
  'end.wait': 'Auswertung …', 'end.won': 'Gewonnen! 🏆', 'end.over': 'Match vorbei', 'end.days': '{n} Tage',
  'end.nextNight': 'Gut gemacht! Im nächsten Match triffst du die Nacht-Entscheidungen selbst.',
  'end.back': 'Zurück zum Start', 'end.feedback': "Wie war's? Feedback geben",

  // Menü und Feedback
  'menu.code': 'Raum-Code <b>{code}</b>', 'menu.rules': 'Regeln', 'menu.feedback': 'Feedback geben', 'menu.continue': 'Weiterspielen',
  'menu.quit': 'Match verlassen', 'menu.quitHint': 'Ein Bot spielt für dich weiter. Mit Name und Raum-Code kommst du wieder rein.', 'menu.leave': 'Raum verlassen',
  'fb.thanks': 'Danke! Dein Feedback ist angekommen.', 'fb.ask': 'Was gefällt dir, was nervt, was ist kaputt? Jason liest alles.',
  'fb.placeholder': 'Dein Feedback', 'fb.error': 'Das hat nicht geklappt (leer oder zu viele Nachrichten).', 'fb.send': 'Senden',
  'fb.stored': 'Mit deinem Spielernamen und dem aktuellen Spielstand gespeichert.',

  // Regeln (Lexikon)
  'lex.title': 'Regeln',
  'lex.figs': 'Figuren', 'lex.figsText': 'Jeder Distrikt hat zwei Figuren. Nahkampf (●) hat {hpN} Leben als Grundwert, Fernkampf (▲) {hpF}, trifft dafür aus größerer Entfernung. Gold-, Silber- und Bronze-Karten sind unterschiedlich stark.',
  'lex.fight': 'Kampf', 'lex.fightText': 'Der Kampf läuft von selbst. Außerhalb des roten Rings verliert eine Figur {dps} Leben pro Sekunde, und der Ring wird kleiner.',
  'lex.points': 'Punkte', 'lex.pointsText': 'Nach jedem Kampftag: die meisten Punkte für den Distrikt mit dem wenigsten Schaden, dazu je ein Punkt für den meisten Schaden und für jeden K.o.',
  'lex.heal': 'Heilen und Heilgrenze', 'lex.healText': 'In der Nacht wird eine Figur geheilt. Pro Nacht bekommt sie höchstens {cap} ihres Lebens zurück; ab Tag 3 sinkt die Grenze jede Nacht um {decay}. Heilkarten heben sie etwas an.',
  'lex.exhausted': '{pct}-Regel', 'lex.exhaustedText': 'Unter {pct} Leben kann eine Figur nicht mehr geheilt werden. Bei 0 ist sie kritisch, kämpft nicht mehr und fällt am Morgen (Gongschlag).',
  'lex.out': 'Ausscheiden', 'lex.outText': 'Fallen beide Figuren eines Distrikts, ist er raus.',
  'lex.mentor': 'Mentor', 'lex.mentorText': 'Der Mentor verstärkt eine Heilung um {pct}, aber nie über die Heilgrenze hinaus. Jeder Distrikt hat ihn {n}-mal pro Match.',
  'lex.train': 'Training', 'lex.trainText': 'Eine trainierte Figur hat +{pct} Angriff, dafür hat der Distrikt einen Mentor-Einsatz weniger.',
  'lex.gifts': 'Gunst und Geschenke', 'lex.giftsText': 'Gunst gibt es nach jedem Kampftag, für Schwächere etwas mehr. Geschenke: {food} {foodCost}, {weapon} {weaponCost}, {heal} {healCost} Gunst.',
  'lex.ally': 'Bündnis und Verrat', 'lex.allyText': 'Ein Bündnis gilt für den nächsten Tag, wenn der andere Distrikt annimmt. Wer es im Kampf bricht, verliert die Hälfte seiner Gunst und kann zwei Nächte lang kein neues Bündnis schließen.',
  'lex.chute': 'Airdrop', 'lex.chuteText': 'Ab Tag 3 kann einmal pro Match ein Airdrop eine Figur in Not retten.',
  'lex.partner': 'Partner', 'lex.partnerText': 'Zwei Spieler in einem Distrikt steuern je eine Figur. Heilziel, Ziel-Distrikt und Bündnis gelten nur, wenn beide dasselbe wählen.',
  'lex.solo': 'Allein spielen', 'lex.soloText': 'Wer allein spielt, wählt zwei Karten und steuert beide Figuren seines Distrikts.',
};
