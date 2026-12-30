// Ein Colyseus-Raum = ein Match. Der Raum hält das Engine-Match und ist der einzige Ort, an dem gerechnet wird.
// Lobby mit 4-stelligem Raum-Code, Namen, Partnerwahl, Host, Start (Schritt 1.5).
// Phasen in der Reihenfolge der Engine (Schritt 1.6):
//   auswahl → tag → bilanz → nacht → morgen → tag → … → ende
// Nachrichten an Clients (Schritt 2.1, siehe views.js): board bei jedem Phasenwechsel, day + snap im Kampf.
// Verbindungsabbruch (Schritt 2.3): Platz spielt sofort ein Bot. Zurück auf zwei Wegen:
//   1. automatisch: die SDK verbindet sich nach einem Wackler selbst neu (RECONNECT_SEC lang)
//   2. per Name + Raum-Code: wer im laufenden Match mit dem Namen eines getrennten Spielers beitritt, übernimmt seinen Platz
const { Room, ServerError } = require('@colyseus/core');
const { schema, t } = require('@colyseus/schema');
const E = require('../engine/arena-engine.js');
const V = require('./views.js');
const { cleanPick, cleanPicks, cleanOrders } = require('./validate.js');
const stats = require('./stats.js');
const limits = require('./limits.js');
const live = require('./live.js');

const MAX_PLAYERS = 8; // 4 Distrikte × 2 Plätze
const NAME_MAX = 16;
const MODES = ['quick', 'classic'];
// Phasenlängen in ms. Dieselben Zeiten rechnet die Engine in m.durationSec (scoreDay).
// tick = echte Zeit pro stepDay (CFG.dt = 0,1 s Spielzeit), steps = Kampfschritte pro tick (1 = Echtzeit).
// Tests verkürzen die Zeiten und erhöhen steps (Zeitraffer); die Colyseus-Uhr löst nur etwa 50 ms auf.
const TIMING = { auswahl: 30000, bilanz: 8000, nacht: E.CFG.nightSec * 1000, vorbereitung: E.CFG.shop.sec * 1000, morgen: 5000, tick: E.CFG.dt * 1000, steps: 1 };
// Höchstens so viele Nachrichten pro Sekunde je Client, sonst wird er getrennt (Schutz gegen Fluten)
const MAX_MSG_PER_SEC = 20;
// So lange darf sich ein Client nach einem Abbruch automatisch neu verbinden (Sekunden)
const RECONNECT_SEC = 30;
// Einstieg (Skill onboarding-ladder): ab welchem Level ein Spieler welche Nacht-Entscheidungen selbst trifft
// Match 1: Betreuer übernimmt die Nacht · ab Match 2: eigene Nacht, Mentor und Training · ab Match 3: Bündnisse · ab Match 4: Klassisch
// Freischalt-Leiter (Jason, 29.12.): ab welchem Match (Zahl = gespielte Matches, 0 = erstes) und in diesem Match ab welchem Tag
// (LEVEL_DAY, sonst ab Beginn) ein Spieler etwas selbst macht. Tag = Tag des Matches: Kampf n, Nacht n danach, Einkauf vor Tag n+1.
// Match 2: Tag 1 Rückzug, Nacht 1 selbst heilen, ab Einkauf vor Tag 2 selbst kaufen, Tag 2 Spezial, Nacht 2 Aktion der Figur und Mentor.
// Match 3: Haltungen, Ziel-Distrikt, Bündnis. Match 4: Verrat, Geschenke, Training, Klassisch.
const LEVEL = { nacht: 1, einkauf: 1, aktion: 1, mentor: 1, rueckzug: 1, spezial: 1, haltung: 2, ziel: 2, buendnis: 2, verrat: 3, geschenk: 3, training: 3, klassisch: 3 };
const LEVEL_DAY = { nacht: 1, einkauf: 1, aktion: 2, mentor: 2, rueckzug: 1, spezial: 2 };
// Was zwischen Distrikten wirkt oder alle sehen, gilt für den ganzen Raum nach dem Spieler mit den wenigsten Matches.
// Bots nutzen davon nur, was so freigegeben ist (über m.feat in der Engine).
const ROOM_WIDE = ['rueckzug', 'spezial', 'haltung', 'ziel', 'buendnis', 'verrat', 'geschenk', 'training'];
const unlocked = (level, k, day) => level > LEVEL[k] || (level === LEVEL[k] && day >= (LEVEL_DAY[k] || 0));
const LEVELS_MSG = { ...LEVEL, day: LEVEL_DAY, room: ROOM_WIDE }; // für die Anzeige im Client
const LEVEL_MAX = 9;
// Wer steuert beide Figuren seines Distrikts selbst (2 Karten, beide Nacht-Aktionen)?
// 'solo': nur wer allein im Raum ist (Einzelspieler). 'alone' wäre: auch Spieler ohne Partner im Mehrspieler
// (Jason, 12.12.: erstmal nicht).
const BOTH_FIGS = 'solo';
const levelOf = v => (Number.isInteger(v) ? Math.min(LEVEL_MAX, Math.max(0, v)) : LEVEL_MAX); // ohne Angabe: erfahren

