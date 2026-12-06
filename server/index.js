// Mehrspieler-Server von Battle Games. Start: npm start (Port aus PORT, Standard 2567, nur 127.0.0.1).
const { defineServer, defineRoom } = require('@colyseus/core');
const { ArenaRoom } = require('./arena-room.js');

function createServer() {
  return defineServer({ greet: false, rooms: { arena: defineRoom(ArenaRoom) } });
}

if (require.main === module) {
  const port = +process.env.PORT || 2567, host = process.env.HOST || '127.0.0.1';
  createServer().listen(port, host).then(() => console.log(`Battle Games Server läuft auf ${host}:${port}`));
}

module.exports = { createServer };
