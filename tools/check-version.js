// Prüft im PR: Die Version in package.json ist genau um 1 in der letzten Stelle höher als auf dem Ziel-Branch.
// Regel von Jason (16.12.2026): jede PR bekommt eine eigene Version (v0.0.6, v0.0.7, …).
// Aufruf: node tools/check-version.js origin/main
const { execFileSync } = require('node:child_process');
const base = process.argv[2] || 'origin/main';
const now = require('../package.json').version;
const before = JSON.parse(execFileSync('git', ['show', `${base}:package.json`], { encoding: 'utf8' })).version;
const n = v => v.split('.').map(Number);
const [a, b] = [n(before), n(now)];
// Einmalig: vorher stand in package.json der Platzhalter 0.1.0; die Zählung beginnt mit v0.0.7 (Stand nach PR 6 = v0.0.6)
const first = before === '0.1.0' && now === '0.0.7';
const ok = first || (b[0] === a[0] && b[1] === a[1] && b[2] === a[2] + 1);
console.log(`Version ${before} → ${now}: ${ok ? 'ok' : 'bitte in package.json auf ' + [a[0], a[1], a[2] + 1].join('.') + ' setzen (npm version patch --no-git-tag-version)'}`);
process.exit(ok ? 0 : 1);