const Player = schema({
  name: t.string(),
  host: t.boolean(),
  connected: t.boolean(),
  district: t.string(), // leer bis zum Start, dann 'erz' | 'gru' | 'sal' | 'fun'
  fig: t.number(),      // Platz im Distrikt (0 oder 1), -1 bis zum Start
  partner: t.string(),  // sessionId des Wunschpartners in der Lobby ('' = keiner); Team nur bei gegenseitiger Wahl
  ready: t.boolean(),   // Eingabe für die laufende Phase abgegeben
  level: t.number(),    // gespielte Matches laut Client (0 = erstes Match), höchstens LEVEL_MAX
  both: t.boolean(),    // steuert beide Figuren des Distrikts (Einzelspieler, siehe BOTH_FIGS)
}, 'Player');

const ArenaState = schema({
  code: t.string(),
  phase: t.string(),    // 'lobby' | 'auswahl' | 'tag' | 'bilanz' | 'nacht' | 'morgen' | 'ende'
  mode: t.string(),     // 'quick' | 'classic'
  day: t.number(),
  deadline: t.number(), // Ende der Phase (Server-Zeit in ms), 0 = ohne Zeitlimit oder angehalten
  paused: t.number(),   // Uhr steht (Allein-Spielen: Hinweis offen oder erste Runde): Restzeit in ms, sonst 0
  winner: t.string(),   // Sieger-Distrikt, sobald das Match zu Ende ist
  level: t.number(),    // Stufe des Raums für ROOM_WIDE: wenigste gespielte Matches aller Spieler (ab Matchstart)
  players: t.map(Player),
}, 'ArenaState');

// Fehlermeldungen an Clients sind Schlüssel (err.xxx oder err.xxx:zahl); den Text liefert der Client in seiner Sprache.
// Belegte Raum-Codes dieses Server-Prozesses
const usedCodes = new Set();
function newCode() {
  if (usedCodes.size >= 9000) throw new ServerError(503, 'err.roomsFull');
  let c;
  do c = String(1000 + Math.floor(Math.random() * 9000)); while (usedCodes.has(c));
  usedCodes.add(c);
  return c;
}

function cleanName(n) {
  if (typeof n !== 'string') return null;
  n = n.replace(/\s+/g, ' ').trim();
  return n.length >= 1 && n.length <= NAME_MAX ? n : null;
}

// Plätze verteilen. Wer sich in der Lobby gegenseitig als Partner gewählt hat, bildet ein Team
// und teilt sich einen Distrikt. Alle anderen spielen allein in einem Distrikt; reichen die
// 4 Distrikte nicht, werden Spieler ohne Partner zufällig zu zweit zusammengelegt.
// Welches Team welchen Distrikt bekommt, ist zufällig.
// partnerOf: { id: id des Wunschpartners }
function assignSeats(ids, partnerOf, rng) {
  const done = new Set(), units = [];
  for (const a of ids) {
    if (done.has(a)) continue;
    const b = partnerOf[a];
    if (b && b !== a && ids.includes(b) && !done.has(b) && partnerOf[b] === a) { units.push([a, b]); done.add(b); }
    else units.push([a]);
    done.add(a);
  }
  let order = rng.shuffle(units);
  while (order.length > 4) {
    const solos = order.filter(u => u.length === 1), [x, y] = solos;
    order = order.filter(u => u !== y).map(u => (u === x ? [x[0], y[0]] : u));
  }
  const districts = rng.shuffle(E.D), seats = {};
  order.forEach((u, i) => u.forEach((id, f) => { seats[id] = { district: districts[i], fig: f }; }));
  return seats;
}

