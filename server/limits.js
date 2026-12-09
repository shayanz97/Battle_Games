// Schutz vor Missbrauch (Schritt 3.2a): begrenzt, wie viele Räume eine Verbindung (IP) erstellen kann.
// Die IP kommt aus dem Header, den der vorgeschaltete Proxy setzt und den Spieler nicht fälschen können:
//   nginx: BG_IP_HEADER=x-real-ip (deploy/nginx-battle-games.conf setzt X-Real-IP auf $remote_addr)
//   Cloudflare Tunnel: BG_IP_HEADER=cf-connecting-ip
// Ohne BG_IP_HEADER gilt die IP, die Colyseus ermittelt (für die Entwicklung).
const LIMITS = {
  active: 3,              // gleichzeitig offene Räume pro IP
  perWindow: 10,          // neu erstellte Räume pro IP im Zeitfenster
  windowMs: 10 * 60 * 1000,
  enabled: !process.env.NODE_TEST_CONTEXT, // andere Tests erstellen viele Räume; tests/limits.test.js schaltet es ein
};

const active = new Map();  // ip → Anzahl offener Räume
const created = new Map(); // ip → Zeitpunkte der letzten Erstellungen

function ipOf(context = {}) {
  const h = process.env.BG_IP_HEADER, headers = context.headers;
  const v = h && headers && (typeof headers.get === 'function' ? headers.get(h) : headers[h]);
  return (v && String(v).split(',')[0].trim()) || context.ip || 'unbekannt';
}

// Darf diese IP jetzt einen Raum erstellen? Gibt null (ja) oder einen Fehlertext zurück.
function checkCreate(ip, now = Date.now()) {
  if (!LIMITS.enabled) return null;
  if ((active.get(ip) || 0) >= LIMITS.active) return `Von deiner Verbindung sind schon ${LIMITS.active} Räume offen. Schließe einen oder tritt einem bestehenden bei.`;
  const recent = (created.get(ip) || []).filter(t => now - t < LIMITS.windowMs);
  created.set(ip, recent);
  if (recent.length >= LIMITS.perWindow) return 'Zu viele neue Räume in kurzer Zeit. Bitte ein paar Minuten warten.';
  return null;
}
function roomOpened(ip, now = Date.now()) {
  active.set(ip, (active.get(ip) || 0) + 1);
  created.set(ip, (created.get(ip) || []).concat(now));
}
function roomClosed(ip) {
  const n = (active.get(ip) || 0) - 1;
  if (n > 0) active.set(ip, n); else active.delete(ip);
}
function reset() { active.clear(); created.clear(); }

module.exports = { LIMITS, ipOf, checkCreate, roomOpened, roomClosed, reset };
