// Battle Games – Variante B (Arena-Modus): Spiellogik ohne Grafik.
// Läuft in Node und später im Browser-Prototyp (window.ArenaEngine).
(function (root) {
'use strict';

/* ---------- Zufall mit festem Startwert (für Replays) ---------- */
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  const r = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  r.int = n => Math.floor(r() * n);
  r.pick = a => a[r.int(a.length)];
  r.shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  return r;
}

/* ---------- Werte (Startwerte aus dem Konzept, per Simulation justierbar) ---------- */
const CFG = {
  // Angriff 14.12.2026 um 25 % gesenkt (vorher N 18, F 15): Figuren sollen länger leben (Jasons Wahl)
  base: { N: { hp: 1000, atk: 13.5, as: 0.7, arm: 0.15, range: 1.0 }, F: { hp: 800, atk: 11.25, as: 0.8, arm: 0, range: 3.5 } },
  // Feinabstimmung pro Karte aus der Simulation (Faktor auf Leben und Angriff). 16.12.: Grünwald ×1,06, Funkenwerk ×0,96 nach Einführung der Taktik-Knöpfe; danach ×1,03 / ×0,98 nach der Vorbereitung; ×0,95 / ×1,02 nach den Haltungen
  mod: { e1:{hp:1.015,atk:0.95}, e2:{hp:1.115,atk:1.05}, e3:{hp:1.115,atk:1.05}, e4:{hp:1.115,atk:1.05}, e5:{hp:1.115,atk:1.2}, e6:{hp:1.215,atk:1.35}, e7:{hp:1.115,atk:1.05}, e8:{hp:1.265,atk:1.05},
         g1:{atk:1.348,hp:1.162}, g2:{atk:1.348,hp:1.162}, g3:{atk:1.193,hp:1.037}, g4:{atk:1.348,hp:1.245}, g5:{atk:1.348,hp:1.12}, g6:{atk:1.348,hp:1.12}, g7:{atk:1.348,hp:1.12}, g8:{atk:1.348,hp:1.12},
         s1:{hp:0.9}, s2:{hp:1.05,atk:1.15}, s3:{hp:0.82}, s4:{hp:1.05}, s5:{hp:0.95,atk:1.0}, s6:{hp:1.0,atk:1.8}, s7:{hp:1.0,atk:1.3}, s8:{hp:0.95},
         f1:{hp:0.912,atk:0.85}, f2:{hp:0.816,atk:0.925}, f3:{hp:1.104,atk:1.281}, f4:{hp:1.008,atk:1.041}, f5:{hp:0.912,atk:0.658}, f6:{hp:0.912,atk:0.925}, f7:{hp:0.912,atk:0.925}, f8:{hp:1.104,atk:0.925}, n5:{hp:1.1,atk:1.1} },
  tier: { G: 1.2, S: 1.0, B: 0.92 },
  quickHp: 0.7,
  speed: 1.5, dt: 0.1, dayLen: 20, radius: 5,
  healCap: 0.15, exhausted: 0.10, rest: 0.04, partner: 0.04,
  night: { heal20: 0.20, heal12: 0.12, repair: 0.06 },
  healerBonus: { heal20: 0.05, heal12: 0.03 }, // Heilkarten heben die Heilgrenze ihres Distrikts an (Frage 24, entschieden)
  mentorHeal: 0.15, train: 0.10, mentors: 2, // Mentor-Einsätze je Distrikt und Match (Training kostet einen)
  // Gegenstände der Vorbereitung (Preise in Gunst). Jason, 14.12.: Spieler ist Mentor mit Budget
  gift: { food: 4, weapon: 6, heal: 8, armor: 5, smoke: 5 },
  startGunst: 10, trainCost: 5, // Gunst zum Start; Training (+train Angriff) kostet trainCost je Figur
  shop: {
    sec: 15,                                         // Länge der Vorbereitung vor jedem Kampftag
    stock: { weapon: 4, armor: 4, smoke: 3, heal: 3 }, // Vorrat für alle Distrikte zusammen pro Match (Essen ohne Grenze)
    heal: 0.15, armor: 0.10, smokeSec: 3,            // Heiltrank sofort, Rüstung = Schild zu Kampfbeginn, Rauchbombe = unsichtbar
    sponsors: 2, sponsorOff: 0.5,                    // Sponsoren-Angebote je Distrikt und Nacht: so viele Gegenstände zu diesem Preisfaktor
  },
  quickFinaleDay: 4,
  rescue: { hp: 0.15, gunst: 2 }, // Partner retten: kritische Figur kommt mit 15 % Leben zurück, einmal pro Figur und Match; Retter-Distrikt +2 Gunst (Jason, 14.12.)
  gunstKo: 2,
  // Zusammenspiel der zwei Figuren eines Distrikts (Jason, 16.12.): Haltung je Figur, jederzeit umschaltbar
  team: {
    coverDist: 1.2,    // „Partner decken“: so nah bleibt die Figur beim Partner
    coverShare: 0.3,   // … und fängt diesen Anteil des Schadens ab, der den Partner trifft
    revengeSec: 4,     // „Rache“: Angreifer des Partners aus den letzten so vielen Sekunden
    focus: 1.15,       // beide Figuren treffen dasselbe Ziel: × focus Schaden
    focusWindow: 2,    // „dasselbe Ziel“ = Partner hat es in den letzten so vielen Sekunden getroffen
    bot: { coverBelow: 0.4, selfAbove: 0.5 }, // Bots decken, wenn der Partner darunter und sie selbst darüber liegen
  },
  // Zwischen den Distrikten (Jason, 14.12.)
  betrayal: {
    spont: { mul: 1.5, sec: 3 },   // spontaner Verrat im Kampf: × mul Schaden gegen den alten Partner für sec s
    planned: { mul: 1.75, sec: 5 }, // nachts geplant (der Partner sieht es nicht)
    watched: 1.1,                  // war der Verratene „wachsam“, gilt nur dieser Faktor
    watchCost: 2,                  // Gunst für „wachsam“
    pledge: 3,                     // Pfand beim Bündnis: jeder legt so viel Gunst ein; wer verrät, verliert es an den Verratenen
    giftMax: 5,                    // so viel Gunst darf man pro Nacht dem Verbündeten schenken
  },
  // Taktik im Kampf (Jason, 14.12.): je Figur und Tag einmal Rückzug und einmal Spezial
  tactic: {
    retreat: { sec: 5, dmg: 0.5 },   // Rückzug: läuft zum eigenen Rand, nimmt × dmg Schaden, greift nicht an
    special: {                        // Spezial: verstärkte Kampffähigkeit, Karten ohne Fähigkeit bekommen „Wutschlag“
      shield: 0.1,                    // sofort Schild mit diesem Anteil der max. Leben
      cleave: 1.0,                    // nächster Schlag: Gegner nahe am Ziel bekommen vollen Schaden
      slow: 4,                        // nächster Treffer verlangsamt so viele Sekunden
      poison: 3,                      // nächster Treffer: so viele Giftladungen auf einmal
      stun: 2,                        // sofort: nächster Gegner in Reichweite ist so viele Sekunden betäubt
      trap: 2.5,                      // sofort: nächster Gegner (egal wo) ist so viele Sekunden betäubt
      execute: { low: 0.3, hi: 2.5, lo: 1.5 }, // nächster Treffer: × hi gegen Ziele unter low Leben, sonst × lo
      rage: 2,                        // Wutschlag: nächster Treffer × rage
    },
    bot: { retreatBelow: 0.25, shieldBelow: 0.6 }, // wann Bots (und Bot-Figuren) die Knöpfe drücken
  }, // zusätzliche Gunst für jeden K.o. am Tag (Jason, 14.12.)
  nightSec: 45, // Länge der Nacht in Sekunden (Server-Timer und Matchdauer), 14.12.2026 von 30 auf 45
  edgeDps: 10, // Schaden pro Sekunde außerhalb des (schrumpfenden) Arena-Rands; Figuren laufen von selbst nach innen
  fuellhornBonus: 0.15, // Super Gun aus der Mitte: dauerhaft +15 % Schaden für den Träger
  endgameRamp: 0, // nicht genutzt (Lösung A aus dem Vergleich)
  noHealAt2: false, // Variante: ab 2 Distrikten keine Heilung mehr
  healDecay: 0.05, // Lösung C: Heilgrenze sinkt ab der Nacht nach Tag 3 um 5 % pro Tag (15, 15, 10, 5, dann 0 %)
  // Kampf-Fähigkeiten der Karten. Nur hier ändern: Kartentexte im Client lesen diese Werte.
  ab: {
    shield: 0.06,                                // Schild zu Beginn jedes Tages, Anteil der max. Leben
    cleave: { radius: 1.2, share: 0.5 },         // Flächenschlag: Gegner nahe am Ziel bekommen diesen Anteil des Schadens
    slow: { sec: 2, factor: 0.7 },               // Verlangsamt: Tempo und Angriffe des Ziels × factor
    poison: { dps: 5, sec: 4, max: 3 },          // Gift: Schaden pro Sekunde, Dauer, höchstens so oft gleichzeitig
    stun: { first: 6, every: 8, sec: 1, reach: 1 }, // Betäubt: erstmals nach first s, dann alle every s, für sec s
    trap: { sec: 2.5 },                          // Falle: betäubt zu Kampfbeginn den nächsten Gegner
  },
  // Wirkung von Nachtfähigkeiten und Geschenken am nächsten Tag
  prep: { forge: 1.08, weapon: 1.2, food: 1.1, trapSec: 2, camoSec: 2, repairShield: 0.05 },
};
const D = ['erz', 'gru', 'sal', 'fun'];
const DNAME = { erz: 'Erzhafen', gru: 'Grünwald', sal: 'Salzküste', fun: 'Funkenwerk', neu: 'Neutral' };

// [id, Distrikt, Name, Rolle N/F, Stufe G/S/B, Kampffähigkeit, Nachtfähigkeit]
const CARDS = [
  ['e1','erz','Erzkoloss','N','G','cleave','forge'], ['e2','erz','Grubenwächter','N','S','shield','forge'],
  ['e3','erz','Hammerschmied','N','S',null,'repair'], ['e4','erz','Schildträger','N','B','shield','heal20'],
  ['e5','erz','Sprengmeister','F','G','cleave','forge'], ['e6','erz','Steinschleuder','F','S',null,'heal12'],
  ['e7','erz','Kohlenwerferin','F','S','poison','forge'], ['e8','erz','Grubenärztin','F','B',null,'heal20'],
  ['g1','gru','Wolfsführer','N','G',null,'trap'], ['g2','gru','Waldläufer','N','S','slow','heal12'],
  ['g3','gru','Rindenwächter','N','S','shield','trap'], ['g4','gru','Pilzsammler','N','B',null,'heal20'],
  ['g5','gru','Meisterbogen','F','G','execute','camo'], ['g6','gru','Späher','F','S',null,'camo'],
  ['g7','gru','Fallenstellerin','F','S','trap','trap'], ['g8','gru','Kräuterhexe','F','B',null,'heal20'],
  ['s1','sal','Deckmatrose','N','G',null,'camo'], ['s2','sal','Enterhaken','N','S','slow','camo'],
  ['s3','sal','Bootsfrau','N','S','shield','heal12'], ['s4','sal','Fischerjunge','N','B',null,'heal20'],
  ['s5','sal','Sturmrufer','F','G','cleave','camo'], ['s6','sal','Harpunier','F','S','execute','camo'],
  ['s7','sal','Netzwerfer','F','S','slow','heal12'], ['s8','sal','Gezeitenpriesterin','F','B',null,'heal20'],
  ['f1','fun','Konstrukteur','N','G','stun','repair'], ['f2','fun','Mechaniker','N','S','shield','repair'],
  ['f3','fun','Schweißerin','N','S','poison','forge'], ['f4','fun','Lehrling','N','B',null,'heal20'],
  ['f5','fun','Teslaturm','F','G','stun','forge'], ['f6','fun','Giftmischer','F','S','poison','repair'],
  ['f7','fun','Bastler','F','S',null,'repair'], ['f8','fun','Sanitäterin','F','B',null,'heal20'],
  ['n1','neu','Veteran','N','G',null,'forge'], ['n2','neu','Söldner','N','S',null,'heal12'], ['n3','neu','Bannerträger','N','B',null,'heal20'],
  ['n4','neu','Scharfschützin','F','G','execute','camo'], ['n5','neu','Bogenschütze','F','S',null,'heal12'], ['n6','neu','Heiler','F','B',null,'heal20'],
].map(([id, d, name, role, tier, ab, night]) => ({ id, d, name, role, tier, ab, night }));
const CARD = Object.fromEntries(CARDS.map(c => [c.id, c]));
const HEAL_SKILLS = { heal20: 1, heal12: 1, repair: 1 };
const EVENTS = ['feuer', 'nebel', 'flut', 'mutation', 'kaelte', 'hunger', 'gewitter'];

/* ---------- Auswahl: 4 Angebote nach gemeinsamer Schablone ---------- */
function makeOffers(rng) {
  const tiers = ['G', 'S', 'S', 'B'];
  const neuRole = rng() < 0.5 ? 'N' : 'F';
  const neutral = rng.pick(CARDS.filter(c => c.d === 'neu' && c.role === neuRole));
  const need = neuRole === 'N' ? ['N', 'F', 'F'] : ['N', 'N', 'F'];
  const slots = need.map(role => ({ role, tier: rng.pick(tiers) }));
  const offers = {};
  for (const d of D) {
    const used = new Set();
    offers[d] = slots.map(sl => {
      let pool = CARDS.filter(c => c.d === d && c.role === sl.role && c.tier === sl.tier && !used.has(c.id));
      if (!pool.length) pool = CARDS.filter(c => c.d === d && c.role === sl.role && !used.has(c.id));
      const c = rng.pick(pool); used.add(c.id); return c.id;
    }).concat(neutral.id);
  }
  return { offers, template: { slots, neutral: neutral.id } };
}
// Wie gut passen zwei Karten zusammen (Bot-Sicht)
function pairScore(a, b, rng) {
  const v = { G: 3, S: 2, B: 1.6 };
  let s = v[a.tier] + v[b.tier] + rng() * 0.8;
  if (HEAL_SKILLS[a.night] || HEAL_SKILLS[b.night]) s += 0.8;
  if (a.role !== b.role) s += 0.3;
  return s;
}
function botPick(rng, offer) {
  let best = null, bs = -1;
  for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
    const s = pairScore(CARD[offer[i]], CARD[offer[j]], rng);
    if (s > bs) { bs = s; best = [offer[i], offer[j]]; }
  }
  return best;
}
// Mehrspieler: fehlende Karten eines Distrikts ergänzen. chosen = [Karte für Figur 0, Karte für Figur 1], null = fehlt.
// Fehlt eine Karte, wählt ein Bot die beste Ergänzung zur gewählten; fehlen beide, wählt er wie botPick.
function fillPicks(m, d, chosen) {
  const offer = m.offers[d], [c0, c1] = chosen;
  if (c0 && c1) return [c0, c1];
  if (!c0 && !c1) return botPick(m.rng, offer);
  const fixed = c0 || c1;
  let best = null, bs = -1;
  for (const id of offer) {
    if (id === fixed) continue;
    const s = pairScore(CARD[fixed], CARD[id], m.rng);
    if (s > bs) { bs = s; best = id; }
  }
  return c0 ? [c0, best] : [best, c1];
}

