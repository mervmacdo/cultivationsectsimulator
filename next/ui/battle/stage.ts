// The battlefield: one clock (so slow motion slows everything), camera shake, light effects, and where
// everyone stands in a duel, a party fight or a war. Spells are in spells.ts.
import 'pixi.js/unsafe-eval'; // the game may run on pages that forbid code made at run time
import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
import { ART, image, skin, texture } from './art';
import { Figure, REALM_LOOK, type Actor } from './figure';
import { play } from './sound';

export type Mode = 'duel' | 'party' | 'war';
export type Place = keyof typeof PLACES;
/** Backgrounds. `focus` is kept in view sideways; the ground starts at `ground`, both as a share of the picture. */
const PLACES = { gate: { file: 'gate.jpg', focus: 0.575, ground: 0 }, pass: { file: 'pass.jpg', focus: 0.5, ground: 0.72 } };
export type Side = 'left' | 'right';
export type Point = [number, number];
type Ease = 'out' | 'in' | 'io' | 'back' | 'line';
const EASE: Record<Ease, (k: number) => number> = {
  out: (k) => 1 - (1 - k) ** 3, in: (k) => k ** 3, line: (k) => k,
  io: (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2),
  back: (k) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
};
interface SparkOpts { tint?: number; g?: number; life?: number; size?: number; drag?: number; streak?: number; grow?: number; layer?: Container }
interface Spark { s: Sprite; vx: number; vy: number; age: number; o: Required<Omit<SparkOpts, 'layer' | 'tint'>> }

export class Stage {
  readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  W = 1; H = 1; floor = 1;
  t = 0; rate = 1;
  /** Above 1 when the player taps to hurry the scene along. */
  hurry = 1;
  mode: Mode = 'party';
  private place: Place = 'gate';
  dot!: Texture;
  actors = new Container();
  fx = new Container();
  left: Figure[] = [];
  right: Figure[] = [];
  private freeze = 0;
  private shakeBy = 0;
  private jobs = new Set<(dt: number) => void>();
  private live: Spark[] = [];
  private spare: Sprite[] = [];
  private world = new Container();
  private back = new Container();
  private dark = new Graphics();
  private light = new Graphics();
  private front = new Container();
  private scene!: Sprite;
  private scenes = new Map<Place, Texture>();
  private mist: Sprite[] = [];
  private petal = 0;
  private dead = false;
  private cut: HTMLElement;
  private ward?: Container & { spin(t: number): void };

  private watch?: ResizeObserver;

  private constructor(private host: HTMLElement, private app: Application) {
    this.cut = document.createElement('div');
    this.cut.className = 'bcuts';
  }
  static async create(host: HTMLElement): Promise<Stage> {
    const app = new Application();
    await app.init({ resizeTo: host, background: 0x16221f, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true, antialias: true, preference: 'webgl' });
    const st = new Stage(host, app);
    host.append(app.canvas, st.cut);
    await st.build();
    return st;
  }
  private async build(): Promise<void> {
    this.dot = soft(64, [[0, '#fff'], [0.25, 'rgba(255,255,255,.75)'], [1, 'rgba(255,255,255,0)']]);
    const fog = soft(256, [[0, 'rgba(255,255,255,.55)'], [0.5, 'rgba(255,255,255,.2)'], [1, 'rgba(255,255,255,0)']]);
    this.scene = new Sprite();
    this.back.addChild(this.scene, this.dark);
    this.world.addChild(this.back, this.actors, this.front, this.fx);
    this.app.stage.addChild(this.world, this.light);
    this.light.alpha = 0;
    this.mist = [this.back, this.front].map((l) => { const m = new Sprite(fog); m.anchor.set(0.5); m.tint = 0xc9b6cf; l.addChild(m); return m; });
    this.layout();
    this.app.renderer.on('resize', () => this.layout());
    this.watch = new ResizeObserver(() => this.app.resize());
    this.watch.observe(this.host);
    this.app.resize();
    this.app.ticker.add((tk) => this.tick(Math.min(0.05, tk.deltaMS / 1000)));
  }
  destroy(): void {
    if (this.dead) return;
    this.dead = true;
    this.watch?.disconnect();
    this.jobs.clear();
    this.cut.remove();
    this.app.destroy({ removeView: true }, { children: true });
  }

