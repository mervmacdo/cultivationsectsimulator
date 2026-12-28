// Time, movement and effects. Everything runs on one clock, so slow motion slows all of it.
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = new PIXI.Application();
const shaker = new PIXI.Container(), back = new PIXI.Container(), foesL = new PIXI.Container(),
  heroesL = new PIXI.Container(), fx = new PIXI.Container(), front = new PIXI.Container(), flashG = new PIXI.Graphics();
let W = 1, H = 1;

const Clock = { rate: 1, t: 0, freeze: 0, jobs: new Set() };
const ease = { out: (k) => 1 - (1 - k) ** 3, in: (k) => k ** 3, io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2), back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, line: (k) => k };
/** Runs fn(0..1) over `sec` seconds of game time. */
const over = (sec, fn, e = ease.out) => new Promise((done) => {
  let t = 0;
  const job = (dt) => { t += dt; const k = Math.min(1, t / sec); fn(e(k), k); if (k === 1) { Clock.jobs.delete(job); done(); } };
  Clock.jobs.add(job);
});
const wait = (sec) => over(sec, () => {});
const rnd = (a, b) => a + Math.random() * (b - a);

let shakePow = 0;
const shake = (p) => { if (!CALM) shakePow = Math.max(shakePow, p); };
const hitStop = (sec) => { Clock.freeze = Math.max(Clock.freeze, sec); };
async function slowMo(rate, sec) { Clock.rate = rate; await wait(sec * rate); Clock.rate = 1; }
function flash(color, alpha, sec = 0.35) {
  flashG.clear().rect(0, 0, W, H).fill(color);
  const a = CALM ? alpha * 0.25 : alpha;
  over(sec, (k) => { flashG.alpha = a * (1 - k); });
}

function tick(realDt) {
  if (Clock.freeze > 0) { Clock.freeze -= realDt; return; }
  const dt = realDt * Clock.rate;
  Clock.t += dt;
  for (const j of [...Clock.jobs]) j(dt);
  shakePow *= Math.exp(-6 * dt);
  shaker.position.set(rnd(-1, 1) * shakePow, rnd(-1, 1) * shakePow);
  stepSparks(dt);
}

// ---- sparks -------------------------------------------------------------------------------------
let dotTex, mistTex;
function softDot(size, stops) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, s]) => r.addColorStop(o, s));
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  return PIXI.Texture.from(c);
}
const live = [], spare = [];
function spark(x, y, vx, vy, o) {
  if (live.length > 260) return;
  const s = spare.pop() ?? new PIXI.Sprite(dotTex);
  s.anchor.set(0.5); s.blendMode = 'add'; s.tint = o.tint ?? 0xffffff; s.position.set(x, y);
  (o.layer ?? fx).addChild(s);
  live.push({ s, vx, vy, g: o.g ?? 0, life: o.life ?? 0.6, age: 0, size: o.size ?? 10, drag: o.drag ?? 2, streak: o.streak ?? 0 });
}
function stepSparks(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const p = live[i]; p.age += dt;
    const k = p.age / p.life;
    if (k >= 1) { p.s.removeFromParent(); spare.push(p.s); live.splice(i, 1); continue; }
    const d = Math.exp(-p.drag * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt;
    p.s.x += p.vx * dt; p.s.y += p.vy * dt;
    const z = (p.size / 32) * (1 - k * 0.7), v = Math.hypot(p.vx, p.vy);
    p.s.scale.set(z * (1 + p.streak * v * 0.01), z * (p.streak ? 0.5 : 1));
    p.s.rotation = p.streak ? Math.atan2(p.vy, p.vx) : 0;
    p.s.alpha = Math.min(1, 3 * (1 - k));
  }
}
function burst(x, y, n, tint, speed = 420, dir = null) {
  for (let i = 0; i < n; i++) {
    const a = dir === null ? rnd(0, 6.28) : dir + rnd(-0.7, 0.7), v = rnd(0.2, 1) * speed;
    spark(x, y, Math.cos(a) * v, Math.sin(a) * v, { tint, g: 500, life: rnd(0.3, 0.9), size: rnd(6, 16), streak: 1 });
  }
}