/* ---------- Match aufsetzen ---------- */
function makeFigs(d, picks, train, hpMul) {
  return picks.map((id, i) => {
    const c = CARD[id], b = CFG.base[c.role], t = CFG.tier[c.tier];
    const md = CFG.mod[id] || {}, maxHp = b.hp * t * hpMul * (md.hp || 1);
    return { id, c, d, maxHp, hp: maxHp, atk: b.atk * t * (md.atk || 1) * (train.includes(i) ? 1 + CFG.train : 1), as: b.as, arm: b.arm, range: b.range,
      trained: train.includes(i), state: 'aktiv', prep: {}, perm: 1, stats: { taken: 0, dealt: 0 } };
  });
}
// Auswahl eines menschlichen Spielers übernehmen (2 Karten, Training für 0, 1 oder 2 Figuren)
function setPicks(m, d, picks, train) {
  const x = m.districts.find(y => y.d === d);
  x.figs = makeFigs(d, picks, train, m.mode === 'quick' ? CFG.quickHp : 1);
  x.mentor = CFG.mentors;
  x.gunst = CFG.startGunst - CFG.trainCost * train.length;
  return x;
}
// Werte einer Karte für die Anzeige
function cardStats(id, mode) {
  const c = CARD[id], b = CFG.base[c.role], t = CFG.tier[c.tier], md = CFG.mod[id] || {};
  return { hp: Math.round(b.hp * t * (md.hp || 1) * (mode === 'quick' ? CFG.quickHp : 1)), atk: Math.round(b.atk * t * (md.atk || 1) * 10) / 10, as: b.as, arm: b.arm, range: b.range };
}
function newMatch(opt = {}) {
  const rng = makeRng(opt.seed || (Math.random() * 1e9) | 0);
  const mode = opt.mode || 'classic';
  const { offers, template } = makeOffers(rng);
  const hpMul = mode === 'quick' ? CFG.quickHp : 1;
  const districts = D.map((d, k) => {
    const picks = (opt.picks && opt.picks[d]) || botPick(rng, offers[d]);
    const roll = rng();
    const train = !on({ feat: opt.feat }, 'train') ? [] : roll < 0.15 ? [0, 1] : roll < 0.55 ? [CARD[picks[0]].tier <= CARD[picks[1]].tier ? 0 : 1] : [];
    const figs = makeFigs(d, picks, train, hpMul);
    return { d, k, figs, points: 0, gunst: CFG.startGunst - CFG.trainCost * train.length, mentor: CFG.mentors, sponsor: [], famine: false, ally: null, lock: 0, mark: null, alive: true, place: 0, out: 0, disadv: 0, kaelte: false, hunger: false };
  });
  // Mehrspieler: opt.humans = Liste der Distrikte mit menschlichen Spielern (z. B. ['erz', 'sal'])
  (opt.humans || []).forEach(d => { const x = districts.find(y => y.d === d); if (x) x.isHuman = true; });
  // Super Gun ist im normalen Spiel aus (spätere Überraschung) und kann pro Match eingeschaltet werden
  const weapon = opt.fuellhorn ? { x: 0, y: 0, holder: null } : null;
  return { feat: opt.feat || null, rng, mode, stock: { ...CFG.shop.stock }, fuellhorn: !!opt.fuellhorn, weapon, day: 0, districts, offers, template, log: [], parachute: false, twoLeftSince: 0, ended: false, winner: null, eventToday: null, durationSec: 30, fallen: [] };
}
const aliveDistricts = m => m.districts.filter(x => x.alive);
// Einstieg: Was dürfen Bots (und Bot-Figuren) schon nutzen? m.feat = { retreat, special, stance, mark, ally, betray, train, mentor };
// fehlt ein Schlüssel oder m.feat ganz, ist alles erlaubt. Der Server setzt es nach dem, was die Spieler schon kennen.
const on = (m, k) => !m.feat || m.feat[k] !== false;
const pct = f => f.hp / f.maxHp;