  // ---- who stands where -------------------------------------------------------------------------
  async cast(mode: Mode, left: Actor[], right: Actor[], place: Place = 'gate'): Promise<void> {
    const make = (side: Side) => async (a: Actor) => ({ a, side, idle: await skin(a.art, 'idle', a.robe), act: await skin(a.art, 'act', a.robe) });
    const all = [await Promise.all(left.map(make('left'))), await Promise.all(right.map(make('right')))];
    const ground = this.scenes.get(place) ?? texture(await image(PLACES[place].file));
    if (this.dead) return;
    this.scenes.set(place, ground);
    this.place = place;
    this.scene.texture = ground;
    for (const f of [...this.left, ...this.right]) f.destroy();
    this.mode = mode;
    const row = (list: (typeof all)[number]) => list.map(({ a, side, idle, act }) => new Figure(this, a, side, { idle, act }, this.actors, true));
    // Built back to front, so those further up the field are drawn first.
    this.left = row(all[0]); this.right = row(all[1]);
    this.layout();
    for (const f of [...this.left, ...this.right].sort((a, b) => a.y - b.y)) this.actors.addChild(f.shade, f.root);
  }
  layout(): void {
    if (this.dead) return;
    const W = (this.W = this.app.screen.width), H = (this.H = this.app.screen.height), tall = H > W, f = (this.floor = H - 14);
    const s = Math.max((W * (PLACES[this.place].ground ? 1.06 : 1.15)) / this.scene.texture.width, (f * (PLACES[this.place].ground ? 1.2 : tall ? 1.42 : 1.35)) / this.scene.texture.height);
    this.scene.scale.set(s);
    // On a wide stage a tall picture would show only its paving, so its horizon is brought down into view.
    const high = this.scene.texture.height * s, { ground } = PLACES[this.place];
    this.scene.y = Math.max(f + (tall ? 46 : 20) - high, ground ? f * 0.69 - ground * high : -Infinity);
    this.dark.clear().rect(-60, -60, W + 120, H + 120).fill(0xffffff);
    if (!this.dark.tint || this.dark.tint === 0xffffff) this.dark.alpha = 0;
    this.light.clear().rect(0, 0, W, H).fill(0xffffff);
    this.mist.forEach((m, i) => { m.width = W * 1.9; m.height = H * 0.3; m.y = [f * 0.6, f * 0.99][i]; });
    this.left.forEach((g, i) => g.place(...this.slot('left', i, this.left.length, g)));
    this.right.forEach((g, i) => g.place(...this.slot('right', i, this.right.length, g)));
  }
  private slot(side: Side, i: number, n: number, g: Figure): [number, number, number] {
    const { W, floor: f, mode } = this, tall = this.H > W, flip = side === 'right', wolf = g.actor.art === 'wolf';
    const at = (x: number, y: number, h: number): [number, number, number] => [W * (flip ? 1 - x : x), f * y, wolf ? Math.min(h * 0.72, W * (mode === 'duel' ? 0.36 : 0.3)) : h];
    if (mode === 'duel') return at(tall ? 0.25 : 0.27, flip && tall ? 0.94 : 1, tall ? Math.min(f * 0.56, W * 0.78) : f * 0.74);
    if (mode === 'party') {
      if (n === 1) return at(tall ? 0.27 : 0.25, 0.92, tall ? Math.min(f * 0.52, W * 0.75) : f * 0.7);
      const xs = tall ? [0.36, 0.13, 0.27, 0.1] : [0.35, 0.12, 0.23, 0.05], ys = tall ? [1, 0.93, 0.8, 0.74] : [1, 0.97, 0.86, 0.85];
      return at(xs[i % 4], ys[i % 4], tall ? Math.min(f * 0.4, W * 0.55) * (0.7 + 0.3 * ys[i % 4]) : f * 0.66 * ys[i % 4]);
    }
    // War: the strongest stand in front, the rest in rows up the field.
    const lead = i < 3;
    if (lead) return at([0.33, 0.17, 0.07][i], [1, 0.94, 1][i], Math.min(f * 0.34, W * 0.42) * (tall ? 1 : 1.25));
    const k = i - 3, line = Math.floor(k / 4), y = 0.84 - line * 0.085;
    return at(0.06 + (k % 4) * 0.1 + (line % 2) * 0.045, y, Math.min(f * 0.24, W * 0.3) * (0.35 + 0.65 * y) * (tall ? 1 : 1.2));
  }
  standing(side: Side): Figure[] { return this[side].filter((f) => !f.down); }
  /** Shows a side at this share of its strength: the rear ranks fall first. */
  thin(side: Side, share: number, instant = false): void {
    const list = this[side], keep = share <= 0 ? 0 : Math.max(1, Math.ceil(share * list.length));
    list.forEach((f, i) => { if (i >= keep) f.fall(instant); });
  }