// ---- shapes -------------------------------------------------------------------------------------
const glowShape = () => { const g = new PIXI.Graphics(); g.blendMode = 'add'; fx.addChild(g); return g; };

/** A crescent of sword light sweeping through (x, y). */
function slash(x, y, r, angle, tint, sec = 0.34) {
  const g = glowShape(); g.position.set(x, y); g.rotation = angle; g.scale.set(1, 0.42);
  return over(sec, (k, raw) => {
    g.clear();
    const head = -2.2 + 4.4 * Math.min(1, raw * 2.2), tail = -2.2 + 4.4 * Math.max(0, raw * 1.5 - 0.5);
    for (const [w, c, a] of [[0.5, tint, 0.18], [0.3, tint, 0.45], [0.13, 0xffffff, 1]]) {
      const N = 22, p = [];
      for (let i = 0; i <= N; i++) { const t = tail + ((head - tail) * i) / N; p.push(Math.cos(t) * r, Math.sin(t) * r); }
      for (let i = N; i >= 0; i--) { const t = tail + ((head - tail) * i) / N, q = r * (1 - w * Math.sin((Math.PI * i) / N) ** 0.8); p.push(Math.cos(t) * q, Math.sin(t) * q); }
      g.poly(p).fill({ color: c, alpha: a });
    }
    g.alpha = 1 - raw ** 4;
  }, ease.line).then(() => g.destroy());
}
function ring(x, y, r, tint, sec = 0.55) {
  const g = glowShape(); g.position.set(x, y); g.scale.set(1, 0.36);
  return over(sec, (k) => {
    g.clear().circle(0, 0, r * k).stroke({ width: 26 * (1 - k) + 1, color: tint, alpha: 0.5 * (1 - k) }).circle(0, 0, r * k).stroke({ width: 7 * (1 - k) + 0.5, color: 0xffffff, alpha: 1 - k });
  }).then(() => g.destroy());
}
function boltPath(x0, y0, x1, y1, rough) {
  let p = [[x0, y0], [x1, y1]];
  for (let r = rough; r > 3; r *= 0.52) {
    const q = [p[0]];
    for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; q.push([(a + c) / 2 + rnd(-r, r), (b + d) / 2 + rnd(-r, r) * 0.4], [c, d]); }
    p = q;
  }
  return p;
}
/** Lightning from the sky to (x, y). It redraws itself while it lasts, so it crackles. */
function lightning(x, y, sec = 0.42, tint = 0x9a86ff) {
  const g = glowShape(); let next = 0;
  return over(sec, (k, raw) => {
    if (raw >= next) {
      next = raw + (CALM ? 1 : 0.13); g.clear();
      const main = boltPath(x + rnd(-90, 90), -20, x, y, W * 0.13 + 20), lines = [main];
      for (let i = 0; i < 4; i++) { const [a, b] = main[Math.floor(rnd(0.15, 0.8) * main.length)]; lines.push(boltPath(a, b, a + rnd(-130, 130), b + rnd(60, 170), 26)); }
      lines.forEach((l, i) => { for (const [w, c, a] of [[26, tint, 0.16], [10, tint, 0.55], [3.5, 0xffffff, 1]]) { const z = i ? 0.42 : 1; g.moveTo(...l[0]); for (const q of l) g.lineTo(...q); g.stroke({ width: w * z, color: c, alpha: a * (i ? 0.7 : 1), join: 'round', cap: 'round' }); } });
    }
    g.alpha = 1 - raw ** 3;
  }, ease.line).then(() => g.destroy());
}
function flyingSword(size, tint) {
  const c = new PIXI.Container(), g = new PIXI.Graphics(), a = new PIXI.Sprite(dotTex);
  a.anchor.set(0.5); a.tint = tint; a.alpha = 0.5; a.scale.set(size / 34, size / 230);
  g.poly([size * 0.62, 0, size * 0.5, -size * 0.045, -size * 0.3, -size * 0.05, -size * 0.3, size * 0.05, size * 0.5, size * 0.045]).fill(0xf6fbff);
  g.moveTo(size * 0.55, 0).lineTo(-size * 0.3, 0).stroke({ width: 1, color: tint });
  g.rect(-size * 0.34, -size * 0.12, size * 0.05, size * 0.24).fill(0xe7c25c).rect(-size * 0.55, -size * 0.03, size * 0.22, size * 0.06).fill(0x5d3323);
  a.blendMode = 'add'; c.addChild(a, g); fx.addChild(c);
  return c;
}
/** The eight trigrams, turning in front of the line. */
function wardSeal(r, tint) {
  const c = new PIXI.Container(), glow = new PIXI.Sprite(dotTex), o = new PIXI.Graphics(), n = new PIXI.Graphics();
  glow.anchor.set(0.5); glow.scale.set(r / 14); glow.tint = tint; glow.alpha = 0.3;
  o.circle(0, 0, r).stroke({ width: 3, color: tint }).circle(0, 0, r * 0.72).stroke({ width: 1.5, color: tint });
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    const a = (i * Math.PI) / 4, q = r * (0.78 + j * 0.065), t = 0.17, at = (s) => [Math.cos(a + s) * q, Math.sin(a + s) * q];
    for (const [s, e] of (i >> j) & 1 ? [[-t, t]] : [[-t, -0.03], [0.03, t]]) o.moveTo(...at(s)).lineTo(...at(e)).stroke({ width: 4, color: 0xffffff });
  }
  n.poly([0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => [Math.cos(i * 0.785) * r * 0.66, Math.sin(i * 0.785) * r * 0.66])).stroke({ width: 1.5, color: tint });
  n.circle(0, 0, r * 0.3).stroke({ width: 2, color: 0xffffff }).arc(0, -r * 0.15, r * 0.15, Math.PI / 2, -Math.PI / 2, true).arc(0, r * 0.15, r * 0.15, -Math.PI / 2, Math.PI / 2).stroke({ width: 2, color: 0xffffff });
  c.addChild(glow, o, n); c.children.forEach((x) => { x.blendMode = 'add'; }); fx.addChild(c);
  c.spin = (t) => { o.rotation = t * 0.5; n.rotation = -t * 0.8; };
  return c;
}
function number(x, y, text, color, size = 44) {
  const t = new PIXI.Text({ text, style: { fontFamily: 'Ma Shan Zheng, Alegreya Sans, serif', fontSize: size, fill: color, stroke: { color: 0x1a0f0c, width: 6, join: 'round' } } });
  t.anchor.set(0.5); t.alpha = 0; fx.addChild(t);
  over(1.1, (k, raw) => { t.position.set(x, y - 70 * k); t.scale.set(raw < 0.15 ? 0.6 + raw * 6 : 1.5 - 0.5 * Math.min(1, (raw - 0.15) * 5)); t.alpha = Math.min(1, 4 * (1 - raw)); }).then(() => t.destroy());
}