/* ---------- Ereignis des nächsten Tages (fair verteilt) ---------- */
function pickEvent(m) {
  const rng = m.rng, alive = aliveDistricts(m);
  const ev = m.day + 1 === 1 ? (m.fuellhorn ? 'fuellhorn' : 'ruhe') : rng.pick(EVENTS);
  let target = null;
  if (ev === 'feuer' || ev === 'nebel') {
    const min = Math.min(...alive.map(x => x.disadv));
    target = rng.pick(alive.filter(x => x.disadv === min)); target.disadv++;
  }
  if (ev === 'gewitter') alive.filter(x => x.d === 'erz' || x.d === 'fun').forEach(x => x.disadv++);
  m.nextEvent = { id: ev, target: target && target.d };
  return m.nextEvent;
}

/* ---------- Tageskampf alle gegen alle ---------- */
function setupDay(m) {
  m.day++;
  const rng = m.rng, alive = aliveDistricts(m);
  // Ereignis des Tages (fair verteilt)
  m.day--; const ne = m.nextEvent || pickEvent(m); m.day++; m.nextEvent = null;
  const ev = ne.id, evTarget = ne.target ? m.districts.find(x => x.d === ne.target) : null;
  m.eventToday = { id: ev, target: evTarget && evTarget.d };
  const finale = m.mode === 'quick' && m.day >= CFG.quickFinaleDay && alive.length > 1;
  // Kampffiguren
  const fs = [];
  alive.forEach((x, idx) => {
    const ang = (x.k * 90 + 45) * Math.PI / 180;
    x.figs.filter(f => f.state !== 'gefallen').forEach((f, i) => {
      const r = f.c.role === 'N' ? 3 : 4, off = (i ? 0.35 : -0.35);
      Object.assign(f, { x: Math.cos(ang + off) * r, y: Math.sin(ang + off) * r, cd: 1 / f.as, stun: 0, slow: 0, poison: [], shield: 0, camo: 0,
        atkDay: f.atk * f.perm * (f.prep.forge ? CFG.prep.forge : 1) * (f.prep.weapon ? CFG.prep.weapon : 1), asDay: f.as * (f.prep.food ? CFG.prep.food : 1), abT: CFG.ab.stun.first, dmgDay: 0 });
      if (f.state === 'kritisch') return; // kritische Figuren kämpfen nicht
      if (f.c.ab === 'shield') f.shield += CFG.ab.shield * f.maxHp;
      if (f.prep.repairShield) f.shield += CFG.prep.repairShield * f.maxHp;
      if (f.prep.camo) f.camo = CFG.prep.camoSec;
      if (f.prep.armor) f.shield += CFG.shop.armor * f.maxHp;
      if (f.prep.smoke) f.camo = Math.max(f.camo, CFG.shop.smokeSec);
      if (ev === 'nebel' && evTarget === x && f.c.role === 'F') f.atkDay *= 0.6;
      if (ev === 'flut' && f.c.role === 'F') f.atkDay *= 0.8;
      f.retreat = 0; f.spec = null; f.usedRetreat = false; f.usedSpecial = false; f.auto = !x.isHuman;
      f.stance = f.stance || 'attack'; f.lastHitBy = null; f.lastHitAt = -99; f.tgt = null; f.tgtAt = -99; f.foe = null; f.foeAt = -99;
      fs.push(f);
    });
  });
  const b = { t: 0, fs, ev, evTarget, finale, radius: CFG.radius, done: false, betray: [], kos: [], vis: false, fx: [] };
  fs.forEach(f => { f.rush = !!(f.prep.rush && m.weapon && !m.weapon.holder); });
  // Bündnisse, Ziele, Verrat (Bots)
  alive.forEach(x => {
    const others = alive.filter(y => y !== x && y.d !== x.ally);
    if (!x.isHuman) x.mark = others.length && on(m, 'mark') ? others.reduce((a, c) => (c.points > a.points ? c : a)).d : null;
    if (x.ally && !x.isHuman && on(m, 'betray')) {
      const p = m.districts.find(y => y.d === x.ally);
      if (p && p.alive && p.figs.some(f => f.state === 'aktiv' && pct(f) < 0.25) && rng() < 0.4 && !finale) {
        breakAlly(m, b, x, p, 0);
      }
    }
  });
  // Fallen (Kampf- und Nachtfähigkeit) zu Kampfbeginn
  fs.forEach(f => {
    if (f.c.ab === 'trap' || f.prep.trap) {
      const en = fs.filter(g => g.d !== f.d && g.d !== allyOf(m, f.d));
      if (en.length) { const t = nearest(f, en); t.stun = Math.max(t.stun, f.prep.trap ? CFG.prep.trapSec : CFG.ab.trap.sec); }
    }
  });
  if (ev === 'mutation') { const w = fs.slice().sort((a, c) => pct(a) - pct(c))[0]; if (w) hit(m, b, w, 120, null); }
  if (ev === 'gewitter') fs.filter(f => f.d === 'erz' || f.d === 'fun').forEach(f => hit(m, b, f, 60, null));
  return b;
}
const allyOf = (m, d) => { const x = m.districts.find(y => y.d === d); return x ? x.ally : null; };
const dist = (a, c) => Math.hypot(a.x - c.x, a.y - c.y);
const nearest = (f, list) => list.reduce((a, c) => (dist(f, c) < dist(f, a) ? c : a));
function hit(m, b, t, amount, src, shared) {
  if (t.state !== 'aktiv' || amount <= 0) return;
  // „Partner decken“: die deckende Figur fängt einen Teil ab (nicht weiter verteilt)
  if (!shared) {
    const g = b.fs.find(o => o !== t && o.d === t.d && o.stance === 'cover' && o.state === 'aktiv' && dist(o, t) <= CFG.team.coverDist + 0.3);
    if (g) { const part = amount * CFG.team.coverShare; amount -= part; hit(m, b, g, part, src, true); }
  }
  if (src) { t.lastHitBy = src; t.lastHitAt = b.t; }
  let a = amount;
  if (t.retreat > 0) a *= CFG.tactic.retreat.dmg;
  if (t.shield > 0) { const s = Math.min(t.shield, a); t.shield -= s; a -= s; }
  t.hp -= a; t.stats.taken += amount; t.dmgDay += amount;
  if (b.vis && amount >= 3) b.fx.push({ k: 'num', x: t.x, y: t.y, v: Math.round(amount), d: t.d, t: 0.8, T: 0.8 });
  if (src) src.stats.dealt += amount, src.dealtDay = (src.dealtDay || 0) + amount;
  if (t.hp <= 0) { t.hp = 0; t.state = 'kritisch'; if (src) b.kos.push(src.d); }
}
function stepDay(m, b) {
  const dt = CFG.dt; b.t += dt;
  if (b.fx.length) { b.fx.forEach(e => { e.t -= dt; }); b.fx = b.fx.filter(e => e.t > 0); }
  if (b.finale) b.radius = Math.max(1, CFG.radius - 0.5 * Math.floor(b.t / 5));
  else if (aliveDistricts(m).length === 2) b.radius = Math.max(1.2, CFG.radius - 1.2 * m.twoLeftSince);
  const act = b.fs.filter(f => f.state === 'aktiv');
  for (const f of act) {
    if (f.state !== 'aktiv') continue;
    if (f.poison.length) { f.poison.forEach(p => { hit(m, b, f, p.dps * dt, p.src); p.t -= dt; }); f.poison = f.poison.filter(p => p.t > 0); if (f.state !== 'aktiv') continue; }
    if (b.ev === 'feuer' && b.evTarget && f.d === b.evTarget.d && b.t <= 10) hit(m, b, f, 8 * dt, null);
    if (Math.hypot(f.x, f.y) > b.radius) hit(m, b, f, CFG.edgeDps * dt, null);
    if (f.state !== 'aktiv') continue;
    if (f.camo > 0) f.camo -= dt;
    if (f.stun > 0) { f.stun -= dt; continue; }
    if (f.retreat > 0) { f.retreat -= dt; retreatStep(m, b, f, dt); continue; }
    if (f.slow > 0) f.slow -= dt;
    const sp0 = CFG.speed * (f.slow > 0 ? CFG.ab.slow.factor : 1);
    // Zur Waffe laufen (Befehl aus der Nacht): Gegner werden ignoriert, bis die Waffe geholt ist
    if (f.rush && m.weapon && !m.weapon.holder) {
      const w = m.weapon, dw = Math.hypot(w.x - f.x, w.y - f.y);
      if (dw > 0.4) { const mv = Math.min(dw, sp0 * dt); f.x += (w.x - f.x) / dw * mv; f.y += (w.y - f.y) / dw * mv; }
      if (Math.hypot(w.x - f.x, w.y - f.y) <= 0.45) {
        w.holder = f; f.rush = false; f.perm *= 1 + CFG.fuellhornBonus; f.atkDay *= 1 + CFG.fuellhornBonus;
        m.log.push({ k: 'superGun', day: m.day, d: f.d, card: f.id, bonus: CFG.fuellhornBonus });
        if (b.vis) b.fx.push({ k: 'txt', x: f.x, y: f.y, v: 'Super Gun!', t: 1.4, T: 1.4 });
      }
      continue;
    }
    if (f.rush) f.rush = false;
    const ally = allyOf(m, f.d);
    // Figuren im Rückzug werden nur angegriffen, wenn sie schon in Reichweite sind (niemand jagt sie quer durch die Arena)
    const en = b.fs.filter(g => g.state === 'aktiv' && g.d !== f.d && g.d !== ally && g.camo <= 0 && (!(g.retreat > 0) || dist(f, g) <= f.range + 0.5));
    if (!en.length) continue;
    let t;
    const mate = b.fs.find(g => g !== f && g.d === f.d && g.state === 'aktiv');
    if (f.auto) { if (on(m, 'stance')) autoStance(b, f, mate); else f.stance = 'attack'; }
    // Angreifer des Partners (für Rache und Decken), wenn er noch kämpft und kürzlich getroffen hat
    let foe = mate && mate.lastHitBy && en.includes(mate.lastHitBy) && b.t - mate.lastHitAt <= CFG.team.revengeSec ? mate.lastHitBy : null;
    // Einmal gewählter Angreifer bleibt das Ziel, solange er im Zeitfenster ist (kein Hin und Her zwischen zwei Angreifern)
    if (f.foe && f.foe !== foe && en.includes(f.foe) && b.t - f.foeAt <= CFG.team.revengeSec) foe = f.foe;
    else if (foe && foe !== f.foe) { f.foe = foe; f.foeAt = b.t; }
    const inRange = en.filter(g => dist(f, g) <= f.range + 0.5);
    if (f.c.ab === 'execute' && inRange.length) t = inRange.reduce((a, c) => (pct(c) < pct(a) ? c : a));
    else if (f.c.ab === 'execute') t = nearest(f, en);
    else {
      const n = nearest(f, en), x = m.districts.find(y => y.d === f.d);
      const marked = en.filter(g => g.d === x.mark);
      t = marked.length && dist(f, nearest(f, marked)) <= dist(f, n) * 1.5 ? nearest(f, marked) : n;
      // Bots greifen den Waffenträger bevorzugt an, wenn er nicht viel weiter weg ist
      const h = m.weapon && m.weapon.holder;
      if (!x.isHuman && h && en.includes(h) && dist(f, h) <= dist(f, n) * 1.5) t = h;
    }
    if (f.stance === 'revenge' && foe) t = foe;
    if (f.stance === 'cover' && mate) t = foe || nearest(mate, en);
    if (f.auto) { autoTactic(m, b, f, t, en); if (f.retreat > 0) continue; }
    const d = dist(f, t), sp = CFG.speed * (f.slow > 0 ? CFG.ab.slow.factor : 1);
    // Bewegung: Liegt die Figur am oder hinter dem Rand, läuft sie zuerst nach innen, sonst zum Ziel
    const r = Math.hypot(f.x, f.y);
    if (r > b.radius - 0.3 && r > 0) { const mv = Math.min(r - (b.radius - 0.5), sp * dt); f.x -= f.x / r * mv; f.y -= f.y / r * mv; }
    else if (f.stance === 'cover' && mate && d > f.range && dist(f, mate) > CFG.team.coverDist) {
      const dm = dist(f, mate), mv = Math.min(dm - CFG.team.coverDist * 0.8, sp * dt); f.x += (mate.x - f.x) / dm * mv; f.y += (mate.y - f.y) / dm * mv;
    }
    // Deckt die Figur, geht sie dem Ziel nur so weit entgegen, wie sie beim Partner bleibt (sonst pendelt sie hin und her)
    else if (f.stance === 'cover' && mate && d > f.range) {
      const mv = Math.min(d - f.range * 0.9, sp * dt), nx = f.x + (t.x - f.x) / d * mv, ny = f.y + (t.y - f.y) / d * mv;
      if (Math.hypot(mate.x - nx, mate.y - ny) <= CFG.team.coverDist) { f.x = nx; f.y = ny; }
    }
    else if (d > f.range) { const mv = Math.min(d - f.range * 0.9, sp * dt); f.x += (t.x - f.x) / d * mv; f.y += (t.y - f.y) / d * mv; const r2 = Math.hypot(f.x, f.y); if (r2 > b.radius - 0.3) { const k = (b.radius - 0.3) / r2; f.x *= k; f.y *= k; } }
    f.cd -= dt * (f.slow > 0 ? CFG.ab.slow.factor : 1);
    if (dist(f, t) <= f.range + 0.05 && f.cd <= 0) {
      f.cd += 1 / f.asDay;
      if (b.vis) b.fx.push({ k: 'line', x1: f.x, y1: f.y, x2: t.x, y2: t.y, d: f.d, ranged: f.c.role === 'F', t: 0.18, T: 0.18 });
      let dmg = f.atkDay * (1 - t.arm) * (aliveDistricts(m).length === 2 ? 1 + CFG.endgameRamp * m.twoLeftSince : 1);
      const hunt = aliveDistricts(m).filter(y => y.mark === t.d).length >= 2 && m.districts.find(y => y.d === f.d).mark === t.d;
      if (hunt) dmg *= 1.1;
      const bv = b.betray.find(v => v.from === f.d && v.to === t.d && b.t <= v.until); if (bv) dmg *= bv.mul;
      // Spezial, das auf den nächsten Treffer wartet
      const sp2 = f.spec, X = CFG.tactic.special; f.spec = null;
      if (sp2 === 'rage') dmg *= X.rage;
      if (sp2 === 'execute') dmg *= pct(t) < X.execute.low ? X.execute.hi : X.execute.lo;
      if (sp2 && b.vis) b.fx.push({ k: 'txt', x: f.x, y: f.y, v: 'spezial', d: f.d, t: 1.2, T: 1.2 });
      // Fokus: Partner hat dasselbe Ziel gerade getroffen
      if (mate && mate.tgt === t && b.t - mate.tgtAt <= CFG.team.focusWindow) dmg *= CFG.team.focus;
      f.tgt = t; f.tgtAt = b.t;
      hit(m, b, t, dmg, f);
      if (f.c.ab === 'cleave') b.fs.filter(g => g !== t && g.state === 'aktiv' && g.d !== f.d && g.d !== ally && dist(g, t) < CFG.ab.cleave.radius).forEach(g => hit(m, b, g, dmg * (sp2 === 'cleave' ? X.cleave : CFG.ab.cleave.share), f));
      if (f.c.ab === 'slow') t.slow = sp2 === 'slow' ? X.slow : CFG.ab.slow.sec;
      if (f.c.ab === 'poison' && sp2 === 'poison') for (let k = 0; k < X.poison; k++) t.poison.push({ dps: CFG.ab.poison.dps, t: CFG.ab.poison.sec, src: f });
      else if (f.c.ab === 'poison' && t.poison.length < CFG.ab.poison.max) t.poison.push({ dps: CFG.ab.poison.dps, t: CFG.ab.poison.sec, src: f });
    }
    if (f.c.ab === 'stun') { f.abT -= dt; if (f.abT <= 0) { f.abT = CFG.ab.stun.every; if (dist(f, t) <= f.range + CFG.ab.stun.reach) t.stun = Math.max(t.stun, CFG.ab.stun.sec); } }
  }
  // Ende des Tages
  const standing = new Set(b.fs.filter(f => f.state === 'aktiv').map(f => f.d));
  if (b.finale) { if (standing.size <= 1 || b.t >= 120) b.done = true; }
  else if (b.t >= CFG.dayLen || standing.size === 0) b.done = true;
}
// Taktik im Kampf: Befehl für eine Figur (Index i im Distrikt d). kind = 'retreat' | 'special'. Rückgabe: ausgeführt?
function command(m, b, d, i, kind) {
  const x = m.districts.find(y => y.d === d), f = x && x.figs[i];
  if (!f || b.done || !b.fs.includes(f) || f.state !== 'aktiv') return false;
  if (kind === 'retreat') {
    if (f.usedRetreat) return false;
    f.usedRetreat = true; f.retreat = CFG.tactic.retreat.sec; f.rush = false;
    if (b.vis) b.fx.push({ k: 'txt', x: f.x, y: f.y, v: 'rueckzug', d: f.d, t: 1.2, T: 1.2 });
    return true;
  }
  if (kind === 'special') {
    if (f.usedSpecial) return false;
    f.usedSpecial = true;
    const X = CFG.tactic.special, ab = f.c.ab, ally = allyOf(m, f.d);
    const en = b.fs.filter(g => g.state === 'aktiv' && g.d !== f.d && g.d !== ally);
    if (ab === 'shield') f.shield += X.shield * f.maxHp;
    else if (ab === 'stun' || ab === 'trap') {
      const near = en.length ? nearest(f, en) : null;
      if (near && (ab === 'trap' || dist(f, near) <= f.range + CFG.ab.stun.reach)) near.stun = Math.max(near.stun, X[ab]);
    } else f.spec = ab === 'cleave' || ab === 'slow' || ab === 'poison' || ab === 'execute' ? ab : 'rage';
    if (b.vis) b.fx.push({ k: 'txt', x: f.x, y: f.y, v: 'spezial', d: f.d, t: 1.2, T: 1.2 });
    return true;
  }
  return false;
}
// Haltung einer Figur setzen: 'attack' | 'cover' | 'revenge'. Bleibt, bis sie geändert wird (auch über Nacht).
function setStance(m, b, d, i, s) {
  const x = m.districts.find(y => y.d === d), f = x && x.figs[i];
  if (!f || f.state === 'gefallen' || !['attack', 'cover', 'revenge'].includes(s)) return false;
  f.stance = s;
  if (b && b.vis && b.fs.includes(f)) b.fx.push({ k: 'txt', x: f.x, y: f.y, v: 'stance_' + s, d: f.d, t: 1.2, T: 1.2 });
  return true;
}
// Bots: decken, wenn der Partner schwach ist; Rache, wenn er gerade angegriffen wird; sonst angreifen
function autoStance(b, f, mate) {
  const B = CFG.team.bot;
  f.stance = !mate ? 'attack' : pct(mate) < B.coverBelow && pct(f) > B.selfAbove ? 'cover' : b.t - mate.lastHitAt <= 1 ? 'revenge' : 'attack';
}
// Rückzug: zum Startplatz des eigenen Distrikts am Rand laufen
function retreatStep(m, b, f, dt) {
  const x = m.districts.find(y => y.d === f.d), ang = (x.k * 90 + 45) * Math.PI / 180, r = Math.max(0.5, b.radius - 0.5);
  const hx = Math.cos(ang) * r, hy = Math.sin(ang) * r, dd = Math.hypot(hx - f.x, hy - f.y);
  if (dd > 0.05) { const mv = Math.min(dd, CFG.speed * (f.slow > 0 ? CFG.ab.slow.factor : 1) * dt); f.x += (hx - f.x) / dd * mv; f.y += (hy - f.y) / dd * mv; }
}
// Bots (und Figuren ohne Menschen) drücken die Knöpfe selbst
function autoTactic(m, b, f, t, en) {
  const B = CFG.tactic.bot, ab = f.c.ab, i = m.districts.find(y => y.d === f.d).figs.indexOf(f);
  // Rückzug nur, solange noch mehr als ein gegnerischer Distrikt kämpft (sonst zieht er das Ende nur hinaus)
  if (on(m, 'retreat') && !f.usedRetreat && pct(f) < B.retreatBelow && new Set(en.map(g => g.d)).size > 1) command(m, b, f.d, i, 'retreat');
  if (f.usedSpecial || f.retreat > 0 || !on(m, 'special')) return;
  if (ab === 'shield') { if (pct(f) < B.shieldBelow) command(m, b, f.d, i, 'special'); }
  else if (ab === 'stun' || ab === 'trap') { if (dist(f, nearest(f, en)) <= f.range + CFG.ab.stun.reach) command(m, b, f.d, i, 'special'); }
  else if (dist(f, t) <= f.range + 0.05 && f.cd <= 0) command(m, b, f.d, i, 'special');
}
function runDay(m, b) { while (!b.done) stepDay(m, b); return b; }

