// Sprache des Clients: alle sichtbaren Texte kommen über t('schlüssel', { werte }) aus lang/<sprache>.js.
// Fehlt ein Schlüssel in der gewählten Sprache, gilt Deutsch; fehlt er auch dort, erscheint der Schlüssel selbst.
// Neue Sprache: lang/xx.js mit denselben Schlüsseln anlegen und unten in LANGS eintragen.
import de from './lang/de.js';

const LANGS = { de };
const KEY = 'battlegames.lang';
export const languages = () => Object.keys(LANGS);

function pickLang() {
  const q = new URLSearchParams(location.search).get('lang');
  const saved = localStorage.getItem(KEY);
  const nav = (navigator.language || 'de').slice(0, 2);
  return [q, saved, nav].find(l => l && LANGS[l]) || 'de';
}
let lang = pickLang();
export const getLang = () => lang;
export function setLang(l) {
  if (!LANGS[l]) return;
  lang = l; localStorage.setItem(KEY, l);
  document.documentElement.lang = l;
}
document.documentElement.lang = lang;

export function has(key) { return key in LANGS[lang] || key in de; }
export function t(key, p = {}) {
  const v = key in LANGS[lang] ? LANGS[lang][key] : de[key];
  if (v === undefined) return key;
  if (typeof v === 'function') return v(p);
  return v.replace(/\{(\w+)\}/g, (m, k) => (k in p ? p[k] : m));
}

// Zahlen nach Sprache: 17.4 → „17,4“, 0.15 → „15 %“
export const num = v => String(Math.round(v * 10) / 10).replace('.', t('fmt.decimal'));
export const pct = v => t('fmt.pct', { v: Math.round(v * 100) });