  // ---- time -------------------------------------------------------------------------------------
  /** Runs fn(eased, raw) over `sec` seconds of battle time. */
  over(sec: number, fn: (k: number, raw: number) => void, ease: Ease = 'out'): Promise<void> {
    return new Promise((done) => {
      let t = 0;
      const job = (dt: number) => { t += dt; const k = Math.min(1, t / sec); fn(EASE[ease](k), k); if (k === 1) { this.jobs.delete(job); done(); } };
      this.jobs.add(job);
    });
  }
  wait(sec: number): Promise<void> { return this.over(sec, () => {}); }
  async slowMo(rate: number, sec: number): Promise<void> { this.rate = rate; await this.wait(sec * rate); this.rate = 1; }
  hitStop(sec: number): void { this.freeze = Math.max(this.freeze, sec); }
  shake(p: number): void { if (!this.calm) this.shakeBy = Math.max(this.shakeBy, p); }
  rnd(a: number, b: number): number { return a + Math.random() * (b - a); }

  private tick(real: number): void {
    if (this.dead) return;
    if (this.freeze > 0) { this.freeze -= real; return; }
    const dt = real * this.rate * this.hurry;
    this.t += dt;
    for (const j of [...this.jobs]) j(dt);
    this.shakeBy *= Math.exp(-6 * dt);
    this.world.position.set(this.rnd(-1, 1) * this.shakeBy, this.rnd(-1, 1) * this.shakeBy);
    this.stepSparks(dt);
    for (const f of [...this.left, ...this.right]) { f.update(this.t); f.aura(); }
    const spare = Math.max(0, this.scene.width - this.W);
    this.scene.x = Math.min(0, Math.max(-spare, this.W * (this.place === 'gate' ? 0.56 : 0.5) - this.scene.width * PLACES[this.place].focus + Math.sin(this.t * 0.25) * 7));
    this.mist.forEach((m, i) => { m.x = this.W * (0.5 + 0.35 * Math.sin(this.t * (0.07 + i * 0.03) + i * 2)); m.alpha = [0.3, 0.4][i]; });
    this.ward?.spin(this.t);
    this.petal += dt;
    if (this.petal > 0.2) { this.petal = 0; this.spark(this.rnd(0, this.W * 1.2), -10, this.rnd(-60, -20), this.rnd(30, 80), { tint: 0xffb36b, life: 5, size: this.rnd(5, 10), drag: 0, layer: this.front }); }
  }