/* ---------- Tagesbilanz: Punkte ---------- */
function scoreDay(m, b) {
  const alive = aliveDistricts(m);
  const taken = d => b.fs.filter(f => f.d === d.d).reduce((s, f) => s + f.dmgDay, 0);
  const dealt = d => b.fs.filter(f => f.d === d.d).reduce((s, f) => s + (f.dealtDay || 0), 0);
  const sorted = alive.slice().sort((a, c) => taken(a) - taken(c));
  const res = {};
  sorted.forEach((x, i) => { const same = sorted.findIndex(y => Math.abs(taken(y) - taken(x)) < 1e-6); res[x.d] = 4 - same; });
  const maxDealt = Math.max(...alive.map(dealt));
  alive.forEach(x => { if (dealt(x) === maxDealt && maxDealt > 0) res[x.d]++; });
  b.kos.forEach(d => { if (res[d] !== undefined) { res[d]++; m.districts.find(y => y.d === d).gunst += CFG.gunstKo; } });
  alive.forEach(x => {
    x.points += res[x.d];
    const low = alive.slice().sort((a, c) => lifeSum(a) - lifeSum(c));
    const votes = low[0] === x ? 3 : low[1] === x ? 2 : 1;
    x.gunst += res[x.d] + votes;
  });
  b.fs.forEach(f => { f.dealtDay = 0; });
  if (b.finale) {
    const standing = alive.filter(x => x.figs.some(f => f.state === 'aktiv'));
    m.finaleWinner = standing.length === 1 ? standing[0] : alive.slice().sort((a, c) => lifeSum(c) - lifeSum(a))[0];
  }
  if (b.ev === 'kaelte') alive.forEach(x => { x.kaelte = true; });
  if (b.ev === 'hunger') alive.forEach(x => { x.hunger = true; });
  m.durationSec += CFG.nightSec + 5 + CFG.shop.sec + Math.min(b.t, b.finale ? 120 : CFG.dayLen) + 8;
  return res;
}
const lifeSum = x => x.figs.filter(f => f.state !== 'gefallen').reduce((s, f) => s + f.hp, 0);

