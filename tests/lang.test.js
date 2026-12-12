// Sprachdateien: Englisch hat alle deutschen Schlüssel (außer Log und Regeln, die bewusst deutsch bleiben),
// dieselben Platzhalter, keine unbekannten Schlüssel, und jeder Kartenname ist übersetzt. Aufruf: npm test
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const E = require('../engine/arena-engine.js');

const load = async l => (await import(pathToFileURL(path.join(__dirname, '..', 'client', 'src', 'lang', l + '.js')).href)).default;
const GERMAN_ONLY = /^(log|lex)\./; // bleiben für die Beta deutsch (Entscheidung 12.12.)
const vars = v => (typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort() : null);

test('Englisch: alle Schlüssel vorhanden, gleiche Platzhalter, keine Tippfehler', async () => {
  const de = await load('de'), en = await load('en');
  const missing = Object.keys(de).filter(k => !GERMAN_ONLY.test(k) && !(k in en));
  assert.deepStrictEqual(missing, [], 'fehlt in en.js');
  const unknown = Object.keys(en).filter(k => !(k in de) && !k.startsWith('card.') && k !== 'lex.title');
  assert.deepStrictEqual(unknown, [], 'in en.js, aber nicht in de.js');
  for (const k of Object.keys(en)) {
    const a = vars(de[k]), b = vars(en[k]);
    if (a && b) assert.deepStrictEqual(b, a, `Platzhalter von ${k}`);
  }
});

test('Englisch: jede Karte der Engine hat einen Namen', async () => {
  const en = await load('en');
  const missing = E.CARDS.filter(c => !en['card.' + c.id]).map(c => c.id);
  assert.deepStrictEqual(missing, []);
});