  // ---- light ------------------------------------------------------------------------------------
  flash(color: number, alpha: number, sec = 0.35): void {
    this.light.tint = color;
    const a = this.calm ? alpha * 0.25 : alpha;
    void this.over(sec, (k) => { this.light.alpha = a * (1 - k); });
  }
  /** A great spell darkens the sky behind the fighters. */
  sky(color: number, alpha: number, sec = 0.5): Promise<void> {
    const from = this.dark.alpha;
    if (alpha) this.dark.tint = color;
    return this.over(sec, (k) => { this.dark.alpha = from + (alpha - from) * k; });
  }
  spark(x: number, y: number, vx: number, vy: number, o: SparkOpts = {}): void {
    if (this.live.length > 320 || this.dead) return;
    const s = this.spare.pop() ?? new Sprite(this.dot);
    s.anchor.set(0.5); s.blendMode = 'add'; s.tint = o.tint ?? 0xffffff; s.position.set(x, y);
    (o.layer ?? this.fx).addChild(s);
    this.live.push({ s, vx, vy, age: 0, o: { g: o.g ?? 0, life: o.life ?? 0.6, size: o.size ?? 10, drag: o.drag ?? 2, streak: o.streak ?? 0, grow: o.grow ?? -0.7 } });
  }
  private stepSparks(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const p = this.live[i], k = (p.age += dt) / p.o.life;
      if (k >= 1) { p.s.removeFromParent(); this.spare.push(p.s); this.live.splice(i, 1); continue; }
      const d = Math.exp(-p.o.drag * dt);
      p.vx *= d; p.vy = p.vy * d + p.o.g * dt;
      p.s.x += p.vx * dt; p.s.y += p.vy * dt;
      const z = (p.o.size / 32) * (1 + k * p.o.grow), v = Math.hypot(p.vx, p.vy);
      p.s.scale.set(z * (1 + p.o.streak * v * 0.01), z * (p.o.streak ? 0.5 : 1));
      p.s.rotation = p.o.streak ? Math.atan2(p.vy, p.vx) : 0;
      p.s.alpha = Math.min(1, 3 * (1 - k));
    }
  }
  burst(x: number, y: number, n: number, tint: number, speed = 420): void {
    for (let i = 0; i < n; i++) { const a = this.rnd(0, 6.28), v = this.rnd(0.2, 1) * speed; this.spark(x, y, Math.cos(a) * v, Math.sin(a) * v, { tint, g: 500, life: this.rnd(0.3, 0.9), size: this.rnd(6, 16), streak: 1 }); }
  }
  /** Rolling fire or dust that swells and fades. */
  cloud(x: number, y: number, n: number, tint: number, size: number, up = 60): void {
    for (let i = 0; i < n; i++) this.spark(x + this.rnd(-0.5, 0.5) * size, y + this.rnd(-0.4, 0.4) * size, this.rnd(-1, 1) * size, this.rnd(-1, 0.2) * size - up, { tint, life: this.rnd(0.5, 1), size: size * this.rnd(0.4, 0.8), grow: 1, drag: 3 });
  }
  shape(blend: 'add' | 'normal' = 'add'): Graphics { const g = new Graphics(); g.blendMode = blend; this.fx.addChild(g); return g; }
  /** A crescent of sword light sweeping through (x, y). */
  async slash(x: number, y: number, r: number, angle: number, tint: number, sec = 0.34): Promise<void> {
    const g = this.shape();
    g.position.set(x, y); g.rotation = angle; g.scale.set(1, 0.42);
    await this.over(sec, (_, raw) => { g.clear(); crescent(g, r, -2.2 + 4.4 * Math.max(0, raw * 1.5 - 0.5), -2.2 + 4.4 * Math.min(1, raw * 2.2), tint); g.alpha = 1 - raw ** 4; }, 'line');
    g.destroy();
  }
  async ring(x: number, y: number, r: number, tint: number, sec = 0.55): Promise<void> {
    const g = this.shape();
    g.position.set(x, y); g.scale.set(1, 0.36);
    await this.over(sec, (k) => { g.clear().circle(0, 0, r * k).stroke({ width: 26 * (1 - k) + 1, color: tint, alpha: 0.5 * (1 - k) }).circle(0, 0, r * k).stroke({ width: 7 * (1 - k) + 0.5, color: 0xffffff, alpha: 1 - k }); });
    g.destroy();
  }
  /** Lightning from the sky (or a point) to (x, y). It redraws itself while it lasts, so it crackles. */
  async lightning(x: number, y: number, sec = 0.42, tint = 0x9a86ff, from?: Point, wide = 1): Promise<void> {
    const g = this.shape(); let next = 0;
    await this.over(sec, (_, raw) => {
      if (raw >= next) {
        next = raw + (this.calm ? 1 : 0.13); g.clear();
        const [x0, y0] = from ?? [x + this.rnd(-90, 90), -20], main = this.bolt(x0, y0, x, y, Math.hypot(x - x0, y - y0) * 0.12 + 8), lines = [main];
        for (let i = 0; i < 4 * wide; i++) { const [a, b] = main[Math.floor(this.rnd(0.15, 0.8) * main.length)]; lines.push(this.bolt(a, b, a + this.rnd(-130, 130) * wide, b + this.rnd(60, 170) * wide, 26 * wide)); }
        lines.forEach((l, i) => { for (const [w, c, a] of [[26, tint, 0.16], [10, tint, 0.55], [3.5, 0xffffff, 1]]) { g.moveTo(...l[0]); for (const q of l) g.lineTo(...q); g.stroke({ width: w * wide * (i ? 0.42 : 1), color: c, alpha: a * (i ? 0.7 : 1), join: 'round', cap: 'round' }); } });
      }
      g.alpha = 1 - raw ** 3;
    }, 'line');
    g.destroy();
  }
  private bolt(x0: number, y0: number, x1: number, y1: number, rough: number): Point[] {
    let p: Point[] = [[x0, y0], [x1, y1]];
    for (let r = rough; r > 3; r *= 0.52) {
      const q: Point[] = [p[0]];
      for (let i = 1; i < p.length; i++) { const [a, b] = p[i - 1], [c, d] = p[i]; q.push([(a + c) / 2 + this.rnd(-r, r), (b + d) / 2 + this.rnd(-r, r) * 0.4], [c, d]); }
      p = q;
    }
    return p;
  }
  /** A flying sword pointing right, `size` long. */
  swordShape(size: number, tint: number): Container {
    const c = new Container(), g = new Graphics(), a = new Sprite(this.dot);
    a.anchor.set(0.5); a.tint = tint; a.alpha = 0.5; a.scale.set(size / 34, size / 230); a.blendMode = 'add';
    g.poly([size * 0.62, 0, size * 0.5, -size * 0.045, -size * 0.3, -size * 0.05, -size * 0.3, size * 0.05, size * 0.5, size * 0.045]).fill(0xf6fbff);
    g.moveTo(size * 0.55, 0).lineTo(-size * 0.3, 0).stroke({ width: Math.max(1, size * 0.012), color: tint });
    g.rect(-size * 0.34, -size * 0.12, size * 0.05, size * 0.24).fill(0xe7c25c).rect(-size * 0.55, -size * 0.03, size * 0.22, size * 0.06).fill(0x5d3323);
    c.addChild(a, g);
    return c;
  }
  number(x: number, y: number, text: string | number, color: number, size = 42): void {
    const t = new Text({ text: String(text), style: { fontFamily: '"Ma Shan Zheng", "Alegreya Sans", serif', fontSize: size, fill: color, stroke: { color: 0x1a0f0c, width: 6, join: 'round' } } });
    t.anchor.set(0.5); t.alpha = 0; this.fx.addChild(t);
    const top = Math.max(70, y);
    void this.over(1.1, (k, raw) => { t.position.set(x, top - 50 * k); t.scale.set(raw < 0.15 ? 0.6 + raw * 6 : 1.5 - 0.5 * Math.min(1, (raw - 0.15) * 5)); t.alpha = Math.min(1, 4 * (1 - raw)); }).then(() => t.destroy());
  }

  // ---- the shield -------------------------------------------------------------------------------
  /** The eight trigrams turn in front of a side until `drop`. In a war it is a dome over everyone. */
  async raise(side: Side, tint: number): Promise<void> {
    this.drop();
    const dome = this.mode === 'war', r = dome ? this.W * 0.3 : Math.min(this.W * 0.27, this.H * 0.3), c = Object.assign(new Container(), { spin: (_: number) => {} });
    const glow = new Sprite(this.dot), o = new Graphics(), n = new Graphics();
    glow.anchor.set(0.5); glow.scale.set(r / 14); glow.tint = tint; glow.alpha = 0.28;
    o.circle(0, 0, r).stroke({ width: 3, color: tint }).circle(0, 0, r * 0.72).stroke({ width: 1.5, color: tint });
    for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
      const a = (i * Math.PI) / 4, q = r * (0.78 + j * 0.065), t = 0.17, at = (s: number): Point => [Math.cos(a + s) * q, Math.sin(a + s) * q];
      for (const [s, e] of (i >> j) & 1 ? [[-t, t]] : [[-t, -0.03], [0.03, t]]) o.moveTo(...at(s)).lineTo(...at(e)).stroke({ width: Math.max(2, r * 0.026), color: 0xffffff });
    }
    n.poly(Array.from({ length: 8 }, (_, i) => [Math.cos(i * 0.785) * r * 0.66, Math.sin(i * 0.785) * r * 0.66]).flat()).stroke({ width: 1.5, color: tint });
    // yin and yang
    n.circle(0, 0, r * 0.3).stroke({ width: 2, color: 0xffffff }).moveTo(0, -r * 0.3).arc(0, -r * 0.15, r * 0.15, -Math.PI / 2, Math.PI / 2).arc(0, r * 0.15, r * 0.15, -Math.PI / 2, Math.PI / 2, true).stroke({ width: 2, color: 0xffffff });
    c.addChild(glow, o, n);
    for (const x of c.children) x.blendMode = 'add';
    c.spin = (t) => { o.rotation = t * 0.5; n.rotation = -t * 0.8; };
    const x = dome ? 0.24 : 0.3;
    c.position.set(this.W * (side === 'left' ? x : 1 - x), this.floor * (dome ? 0.8 : 0.72));
    this.fx.addChild(c); this.ward = c;
    play('bell'); this.flash(tint, 0.22);
    await this.over(0.7, (k) => { c.scale.set(k, dome ? k * 0.75 : k); c.alpha = k * 0.8; }, 'back');
  }
  get shielded(): boolean { return !!this.ward; }
  drop(): void {
    const s = this.ward;
    if (!s) return;
    this.ward = undefined;
    void this.over(0.4, (k) => { s.alpha = 0.8 * (1 - k); s.scale.set(1 + k); }).then(() => s.destroy({ children: true }));
  }

  // ---- moves ------------------------------------------------------------------------------------
  /** A blow in melee. The manner shows the realm: running, riding the sword, or vanishing and reappearing. */
  async melee(f: Figure, to: Figure, onHit: () => void): Promise<void> {
    const wolf = f.actor.art === 'wolf', { realm, glow } = f.actor, look = REALM_LOOK[realm], shield = this.ward && to.side === 'left';
    const x = to.x - f.dir * (to.w * 0.3 + f.w * 0.3) - f.x, y = to.y - f.y + (to.y >= f.y ? 0 : f.h * 0.1);
    f.pose('idle');
    if (wolf && (f.actor.scale ?? 1) > 1.1) { play('roar'); await this.over(0.3, (k) => { f.zoom = 1 + 0.1 * k; }); }
    else await this.over(0.16, (k) => { f.lean = -f.dir * 0.08 * k; f.squash = 0.05 * k; });
    play('swing'); f.pose('act'); f.front(true);
    if (realm === 'core' && !wolf) {
      f.ghost(0xffd36b, 0.6); this.burst(f.cx, f.cy, 14, 0xffd36b, 260);
      f.fade = 0; await this.wait(0.13); f.dx = x; f.dy = y; f.fade = 1; f.glow(1, 0.25);
    } else {
      let g = 0;
      await this.over(wolf ? 0.26 : realm === 'qi' ? 0.26 : 0.16, (k, raw) => {
        f.dx = x * k; f.dy = y * k - Math.sin(k * 3.14) * f.h * (wolf ? 0.3 : 0.05); f.lean = f.dir * 0.12 * (1 - k); f.squash = 0;
        if (raw > g) { g += realm === 'qi' ? 0.5 : 0.22; if (!wolf) f.ghost(glow); }
      }, 'in');
    }
    const tint = wolf ? 0xff5a3a : realm === 'core' ? 0xffdf8a : glow;
    if (shield) { play('bell'); void this.ring(to.cx, to.cy, to.h * 0.8, 0x7fe0c4); this.burst(to.cx, to.cy, 14, 0x7fe0c4, 420); }
    else if (wolf) { for (let i = -1; i < 2; i++) void this.slash(to.cx + i * to.h * 0.09, to.cy, to.h * 0.36, 0.9, tint, 0.4); play('hit'); this.flash(0x9c1408, 0.25); }
    else {
      play('steel'); play('hit');
      const cuts = { qi: 1, foundation: 2, core: 3 }[realm];
      for (let i = 0; i < cuts; i++) { void this.slash(to.cx, to.cy, to.h * (0.4 + look.power * 0.22), f.dir * [-0.5, 0.7, 0.1][i], tint, 0.32 + i * 0.05); if (i < cuts - 1) await this.wait(0.08); }
    }
    this.burst(to.cx, to.cy, Math.round(14 * look.power + 6), tint, to.h * 3); this.hitStop(0.05 + 0.03 * look.power); this.shake(5 + 7 * look.power);
    onHit();
    await this.wait(0.26);
    f.pose('idle');
    await this.over(0.32, (k) => { f.dx = x * (1 - k); f.dy = y * (1 - k) - Math.sin(k * 3.14) * f.h * 0.12; f.lean = 0; f.zoom = 1; }, 'io');
    f.front(false);
  }
  /** Both armies run at each other and meet in the middle; `bold` runs further than the other side. */
  async clash(bold: Side | null, onHit: () => void): Promise<void> {
    const all = [...this.standing('left'), ...this.standing('right')], gap = this.W * 0.13;
    play('army'); this.shake(5);
    const reach = (f: Figure) => f.dir * gap * (bold === null ? 1 : f.side === bold ? 1.7 : 0.3) * this.rnd(0.8, 1.2);
    const go = all.map((f) => ({ f, r: reach(f), at: this.rnd(0, 0.15) }));
    for (const { f } of go) f.pose('act');
    await this.over(0.5, (_, raw) => { for (const { f, r, at } of go) { const k = Math.max(0, Math.min(1, (raw - at) / 0.85)); f.dx = r * k * k; f.dy = -Math.abs(Math.sin(k * 9)) * f.h * 0.05; } }, 'line');
    const mid = this.W * (0.5 + (bold === 'left' ? 0.09 : bold === 'right' ? -0.09 : 0));
    this.hitStop(0.06); this.shake(18); play('hit'); this.flash(0xffe0b0, 0.25);
    onHit();
    for (let i = 0; i < 9; i++) {
      const x = mid + this.rnd(-0.12, 0.12) * this.W, y = this.floor * this.rnd(0.55, 0.92);
      void this.slash(x, y, this.W * this.rnd(0.06, 0.13), this.rnd(-1, 1), i % 2 ? 0x9fe3ff : 0xff9a70, 0.3); this.burst(x, y, 8, i % 2 ? 0xbfe8ff : 0xffb070, 340); play(i % 2 ? 'steel' : 'swing');
      await this.wait(0.07);
    }
    for (const { f } of go) if (!f.down) f.pose('idle');
    await this.over(0.5, (k) => { for (const { f, r } of go) { f.dx = r * (1 - k); f.dy = 0; } }, 'io');
  }
  /** A rain of flying swords from one army onto the other. */
  async volley(side: Side, tint: number, onHit: () => void, n = 26): Promise<void> {
    const from = this.standing(side), to = this.standing(side === 'left' ? 'right' : 'left');
    if (!from.length || !to.length) return;
    play('swing');
    for (const f of from) f.pose('act');
    let hits = 0;
    await Promise.all(Array.from({ length: n }, async (_, i) => {
      await this.wait(i * 0.025);
      const a = from[i % from.length], b = to[(i * 7) % to.length], s = this.swordShape(this.W * 0.075, tint), [x0, y0] = a.hand, x1 = b.cx + this.rnd(-0.2, 0.2) * b.h, y1 = b.cy, top = Math.min(y0, y1) - this.H * this.rnd(0.25, 0.45);
      this.fx.addChild(s);
      let px = x0, py = y0;
      await this.over(0.62, (_k, k) => { const u = 1 - k, x = u * u * x0 + 2 * u * k * ((x0 + x1) / 2) + k * k * x1, y = u * u * y0 + 2 * u * k * top + k * k * y1; s.rotation = Math.atan2(y - py, x - px || 0.01); s.position.set(x, y); px = x; py = y; }, 'line');
      s.destroy({ children: true }); this.burst(x1, y1, 5, tint, 260); this.shake(4);
      if (++hits === Math.ceil(n / 2)) { play('hit'); onHit(); } else if (i % 5 === 0) play('steel');
    }));
    for (const f of from) if (!f.down) f.pose('idle');
  }

  // ---- close-ups --------------------------------------------------------------------------------
  /** The painted face sweeps across with the name of the technique. */
  async cutIn(f: Figure, title: string, sub = ''): Promise<void> {
    if (f.actor.art === 'wolf') { play('roar'); this.shake(8); f.glow(0.8, 0.8); await this.wait(0.5); return; }
    play('rise'); play('drum'); f.glow(0.7, 0.9);
    this.panel(f, title, sub, 'whole');
    for (let k = 0; k < 24; k++) this.spark(f.cx + this.rnd(-0.3, 0.3) * f.h, f.y, 0, this.rnd(-260, -90), { tint: f.actor.glow, life: this.rnd(0.6, 1.2), size: this.rnd(8, 18), drag: 0.4 });
    await this.wait(0.92);
    this.cut.replaceChildren();
  }
  /** Two faces before a duel. */
  async versus(a: Figure, b: Figure, titles: [string, string]): Promise<void> {
    play('drum');
    this.panel(a, a.actor.name, titles[0], 'upper'); this.panel(b, b.actor.name, titles[1], 'lower');
    await this.wait(0.35); play('steel'); this.shake(10);
    await this.wait(1.15);
    this.cut.replaceChildren();
  }
  private panel(f: Figure, title: string, sub: string, part: 'whole' | 'upper' | 'lower'): void {
    const box = document.createElement('div'), img = document.createElement('canvas'), b = document.createElement('b'), a = ART[f.actor.art].act, wolf = f.actor.art === 'wolf';
    const w = Math.min(this.W * 0.6, 330) * (part === 'whole' ? 1 : 0.85), s = w / a.face[2], back = f.side === 'right';
    box.className = `bcut ${part}${back ? ' right' : ''}`; box.style.setProperty('--robe', wolf ? '#3a1420' : f.actor.robe && f.actor.realm !== 'qi' ? f.actor.robe : f.actor.art === 'elder' ? '#4a2f63' : f.actor.robe ? '#8d9a96' : f.actor.art === 'woman' ? '#3c64a8' : '#8d9a96');
    img.width = f.face.width; img.height = f.face.height; img.getContext('2d')!.drawImage(f.face, 0, 0);
    Object.assign(img.style, { width: `${s}px`, [back ? 'right' : 'left']: `${-a.face[0] * s}px`, top: wolf ? '-8%' : `${-a.face[1] * s}px` });
    if (back !== (ART[f.actor.art].facing === -1)) img.style.transform = 'scaleX(-1)';
    if (wolf) Object.assign(img.style, { right: '0', width: `${w * 1.3}px` });
    b.textContent = title;
    if (sub) { const i = document.createElement('i'); i.textContent = sub; b.append(i); }
    box.append(img, b); this.cut.append(box);
  }
  async banner(text: string, good: boolean): Promise<void> {
    const b = document.createElement('div');
    b.className = `bbanner ${good ? 'good' : 'bad'}`; b.textContent = text;
    this.cut.replaceChildren(b);
    if (good) { this.flash(0xffffff, 0.7, 0.9); for (let i = 0; i < 70; i++) this.spark(this.rnd(0, this.W), this.rnd(this.H * 0.4, this.H), this.rnd(-20, 20), this.rnd(-160, -40), { tint: 0xffd070, life: this.rnd(1.5, 3), size: this.rnd(6, 16), drag: 0 }); }
    play(good ? 'win' : 'lose');
    await this.wait(0.6);
  }
  clearBanner(): void { this.cut.replaceChildren(); }
}

export function crescent(g: Graphics, r: number, tail: number, head: number, tint: number): void {
  const N = 22, at = (i: number) => tail + ((head - tail) * i) / N;
  for (const [w, c, a] of [[0.5, tint, 0.18], [0.3, tint, 0.45], [0.13, 0xffffff, 1]]) {
    const p: number[] = [];
    for (let i = 0; i <= N; i++) p.push(Math.cos(at(i)) * r, Math.sin(at(i)) * r);
    for (let i = N; i >= 0; i--) { const q = r * (1 - w * Math.sin((Math.PI * i) / N) ** 0.8); p.push(Math.cos(at(i)) * q, Math.sin(at(i)) * q); }
    g.poly(p).fill({ color: c, alpha: a });
  }
}
function soft(size: number, stops: [number, string][]): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!, r = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [o, s] of stops) r.addColorStop(o, s);
  g.fillStyle = r; g.fillRect(0, 0, size, size);
  return Texture.from(c);
}
