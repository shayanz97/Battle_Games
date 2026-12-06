// Entwicklung: Server (Port 2567) und Browser-Client (Vite, Port 5173) zusammen starten. Aufruf: npm run dev
// Schnelle Phasen zum Ausprobieren: BG_FAST=1 npm run dev
const { spawn } = require('node:child_process');
const kids = [
  spawn(process.execPath, ['server/index.js'], { stdio: 'inherit', env: process.env }),
  spawn(process.execPath, [require('node:path').join(__dirname, '..', 'node_modules', 'vite', 'bin', 'vite.js'), 'client'], { stdio: 'inherit', env: process.env }),
];
const stop = () => { kids.forEach(k => k.kill()); process.exit(); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
kids.forEach(k => k.on('exit', stop));
