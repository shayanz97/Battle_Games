// Fortschritt des Spielers auf diesem Gerät (ohne Login): gespielte Matches und gesehene Hinweise.
// Steuert die Freischalt-Leiter aus dem Skill onboarding-ladder.
const KEY = 'battlegames.progress';

function load() {
  try { const p = JSON.parse(localStorage.getItem(KEY)); if (p && typeof p === 'object') return { played: p.played | 0, seen: p.seen || {}, last: p.last || '' }; } catch {}
  return { played: 0, seen: {}, last: '' };
}
const P = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(P));

export const played = () => P.played;
// Ein beendetes Match zählt einmal (Raum-Code merken, damit Neuladen nicht doppelt zählt)
export function finished(code) { if (P.last !== code) { P.last = code; P.played++; save(); } }
export const seen = id => !!P.seen[id];
export function dismiss(id) { P.seen[id] = 1; save(); }

// Zufällige Geräte-Kennung für die Statistik (kein Name, kein Login); bleibt auf diesem Gerät gleich
export function device() {
  let id = localStorage.getItem('battlegames.device');
  if (!/^[a-z0-9]{8,32}$/.test(id || '')) {
    const b = crypto.getRandomValues(new Uint8Array(12));
    id = Array.from(b, x => (x % 36).toString(36)).join('');
    localStorage.setItem('battlegames.device', id);
  }
  return id;
}