class ArenaRoom extends Room {
  onCreate(options = {}) {
    this.maxClients = MAX_PLAYERS;
    this.maxMessagesPerSecond = MAX_MSG_PER_SEC;
    this.roomId = newCode();
    this.setState(new ArenaState());
    this.state.code = this.roomId;
    this.state.phase = 'lobby';
    this.state.mode = MODES.includes(options.mode) && (options.mode === 'quick' || levelOf(options.level) >= LEVEL.klassisch) ? options.mode : 'quick';
    this.state.day = 0;
    this.state.deadline = 0;
    this.state.winner = '';
    this.match = null;
    this.pending = {}; // offene automatische Rückkehr je sessionId
    this.phaseLog = ['lobby'];
    live.add(this);
    this.meta = {}; // je sessionId: Geräte-Kennung, Feedback-Zähler, gemeldete Einstiegs-Schritte (nicht im State)

    this.onMessage('mode', (client, mode) => {
      if (this.state.phase !== 'lobby' || !this.isHost(client) || !MODES.includes(mode)) return;
      if (mode === 'classic' && this.state.players.get(client.sessionId).level < LEVEL.klassisch) return;
      this.state.mode = mode;
    });
    // Wunschpartner wählen (sessionId eines anderen Spielers) oder mit '' zurücknehmen
    this.onMessage('partner', (client, id) => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'lobby' || !p || typeof id !== 'string') return;
      if (id === '' || (id !== client.sessionId && this.state.players.has(id))) p.partner = id;
    });
    this.onMessage('start', client => {
      if (this.state.phase !== 'lobby' || !this.isHost(client)) return;
      this.startMatch();
    });
    // Auswahl: jeder Spieler wählt eine Karte für seine Figur und ob sie trainiert wird
    this.onMessage('pick', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'auswahl' || !p) return;
      const slots = this.picks[p.district], train = this.train[p.district];
      if (p.both && msg && Array.isArray(msg.cards)) {
        // Einzelspieler: { cards: [Karte Figur 0, Karte Figur 1], train: [bool, bool] }
        const pick = cleanPicks(this.match, p.district, msg);
        if (!pick) return client.send('rejected', { type: 'pick' });
        [0, 1].forEach(i => { slots[i] = pick.cards[i] || null; train[i] = !!slots[i] && pick.train[i] && this.has(p, 'training'); });
      } else {
        const pick = cleanPick(this.match, p.district, msg);
        if (!pick || pick.card === slots[1 - p.fig]) return client.send('rejected', { type: 'pick' });
        slots[p.fig] = pick.card;
        train[p.fig] = pick.train && this.has(p, 'training');
      }
      // ready: false = nur angetippt (zählt, wenn die Zeit abläuft); sonst ist der Spieler fertig
      p.ready = !(msg && msg.ready === false);
      this.sendPartnerPick(p);
      this.checkReady();
    });
    // Nacht: Befehle eines Spielers (Format wie botOrders); zusammengeführt wird am Ende der Nacht
    this.onMessage('orders', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'nacht' || !p || !this.districtOf(p).alive) return;
      if (!this.has(p, 'nacht')) return; // erstes Match: der Betreuer entscheidet
      const o = cleanOrders(this.match, p.district, p.both ? [0, 1] : p.fig, msg);
      if (!o) return client.send('rejected', { type: 'orders' });
      // Was der Spieler noch nicht kennt, entscheidet der Betreuer (Aktion: wie ein Bot) oder es entfällt
      if (!this.has(p, 'aktion')) o.act = {};
      if (!this.has(p, 'mentor')) o.mentor = false;
      if (!this.has(p, 'ziel')) delete o.mark;
      if (!this.has(p, 'buendnis')) { o.allyOffer = null; o.allyAccept = null; }
      if (!this.has(p, 'geschenk')) delete o.giftAlly;
      if (!this.has(p, 'verrat')) { delete o.planBetray; delete o.watch; }
      this.orders[client.sessionId] = o;
      p.ready = true;
      this.sendLiveNight(client.sessionId, p, o);
      this.checkReady();
    });
    // Allein-Spielen: Hinweis-Fenster offen ({ on: true }) oder zu, für genau diese Phase und diesen Tag
    this.onMessage('hold', (client, msg) => {
      const p = this.soloPlayer();
      if (!p || this.state.players.get(client.sessionId) !== p || !msg || msg.phase !== this.state.phase || msg.day !== this.state.day) return;
      this.held = msg.on === true;
      if (this.held) this.pauseClock(); else this.runClock();
    });
    // Allein-Spielen: „Weiter“ beendet eine Phase, in der man nichts entscheidet (Punkte, Morgen, Einkauf/Nacht mit Betreuer)
    this.onMessage('next', client => {
      const p = this.soloPlayer(), ph = this.state.phase;
      if (!p || this.state.players.get(client.sessionId) !== p) return;
      if (ph === 'bilanz' || ph === 'morgen' || ((ph === 'vorbereitung' || ph === 'nacht') && !this.decides(p, ph))) this.endPhase(ph);
    });
    // Einstieg: Hinweis gezeigt ({ id }) oder weggetippt ({ id, done: true }); je Spieler und Hinweis einmal
    this.onMessage('tut', (client, msg) => {
      const p = this.state.players.get(client.sessionId), m = this.meta[client.sessionId];
      const id = msg && msg.id, done = !!(msg && msg.done), key = id + (done ? ':done' : '');
      if (!p || !m || !Object.hasOwn(stats.TUTORIAL, id) || m.tut.has(key)) return;
      m.tut.add(key);
      stats.track('tutorial_step', { room: this.roomId, device: m.device, level: p.level, id, step: stats.TUTORIAL[id], done });
    });
    // Feedback-Knopf: freier Text, höchstens FEEDBACK_PER_PLAYER pro Spieler und Raum
    this.onMessage('feedback', (client, msg) => {
      const p = this.state.players.get(client.sessionId), m = this.meta[client.sessionId];
      const text = stats.cleanFeedback(msg && msg.text);
      if (!p || !m || !text || m.feedback >= stats.FEEDBACK_PER_PLAYER) return client.send('feedbackDone', { ok: false });
      m.feedback++;
      stats.feedback({ room: this.roomId, name: p.name, device: m.device, level: p.level, phase: this.state.phase, day: this.state.day, mode: this.state.mode, text });
      client.send('feedbackDone', { ok: true });
    });
    // Tag: Verrat am Bündnispartner
    this.onMessage('betray', client => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'tag' || !p || !this.battle || !this.districtOf(p).alive || !this.has(p, 'verrat')) return;
      E.betray(this.match, this.battle, p.district);
    });
    // Vorbereitung: einen Gegenstand für eine eigene Figur kaufen ({ i, k }). Sofort gültig: wer zuerst kauft, bekommt ihn.
    this.onMessage('buy', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'vorbereitung' || !p || !this.decides(p, 'vorbereitung') || !msg || typeof msg !== 'object') return;
      const i = p.both ? msg.i : p.fig, x = this.districtOf(p);
      if (!(i === 0 || i === 1) || typeof msg.k !== 'string' || !Object.hasOwn(E.CFG.gift, msg.k)) return client.send('rejected', { type: 'buy' });
      if (!E.buy(this.match, x, i, msg.k)) return client.send('rejected', { type: 'buy', why: E.canBuy(this.match, x, i, msg.k) });
      this.shopped.add(p.district);
      this.sendBoards();
    });
    // Vorbereitung: fertig (oder nichts kaufen)
    this.onMessage('shopDone', client => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'vorbereitung' || !p) return;
      p.ready = true; this.shopped.add(p.district);
      this.checkReady();
    });
    // Haltung der eigenen Figur ({ fig, s: 'attack' | 'cover' | 'revenge' }), jederzeit im Match
    this.onMessage('stance', (client, msg) => {
      const p = this.state.players.get(client.sessionId), ph = this.state.phase;
      if (!this.match || ph === 'lobby' || ph === 'ende' || !p || !this.districtOf(p).alive || !msg || typeof msg !== 'object') return;
      if (!this.has(p, 'haltung')) return; // Haltungen erst ab Match 3
      const fig = p.both ? msg.fig : p.fig;
      if (!(fig === 0 || fig === 1) || !E.setStance(this.match, ph === 'tag' ? this.battle : null, p.district, fig, msg.s)) client.send('rejected', { type: 'stance' });
    });
    // Tag: Taktik für die eigene Figur ({ fig, k: 'retreat' | 'special' }), je Figur und Tag einmal (prüft die Engine)
    this.onMessage('cmd', (client, msg) => {
      const p = this.state.players.get(client.sessionId);
      if (this.state.phase !== 'tag' || !p || !this.battle || !this.districtOf(p).alive || !msg || typeof msg !== 'object') return;
      const fig = p.both ? msg.fig : p.fig;
      if (!(fig === 0 || fig === 1) || (msg.k !== 'retreat' && msg.k !== 'special')) return;
      if (!this.has(p, msg.k === 'retreat' ? 'rueckzug' : 'spezial')) return; // Taktik-Knöpfe erst ab Match 2
      if (!E.command(this.match, this.battle, p.district, fig, msg.k)) client.send('rejected', { type: 'cmd' });
    });
  }

  // Fehler in Nachrichten oder Timern: protokollieren, der Raum läuft weiter
  onUncaughtException(err, method) { console.error(`[Raum ${this.roomId}] Fehler in ${method}:`, err && (err.cause || err)); }

  // Spieler-Ereignis während eines laufenden Matches (Lobby und Ende zählen nicht)
  event(ev, sid, extra = {}) {
    if (!this.match || this.state.phase === 'ende') return;
    const p = this.state.players.get(sid), m = this.meta[sid];
    stats.track(ev, { room: this.roomId, device: m ? m.device : '', phase: this.state.phase, day: this.state.day, level: p ? p.level : null, ...extra });
  }
  districtOf(p) { return this.match.districts.find(x => x.d === p.district); }
  // Freischalt-Leiter: macht dieser Spieler k heute schon selbst? (ROOM_WIDE: nach der Stufe des Raums)
  has(p, k) { return unlocked(ROOM_WIDE.includes(k) ? this.state.level : p.level, k, this.match ? this.match.day : 0); }
  // Was Bots (und Bot-Figuren) heute nutzen dürfen: dasselbe wie der Raum
  feat() {
    const r = k => unlocked(this.state.level, k, this.match ? this.match.day : 0);
    return { retreat: r('rueckzug'), special: r('spezial'), stance: r('haltung'), mark: r('ziel'), ally: r('buendnis'), betray: r('verrat'), train: r('training'), mentor: r('mentor') };
  }

  onAuth(client, options = {}, context = {}) {
    const name = cleanName(options.name);
    if (!name) throw new ServerError(400, `err.nameLength:${NAME_MAX}`);
    // Wer als Erster beitritt, hat den Raum erstellt: Limit pro IP prüfen und zählen
    if (!this.hostIp && this.state.players.size === 0 && this.state.phase === 'lobby') {
      const ip = limits.ipOf(context), why = limits.checkCreate(ip);
      if (why) throw new ServerError(429, why);
      limits.roomOpened(ip);
      this.hostIp = ip;
    }
    const same = [...this.state.players.entries()].find(([, p]) => p.name.toLowerCase() === name.toLowerCase());
    if (this.state.phase === 'lobby') {
      if (same) throw new ServerError(409, 'err.nameTaken');
      return { name };
    }
    // Laufendes Match: nur Wiedereinstieg auf den Platz eines getrennten Spielers mit genau diesem Namen
    if (!same) throw new ServerError(409, 'err.running');
    if (same[1].connected) throw new ServerError(409, 'err.stillConnected');
    return { name, rejoin: same[0] };
  }

  onJoin(client, options, auth) {
    live.touch();
    client.send('time', Date.now()); // Server-Uhr, damit der Countdown auch bei falsch gehender Handy-Uhr stimmt
    client.send('levels', LEVELS_MSG); // Freischalt-Stufen für die Anzeige
    const fresh = { device: stats.cleanDevice(options && options.device), feedback: 0, tut: new Set() };
    if (auth.rejoin) {
      this.meta[client.sessionId] = this.meta[auth.rejoin] || fresh; // gleiche Kennung und Zähler wie vorher
      delete this.meta[auth.rejoin];
      this.rejoin(client, auth.rejoin);
      return this.event('player_back', client.sessionId, { how: 'name' });
    }
    this.meta[client.sessionId] = fresh;
    const p = new Player();
    p.name = auth.name;
    p.host = this.state.players.size === 0;
    p.connected = true;
    p.district = '';
    p.fig = -1;
    p.partner = '';
    p.ready = false;
    p.level = levelOf(options && options.level);
    p.both = false;
    this.state.players.set(client.sessionId, p);
  }

  // Verbindung ohne Abmeldung verloren: Bot übernimmt sofort, automatische Rückkehr erlaubt
  onDrop(client) {
    live.touch();
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    p.connected = false; this.held = false; this.untimed = false; if (this.match) this.runClock(); // niemand mehr da, der liest
    this.checkReady();
    this.event('player_drop', client.sessionId);
    const wait = this.allowReconnection(client, RECONNECT_SEC);
    this.pending[client.sessionId] = wait;
    if (wait && wait.catch) wait.catch(() => {});
  }
  onReconnect(client) {
    live.touch();
    delete this.pending[client.sessionId];
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    p.connected = true;
    this.event('player_back', client.sessionId, { how: 'auto' });
    client.send('time', Date.now());
    client.send('levels', LEVELS_MSG);
    this.resync(client);
  }
  // Wiedereinstieg per Name: Platz (Distrikt, Figur, Host) auf die neue Verbindung umziehen
  rejoin(client, oldId) {
    const old = this.state.players.get(oldId), sid = client.sessionId;
    const wait = this.pending[oldId];
    delete this.pending[oldId];
    if (wait && wait.reject) wait.reject(); // alte automatische Rückkehr abbrechen
    const p = new Player();
    for (const k of ['name', 'host', 'district', 'fig', 'partner', 'ready', 'level', 'both']) p[k] = old[k];
    p.connected = true;
    this.state.players.delete(oldId);
    this.state.players.set(sid, p);
    const seat = this.seatOf[p.district];
    if (seat) seat[p.fig] = sid;
    if (this.orders && this.orders[oldId]) { this.orders[sid] = this.orders[oldId]; delete this.orders[oldId]; }
    this.resync(client);
  }

  onLeave(client) {
    live.touch();
    delete this.pending[client.sessionId];
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    if (this.state.phase === 'lobby') {
      this.state.players.delete(client.sessionId);
      for (const q of this.state.players.values()) if (q.partner === client.sessionId) q.partner = '';
      if (p.host) { const next = this.state.players.values().next().value; if (next) next.host = true; }
    } else {
      p.connected = false; this.held = false; this.untimed = false; if (this.match) this.runClock(); // Bot übernimmt, Wiedereinstieg per Name bleibt möglich; niemand liest mehr
      this.checkReady();
      this.event('player_leave', client.sessionId);
    }
  }

  onDispose() {
    live.remove(this);
    if (this.hostIp) limits.roomClosed(this.hostIp);
    // Match ohne Ende: alle sind gegangen oder der Server wird beendet
    if (this.match && this.state.phase !== 'ende')
      stats.track('match_abort', { room: this.roomId, mode: this.state.mode, phase: this.state.phase, day: this.state.day, ms: Date.now() - this.startedAt });
    usedCodes.delete(this.roomId);
    if (this.timer) this.timer.clear();
    if (this.tickTimer) this.tickTimer.clear();
  }

  isHost(client) { const p = this.state.players.get(client.sessionId); return !!(p && p.host); }

  startMatch() {
    const seed = 1 + Math.floor(Math.random() * 1e9);
    const ids = [...this.state.players.keys()];
    const partnerOf = Object.fromEntries(ids.map(id => [id, this.state.players.get(id).partner]));
    const seats = assignSeats(ids, partnerOf, E.makeRng(seed));
    this.seatOf = {};
    ids.forEach(id => {
      const p = this.state.players.get(id), st = seats[id];
      p.district = st.district; p.fig = st.fig;
      (this.seatOf[st.district] = this.seatOf[st.district] || [null, null])[st.fig] = id;
    });
    // Einzelspieler: steuert beide Figuren seines Distrikts
    ids.forEach(id => {
      const p = this.state.players.get(id), seat = this.seatOf[p.district];
      p.both = !seat[1 - p.fig] && (BOTH_FIGS === 'alone' || ids.length === 1);
    });
    this.state.level = Math.min(...[...this.state.players.values()].map(p => p.level));
    this.match = E.newMatch({ seed, mode: this.state.mode, humans: Object.keys(this.seatOf), feat: this.feat() });
    this.seed = seed;
    this.startedAt = Date.now();
    const ps = [...this.state.players.values()];
    stats.track('match_start', {
      room: this.roomId, mode: this.state.mode, players: ps.length, districts: Object.keys(this.seatOf).length,
      teams: Object.values(this.seatOf).filter(s => s[0] && s[1]).length, newbies: ps.filter(p => p.level === 0).length,
      levels: ps.map(p => p.level), solo: ps.filter(p => p.both).length, devices: ids.map(id => this.meta[id] && this.meta[id].device).filter(Boolean),
    });
    // Nicht sperren: ein gesperrter Raum ließe auch keinen Wiedereinstieg per Code zu. Wer ab jetzt hinein darf,
    // entscheidet onAuth (nur Wiedereinstieg auf den Platz eines getrennten Spielers). Mehr Verbindungen zulassen,
    // damit ein Spieler per Name zurück kann, während seine alte Verbindung noch auf automatische Rückkehr wartet.
    this.maxClients = MAX_PLAYERS * 2;
    this.broadcast('started', { seed });
    this.startAuswahl();
  }

  // ---------- Phasen ----------
  setPhase(phase, ms, next) {
    if (this.timer) this.timer.clear();
    this.timer = null; this.next = next;
    this.state.phase = phase;
    this.phaseLog.push(phase);
    this.state.deadline = 0; this.state.paused = ms || 0;
    live.write();
    for (const p of this.state.players.values()) p.ready = false;
    // Allein-Spielen im ersten Match: erste Runde (bis zu den ersten Punkten) ohne Zeitdruck; die Uhr steht
    const solo = this.soloPlayer(), day = this.match ? this.match.day : 0;
    this.untimed = !!solo && solo.level === 0 && (day === 0 || (phase === 'bilanz' && day === 1));
    this.held = false;
    this.runClock();
  }
  // Uhr der Phase laufen lassen (mit der Restzeit) oder anhalten. Läuft nicht in der ersten Runde und nicht, solange ein Hinweis offen ist.
  runClock() {
    const left = this.state.paused, phase = this.state.phase;
    if (!left || this.timer || this.untimed || this.held) return;
    this.state.paused = 0; this.state.deadline = Date.now() + left;
    this.timer = this.clock.setTimeout(() => this.endPhase(phase), left);
  }
  pauseClock() {
    if (!this.timer) return;
    this.timer.clear(); this.timer = null;
    this.state.paused = Math.max(1, this.state.deadline - Date.now()); this.state.deadline = 0;
  }
  // Allein-Spielen (Jason, 30.12.): nur dann halten Hinweise Uhr und Kampf an; mit Freunden läuft alles weiter
  soloPlayer() {
    if (this.state.players.size !== 1) return null;
    const p = [...this.state.players.values()][0];
    return p.both && p.connected ? p : null;
  }
  endPhase(phase) {
    if (this.state.phase !== phase || !this.next) return;
    const next = this.next; this.next = null;
    if (this.timer) { this.timer.clear(); this.timer = null; }
    this.state.paused = 0;
    next();
  }
  // Haben alle verbundenen Spieler, die in dieser Phase etwas eingeben können, abgegeben? Dann sofort weiter.
  checkReady() {
    const ph = this.state.phase;
    if (ph !== 'auswahl' && ph !== 'nacht' && ph !== 'vorbereitung') return;
    const need = [...this.state.players.values()].filter(p => p.connected && (ph === 'auswahl' || this.decides(p, ph)));
    if (need.length && need.every(p => p.ready)) this.endPhase(ph);
  }

  startAuswahl() {
    const m = this.match;
    this.picks = {}; this.train = {}; this.suggest = {};
    // Empfehlung für Neulinge: was der Bot wählen würde. Eigener Zufall, damit das Match selbst gleich bleibt.
    const rng = E.makeRng(this.seed + 1);
    for (const d of Object.keys(this.seatOf)) { this.picks[d] = [null, null]; this.train[d] = [false, false]; this.suggest[d] = E.botPick(rng, m.offers[d]); }
    this.setPhase('auswahl', TIMING.auswahl, () => this.endAuswahl());
    this.sendBoards();
    for (const c of this.clients) this.sendOffers(c);
  }
  sendOffers(c) {
    const m = this.match, p = this.state.players.get(c.sessionId); if (!p) return;
    c.send('offers', { district: p.district, fig: p.fig, suggest: this.suggest[p.district], cards: m.offers[p.district].map(id => ({ ...E.CARD[id], stats: E.cardStats(id, m.mode) })) });
    // Wiedereinstieg: die schon angetippte Karte des Partners gleich mitschicken
    const seat = this.seatOf[p.district], other = seat && seat[1 - p.fig], q = other && this.state.players.get(other);
    if (q && this.picks[p.district][q.fig]) c.send('partnerPick', { name: q.name, card: this.picks[p.district][q.fig], train: this.train[p.district][q.fig] });
  }
  // Auswahl live: der Partner sieht, welche Karte angetippt ist (ob er fertig ist, steht im State: ready)
  sendPartnerPick(p) {
    const seat = this.seatOf[p.district], partner = seat && seat[1 - p.fig];
    const c = partner && this.clients.getById(partner);
    if (c) c.send('partnerPick', { name: p.name, card: this.picks[p.district][p.fig], train: this.train[p.district][p.fig] });
  }
  endAuswahl() {
    const m = this.match;
    for (const d of Object.keys(this.seatOf)) {
      const picks = E.fillPicks(m, d, this.picks[d]);
      // Training nur für Figuren, die ein Mensch selbst gewählt hat; Zeit abgelaufen → Bot-Wahl ohne Training
      const train = [0, 1].filter(i => this.picks[d][i] && this.train[d][i]);
      E.setPicks(m, d, picks, train);
    }
    this.startPrep();
  }

  // Vorbereitung vor jedem Kampftag: Menschen kaufen selbst, für alle anderen Distrikte kauft am Ende ein Bot.
  // Wer noch nicht selbst einkauft, dem kauft der Betreuer gleich zu Beginn ein, damit er sieht, was gekauft wird.
  startPrep() {
    this.shopped = new Set();
    this.match.feat = this.feat();
    this.guidedBuys = this.betreuerShop();
    const anyone = [...this.state.players.values()].some(p => this.decides(p, 'vorbereitung'));
    this.setPhase('vorbereitung', anyone ? TIMING.vorbereitung : TIMING.morgen, () => this.endPrep());
    this.sendBoards({ guidedBuys: this.guidedBuys });
  }
  // Betreuer: kauft wie ein Bot, aber nur für Figuren von Menschen, die noch nicht selbst einkaufen
  betreuerShop() {
    const m = this.match, out = {};
    for (const [d, seat] of Object.entries(this.seatOf)) {
      const x = this.districtOf({ district: d }); if (!x.alive) continue;
      const solo = seat.map(id => id && this.state.players.get(id)).find(p => p && p.both);
      const guided = [0, 1].filter(i => { const p = solo || (seat[i] && this.state.players.get(seat[i])); return p && !this.decides(p, 'vorbereitung'); });
      if (!guided.length) continue;
      for (const b of E.botShop(m, x)) if (guided.includes(b.i) && E.buy(m, x, b.i, b.k)) (out[d] = out[d] || {})[b.i] = b.k;
      this.shopped.add(d);
    }
    return out;
  }
  endPrep() {
    // Distrikte mit Menschen kaufen nur, was sie (oder ihr Betreuer) gekauft haben (Bot-Platz gibt keine Gunst aus)
    const humanDs = [...this.state.players.values()].filter(p => this.decides(p, 'vorbereitung')).map(p => p.district).concat(Object.keys(this.guidedBuys || {}));
    E.shop(this.match, [], humanDs);
    this.startDay();
  }
  startDay() {
    const m = this.match;
    m.feat = this.feat();
    const b = this.battle = E.setupDay(m);
    b.vis = true; // Anzeige-Effekte (Treffer, Schaden) erzeugen; ändert keine Regeln und keinen Zufall
    this.state.day = m.day;
    this.setPhase('tag', 0, () => this.endDay());
    this.sendBoards();
    this.broadcast('day', V.dayInfo(m, b));
    const sent = new WeakSet();
    this.broadcast('snap', V.snapshot(b, sent)); // Startaufstellung sofort zeigen (auch wenn der Kampf noch auf „Verstanden“ wartet)
    this.tickTimer = this.clock.setInterval(() => {
      if (this.held) return; // Allein-Spielen: Kampf wartet, bis der Hinweis weggetippt ist
      this.syncAuto(b);
      for (let i = 0; i < TIMING.steps && !b.done; i++) E.stepDay(m, b);
      this.broadcast('snap', V.snapshot(b, sent));
      if (b.done) { this.tickTimer.clear(); this.tickTimer = null; this.endPhase('tag'); }
    }, TIMING.tick);
  }
  // Taktik-Knöpfe: Figuren ohne verbundenen Menschen drückt die Engine selbst (wie bei Bots)
  syncAuto(b) {
    for (const f of b.fs) {
      const seat = this.seatOf[f.d], x = this.districtOf({ district: f.d });
      if (!seat || !x.isHuman) { f.auto = true; continue; }
      const i = x.figs.indexOf(f), ids = [seat[i], seat[1 - i]];
      const own = ids[0] && this.state.players.get(ids[0]), other = ids[1] && this.state.players.get(ids[1]);
      f.auto = !((own && own.connected) || (other && other.connected && other.both));
    }
  }
  endDay() {
    const m = this.match, b = this.battle;
    this.dayResult = E.scoreDay(m, b);
    if (b.finale) E.finaleEnd(m);
    this.setPhase('bilanz', TIMING.bilanz, () => (m.ended ? this.finish() : this.startNight()));
    this.sendBoards({ dayResult: this.dayResult });
  }

  // Trifft dieser Spieler in dieser Phase selbst Entscheidungen? (Nacht: heilen · Vorbereitung: einkaufen)
  decides(p, phase = 'nacht') { return p.connected && this.has(p, phase === 'vorbereitung' ? 'einkauf' : 'nacht') && this.districtOf(p).alive; }
  startNight() {
    this.orders = {};
    this.match.feat = this.feat();
    // Entscheidet niemand selbst (nur Neulinge), ist die Nacht nur eine kurze Anzeige
    const anyone = [...this.state.players.values()].some(p => this.decides(p, 'nacht'));
    this.setPhase('nacht', anyone ? TIMING.nacht : TIMING.bilanz, () => this.endNight());
    this.sendBoards();
  }
  endNight() {
    const m = this.match, ordersBy = {};
    for (const x of E.aliveDistricts(m)) {
      const seat = this.seatOf[x.d]; if (!seat) continue;
      const solo = [seat[0], seat[1]].map(id => id && this.state.players.get(id)).find(p => p && p.both);
      const parts = [0, 1].map(fig => {
        const id = seat[fig] || (solo ? seat[1 - fig] : null), p = id && this.state.players.get(id);
        return { fig, p, o: p && p.connected ? this.orders[id] || null : null };
      });
      // Bündnisse gelten für den ganzen Raum (ROOM_WIDE): kennt sie einer nicht, hat sie keiner (siehe 'orders')
      const o = E.mergeOrders(m, x.d, parts);
      if (o) ordersBy[x.d] = o;
    }
    this.nightResult = E.night(m, ordersBy);
    this.startMorning();
  }

  startMorning() {
    const m = this.match;
    this.fallen = E.morning(m);
    this.setPhase('morgen', TIMING.morgen, () => (m.ended ? this.finish() : this.startPrep()));
    const nr = this.nightResult || {};
    this.sendBoards({
      fallen: this.fallen.map(f => ({ k: V.figKey(m, f), d: f.d, name: f.c.name })), // Gongschlag
      chute: nr.chute ? { d: nr.chute.d, k: V.figKey(m, nr.chute.fig) } : null,    // Airdrop
      allyBy: nr.allyBy || {},
    });
  }

  finish() {
    const m = this.match;
    this.setPhase('ende', 0, null);
    this.state.winner = m.winner ? m.winner.d : '';
    const ps = [...this.state.players.values()];
    stats.track('match_end', {
      room: this.roomId, mode: this.state.mode, days: m.day, ms: Date.now() - this.startedAt, winner: this.state.winner,
      humanWinner: !!this.seatOf[this.state.winner], players: ps.length, connected: ps.filter(p => p.connected).length,
    });
    const result = { winner: this.state.winner, places: Object.fromEntries(m.districts.map(x => [x.d, x.place])), days: m.day };
    this.sendBoards(result);
    this.broadcast('result', result);
  }

  // ---------- Nachrichten an Clients ----------
  // board an jeden Spieler einzeln (privater Teil nur für den eigenen Distrikt), mit neuen Log-Zeilen
  sendBoards(extra = {}) {
    const m = this.match, log = m.log.slice(this.logSent || 0);
    this.logSent = m.log.length;
    for (const c of this.clients) {
      const p = this.state.players.get(c.sessionId);
      c.send('board', V.board(m, p && p.district, this.state.phase, { ...extra, log }));
    }
  }
  // Nach Rückkehr: aktuellen Stand an genau diesen Client (ganzes Log, Angebot oder laufender Kampftag)
  resync(c) {
    const m = this.match, p = this.state.players.get(c.sessionId), ph = this.state.phase;
    if (!m || !p) return;
    c.send('board', V.board(m, p.district, ph, { log: m.log.slice(), resync: true }));
    if (ph === 'auswahl') this.sendOffers(c);
    if (ph === 'tag' && this.battle) c.send('day', V.dayInfo(m, this.battle));
    if (ph === 'ende') c.send('result', { winner: this.state.winner, places: Object.fromEntries(m.districts.map(x => [x.d, x.place])), days: m.day });
  }
  // Nacht live: Partner sieht die gemeinsamen Entscheidungen, angefragter Distrikt sieht das Bündnis-Angebot
  sendLiveNight(id, p, o) {
    const seat = this.seatOf[p.district], partner = seat && seat[1 - p.fig];
    const c = partner && this.clients.getById(partner);
    if (c) c.send('partnerOrders', { name: p.name, target: o.target, mark: o.mark, allyOffer: o.allyOffer || null, allyAccept: o.allyAccept || null, giftAlly: o.giftAlly || 0, planBetray: !!o.planBetray, act: (o.act && o.act[p.fig]) || null });
    if (typeof o.allyOffer === 'string' && o.allyOffer !== p.district && this.seatOf[o.allyOffer])
      for (const tid of this.seatOf[o.allyOffer]) { const tc = tid && this.clients.getById(tid); if (tc) tc.send('allyOffer', { from: p.district, name: p.name }); }
  }
}

module.exports = { LEVEL, LEVEL_DAY, ROOM_WIDE, unlocked, ArenaRoom, assignSeats, cleanName, MAX_PLAYERS, TIMING };