// ---- painted figures ----------------------------------------------------------------------------
/** A flat painting that breathes, sways in the wind, leans and recoils, by bending a mesh. */
class Figure {
  constructor(tex, layer, o) {
    this.o = o; this.tex = tex; this.root = new PIXI.Container();
    this.shade = new PIXI.Sprite(dotTex); this.shade.anchor.set(0.5); this.shade.tint = 0x0a0610; layer.addChild(this.shade, this.root);
    this.poses = { idle: this.skin(tex, 0.5, 1) };
    if (o.act) this.poses.act = this.skin(o.act.tex, o.act.cx, o.act.size);
    this.phase = rnd(0, 6); this.lean = 0; this.squash = 0; this.dx = 0; this.dy = 0; this.zoom = 1; this.tw = tex.width; this.th = tex.height;
    this.pose('idle');
  }
  skin(tex, cx, size) {
    const mesh = new PIXI.MeshPlane({ texture: tex, verticesX: 7, verticesY: 14 }), light = new PIXI.Mesh({ geometry: mesh.geometry, texture: tex }), buf = mesh.geometry.getBuffer('aPosition');
    mesh.tint = this.o.tint ?? 0xffffff; light.blendMode = 'add'; light.alpha = 0; this.root.addChild(mesh, light);
    return { tex, mesh, light, buf, rest: Float32Array.from(buf.data), cx, size };
  }
  /** Brings the figure in front of everyone while it acts, then puts it back in its row. */
  lift(on) {
    if (on) { this.spot = [this.root.parent, this.root.parent.getChildIndex(this.root)]; heroesL.addChild(this.root); }
    else { const [row, i] = this.spot; row.addChildAt(this.root, Math.min(i, row.children.length)); }
  }
  /** Switches between the painted poses. */
  pose(name) {
    this.now = this.poses[name] ?? this.poses.idle;
    for (const p of Object.values(this.poses)) p.mesh.visible = p.light.visible = p === this.now;
  }
  place(x, y, h) { this.x = x; this.y = y; this.h = h; this.w = (h * this.tw) / this.th; }
  get cx() { return this.x + this.dx; }
  get cy() { return this.y + this.dy - this.h * 0.55; }
  update(t) {
    const p = this.now, d = p.buf.data, r = p.rest, w = p.tex.width, h = p.tex.height, wind = this.o.wind * h;
    for (let i = 0; i < d.length; i += 2) {
      const u = r[i] / w - 0.5, v = 1 - r[i + 1] / h; // v: 0 at the feet, 1 at the head
      const edge = Math.abs(u) * 2;
      d[i] = r[i] + wind * (Math.sin(t * 1.5 + this.phase) * v * 0.5 + Math.sin(t * 2.6 + v * 5 + u * 3 + this.phase) * edge * edge * 1.1 * Math.min(1, v * 3)) + this.lean * v * v * h;
      d[i + 1] = r[i + 1] - Math.sin(t * 2 + this.phase) * v * h * this.o.breath + this.squash * v * h;
    }
    p.buf.update();
    const s = ((this.h * p.size) / h) * this.zoom;
    this.root.scale.set(s * (this.o.flip ? -1 : 1), s); this.root.pivot.set(w * p.cx, h);
    this.root.position.set(this.x + this.dx, this.y + this.dy);
    this.shade.position.set(this.x + this.dx, this.y + this.dy - this.h * 0.03); this.shade.scale.set((this.w * 0.95) / 64, (this.h * 0.13) / 64); this.shade.alpha = 0.6 * this.root.alpha;
  }
  glow(peak = 0.9, sec = 0.3) { return over(sec, (k) => { for (const p of Object.values(this.poses)) p.light.alpha = peak * (1 - k); }); }
  /** Leaves a fading copy behind while moving fast. */
  ghost(tint) {
    const s = new PIXI.Sprite(this.now.tex); s.anchor.set(this.now.cx, 1); s.position.copyFrom(this.root.position); s.scale.copyFrom(this.root.scale); s.tint = tint; s.blendMode = 'add';
    this.root.parent.addChildAt(s, 0); over(0.32, (k) => { s.alpha = 0.22 * (1 - k); }).then(() => s.destroy());
  }
  recoil(dir, pow = 1) {
    this.glow(); return over(0.5, (k, raw) => { const q = Math.sin(raw * Math.PI) * (1 - raw); this.dx = dir * q * 60 * pow; this.lean = (this.o.flip ? -1 : 1) * dir * q * 0.35 * pow; this.squash = q * 0.12 * pow; }, ease.line);
  }
}
