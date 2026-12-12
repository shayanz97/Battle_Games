// Kampfanzeige (2D-Draufsicht, Platzhalter bis zur Low-Poly-3D-Grafik in Schritt 3.1).
// Zeigt nur an, was der Server schickt: day (wer kämpft) und snap (alle 100 ms).
// Bewegung wird zwischen zwei Snapshots interpoliert; angezeigt wird DELAY ms in der Vergangenheit.
import { COLORS } from './texts.js';

export const DELAY = 150; // ms Puffer, damit immer zwei Snapshots zum Interpolieren da sind
const WORLD = 5.4;       // sichtbarer Radius in Spiel-Einheiten (Arena-Radius 5 + Rand)
export const FLAG = { stun: 1, slow: 2, poison: 4, camo: 8, kritisch: 16 };
export const FX_LIFE = { line: 180, txt: 1400, num: 800 };

// Zwei Snapshots um den Anzeigezeitpunkt (now - DELAY) suchen und linear überblenden (für 2D und 3D)
export function sampleSnaps(s, now) {
  if (!s.length) return null;
  const t = now - DELAY;
  if (t <= s[0].at || s.length === 1) return s[0];
  for (let i = s.length - 1; i > 0; i--) {
    const a = s[i - 1], b = s[i];
    if (t >= a.at) {
      if (t >= b.at) return b;
      const k = (t - a.at) / (b.at - a.at);
      return { r: a.r + (b.r - a.r) * k, f: b.f.map((row, j) => {
        const p = a.f[j] || row;
        return [p[0] + (row[0] - p[0]) * k, p[1] + (row[1] - p[1]) * k, p[2] + (row[2] - p[2]) * k, row[3], row[4]];
      }) };
    }
  }
  return s[s.length - 1];
}

export class Arena {
  constructor(canvas) {
    this.cv = canvas; this.ctx = canvas.getContext('2d');
    this.day = null; this.snaps = []; this.fx = []; this.mine = null; this.running = false;
  }
  setDay(day, mine) { this.day = day; this.snaps = []; this.fx = []; this.mine = mine; }
  push(snap) {
    const at = performance.now();
    this.snaps.push({ ...snap, at });
    if (this.snaps.length > 40) this.snaps.shift();
    for (const e of snap.fx) {
      this.fx.push({ ...e, at: at + DELAY, life: FX_LIFE[e.k] || 800 });
    }
  }
  start() { if (!this.running) { this.running = true; requestAnimationFrame(t => this.frame(t)); } }
  stop() { this.running = false; }

  sample(now) { return sampleSnaps(this.snaps, now); }

  frame(now) {
    if (!this.running) return;
    requestAnimationFrame(t => this.frame(t));
    const cv = this.cv, dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const c = this.ctx, size = Math.min(w, h), sc = size / 2 / WORLD;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    c.save(); c.translate(w / 2, h / 2);
    const X = x => x * sc, Y = y => y * sc;
    const snap = this.sample(now), r = snap ? snap.r : 5;
    // Boden und schrumpfender Rand
    c.fillStyle = '#3a2328'; c.beginPath(); c.arc(0, 0, WORLD * sc, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#26302a'; c.beginPath(); c.arc(0, 0, r * sc, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#d9534f'; c.lineWidth = 2; c.stroke();
    if (!snap || !this.day) { c.restore(); return; }
    // Effekte: Angriffslinien
    for (const e of this.fx) {
      const age = now - e.at; if (age < 0 || age > e.life || e.k !== 'line') continue;
      c.globalAlpha = 1 - age / e.life; c.strokeStyle = COLORS[e.d] || '#fff'; c.lineWidth = e.ranged ? 1.5 : 3;
      c.setLineDash(e.ranged ? [4, 3] : []); c.beginPath(); c.moveTo(X(e.x1), Y(e.y1)); c.lineTo(X(e.x2), Y(e.y2)); c.stroke();
    }
    c.setLineDash([]); c.globalAlpha = 1;
    // Figuren
    const rad = Math.max(9, sc * 0.32);
    this.day.figs.forEach((fig, i) => {
      const row = snap.f[i]; if (!row) return;
      const [x, y, hp, shield, bits] = row, px = X(x), py = Y(y), down = bits & FLAG.kritisch;
      c.globalAlpha = bits & FLAG.camo ? 0.4 : down ? 0.35 : 1;
      c.fillStyle = COLORS[fig.d];
      c.beginPath();
      if (fig.role === 'N') c.arc(px, py, rad, 0, Math.PI * 2);
      else { c.moveTo(px, py - rad * 1.15); c.lineTo(px + rad, py + rad * 0.8); c.lineTo(px - rad, py + rad * 0.8); c.closePath(); }
      c.fill();
      if ([].concat(this.mine).includes(fig.k)) { c.lineWidth = 3; c.strokeStyle = '#fff'; c.stroke(); }
      if (bits & FLAG.stun) { c.strokeStyle = '#ffd54a'; c.lineWidth = 2; c.beginPath(); c.arc(px, py, rad + 4, 0, Math.PI * 2); c.stroke(); }
      if (bits & FLAG.poison) { c.fillStyle = '#7bd34a'; c.beginPath(); c.arc(px + rad, py - rad, 4, 0, Math.PI * 2); c.fill(); }
      if (bits & FLAG.slow) { c.fillStyle = '#7fc8ff'; c.beginPath(); c.arc(px - rad, py - rad, 4, 0, Math.PI * 2); c.fill(); }
      // Lebensbalken (+ Schild)
      const bw = rad * 2.4, bx = px - bw / 2, by = py - rad - 12, k = Math.max(0, hp / fig.maxHp);
      c.globalAlpha = 1; c.fillStyle = '#000a'; c.fillRect(bx, by, bw, 5);
      c.fillStyle = k > 0.5 ? '#5cd65c' : k > 0.2 ? '#f0c040' : '#e5533d'; c.fillRect(bx, by, bw * k, 5);
      if (shield > 0) { c.fillStyle = '#9ad'; c.fillRect(bx, by - 3, Math.min(bw, bw * shield / fig.maxHp * 4), 2); }
      if (down) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.moveTo(px - 6, py - 6); c.lineTo(px + 6, py + 6); c.moveTo(px + 6, py - 6); c.lineTo(px - 6, py + 6); c.stroke(); }
    });
    // Effekte: Schadenszahlen und Texte steigen auf
    c.font = `bold ${Math.round(rad * 0.9)}px system-ui, sans-serif`; c.textAlign = 'center';
    for (const e of this.fx) {
      const age = now - e.at; if (age < 0 || age > e.life || e.k === 'line') continue;
      c.globalAlpha = 1 - age / e.life; c.fillStyle = e.k === 'txt' ? '#ffd54a' : '#fff';
      c.fillText(e.k === 'num' ? '-' + e.v : e.v, X(e.x), Y(e.y) - rad - 16 - age / 40);
    }
    c.globalAlpha = 1;
    this.fx = this.fx.filter(e => now - e.at < e.life);
    c.restore();
  }
}