/* ---------- Nacht: Heilung mit Grenze, Mentor, Gunst, Airdrop ---------- */
// Heilgrenze dieser Nacht für einen Distrikt (Lösung C plus Bonus der Heilkarten)
function capFor(m, x, alive) {
  let c = CFG.healCap;
  if (CFG.healDecay && m.day >= 3) c = Math.max(0, c - CFG.healDecay * (m.day - 2));
  if (CFG.noHealAt2 && alive.length === 2) c = 0;
  if (CFG.healerBonus && c > 0) c += Math.max(0, ...x.figs.filter(f => f.state === 'aktiv').map(f => CFG.healerBonus[f.c.night] || 0));
  return c;
}
// Nachtbefehle, wie ein Bot sie gibt (auch Vorschlag für den Spieler)
// Format: { target: Index der Figur, die geheilt wird (-1 = keine), act: {Index: 'skill'|'rest'|'partner'|'rescue'}, mentor, mark, allyOffer } (Käufe: shop, vor dem Kampf)
function botOrders(m, x, alive, noBuy) {
  const rng = m.rng, act = x.figs.filter(f => f.state === 'aktiv');
  const target = act.filter(f => pct(f) > CFG.exhausted && pct(f) < 0.97).sort((a, c) => pct(a) - pct(c))[0] || null;
  const o = { target: target ? x.figs.indexOf(target) : -1, act: {}, mentor: false, mark: x.mark, allyOffer: null };
  const mul = x.kaelte ? 0.5 : 1, cap = target ? capFor(m, x, alive) * target.maxHp : 0;
  let healed = 0; const add = a => { healed = Math.min(cap, healed + a * mul); };
  const down = rescuable(x), saver = down && act[0];
  act.forEach(f => {
    const i = x.figs.indexOf(f);
    if (f === saver) { o.act[i] = 'rescue'; return; }
    if (target && healed < cap - 1) {
      if (HEAL_SKILLS[f.c.night]) { o.act[i] = 'skill'; add(CFG.night[f.c.night] * target.maxHp); }
      else if (f === target) { o.act[i] = 'rest'; add(CFG.rest * target.maxHp); }
      else { o.act[i] = 'partner'; add(CFG.partner * target.maxHp); }
    } else o.act[i] = 'skill';
  });
  // Liegt eine Waffe in der Arena, schicken Bots manchmal einen Nahkämpfer hin
  if (m.weapon && !m.weapon.holder) { const nah = act.filter(f => f.c.role === 'N'); if (nah.length && rng() < 0.5) o.rush = [x.figs.indexOf(rng.pick(nah))]; }
  if (noBuy) return o;
  if (target && healed < cap - 1 && x.mentor > 0 && pct(target) < 0.4 && on(m, 'mentor')) { o.mentor = true; add(CFG.mentorHeal * target.maxHp); }
  return o;
}
/* ---------- Vorbereitung: Einkauf vor dem Kampf (ein Gegenstand pro Figur) ---------- */
const inStock = (m, k) => !(k in m.stock) || m.stock[k] > 0;
// Preis eines Gegenstands für einen Distrikt (Sponsoren-Angebot, solange unbenutzt)
function priceFor(x, k) {
  const sp = (x.sponsor || []).find(o => o.k === k && !o.used);
  return sp ? Math.ceil(CFG.gift[k] * CFG.shop.sponsorOff) : CFG.gift[k];
}
// Kann Figur i des Distrikts den Gegenstand k jetzt kaufen? Rückgabe: Grund ('' = ja)
function canBuy(m, x, i, k) {
  const f = x && x.figs[i];
  if (!f || !(k in CFG.gift)) return 'ungueltig';
  if (!x.alive || f.state !== 'aktiv') return 'figur';
  if (x.famine) return 'hunger';
  if (f.boughtDay === m.day + 1) return 'schon';
  if (!inStock(m, k)) return 'vorrat';
  if (x.gunst < priceFor(x, k)) return 'gunst';
  return '';
}
function buy(m, x, i, k) {
  if (canBuy(m, x, i, k)) return false;
  const f = x.figs[i], price = priceFor(x, k), sp = (x.sponsor || []).find(o => o.k === k && !o.used);
  if (sp) sp.used = true;
  x.gunst -= price; f.boughtDay = m.day + 1;
  if (k in m.stock) { m.stock[k]--; m.log.push({ k: 'kauf', day: m.day + 1, d: x.d, card: f.id, item: k, left: m.stock[k] }); }
  if (k === 'heal') f.hp = Math.min(f.maxHp, f.hp + CFG.shop.heal * f.maxHp); else f.prep[k] = true;
  return true;
}
// Wie ein Bot einkauft (auch für Distrikte, deren Menschen nichts gewählt haben)
function botShop(m, x) {
  const rng = m.rng, list = [];
  x.figs.forEach((f, i) => {
    if (f.state !== 'aktiv') return;
    const r = rng();
    const want = pct(f) < 0.5 ? 'heal' : r < 0.45 ? 'weapon' : r < 0.65 ? 'armor' : r < 0.75 ? 'smoke' : r < 0.95 ? 'food' : null;
    if (want) list.push({ i, k: want });
  });
  return list;
}
// Vorbereitung auswerten. buys: Käufe der Menschen in der Reihenfolge, in der sie kamen ([{ d, i, k }], wer zuerst kommt, kauft zuerst);
// humanDs: Distrikte, deren Menschen selbst einkaufen (dort kauft kein Bot). Alle anderen lebenden Distrikte kaufen danach wie Bots.
function shop(m, buys = [], humanDs = []) {
  const res = [];
  for (const b of buys) { const x = m.districts.find(y => y.d === b.d); if (x) res.push({ ...b, ok: buy(m, x, b.i, b.k) }); }
  const bots = m.rng.shuffle(aliveDistricts(m).filter(x => !humanDs.includes(x.d)));
  for (const x of bots) for (const b of botShop(m, x)) res.push({ d: x.d, ...b, ok: buy(m, x, b.i, b.k) });
  aliveDistricts(m).forEach(x => { x.famine = false; });
  return res;
}
// Vorschau: wie viel würden diese Befehle heilen?
function previewHeal(m, x, o) {
  const alive = aliveDistricts(m), target = o.target >= 0 ? x.figs[o.target] : null;
  if (!target || target.state !== 'aktiv' || pct(target) <= CFG.exhausted) return { healed: 0, cap: 0, capPct: capFor(m, x, alive), blocked: !!target };
  const mul = x.kaelte ? 0.5 : 1, capPct = capFor(m, x, alive), cap = capPct * target.maxHp;
  let sum = 0;
  x.figs.forEach((f, i) => {
    if (f.state !== 'aktiv') return; const a = o.act[i] || 'skill';
    if (a === 'skill' && HEAL_SKILLS[f.c.night]) sum += CFG.night[f.c.night] * target.maxHp;
    else if (a === 'rest' && f === target) sum += CFG.rest * target.maxHp;
    else if (a === 'partner' && f !== target) sum += CFG.partner * target.maxHp;
  });
  if (o.mentor && x.mentor > 0) sum += CFG.mentorHeal * target.maxHp;
  return { healed: Math.min(cap, sum * mul, target.maxHp - target.hp), raw: sum * mul, cap, capPct };
}
// Partner retten: kritische Figur des Distrikts, die noch nie gerettet wurde (sonst null)
const rescuable = x => x.figs.find(f => f.state === 'kritisch' && !f.rescued) || null;
function rescue(m, x, by) {
  const f = rescuable(x); if (!f || f === by) return null;
  f.state = 'aktiv'; f.hp = CFG.rescue.hp * f.maxHp; f.rescued = true; x.gunst += CFG.rescue.gunst;
  m.log.push({ k: 'rettung', day: m.day, d: x.d, card: f.id, by: by.id });
  return f;
}
function applyOrders(m, x, o, alive) {
  const mul = x.kaelte ? 0.5 : 1, act = x.figs.filter(f => f.state === 'aktiv');
  let target = o.target >= 0 ? x.figs[o.target] : null;
  if (target && !(target.state === 'aktiv' && pct(target) > CFG.exhausted)) target = null;
  const cap = target ? capFor(m, x, alive) * target.maxHp : 0;
  let healed = 0; const add = a => { healed = Math.min(cap, healed + a * mul); };
  act.forEach(f => {
    const i = x.figs.indexOf(f), a = o.act[i] || 'skill';
    if (a === 'skill') {
      if (HEAL_SKILLS[f.c.night]) { if (target) { add(CFG.night[f.c.night] * target.maxHp); if (f.c.night === 'repair') target.prep.repairShield = true; } }
      else prepare(f);
    } else if (a === 'rescue') rescue(m, x, f);
    else if (a === 'rest') { if (f === target) add(CFG.rest * f.maxHp); }
    else if (a === 'partner') { if (target && f !== target) add(CFG.partner * target.maxHp); }
  });
  if (o.mentor && x.mentor > 0 && target) { x.mentor--; add(CFG.mentorHeal * target.maxHp); }
  const gain = target ? Math.min(target.maxHp - target.hp, healed) : 0;
  if (target) { target.hp += gain; m.healTotal = (m.healTotal || 0) + gain; }
  (o.rush || []).forEach(i => { const f = x.figs[i]; if (f && f.state === 'aktiv' && m.weapon && !m.weapon.holder) f.prep.rush = true; });
  if (x.isHuman && o.mark !== undefined) x.mark = o.mark;
  // Zwischen den Distrikten: Gunst an den heutigen Verbündeten, Verrat für morgen planen, wachsam sein
  const T = CFG.betrayal, ally = x.ally && m.districts.find(y => y.d === x.ally && y.alive);
  const g = Math.min(T.giftMax, x.gunst, Math.max(0, Math.floor(+o.giftAlly || 0)));
  let gave = 0;
  if (ally && g > 0) { x.gunst -= g; ally.gunst += g; gave = g; m.log.push({ k: 'geschenk', day: m.day, from: x.d, to: ally.d, n: g }); }
  if (o.planBetray) x.plan = true;
  if (o.watch && x.gunst >= T.watchCost) { x.gunst -= T.watchCost; x.watch = true; }
  return { target, healed: gain, gave };
}
// Nacht: Airdrop, Befehle aller Distrikte, Bündnisse für morgen.
// ordersBy: { Distrikt: Befehle } für menschliche Spieler; alle anderen spielen Bots.
function night(m, ordersBy = {}) {
  const rng = m.rng, alive = aliveDistricts(m), res = { chute: null, allyAccepted: null, allyBy: {}, perDistrict: {} };
  // Airdrop (Rettung): ab Tag 3, 30 %, höchstens einmal pro Match
  let chute = null;
  if (!m.parachute && m.day >= 3 && rng() < 0.3) {
    const needy = alive.filter(x => x.figs.some(f => f.state === 'kritisch' || (f.state === 'aktiv' && pct(f) <= CFG.exhausted)));
    if (needy.length) { chute = needy.sort((a, c) => lifeSum(a) - lifeSum(c))[0]; m.parachute = true; }
  }
  // Bündnis ohne Verrat überstanden: Pfand zurück. Pläne und „wachsam“ gelten nur einen Tag.
  alive.forEach(x => { x.gunst += x.pledge || 0; x.pledge = 0; x.plan = false; x.watch = false; });
  for (const x of alive) {
    x.figs.forEach(f => { f.prep = {}; });
    if (chute === x) {
      const live = x.figs.filter(f => f.state !== 'gefallen');
      const f = live.find(g => g.state === 'kritisch') || live.filter(g => g.state === 'aktiv').sort((a, c) => pct(a) - pct(c))[0];
      f.hp = Math.max(f.hp, 0.2 * f.maxHp); f.state = 'aktiv'; m.chuteUsed = (m.chuteUsed || 0) + 1;
      m.log.push({ k: 'airdrop', day: m.day, d: x.d, card: f.id });
      res.chute = { d: x.d, fig: f };
      live.filter(g => g !== f && g.state === 'aktiv').forEach(g => prepare(g));
      const o = ordersBy[x.d]; if (x.isHuman && o && o.mark !== undefined) x.mark = o.mark;
    } else {
      const o = ordersBy[x.d] || botOrders(m, x, alive);
      res.perDistrict[x.d] = applyOrders(m, x, o, alive);
    }
    x.famine = x.hunger; x.kaelte = false; x.hunger = false;
    // Sponsoren für die Vorbereitung morgen: Gegenstände zum halben Preis, nur was es noch gibt
    x.sponsor = rng.shuffle(Object.keys(CFG.gift).filter(k => inStock(m, k))).slice(0, CFG.shop.sponsors).map(k => ({ k, used: false }));
    if (x.lock > 0) x.lock--;
  }
  // Bündnisse für morgen: zuerst zwischen Menschen, dann Angebote von Menschen an Bots,
  // dann die zwei schwächsten Bots gegen den Führenden. Jeder Distrikt hat höchstens ein Bündnis.
  // Befehle: allyOffer = Distrikt, dem man ein Bündnis anbietet; allyAccept = Distrikt, dessen Angebot man annimmt.
  if (alive.length >= 3 && on(m, 'ally')) {
    alive.forEach(x => { x.ally = null; });
    const hum = alive.filter(x => x.isHuman && ordersBy[x.d] && x.lock === 0);
    const free = y => y && !y.ally && y.lock === 0;
    const pair = (a, t) => {
      a.ally = t.d; t.ally = a.d;
      for (const y of [a, t]) { y.pledge = Math.min(CFG.betrayal.pledge, y.gunst); y.gunst -= y.pledge; }
    };
    // Mensch an Mensch: gilt, wenn beide sich gegenseitig anbieten oder der andere das Angebot annimmt
    hum.forEach(a => {
      const o = ordersBy[a.d], t = alive.find(y => y.d === o.allyOffer);
      if (!t || t === a || !hum.includes(t) || !free(a) || !free(t)) return;
      const ot = ordersBy[t.d];
      if (ot.allyOffer === a.d || ot.allyAccept === a.d) { pair(a, t); res.allyBy[a.d] = true; }
    });
    // Mensch an Bot: Bot nimmt an, wenn er zur schwächeren Hälfte gehört, sonst mit 40 %
    hum.forEach(a => {
      const o = ordersBy[a.d], t = alive.find(y => y.d === o.allyOffer);
      if (!t || t.isHuman || !free(a)) return;
      if (!free(t)) { res.allyBy[a.d] = res.allyAccepted = false; return; }
      const weakHalf = alive.slice().sort((p, c) => lifeSum(p) - lifeSum(c)).indexOf(t) < 2;
      if (weakHalf || rng() < 0.4) { pair(a, t); res.allyBy[a.d] = res.allyAccepted = true; } else res.allyBy[a.d] = res.allyAccepted = false;
    });
    const weak = alive.filter(x => !x.ally && x.lock === 0 && !x.isHuman).sort((a, c) => lifeSum(a) - lifeSum(c)).slice(0, 2);
    if (weak.length === 2) pair(weak[0], weak[1]);
  } else alive.forEach(x => { x.ally = null; });
  return res;
}
// Verrat am Tag: Bündnis endet sofort, 3 Sekunden +50 % Schaden gegen den alten Partner
function betray(m, b, d) {
  const x = m.districts.find(y => y.d === d); if (!x || !x.ally) return false;
  breakAlly(m, b, x, m.districts.find(y => y.d === x.ally), b.t);
  return true;
}
// Verrat ausführen: Bonus (geplant/spontan, abgeschwächt bei „wachsam“), halbe Gunst, Sperre, Pfand an den Verratenen
function breakAlly(m, b, x, p, t0) {
  const T = CFG.betrayal, kind = x.plan ? T.planned : T.spont, mul = p.watch ? T.watched : kind.mul;
  b.betray.push({ from: x.d, to: p.d, until: t0 + kind.sec, mul });
  x.gunst = Math.floor(x.gunst / 2); x.lock = 2; x.ally = null; p.ally = null;
  const pledge = (x.pledge || 0) + (p.pledge || 0); p.gunst += pledge; x.pledge = 0; p.pledge = 0;
  m.log.push({ k: 'verrat', day: m.day, from: x.d, to: p.d, planned: !!x.plan, watched: !!p.watch, pledge });
  x.plan = false;
}
// Mehrspieler: Befehle der Spieler eines Distrikts zu einem Befehl für night() zusammenführen.
// Jeder Spieler steuert nur seine eigene Figur. Gemeinsame Entscheidungen (Heilziel, Ziel-Distrikt,
// Bündnis-Angebot und -Annahme) gelten nur, wenn alle menschlichen Spieler des Distrikts sich einig sind:
// uneinig beim Heilziel = keine Heilung, beim Ziel-Distrikt = bisheriges Ziel bleibt, beim Bündnis = keins.
// parts: [{ fig: Index der eigenen Figur, o: Befehle des Spielers oder null (Platz wird von einem Bot gespielt) }]
// Ein Bot-Platz folgt den gemeinsamen Entscheidungen der Menschen und gibt keine Gunst aus.
// Rückgabe null: kein Mensch hat Befehle gegeben, night() nutzt dann die normalen Bot-Befehle.
function mergeOrders(m, d, parts) {
  const x = m.districts.find(y => y.d === d), humans = parts.filter(p => p.o && typeof p.o === 'object');
  const list = v => (Array.isArray(v) ? v : []);
  if (!x || !humans.length) return null;
  const agree = k => { const v = humans.map(p => p.o[k]); return v.every(y => y === v[0]) ? v[0] : undefined; };
  const own = (p, i) => i === p.fig;
  let target = agree('target');
  if (typeof target !== 'number' || !x.figs[target]) target = -1;
  const o = { target, act: {}, mentor: false, mark: agree('mark'), allyOffer: agree('allyOffer') || null, allyAccept: agree('allyAccept') || null,
    giftAlly: agree('giftAlly') || 0, planBetray: agree('planBetray') === true, watch: humans.some(p => p.o.watch === true) };
  // Ohne eigene Wahl (Bot-Platz oder Spieler, der die Aktion noch nicht kennt) wählt die Figur wie ein Bot
  parts.forEach(p => {
    const f = x.figs[p.fig]; if (!f) return;
    const a = humans.includes(p) && p.o.act && typeof p.o.act === 'object' ? p.o.act[p.fig] : undefined;
    if (a === 'skill' || a === 'rest' || a === 'partner' || a === 'rescue') o.act[p.fig] = a;
    else o.act[p.fig] = f.state === 'aktiv' && rescuable(x) ? 'rescue' : HEAL_SKILLS[f.c.night] || target < 0 ? 'skill' : target === p.fig ? 'rest' : 'partner';
  });
  if (target >= 0 && humans.some(p => p.o.mentor)) o.mentor = true;
  const rush = humans.flatMap(p => list(p.o.rush).filter(i => own(p, i)));
  if (rush.length) o.rush = rush;
  return o;
}
// Mehrspieler: Ist eine Kartenwahl gültig? (2 verschiedene Karten aus dem Angebot des Distrikts)
function validPicks(m, d, picks) {
  const offer = m.offers[d];
  return !!offer && Array.isArray(picks) && picks.length === 2 && picks[0] !== picks[1] && picks.every(id => offer.includes(id));
}
function prepare(f) {
  const n = f.c.night;
  if (n === 'forge') f.prep.forge = true; else if (n === 'trap') f.prep.trap = true; else if (n === 'camo') f.prep.camo = true;
}

