// Kampfanzeige in Low-Poly-3D (Schritt 3.1) mit three.js. Gleiche Schnittstelle wie die 2D-Ansicht in arena.js
// (setDay, push, start, stop). Zeigt nur an, was der Server schickt: day (wer kämpft) und snap (alle 100 ms).
// Alle Modelle entstehen hier im Code (keine fremden Grafiken). Schadenszahlen sind HTML über dem Bild.
import { BoxGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DodecahedronGeometry, DoubleSide, Fog, Group, HemisphereLight, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, OctahedronGeometry, PerspectiveCamera, RingGeometry, Scene, Sprite, SpriteMaterial, TorusGeometry, Vector3, WebGLRenderer } from 'three';
import { COLORS } from './texts.js';
import { DELAY, FLAG, FX_LIFE, sampleSnaps } from './arena.js';

export function webglOk() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}

const BG = 0x15181f;
const FIG = 1.4; // Figuren größer als ihr Spielmaß, damit sie auf dem Handy gut erkennbar sind
const BAR_W = 1.1, BAR_Y = 1.3 * FIG;
const SHOT_MS = 260; // Flugzeit eines Geschosses (nur Anzeige)
// Stimmung je Ereignis des Tages (nur Licht und Nebel, keine Regeln)
const MOOD = {
  nebel: { fog: [5, 16], sky: 0xb8c0cc },
  kaelte: { sky: 0xa8d0ff, sun: 0xcfe6ff },
  feuer: { sky: 0xffb070, sun: 0xffc27a },
  gewitter: { sky: 0x8a90b0, sun: 0x9aa4d0, flash: true },
  flut: { sky: 0x9fd0e0 },
};

// Gemeinsame Formen (einmal gebaut, von allen Figuren genutzt)
let G = null;
function shapes() {
  if (G) return G;
  const tr = (g, x, y, z) => { g.translate(x, y, z); return g; };
  G = {
    bodyN: tr(new CylinderGeometry(0.24, 0.33, 0.62, 6), 0, 0.31, 0),
    bodyF: tr(new ConeGeometry(0.28, 0.78, 5), 0, 0.39, 0),
    head: tr(new IcosahedronGeometry(0.17, 0), 0, 0.8, 0),
    shield: tr(new BoxGeometry(0.34, 0.4, 0.07), 0, 0.38, 0.3),
    bow: tr(new TorusGeometry(0.24, 0.025, 3, 8, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), 0, 0.5, 0.26),
    ring: new RingGeometry(0.4, 0.5, 24).rotateX(-Math.PI / 2),
    shadow: new CircleGeometry(0.36, 10).rotateX(-Math.PI / 2),
    stun: tr(new TorusGeometry(0.2, 0.03, 3, 10).rotateX(Math.PI / 2), 0, 1.05, 0),
    dot: new IcosahedronGeometry(0.07, 0),
    bolt: new OctahedronGeometry(0.09, 0),
    pop: new RingGeometry(0.15, 0.3, 12).rotateX(-Math.PI / 2),
  };
  return G;
}

export class Arena3D {
  constructor(canvas, overlay) {
    this.cv = canvas; this.ov = overlay; this.is3d = true;
    this.day = null; this.snaps = []; this.pending = []; this.mine = null; this.running = false;
    this.figs = []; this.shots = []; this.pops = [];
    this.pr = Math.min(window.devicePixelRatio || 1, 2);
    this.stats = { frames: 0, avgMs: 0, renderMs: 0, pr: this.pr, quality: 'hoch' };
    window.__arenaStats = this.stats; // für Browser-Tests und Messungen
    this._times = [];
    shapes();

    const r = this.renderer = new WebGLRenderer({ canvas, antialias: this.pr < 2, powerPreference: 'high-performance' });
    r.setPixelRatio(this.pr);
    r.setClearColor(BG);
    const sc = this.scene = new Scene();
    sc.fog = new Fog(BG, 14, 26);
    this.cam = new PerspectiveCamera(38, 1, 0.1, 60);
    this.hemi = new HemisphereLight(0xcfd8ff, 0x3a2a20, 1.6);
    this.sun = new DirectionalLight(0xffffff, 1.8);
    this.sun.position.set(4, 10, 6);
    sc.add(this.hemi, this.sun);
    this.buildWorld();
  }

