// Laufende Räume für das automatische Update (deploy/update.sh): schreibt BG_DATA/live.json,
// damit der Server nicht mitten in einem Match neu gestartet wird.
// matches = Räume mitten im Match (nicht Lobby, nicht Ende) mit mindestens einem verbundenen Spieler.
const fs = require('node:fs');
const path = require('node:path');
const { dataDir } = require('./stats.js');

const rooms = new Set();
const EVERY_MS = 10000; // Herzschlag; update.sh hält die Datei nach 60 s ohne Erneuerung für veraltet
let timer = null;

function summary() {
  let matches = 0, players = 0;
  for (const r of rooms) {
    const ps = [...r.state.players.values()].filter(p => p.connected).length;
    players += ps;
    if (ps > 0 && r.state.phase !== 'lobby' && r.state.phase !== 'ende') matches++;
  }
  return { at: Date.now(), pid: process.pid, rooms: rooms.size, matches, players };
}
function write() {
  try {
    const dir = dataDir(), file = path.join(dir, 'live.json'), tmp = file + '.' + process.pid + '.tmp'; // je Prozess eigene Zwischendatei (Tests laufen parallel im selben Ordner)
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(tmp, JSON.stringify(summary()));
    fs.renameSync(tmp, file); // atomar: update.sh liest nie eine halbe Datei
  } catch (e) { console.error('[live] Schreiben fehlgeschlagen:', e.message); }
}
function add(room) {
  rooms.add(room);
  if (!timer) { timer = setInterval(write, EVERY_MS); timer.unref(); }
  write();
}
// Nach Beitritt/Verlassen gleich neu schreiben (nach dem aktuellen Ereignis, damit der State schon stimmt)
let soon = null;
function touch() { if (!soon) soon = setImmediate(() => { soon = null; write(); }); }
function remove(room) { rooms.delete(room); write(); }
// Beim Serverstart einmal schreiben (auch ohne Räume), damit update.sh den neuen Prozess erkennt
function start() {
  if (!timer) { timer = setInterval(write, EVERY_MS); timer.unref(); }
  write();
}

module.exports = { add, remove, write, touch, summary, start };