/* ---------- Morgen: Gefallene, Ausscheiden, Ende ---------- */
function morning(m) {
  const before = aliveDistricts(m);
  const fallenNow = [];
  before.forEach(x => x.figs.forEach(f => { if (f.state === 'kritisch') { f.state = 'gefallen'; f.fellDay = m.day; fallenNow.push(f); } }));
  // Fällt der Waffenträger, bleibt die Waffe an seiner Stelle liegen, bis jemand sie holt
  if (m.weapon && m.weapon.holder && m.weapon.holder.state === 'gefallen') {
    const h = m.weapon.holder; m.weapon = { x: h.x || 0, y: h.y || 0, holder: null, droppedBy: h.c.name };
    m.log.push({ k: 'superGunDrop', day: m.day, d: h.d, card: h.id });
  }
  m.fallen.push(...fallenNow);
  const out = before.filter(x => x.figs.every(f => f.state === 'gefallen'));
  let n = before.length;
  out.sort((a, c) => a.points - c.points).forEach(x => { x.alive = false; x.place = n--; x.out = m.day; });
  const left = aliveDistricts(m);
  if (left.length === 2 && !m.twoLeftSince) m.twoLeftSince = 1; else if (left.length === 2) m.twoLeftSince++;
  if (left.length <= 1) end(m, left[0] || out.sort((a, c) => c.points - a.points)[0]);
  return fallenNow;
}
function end(m, w) {
  m.ended = true; m.winner = w;
  if (w) { w.place = 1; w.alive = false; }
  let p = 2;
  m.districts.filter(x => x !== w && !x.place).sort((a, c) => c.points - a.points).forEach(x => { x.place = p++; });
}