  // ---------- Welt: Plattform, sicherer Bereich, Rand, Felsen und Bäume ----------
  buildWorld() {
    const sc = this.scene, flat = c => new MeshLambertMaterial({ color: c, flatShading: true });
    const ground = new Mesh(new CircleGeometry(30, 12).rotateX(-Math.PI / 2), flat(0x1f2620));
    ground.position.y = -0.5;
    const plat = new Mesh(new CylinderGeometry(5.5, 5.9, 0.5, 20).translate(0, -0.25, 0), flat(0x5b3a36));
    this.safe = new Mesh(new CircleGeometry(1, 40).rotateX(-Math.PI / 2), flat(0x3d5a3f));
    this.safe.position.y = 0.01;
    this.wall = new Mesh(new CylinderGeometry(1, 1, 0.45, 40, 1, true).translate(0, 0.22, 0),
      new MeshBasicMaterial({ color: 0xe5533d, transparent: true, opacity: 0.35, side: DoubleSide, depthWrite: false }));
    this.edge = new Mesh(new RingGeometry(0.985, 1, 64).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xff6b55 }));
    this.edge.position.y = 0.02;
    sc.add(ground, plat, this.safe, this.wall, this.edge);
    // Deko mit festem Muster (bei jedem Match gleich)
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const rock = new DodecahedronGeometry(0.5, 0), trunk = new CylinderGeometry(0.08, 0.12, 0.5, 5).translate(0, 0.25, 0);
    const crown = new ConeGeometry(0.5, 1.3, 6).translate(0, 1.1, 0);
    const mRock = flat(0x6b6f78), mTrunk = flat(0x5a4130), mCrown = flat(0x2f6b3a);
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + rnd() * 0.2, d = 6.6 + rnd() * 3.5;
      const g = new Group();
      if (i % 2) { const m = new Mesh(rock, mRock); m.scale.setScalar(0.5 + rnd() * 0.9); m.rotation.set(rnd() * 3, rnd() * 3, 0); g.add(m); }
      else { g.add(new Mesh(trunk, mTrunk), new Mesh(crown, mCrown)); g.scale.setScalar(0.8 + rnd() * 0.7); }
      g.position.set(Math.cos(a) * d, -0.5, Math.sin(a) * d);
      sc.add(g);
    }
  }

  // ---------- Daten vom Server ----------
  setDay(day, mine) {
    this.day = day; this.snaps = []; this.pending = []; this.mine = mine;
    for (const f of this.figs) { this.scene.remove(f.g, f.bg, f.fg, f.sh); f.mats.forEach(m => m.dispose()); }
    this.figs = day.figs.map(fig => this.makeFig(fig, [].concat(mine).includes(fig.k)));
    const mood = MOOD[day.event && day.event.id] || {};
    this.hemi.color.set(mood.sky || 0xcfd8ff);
    this.sun.color.set(mood.sun || 0xffffff);
    this.scene.fog.near = mood.fog ? mood.fog[0] : 14; this.scene.fog.far = mood.fog ? mood.fog[1] : 26;
    this.flash = !!mood.flash;
  }
  push(snap) {
    const at = performance.now();
    this.snaps.push({ ...snap, at });
    if (this.snaps.length > 40) this.snaps.shift();
    for (const e of snap.fx) this.pending.push({ ...e, at: at + DELAY });
  }

  makeFig(fig, own) {
    const color = new Color(COLORS[fig.d] || '#999');
    const body = new MeshLambertMaterial({ color, flatShading: true, transparent: true });
    const dark = new MeshLambertMaterial({ color: color.clone().multiplyScalar(0.55), flatShading: true, transparent: true });
    const g = new Group(), inner = new Group();
    inner.add(new Mesh(fig.role === 'N' ? G.bodyN : G.bodyF, body), new Mesh(G.head, dark),
      new Mesh(fig.role === 'N' ? G.shield : G.bow, dark));
    const ringMat = new MeshBasicMaterial({ color: own ? 0xffffff : color, transparent: true, opacity: own ? 0.95 : 0.55, depthWrite: false });
    const ring = new Mesh(G.ring, ringMat); ring.position.y = 0.02;
    if (own) ring.scale.setScalar(1.25);
    const shadowMat = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false });
    const shadow = new Mesh(G.shadow, shadowMat); shadow.position.y = 0.015;
    const stunMat = new MeshBasicMaterial({ color: 0xffd54a });
    const stun = new Mesh(G.stun, stunMat);
    const poison = new Mesh(G.dot, new MeshBasicMaterial({ color: 0x7bd34a })); poison.position.set(0.3, 1.0, 0);
    const slow = new Mesh(G.dot, new MeshBasicMaterial({ color: 0x7fc8ff })); slow.position.set(-0.3, 1.0, 0);
    g.add(inner, ring, shadow, stun, poison, slow);
    g.scale.setScalar(FIG);
    // Lebensbalken: Hintergrund, Füllung (links verankert), Schild
    const sp = (c, cx = 0.5) => { const s = new Sprite(new SpriteMaterial({ color: c, depthTest: false, sizeAttenuation: true })); s.center.set(cx, 0.5); s.renderOrder = 10; return s; };
    const bg = sp(0x000000), fg = sp(0x5cd65c, 0), sh = sp(0x99aadd, 0);
    bg.material.opacity = 0.6; bg.material.transparent = true; bg.scale.set(BAR_W, 0.1, 1);
    this.scene.add(g, bg, fg, sh);
    return { fig, g, inner, ring, stun, poison, slow, bg, fg, sh, body, dark, own,
      mats: [body, dark, ringMat, shadowMat, stunMat, poison.material, slow.material, bg.material, fg.material, sh.material],
      yaw: 0, x: null, z: null };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.renderer.setAnimationLoop(t => this.frame(t));
  }
  stop() {
    this.running = false;
    this.renderer.setAnimationLoop(null);
    if (this.ov) this.ov.textContent = '';
    for (const f of this.figs) f.mats.forEach(m => m.dispose());
    for (const s of this.shots.concat(this.pops)) s.mesh.material.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss(); // Browser erlauben nur wenige WebGL-Kontexte gleichzeitig
  }

  // Größe und Kamera an die Fläche anpassen (Hochformat: Kamera weiter weg)
  resize() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h || (w === this.w && h === this.h)) return;
    this.w = w; this.h = h;
    this.renderer.setSize(w, h, false);
    this.cam.aspect = w / h;
    const dist = 1.0 / Math.min(1, w / h);
    this.cam.position.set(0, 12.6 * dist, 9.4 * dist);
    this.cam.lookAt(0, 0, -0.1); // etwas nach hinten: Lebensbalken am hinteren Rand bleiben im Bild
    this.cam.updateProjectionMatrix();
  }

  // Auflösung senken, wenn das Gerät nicht hinterherkommt (Ziel: flüssig auf Mittelklasse-Handys)
  adapt(dt) {
    const t = this._times; t.push(dt);
    if (t.length < 90) return;
    const avg = t.reduce((s, v) => s + v, 0) / t.length; t.length = 0;
    this.stats.avgMs = Math.round(avg * 10) / 10;
    if (avg > 24 && this.pr > 1) {
      this.pr = Math.max(1, this.pr - 0.25);
      this.renderer.setPixelRatio(this.pr); this.w = 0; this.resize();
      this.stats.pr = this.pr; this.stats.quality = this.pr > 1 ? 'mittel' : 'niedrig';
    }
  }

  frame(now) {
    if (!this.running) return;
    if (this.last) this.adapt(now - this.last);
    this.last = now;
    this.resize();
    const snap = sampleSnaps(this.snaps, now), r = snap ? snap.r : 5;
    this.safe.scale.set(r, 1, r); this.wall.scale.set(r, 1, r); this.edge.scale.set(r, 1, r);
    this.wall.material.opacity = 0.25 + 0.12 * Math.sin(now / 300);
    if (this.flash) this.hemi.intensity = Math.random() < 0.004 ? 4 : this.hemi.intensity > 1.6 ? this.hemi.intensity * 0.9 : 1.6;
    if (snap && this.day) this.placeFigs(snap, now);
    this.runFx(now);
    const t0 = performance.now();
    this.renderer.render(this.scene, this.cam);
    this.stats.renderMs = Math.round((performance.now() - t0) * 100) / 100;
    this.stats.calls = this.renderer.info.render.calls; this.stats.tris = this.renderer.info.render.triangles;
    this.stats.frames++;
  }

  placeFigs(snap, now) {
    const camRight = 1; // Kamera schaut ohne Drehung um die Hochachse: rechts = +x
    this.figs.forEach((f, i) => {
      const row = snap.f[i]; if (!row) return;
      const [x, z, hp, shield, bits] = row, down = bits & FLAG.kritisch;
      const dx = f.x === null ? 0 : x - f.x, dz = f.z === null ? 0 : z - f.z, moving = Math.hypot(dx, dz) > 0.002;
      if (moving) {
        const want = Math.atan2(dx, dz);
        let d = want - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        f.yaw += d * 0.25;
      }
      f.x = x; f.z = z;
      f.g.position.set(x, 0, z);
      f.inner.rotation.set(down ? -1.4 : 0, f.yaw, 0);
      f.inner.position.y = moving && !down ? Math.abs(Math.sin(now / 90)) * 0.07 : 0;
      const op = bits & FLAG.camo ? 0.35 : 1;
      f.body.opacity = f.dark.opacity = op;
      f.body.color.set(down ? 0x555555 : COLORS[f.fig.d] || '#999');
      f.stun.visible = !!(bits & FLAG.stun) && !down; f.stun.rotation.y = now / 200;
      f.poison.visible = !!(bits & FLAG.poison); f.slow.visible = !!(bits & FLAG.slow);
      if (f.own) f.ring.material.opacity = 0.7 + 0.3 * Math.sin(now / 250);
      // Lebensbalken über dem Kopf
      const k = Math.max(0, Math.min(1, hp / f.fig.maxHp)), left = x - (BAR_W / 2) * camRight;
      f.bg.position.set(x, BAR_Y, z);
      f.fg.position.set(left + 0.02, BAR_Y, z); f.fg.scale.set(Math.max(0.001, (BAR_W - 0.04) * k), 0.065, 1);
      f.fg.material.color.set(k > 0.5 ? 0x5cd65c : k > 0.2 ? 0xf0c040 : 0xe5533d);
      f.sh.visible = shield > 0;
      if (shield > 0) { f.sh.position.set(left, BAR_Y + 0.09, z); f.sh.scale.set(Math.min(BAR_W, BAR_W * (shield / f.fig.maxHp) * 4), 0.035, 1); }
    });
  }

  // ---------- Effekte: Geschosse, Treffer-Ringe, Zahlen ----------
  runFx(now) {
    const due = this.pending.filter(e => e.at <= now);
    if (due.length) this.pending = this.pending.filter(e => e.at > now);
    for (const e of due) {
      if (e.k === 'line') this.shoot(e, now);
      else this.label(e);
    }
    for (const s of this.shots) {
      if (!s.mesh.visible) continue;
      const k = (now - s.t0) / s.life;
      if (k >= 1) { s.mesh.visible = false; this.popAt(s.x2, s.z2, s.color, now); continue; }
      s.mesh.position.set(s.x1 + (s.x2 - s.x1) * k, 0.55 + Math.sin(k * Math.PI) * (s.ranged ? 0.6 : 0.15), s.z1 + (s.z2 - s.z1) * k);
      s.mesh.rotation.y = now / 60;
    }
    for (const p of this.pops) {
      if (!p.mesh.visible) continue;
      const k = (now - p.t0) / 300;
      if (k >= 1) { p.mesh.visible = false; continue; }
      p.mesh.scale.setScalar(1 + k * 1.5); p.mesh.material.opacity = 1 - k;
    }
  }
  free(list, make) {
    let s = list.find(x => !x.mesh.visible);
    if (!s) { s = { mesh: make() }; this.scene.add(s.mesh); list.push(s); }
    s.mesh.visible = true;
    return s;
  }
  shoot(e, now) {
    const s = this.free(this.shots, () => new Mesh(G.bolt, new MeshBasicMaterial()));
    const color = COLORS[e.d] || '#ffffff';
    s.mesh.material.color.set(color);
    Object.assign(s, { t0: now, life: e.ranged ? SHOT_MS : FX_LIFE.line, x1: e.x1, z1: e.y1, x2: e.x2, z2: e.y2, ranged: e.ranged, color });
    s.mesh.scale.setScalar(e.ranged ? 1 : 0.7);
  }
  popAt(x, z, color, now) {
    const p = this.free(this.pops, () => new Mesh(G.pop, new MeshBasicMaterial({ transparent: true, depthWrite: false })));
    p.mesh.material.color.set(color); p.mesh.position.set(x, 0.05, z); p.t0 = now;
  }
  // Schadenszahl oder Text als HTML an der Bildschirmposition des Treffers
  label(e) {
    if (!this.ov || !this.w) return;
    const v = new Vector3(e.x, BAR_Y + 0.25, e.y).project(this.cam);
    const el = document.createElement('div');
    el.className = e.k === 'txt' ? 'fx-txt' : 'fx-num';
    el.textContent = e.k === 'num' ? '-' + e.v : e.v;
    el.style.left = ((v.x + 1) / 2) * this.w + 'px';
    el.style.top = ((1 - v.y) / 2) * this.h + 'px';
    el.style.animationDuration = (FX_LIFE[e.k] || 800) + 'ms';
    el.addEventListener('animationend', () => el.remove());
    if (this.ov.childElementCount > 40) this.ov.firstChild.remove();
    this.ov.appendChild(el);
  }
}
