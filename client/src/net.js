// Verbindung zum Server (Colyseus). Merkt sich Name, Raum-Code und Wiederverbindungs-Schlüssel,
// damit ein Neuladen der Seite automatisch zurück ins Match führt (Schritt 2.3 auf dem Server).
import { Client } from '@colyseus/sdk';
import { played, device } from './progress.js';
import { t } from './i18n.js';

const KEY = 'battlegames.session';

// In der Entwicklung läuft der Client auf eigenem Port (Vite), der Server auf 2567.
// Online liefert Caddy beides unter derselben Adresse aus.
export function endpoint() {
  const q = new URLSearchParams(location.search).get('server');
  if (q) return q;
  if (location.port === '5173' || location.port === '4173') return `${location.protocol}//${location.hostname}:2567`;
  return location.origin;
}

const client = new Client(endpoint());

function save(room, name) {
  sessionStorage.setItem(KEY, JSON.stringify({ code: room.roomId, name, token: room.reconnectionToken }));
}
export function saved() {
  try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch { return null; }
}
export function forget() { sessionStorage.removeItem(KEY); }

export async function createRoom(name, mode) {
  const room = await client.create('arena', { name, mode, level: played(), device: device() });
  save(room, name);
  return room;
}
export async function joinRoom(code, name) {
  const room = await client.joinById(code, { name, level: played(), device: device() });
  save(room, name);
  return room;
}
// Nach Neuladen: erst mit Schlüssel (gleicher Platz), sonst mit Name + Code (Wiedereinstieg)
export async function resume() {
  const s = saved();
  if (!s) return null;
  try {
    const room = await client.reconnect(s.token);
    save(room, s.name);
    return room;
  } catch {
    try { return await joinRoom(s.code, s.name); } catch { forget(); return null; }
  }
}
// Fehlertext vom Server lesbar machen
export function errorText(e) {
  const msg = ((e && (e.message || String(e))) || '').replace(/^ServerError\s*\d*:?\s*/, '');
  const key = msg.match(/^(err\.\w+)(?::(\d+))?$/); // Schlüssel vom Server, z. B. err.roomsOpen:3
  if (key) return t(key[1], { n: key[2] });
  if (!msg) return t('err.unknown');
  if (/not found|locked|invalid room/i.test(msg)) return t('err.notFound');
  if (/fetch|network|ECONNREFUSED/i.test(msg)) return t('err.offline');
  return msg;
}
