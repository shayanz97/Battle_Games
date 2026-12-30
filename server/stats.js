// Statistik und Feedback (Schritt 2.6). Jedes Ereignis geht als eine Zeile ins Server-Log (journalctl)
// und als JSON-Zeile in eine Datei zum Auswerten (npm run stats).
// Keine Namen in der Statistik: Spieler erscheinen nur mit einer zufälligen Geräte-Kennung.
const fs = require('node:fs');
const VERSION = require('../package.json').version; // steht in jedem Statistik- und Feedback-Eintrag
const os = require('node:os');
const path = require('node:path');

// Ablage: BG_DATA, sonst data/ im Projekt; in Tests ein temporärer Ordner
function dataDir() {
  if (process.env.BG_DATA) return process.env.BG_DATA;
  if (process.env.NODE_TEST_CONTEXT) return path.join(os.tmpdir(), 'battlegames-test-data');
  return path.join(__dirname, '..', 'data');
}
function append(file, obj) {
  try {
    const dir = dataDir();
    fs.mkdirSync(dir, { recursive: true });
    fs.appendFileSync(path.join(dir, file), JSON.stringify(obj) + '\n');
  } catch (e) { console.error('[stats] Schreiben fehlgeschlagen:', e.message); }
}

// Ereignisse: match_start, match_end, match_abort, player_drop, player_back, player_leave, tutorial_step
function track(ev, data = {}) {
  const rec = { t: new Date().toISOString(), v: VERSION, ev, ...data };
  append('stats.jsonl', rec);
  if (!process.env.NODE_TEST_CONTEXT) console.log('[stats]', ev, JSON.stringify(data));
  return rec;
}

// Feedback eines Spielers (Text wird vorher geprüft)
function feedback(data) {
  const rec = { t: new Date().toISOString(), v: VERSION, ...data };
  append('feedback.jsonl', rec);
  if (!process.env.NODE_TEST_CONTEXT) console.log('[feedback]', JSON.stringify(data));
  return rec;
}

// Einstieg: Hinweis-Kennung → Schritt der Freischalt-Leiter (Skill onboarding-ladder)
// Schritte der Freischalt-Leiter (Jason, 29.12.): 1 = erstes Match, 2 = zweites, 3 = wenn es passiert, 4 = drittes, 5 = viertes
const TUTORIAL = {
  auswahl: 1, tag: 1, bilanz: 1, betreuer: 1, ablauf_vorbereitung: 1, ablauf_nacht: 1, ablauf_morgen: 1, uhr: 1,
  rueckzug: 2, heilen: 2, vorbereitung: 2, spezial: 2, aktion: 2, mentor: 2, taktik: 2,
  kritisch: 3, retten: 3, gong: 3,
  haltung: 4, ziel: 4, buendnis: 4,
  verratplan: 5, geschenk: 5, klassisch: 5,
};
const FEEDBACK_MAX = 1000;
const FEEDBACK_PER_PLAYER = 5;
// Text säubern: Steuerzeichen raus, Länge begrenzen; leer → null
function cleanFeedback(text) {
  if (typeof text !== 'string') return null;
  const s = text.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, FEEDBACK_MAX);
  return s || null;
}
const cleanDevice = v => (typeof v === 'string' && /^[a-z0-9]{8,32}$/.test(v) ? v : '');

module.exports = { track, feedback, cleanFeedback, cleanDevice, dataDir, TUTORIAL, FEEDBACK_MAX, FEEDBACK_PER_PLAYER };
