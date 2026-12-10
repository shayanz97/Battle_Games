// Mehrspieler-Server von Battle Games. Start: npm start (Port aus PORT, Standard 2567, nur 127.0.0.1).
const { defineServer, defineRoom } = require('@colyseus/core');
const { ArenaRoom } = require('./arena-room.js');

function createServer() {
  return defineServer({ greet: false, rooms: { arena: defineRoom(ArenaRoom) } });
}

if (require.main === module) {
  // Nur zum Ausprobieren und für Browser-Tests: kurze Auswahl/Nacht. Nie auf dem VPS setzen.
  if (process.env.BG_FAST === '1') {
    Object.assign(require('./arena-room.js').TIMING, { auswahl: 15000, bilanz: 2000, nacht: 15000, morgen: 1500, steps: 4 });
    console.log('BG_FAST: kurze Phasen, Kampf in 4-facher Geschwindigkeit');
  }
  const port = +process.env.PORT || 2567, host = process.env.HOST || '127.0.0.1';
  createServer().listen(port, host).then(() => {
    require('./live.js').start(); // data/live.json für das automatische Update
    console.log(`Battle Games Server läuft auf ${host}:${port}`);
  });
}

module.exports = { createServer };