/* ---------- Ganzes Match ---------- */
// Finale im Schnell-Modus abschließen
function finaleEnd(m) {
  const w = m.finaleWinner; morning(m);
  if (!m.ended) {
    const rest = aliveDistricts(m).filter(x => x !== w);
    let p = rest.length + 1;
    rest.sort((a, c) => a.points - c.points).forEach(x => { x.place = p--; x.alive = false; });
    end(m, w);
  }
  m.finaleDay = m.day;
}
// Restliches Match nur mit Bots durchspielen (Reihenfolge: Tag, Bilanz, Nacht, Morgen)
function runRest(m) {
  for (let g = 0; g < 30 && !m.ended; g++) {
    shop(m);
    const b = setupDay(m);
    runDay(m, b);
    scoreDay(m, b);
    if (b.finale) { finaleEnd(m); break; }
    night(m);
    morning(m);
  }
  if (!m.ended) end(m, aliveDistricts(m).sort((a, c) => c.points - a.points)[0]);
  return m;
}
function playMatch(opt = {}) { return runRest(newMatch(opt)); }

const api = { setStance, shop, buy, canBuy, priceFor, botShop, command, rescuable, CFG, CARDS, CARD, D, DNAME, EVENTS, makeRng, newMatch, makeOffers, botPick, fillPicks, setPicks, cardStats, pickEvent, setupDay, stepDay, runDay, scoreDay, capFor, botOrders, previewHeal, night, betray, mergeOrders, validPicks, morning, finaleEnd, runRest, playMatch, aliveDistricts, lifeSum, pct };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.ArenaEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
