// Ein Colyseus-Raum = ein Match. Der Raum hält das Engine-Match und ist der einzige Ort, an dem gerechnet wird.
// Schritt 1.5: Lobby mit 4-stelligem Raum-Code, Namen, Host, Start. Phasen des Matches folgen in Schritt 1.6.
const { Room, ServerError } = require('@colyseus/core');
const { schema, t } = require('@colyseus/schema');
const E = require('../engine/arena-engine.js');

const MAX_PLAYERS = 8; // 4 Distrikte × 2 Plätze
const NAME_MAX = 16;
const MODES = ['quick', 'classic'];

const Player = schema({
  name: t.string(),
  host: t.boolean(),
  connected: t.boolean(),
  district: t.string(), // leer bis zum Start, dann 'erz' | 'gru' | 'sal' | 'fun'
  fig: t.number(),      // Platz im Distrikt (0 oder 1), -1 bis zum Start
}, 'Player');

const ArenaState = schema({
  code: t.string(),
  phase: t.string(),    // 'lobby' → 'auswahl' → … (Schritt 1.6)
  mode: t.string(),     // 'quick' | 'classic'
  players: t.map(Player),
}, 'ArenaState');

// Belegte Raum-Codes dieses Server-Prozesses
const usedCodes = new Set();
function newCode() {
  if (usedCodes.size >= 9000) throw new ServerError(503, 'Gerade sind alle Räume belegt.');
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

// Plätze verteilen: zufällige Reihenfolge, erst ein Platz pro Distrikt, dann die zweiten Plätze.
// So hat bei bis zu 4 Spielern jeder einen eigenen Distrikt.
function assignSeats(ids, rng) {
  const order = rng.shuffle(ids), districts = rng.shuffle(E.D), seats = {};
  order.forEach((id, i) => { seats[id] = { district: districts[i % 4], fig: Math.floor(i / 4) }; });
  return seats;
}

class ArenaRoom extends Room {
  onCreate(options = {}) {
    this.maxClients = MAX_PLAYERS;
    this.roomId = newCode();
    this.setState(new ArenaState());
    this.state.code = this.roomId;
    this.state.phase = 'lobby';
    this.state.mode = MODES.includes(options.mode) ? options.mode : 'quick';
    this.match = null;

    this.onMessage('mode', (client, mode) => {
      if (this.state.phase !== 'lobby' || !this.isHost(client) || !MODES.includes(mode)) return;
      this.state.mode = mode;
    });
    this.onMessage('start', client => {
      if (this.state.phase !== 'lobby' || !this.isHost(client)) return;
      this.startMatch();
    });
  }

  onAuth(client, options = {}) {
    if (this.state.phase !== 'lobby') throw new ServerError(409, 'Das Match läuft schon.');
    const name = cleanName(options.name);
    if (!name) throw new ServerError(400, `Bitte einen Namen mit 1 bis ${NAME_MAX} Zeichen angeben.`);
    for (const p of this.state.players.values())
      if (p.name.toLowerCase() === name.toLowerCase()) throw new ServerError(409, 'Der Name ist in diesem Raum schon vergeben.');
    return { name };
  }

  onJoin(client, options, auth) {
    const p = new Player();
    p.name = auth.name;
    p.host = this.state.players.size === 0;
    p.connected = true;
    p.district = '';
    p.fig = -1;
    this.state.players.set(client.sessionId, p);
  }

  onLeave(client) {
    const p = this.state.players.get(client.sessionId);
    if (!p) return;
    if (this.state.phase === 'lobby') {
      this.state.players.delete(client.sessionId);
      if (p.host) { const next = this.state.players.values().next().value; if (next) next.host = true; }
    } else {
      p.connected = false; // Bot übernimmt, Wiedereinstieg folgt in Schritt 2.3
    }
  }

  onDispose() { usedCodes.delete(this.roomId); }

  isHost(client) { const p = this.state.players.get(client.sessionId); return !!(p && p.host); }

  startMatch() {
    const seed = 1 + Math.floor(Math.random() * 1e9);
    const ids = [...this.state.players.keys()];
    const seats = assignSeats(ids, E.makeRng(seed));
    ids.forEach(id => { const p = this.state.players.get(id); p.district = seats[id].district; p.fig = seats[id].fig; });
    const humans = [...new Set(ids.map(id => seats[id].district))];
    this.match = E.newMatch({ seed, mode: this.state.mode, humans });
    this.seed = seed;
    this.lock();
    this.state.phase = 'auswahl';
    this.broadcast('started', { seed });
  }
}

module.exports = { ArenaRoom, assignSeats, cleanName, MAX_PLAYERS };
