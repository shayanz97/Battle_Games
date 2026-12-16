// English. Same keys as de.js. Missing keys fall back to German on purpose: the log (log.*) and the
// rules page (lex.*) stay German for now. Names agreed with Jason on 2026-12-12 (docs/entscheidungen.md).
// Visible names only: Airdrop, Super Gun, Throwing Knife, Gong.
const plural = (n, one, many) => (Number(n) === 1 ? one : many);

export default {
  // Numbers
  'fmt.decimal': '.',
  'fmt.pct': '{v}%',

  // Names
  'district.erz': 'Orehaven', 'district.gru': 'Greenwood', 'district.sal': 'Saltcoast', 'district.fun': 'Sparkworks', 'district.neu': 'Neutral',
  'card.e1': 'Ore Colossus', 'card.e2': 'Mine Warden', 'card.e3': 'Hammersmith', 'card.e4': 'Shieldbearer',
  'card.e5': 'Blastmaster', 'card.e6': 'Slinger', 'card.e7': 'Coal Thrower', 'card.e8': 'Mine Medic',
  'card.g1': 'Wolfcaller', 'card.g2': 'Woodstrider', 'card.g3': 'Barkguard', 'card.g4': 'Forager',
  'card.g5': 'Master Archer', 'card.g6': 'Scout', 'card.g7': 'Trapper', 'card.g8': 'Herb Witch',
  'card.s1': 'Deckhand', 'card.s2': 'Grappler', 'card.s3': 'Boatswain', 'card.s4': 'Fisher Boy',
  'card.s5': 'Stormcaller', 'card.s6': 'Harpooner', 'card.s7': 'Netcaster', 'card.s8': 'Tide Priestess',
  'card.f1': 'Constructor', 'card.f2': 'Mechanic', 'card.f3': 'Welder', 'card.f4': 'Apprentice',
  'card.f5': 'Coil Tower', 'card.f6': 'Toxin Brewer', 'card.f7': 'Tinkerer', 'card.f8': 'Medic',
  'card.n1': 'Veteran', 'card.n2': 'Mercenary', 'card.n3': 'Standard-Bearer', 'card.n4': 'Sharpshooter', 'card.n5': 'Archer', 'card.n6': 'Healer',
  'role.N': 'Melee', 'role.F': 'Ranged',
  'tier.G': 'Gold', 'tier.S': 'Silver', 'tier.B': 'Bronze',
  'ability.cleave': 'Cleave', 'ability.shield': 'Shield', 'ability.slow': 'Slow', 'ability.execute': 'Finisher',
  'ability.poison': 'Poison', 'ability.stun': 'Stun', 'ability.trap': 'Trap', 'ability.none': 'no ability',
  'night.forge': 'Forge', 'night.trap': 'Set Trap', 'night.camo': 'Camouflage', 'night.heal20': 'Strong Heal', 'night.heal12': 'Heal', 'night.repair': 'Repair',
  'act.skill': 'Night ability', 'act.rest': 'Rest', 'act.partner': 'Tend Partner', 'act.rescue': 'Rescue Partner',
  'event.ruhe': 'Quiet day', 'event.fuellhorn': 'Super Gun in the center', 'event.feuer': 'Fire', 'event.nebel': 'Fog', 'event.flut': 'Flood',
  'event.mutation': 'Mutation', 'event.kaelte': 'Frost', 'event.hunger': 'Famine', 'event.gewitter': 'Storm',
  'state.aktiv': 'active', 'state.kritisch': 'critical', 'state.gefallen': 'fallen',
  'phase.lobby': 'Lobby', 'phase.auswahl': 'Draft', 'phase.tag': 'Battle', 'phase.bilanz': 'Results', 'phase.nacht': 'Night', 'phase.morgen': 'Morning', 'phase.ende': 'End',
  'mode.quick': 'Quick', 'mode.classic': 'Classic',
  'gift.heal': 'Healing Gift', 'gift.weapon': 'Throwing Knife', 'gift.food': 'Food',

  // Effects (values from the engine)
  'abilityText.shield': 'shield worth {pct} of health at the start of each day',
  'abilityText.cleave': 'enemies right next to the target take {pct} of the damage',
  'abilityText.slow': 'the target moves and attacks {pct} slower for {sec} s',
  'abilityText.poison': '{dps} damage per second for {sec} s, stacks up to {max}×',
  'abilityText.stun': 'every {every} s the target is stunned for {sec} s',
  'abilityText.trap': 'stuns the nearest enemy for {sec} s when the battle starts',
  'abilityText.execute': 'always attacks the enemy in range with the least health',
  'nightText.heal': 'heals {pct}; while this figure lives, your district’s heal cap rises by {bonus}',
  'nightText.repair': 'heals {pct} and gives {shield} shield the next day',
  'nightText.forge': 'the figure has {pct} more attack the next day',
  'nightText.trap': 'stuns the nearest enemy for {sec} s when the next battle starts',
  'nightText.camo': 'the figure is invisible to enemies for the first {sec} s of the next day',
  'actText.rest': 'if it is healed tonight, +{pct}',
  'actText.partner': 'if the other figure is healed tonight, +{pct}',
  'actText.rescue': '{name} gets back up with {pct} health instead of falling in the morning (+{gunst} Favor). Only once per figure',
  'giftText.heal': 'heals the chosen figure by an extra {pct}',
  'giftText.weapon': '{who} has {pct} more attack the next day',
  'giftText.food': '{who} attacks {pct} faster the next day',
  'giftText.you': 'your figure',

  // General
  'ui.ok': 'Got it', 'ui.close': 'Close', 'ui.menu': 'Menu', 'ui.feedback': 'Feedback', 'ui.dayN': 'Day {n}',
  'ui.you': 'You', 'ui.out': 'out', 'ui.points': '{n} pts', 'ui.wait': 'Waiting …', 'ui.connecting': 'Connecting …',
  'ui.lang': 'Language',

  // Errors
  'err.name': 'Please enter a name.',
  'err.nameCode': 'Please enter a name and room code.',
  'err.lost': 'Connection lost. Rejoin with your name and the room code.',
  'err.input': 'Invalid input.',
  'err.unknown': 'Unknown error',
  'err.notFound': 'Room not found. Is the code right?',
  'err.offline': 'Server not reachable.',
  'err.roomsFull': 'All rooms are taken right now.',
  'err.nameLength': 'Please use a name with 1 to {n} characters.',
  'err.roomsOpen': 'Your connection already has {n} rooms open. Close one or join an existing room.',
  'err.roomsRecent': 'Too many new rooms in a short time. Please wait a few minutes.',
  'err.nameTaken': 'This name is already taken in this room.',
  'err.running': 'The match has already started. You can only rejoin with your name from this match.',
  'err.stillConnected': 'This player is still connected.',

  // Confirmations
  'confirm.quit': 'Leave the match? A bot keeps playing for you. You can rejoin later with your name and the room code.',
  'confirm.betray': 'Really break the alliance? You lose half of your favor.',

  // Start
  'start.name': 'Your name', 'start.solo': 'Play solo',
  'start.soloHint': 'You control both figures of a district; bots play the other districts.',
  'start.friends': 'with friends', 'start.create': 'Create room', 'start.or': 'or', 'start.code': 'Room code', 'start.join': 'Join', 'start.rules': 'Rules',

  // Lobby
  'lobby.code': 'Room code', 'lobby.share': 'Share the code with your friends. Players who pick each other as partners play together in one district.',
  'lobby.you': ' (you)', 'lobby.new': ' · new', 'lobby.gone': ' · disconnected',
  'lobby.team': 'Team ✓', 'lobby.chosen': 'Partner picked', 'lobby.wants': 'Wants to team up', 'lobby.choose': 'Pick as partner',
  'lobby.seats': '{n} of 8 seats · bots fill free seats',
  'lobby.tipClassic': 'New: {mode} – longer matches.',
  'lobby.mode': 'Mode: <b>{mode}</b>', 'lobby.classicLater': ' · {mode} unlocks with match {n}.',
  'lobby.start': 'Start match', 'lobby.hostStarts': 'The host starts the match.', 'lobby.leave': 'Leave room',

  // Draft
  'pick.title': 'Choose your figure', 'pick.titleSolo': 'Choose 2 of {n} cards',
  'pick.district': 'Your district: {chip}',
  'pick.withPartner': 'You play with <b>{name}</b>; each of you picks one figure. You can’t take the same card.',
  'pick.botPartner': 'A bot picks the second figure of your district.',
  'pick.solo': 'You play solo and control both figures.',
  'pick.rejected': 'Your partner already took this card.',
  'pick.rejectedSolo': 'That didn’t work. Please pick two different cards.',
  'pick.tip': 'Tap a card to look at it and pick it. ❤ is health, ⚔ is attack. Melee figures take more hits, ranged figures attack from a distance. Every figure has one ability for battle and one for the night.',
  'pick.tipSolo': 'Tap two cards. Tap a chosen card again to put it back. ❤ is health, ⚔ is attack. Melee figures take more hits, ranged figures attack from a distance.',
  'pick.offer': 'Every district is offered the same neutral card (grey bar). The other 3 follow the same strength template for all districts. Your figure fights the whole match.',
  'pick.offerSolo': 'Every district is offered the same neutral card (grey bar). The other 3 follow the same strength template for all districts. These 2 figures fight the whole match.',
  'pick.partnerLooks': 'is looking at <b>{card}</b>', 'pick.partnerHas': 'picked <b>{card}</b>', 'pick.withTraining': ' (with training)',
  'pick.partnerNone': 'hasn’t tapped a card yet', 'pick.partnerReady': 'ready ✓', 'pick.partnerNotReady': 'not ready yet',
  'pick.hp': '❤ {n} health', 'pick.atk': '⚔ {n} attack', 'pick.as': '{n} attacks/s', 'pick.arm': '{n} armor',
  'pick.fight': 'Battle:', 'pick.night': 'Night:', 'pick.figN': 'Figure {n}',
  'pick.mentorTitle': 'Mentor training',
  'pick.mentorText': 'Training gives your figure a permanent +{train} attack. It’s only possible now and costs one of your district’s {n} mentor uses. Unused mentor uses can support healing at night: the healed figure gets an extra {heal} of its health.',
  'pick.mentorTextSolo': 'Training gives a chosen figure a permanent +{train} attack. It’s only possible now; each trained figure uses one of your {n} mentor uses. Unused mentor uses can support healing at night: the healed figure gets an extra {heal} of its health.',
  'pick.trainMe': 'Train my figure', 'pick.trainCard': 'Train {name}', 'pick.chooseFirst': 'Pick your cards first.',
  'pick.ready': 'Ready', 'pick.readyDone': 'Ready ✓', 'pick.readyN': 'Ready ({n}/2)',
  'pick.waitOthers': 'Waiting for the others. You can still switch until time runs out.',
  'pick.soonSolo': 'Starting soon. You can still switch until time runs out.',
  'pick.pressReady': 'Tap “Ready” once you’ve decided.',
  'pick.chooseCard': 'Pick a card first. If time runs out, the game picks for you.',
  'pick.chooseTwo': 'Pick two cards. If time runs out, the game picks the rest for you.',
  'pick.waitOffer': 'Waiting for the cards …',

  // Battle
  'fight.tip': 'The battle runs by itself. Your figure is marked white. Outside the red ring figures lose health, and the ring keeps shrinking.',
  'fight.tipSolo': 'The battle runs by itself. Your figures are marked white. Outside the red ring figures lose health, and the ring keeps shrinking.',
  'fight.finale': 'Finale! ', 'fight.hits': ' – hits {chip}',
  'fight.legend3d': 'Pillar with shield: melee · spike with bow: ranged · white ring: {mine}',
  'fight.legend2d': '● melee ▲ ranged · white outline: {mine}',
  'fight.retreat': 'Retreat', 'fight.special': 'Special: {name}', 'fight.rage': 'Rage Strike',
  'fight.tipTactic': 'Each figure has one retreat per day ({sec} s to your own edge, {pct} less damage, no attacks) and one special (boosted ability; without an ability: next hit deals double). If you do not tap, nothing happens.',
  'fx.spezial': 'Special!', 'fx.rueckzug': 'Retreat!',
  'fight.mine': 'your figure', 'fight.mineSolo': 'your figures',
  'fight.ally': 'Alliance with {chip}', 'fight.betray': 'Betray!',

  // Results
  'bilanz.title': 'Results day {n}',
  'bilanz.tip': 'After each battle day districts score points: the most for the district that took the least damage. Extra points for the most damage dealt and for every knockout.',
  'bilanz.plus': p => `+${p.n} ${plural(p.n, 'point', 'points')}`,

  // Night
  'night.title': 'Night {n}',
  'night.out': 'Eliminated', 'night.outText': 'Your district is out. You can keep watching.',
  'night.gunst': 'Favor <b>{n}</b>', 'night.mentor': 'Mentor <b>{n}×</b>', 'night.cap': 'Heal cap <b>{pct}</b>',
  'night.kaelte': 'Frost: healing halved', 'night.hunger': 'Famine: no gifts',
  'night.tipHeal': 'Heal an injured figure. Each night it gets back at most {pct} of its health (heal cap).',
  'night.tipRescue': '{name} is critical and falls in the morning. Give up your figure\'s action tonight and {name} gets back up with {pct} health. Only once per figure.',
  'night.tipCritical': 'Below {pct} health a figure can no longer be healed. At 0 it is critical and falls in the morning. If both figures fall, the district is out.',
  'night.myFig': 'Your figure', 'night.figN': 'Figure {n}',
  'night.whatDoes': 'What does {name} do tonight?', 'night.cannot': '{name} is {state} and can’t act tonight.',
  'night.together': 'Together', 'night.district': 'District',
  'night.partnerNew': '{name} is playing for the first time. Tonight you decide alone for your district.',
  'night.onlyIfSame': 'Only counts if {name} picks the same.', 'night.youDecide': 'You decide for your district.',
  'night.whomHeal': 'Who gets healed?', 'night.nobody': 'Nobody', 'night.none': 'None', 'night.noneLower': 'none', 'night.nobodyLower': 'nobody',
  'night.mentorBtn': 'Mentor helps: +{pct} healing ({n}× left)',
  'night.tipMentor': 'The mentor boosts one healing. You can use the mentor {n}× more this match.',
  'night.mark': 'Target district tomorrow',
  'night.tipAlly': 'Offer a district an alliance for the next day. Whoever breaks it in battle (betrayal) loses half of their favor.',
  'night.allyOffer': 'Offer alliance', 'night.locked': 'After your betrayal you are still locked out.',
  'night.offers': 'Offers to you', 'night.accept': 'Accept {d} ({name})',
  'night.partner': 'Partner: {name}', 'night.secondFig': 'Second figure', 'night.bot': 'A bot controls this figure.',
  'night.partnerWatches': '{name} is watching tonight.',
  'night.partnerDoes': '{fig} does: <b>{act}</b>', 'night.partnerBuys': ' · buys: {gifts}',
  'night.agree': 'You agree ✓', 'night.disagree': 'Not agreed yet.', 'night.take': 'Take their choice',
  'night.partnerNothing': '{name} hasn’t sent anything yet.',
  'night.gifts': 'Gifts',
  'night.tipGift': 'You have enough favor for a gift. Favor comes after each battle day, a bit more for weaker districts.',
  'night.noGifts': 'Famine: no gifts today.', 'night.youHave': 'You have <b>{n}</b> favor{sel}.', 'night.selected': ', selected: {n}',
  'night.giftBtn': '{gift} · {n} favor', 'night.giftFor': '{gift} for {name}',
  'night.suggest': 'Suggestion', 'night.done': 'Done', 'night.sent': 'Sent ✓', 'night.canChange': 'You can still change this until the night ends.',
  'night.guided': '{who} decides for your district tonight: who gets healed and what your figures do. From the next match on, you decide yourself.',
  'night.coach': 'Your coach',

  // Morning
  'morning.title': 'Morning', 'morning.gong': '🔔 Gong: {name} ({chip}) has fallen.', 'morning.nobody': 'Nobody fell.',
  'morning.tipGong': 'At the gong a figure falls for good. If both figures of a district fall, it is out.',
  'morning.chute': '🪂 An airdrop saves a figure of {chip}.',

  // End
  'end.wait': 'Scoring …', 'end.won': 'You won! 🏆', 'end.over': 'Match over', 'end.days': p => `${p.n} ${plural(p.n, 'day', 'days')}`,
  'end.nextNight': 'Well done! In the next match you make the night decisions yourself.',
  'end.back': 'Back to start', 'end.feedback': 'How was it? Give feedback',

  // Menu and feedback
  'menu.code': 'Room code <b>{code}</b>', 'menu.rules': 'Rules', 'menu.feedback': 'Give feedback', 'menu.continue': 'Keep playing',
  'menu.quit': 'Leave match', 'menu.quitHint': 'A bot keeps playing for you. Rejoin with your name and the room code.', 'menu.leave': 'Leave room',
  'fb.thanks': 'Thanks! Your feedback has arrived.', 'fb.ask': 'What do you like, what’s annoying, what’s broken? Jason reads everything.',
  'fb.placeholder': 'Your feedback', 'fb.error': 'That didn’t work (empty or too many messages).', 'fb.send': 'Send',
  'fb.stored': 'Saved with your player name and the current game state.',

  // Rules page: stays German for now (falls back to de.js); only the title is translated
  'lex.title': 'Rules (German)',
};
