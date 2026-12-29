// The spells, drawn in code. Qi disciples throw small things by hand; Foundation cultivators command
// swords, beasts of qi and seals; at Core the sky itself answers. The ideas are common to cultivation
// stories (talismans, sword arrays, dharma forms, tribulation thunder); names and drawings are our own.
import { Container, Graphics, Sprite } from 'pixi.js';
import { crescent, type Point, type Stage } from './stage';
import { REALM_LOOK, type Figure, type Realm } from './figure';
import { play } from './sound';

export type SpellId = 'ember' | 'wind' | 'frost' | 'swords' | 'dragon' | 'palm' | 'thunder' | 'phantom' | 'skySword' | 'lotus';
/** onHit(share) is called for each target as the spell lands; the shares of one target add up to 1. */
type Hit = (target: Figure, share: number) => void;
interface Spell { label: string; realm: Realm; text: string; run(st: Stage, f: Figure, to: Figure[], hit: Hit): Promise<void> }

const DRAGON: Record<string, [number, number]> = { fire: [0xff7a2c, 0xffe08a], wood: [0x4fd08a, 0xe2ffd0], water: [0x3f9dff, 0xd8f6ff], ice: [0x7fd8ff, 0xffffff] };
let dragonOf = 'water';

/** What a cultivator of this realm and root casts. */
export function spellFor(realm: Realm, element?: string): SpellId {
  dragonOf = element && DRAGON[element] ? element : 'water';
  if (realm === 'qi') return element === 'water' || element === 'ice' ? 'frost' : element === 'metal' || element === 'wood' ? 'wind' : 'ember';
  if (realm === 'foundation') return element === 'metal' || element === 'lightning' || !element ? 'swords' : element === 'earth' ? 'palm' : 'dragon';
  return element === 'lightning' ? 'thunder' : element === 'fire' ? 'lotus' : element === 'metal' ? 'skySword' : 'phantom';
}

const mid = (list: Figure[]): Point => [list.reduce((n, f) => n + f.cx, 0) / list.length, list.reduce((n, f) => n + f.cy, 0) / list.length];
const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
/** Turns by the short way round. */
const turn = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;

export const SPELLS: Record<SpellId, Spell> = {
  ember: {
    label: 'Ember Talisman', realm: 'qi', text: 'A paper talisman burns up into a ball of fire.',
    async run(st, f, to, hit) {
      const t = to[0], [x, y] = f.hand, paper = new Graphics(), s = f.h;
      paper.rect(-s * 0.03, -s * 0.06, s * 0.06, s * 0.12).fill(0xf3d27a).moveTo(0, -s * 0.045).lineTo(0, s * 0.045).moveTo(-s * 0.018, -s * 0.02).lineTo(s * 0.018, -s * 0.02).moveTo(-s * 0.018, s * 0.015).lineTo(s * 0.018, s * 0.015).stroke({ width: 1.5, color: 0xb0301c });
      st.fx.addChild(paper);
      const px = x + f.dir * s * 0.16;
      await st.over(0.3, (k) => { paper.position.set(x + (px - x) * k, y - s * 0.08 * k); paper.rotation = k * 6; });
      play('fire');
      await st.over(0.25, (k) => { paper.alpha = 1 - k; st.cloud(px, y - s * 0.08, 1, 0xff8a2c, s * 0.12 * k, 20); });
      paper.destroy();
      const ball = new Sprite(st.dot); ball.anchor.set(0.5); ball.tint = 0xffc36b; ball.blendMode = 'add'; st.fx.addChild(ball);
      await st.over(0.42, (k, raw) => {
        const bx = px + (t.cx - px) * k, by = y - s * 0.08 + (t.cy - y + s * 0.08) * k - Math.sin(raw * 3.14) * s * 0.18;
        ball.position.set(bx, by); ball.scale.set((s * 0.3) / 64);
        st.spark(bx, by, st.rnd(-30, 30), st.rnd(-60, 10), { tint: 0xff7a24, size: s * 0.12, life: 0.4 });
      }, 'in');
      ball.destroy();
      play('hit'); st.cloud(t.cx, t.cy, 12, 0xff7a24, t.h * 0.3); st.burst(t.cx, t.cy, 16, 0xffb04a, t.h * 2); void st.ring(t.cx, t.cy, t.h * 0.5, 0xff9a3c); st.shake(7); hit(t, 1);
      await st.wait(0.35);
    },
  },
  wind: {
    label: 'Green Wind Blades', realm: 'qi', text: 'A fan of green blades of wind.',
    async run(st, f, to, hit) {
      const n = 7, from = f.hand;
      await Promise.all(Array.from({ length: n }, async (_, i) => {
        const t = to[i % to.length], g = st.shape(), r = f.h * 0.16, spread = (i - (n - 1) / 2) * f.h * 0.07, end: Point = [t.cx, t.cy + spread * 0.7];
        await st.wait(i * 0.07);
        play('swing'); crescent(g, r, -1.1, 1.1, 0x59e08a); g.rotation = angle(from, end);
        await st.over(0.3, (k, raw) => { g.position.set(from[0] + (end[0] - from[0]) * k, from[1] + (end[1] - from[1]) * k + Math.sin(raw * 3.14) * spread); g.scale.set(0.6 + k * 0.6); }, 'in');
        g.destroy(); st.burst(end[0], end[1], 6, 0x8df0ae, t.h * 1.6); void st.slash(end[0], end[1], t.h * 0.22, st.rnd(-1, 1), 0x59e08a, 0.25); play('steel'); st.shake(4);
        hit(t, 1 / Array.from({ length: n }, (_x, j) => j).filter((j) => to[j % to.length] === t).length);
      }));
      await st.wait(0.25);
    },
  },
  frost: {
    label: 'Frost Needles', realm: 'qi', text: 'Needles of ice form in the air and fly.',
    async run(st, f, to, hit) {
      const t = to[0], n = 9, [hx, hy] = f.hand, s = f.h * 0.17;
      const needles = Array.from({ length: n }, (_, i) => { const g = new Graphics(); g.poly([s * 0.6, 0, 0, -s * 0.07, -s * 0.4, 0, 0, s * 0.07]).fill(0xdaf6ff).stroke({ width: 1, color: 0x6fc8f0 }); const a = -1.2 + (2.4 * i) / (n - 1); g.position.set(hx - f.dir * f.h * (0.22 - Math.cos(a) * 0.2), hy + Math.sin(a) * f.h * 0.28); st.fx.addChild(g); return g; });
      play('frost');
      await st.over(0.5, (k) => needles.forEach((g, i) => { g.scale.set(k); g.alpha = k; g.rotation = angle([g.x, g.y], [t.cx, t.cy]); if (Math.random() < 0.15) st.spark(g.x, g.y, 0, 20, { tint: 0xaeeaff, size: 9 + (i % 3) }); }));
      await Promise.all(needles.map(async (g, i) => {
        await st.wait(i * 0.04);
        const x0 = g.x, y0 = g.y, y1 = t.cy + st.rnd(-0.2, 0.2) * t.h;
        await st.over(0.18, (k) => g.position.set(x0 + (t.cx - x0) * k, y0 + (y1 - y0) * k), 'in');
        g.destroy(); st.burst(t.cx, y1, 5, 0xbdf0ff, t.h * 1.4); st.shake(3); if (i % 3 === 0) play('steel');
      }));
      play('hit');
      const ice = st.shape();
      for (let i = 0; i < 9; i++) { const a = -1.57 + (i - 4) * 0.33, l = t.h * st.rnd(0.18, 0.36); ice.poly([Math.cos(a) * l, Math.sin(a) * l, Math.cos(a + 1.57) * t.h * 0.035, 0, Math.cos(a - 1.57) * t.h * 0.035, 0]).fill({ color: 0x9fe4ff, alpha: 0.75 }); }
      ice.position.set(t.cx, t.y); hit(t, 1);
      await st.over(0.6, (_k, raw) => { ice.scale.set(Math.min(1, raw * 6)); ice.alpha = 1 - raw ** 3; });
      ice.destroy();
    },
  },
  swords: {
    label: 'Azure Sword Array', realm: 'foundation', text: 'Fifteen flying swords fan out and strike every enemy.',
    async run(st, f, to, hit) {
      const n = 15, size = Math.max(54, f.h * 0.3), swords = Array.from({ length: n }, () => { const s = st.swordShape(size, 0x8fd8ff); st.fx.addChild(s); return s; });
      const cx = Math.max(st.W * 0.22, Math.min(st.W * 0.78, f.cx)), r = Math.min(st.W * 0.3, f.h * 0.75);
      const home = (i: number): Point => { const a = Math.PI * (1.04 + (0.92 * i) / (n - 1)); return [cx + Math.cos(a) * r, Math.max(size * 0.7, f.cy + Math.sin(a) * r * 0.95)]; };
      play('swing');
      await st.over(0.7, (_, raw) => swords.forEach((s, i) => { const [x, y] = home(i), q = 1 - (1 - Math.min(1, raw * 1.6)) ** 3; s.position.set(f.cx + (x - f.cx) * q, f.cy + (y - f.cy) * q); s.rotation = -1.57; s.alpha = Math.min(1, raw * 4); }), 'line');
      await Promise.all(swords.map(async (s, i) => {
        await st.wait(i * 0.055);
        const t = to[i % to.length], from: Point = [s.x, s.y], end: Point = [t.cx + st.rnd(-0.15, 0.15) * t.h, t.cy + st.rnd(-0.2, 0.2) * t.h], a = angle(from, end);
        await st.over(0.07, (k) => { s.rotation = turn(-1.57, a, k); });
        await st.over(0.17, (k) => { s.position.set(from[0] + (end[0] - from[0]) * k, from[1] + (end[1] - from[1]) * k); st.spark(s.x, s.y, 0, 0, { tint: 0x8fd8ff, size: 16, life: 0.25 }); }, 'in');
        play('steel'); st.burst(...end, 7, 0xbfe8ff, 360); st.shake(7); void t.recoil(0.4); s.destroy({ children: true });
        hit(t, 1 / swords.filter((_x, j) => to[j % to.length] === t).length);
      }));
      await st.wait(0.3);
    },
  },
  dragon: {
    label: 'Flood Dragon', realm: 'foundation', text: 'A dragon of qi coils out of the hand and swallows the enemy.',
    async run(st, f, to, hit) {
      const [tint, pale] = DRAGON[dragonOf], g = st.shape('normal'), glow = st.shape(), [x0, y0] = f.hand, [x1, y1] = mid(to), size = Math.min(st.W, st.H * 1.2) * 0.055, trail: Point[] = [];
      play('roar'); void st.sky(0x0a1830, 0.35, 0.3);
      const path = (k: number): Point => [x0 + (x1 - x0) * k + Math.sin(k * 9) * size * 0.4, y0 + (y1 - y0) * k - Math.sin(k * 3.14) * st.H * 0.26 + Math.sin(k * 14) * size * 1.6 * (1 - k)];
      const draw = (fade: number) => {
        g.clear(); glow.clear(); g.alpha = glow.alpha = fade;
        const n = trail.length; if (n < 4) return;
        const side = (i: number, w: number): [Point, Point] => { const a = trail[Math.max(0, i - 1)], b = trail[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (-(b[1] - a[1]) / l) * w, ny = ((b[0] - a[0]) / l) * w, [x, y] = trail[i]; return [[x + nx, y + ny], [x - nx, y - ny]]; };
        const body = (scale: number) => { const up: number[] = [], low: number[] = []; for (let i = 0; i < n; i++) { const [a, b] = side(i, size * scale * Math.min(1, (i / n) * 1.6) * (1 - Math.max(0, i / n - 0.9) * 3)); up.push(...a); low.unshift(...b); } return [...up, ...low]; };
        glow.poly(body(1.9)).fill({ color: tint, alpha: 0.28 });
        g.poly(body(1)).fill({ color: tint, alpha: 0.95 }).poly(body(0.45)).fill({ color: pale, alpha: 0.55 });
        for (let i = 3; i < n - 2; i += 3) { const w = size * Math.min(1, (i / n) * 1.6), [a, b] = side(i, w), up = a[1] < b[1] ? a : b, [cx, cy] = trail[i], [px, py] = trail[i - 2]; g.poly([up[0], up[1], up[0] + (up[0] - cx) * 0.8 - (cx - px) * 0.6, up[1] + (up[1] - cy) * 0.8 - (cy - py) * 0.6, px + (up[0] - cx), py + (up[1] - cy)]).fill({ color: pale, alpha: 0.9 }); g.moveTo(...a).lineTo(...b).stroke({ width: 1, color: pale, alpha: 0.45 }); }
        // the head: jaws, horns, whiskers, eye
        const [hx, hy] = trail[n - 1], a = angle(trail[n - 4], trail[n - 1]), up = Math.cos(a) < 0 ? -1 : 1, z = size * 1.35, c = Math.cos(a), s = Math.sin(a), q = (x: number, y: number): Point => [hx + (x * c - y * up * s) * z, hy + (x * s + y * up * c) * z];
        const poly = (pts: Point[], color: number) => g.poly(pts.flatMap((p) => q(...p))).fill(color);
        poly([[-0.9, -0.75], [-2.2, -1.7], [-0.4, -1]], pale); poly([[-0.5, -0.7], [-1.5, -2.1], [0, -0.85]], pale);
        poly([[-1.1, -0.75], [0, -0.95], [0.8, -0.6], [1.9, -0.5], [2.1, -0.15], [0.7, 0.05], [-0.2, 0.15], [-1.1, 0.4]], tint);
        poly([[-0.9, 0.35], [0, 0.35], [1.4, 0.75], [1.5, 0.95], [0.3, 1], [-0.9, 0.8]], tint);
        for (let i = 0; i < 4; i++) { poly([[0.5 + i * 0.36, 0], [0.72 + i * 0.36, -0.02], [0.62 + i * 0.36, 0.34]], 0xffffff); poly([[0.45 + i * 0.26, 0.6], [0.65 + i * 0.26, 0.66], [0.56 + i * 0.26, 0.32]], 0xffffff); }
        g.circle(...q(0.35, -0.5), z * 0.17).fill(0xfff3b0).circle(...q(0.42, -0.5), z * 0.07).fill(0x1a0a08);
        for (const e of [-0.4, 0.5]) g.moveTo(...q(1.8, -0.3)).quadraticCurveTo(...q(1.6, -1.6 + e), ...q(-0.4, -1.9 + e)).stroke({ width: 2, color: pale });
      };
      await st.over(1.05, (_, raw) => { trail.push(path(raw)); if (trail.length > 34) trail.shift(); draw(1); const [x, y] = trail.at(-1)!; st.spark(x, y, st.rnd(-50, 50), st.rnd(-50, 50), { tint, size: size * 1.2, life: 0.5 }); }, 'line');
      play('thunder'); st.shake(18); st.hitStop(0.06); st.flash(tint, 0.35);
      for (const t of to) { st.cloud(t.cx, t.cy, 8, tint, t.h * 0.35); st.burst(t.cx, t.cy, 16, pale, t.h * 2.4); void st.ring(t.cx, t.y - t.h * 0.1, t.h * 0.8, tint); void t.recoil(); hit(t, 1); }
      await st.over(0.45, (k) => { trail.splice(0, 1); draw(1 - k); });
      g.destroy(); glow.destroy(); await st.sky(0, 0, 0.3);
    },
  },
  palm: {
    label: 'Mountain Seal Palm', realm: 'foundation', text: 'A golden palm as big as a house falls from the clouds.',
    async run(st, _f, to, hit) {
      const [x] = mid(to), y = Math.max(...to.map((t) => t.y)), r = Math.min(st.W * 0.2, st.H * 0.2) * (to.length > 1 ? 1.25 : 1), c = new Container(), g = new Graphics(), a = new Sprite(st.dot);
      const finger = (fx: number, len: number, w: number, tilt: number) => { const ca = Math.cos(tilt), sa = Math.sin(tilt), p = (u: number, v: number): Point => [fx + u * ca - v * sa, -r * 0.45 + u * sa + v * ca]; g.poly([p(-w, 0), p(-w, -len), p(-w * 0.6, -len - w), p(w * 0.6, -len - w), p(w, -len), p(w, 0)].flat()).fill({ color: 0xf0b63c, alpha: 0.85 }).stroke({ width: 3, color: 0xfff0b8 }); for (const j of [0.36, 0.7]) g.moveTo(...p(-w * 0.8, -len * j)).lineTo(...p(w * 0.8, -len * j)).stroke({ width: 2, color: 0xfff0b8, alpha: 0.8 }); };
      finger(-r * 0.5, r * 0.75, r * 0.14, -0.14); finger(-r * 0.17, r * 0.95, r * 0.15, -0.04); finger(r * 0.17, r * 0.88, r * 0.15, 0.05); finger(r * 0.5, r * 0.62, r * 0.13, 0.16);
      g.poly([-r * 0.66, -r * 0.5, r * 0.66, -r * 0.5, r * 0.6, r * 0.4, r * 0.3, r * 0.7, -r * 0.35, r * 0.7, -r * 0.62, r * 0.3]).fill({ color: 0xf0b63c, alpha: 0.9 }).stroke({ width: 3, color: 0xfff0b8 });
      g.poly([-r * 0.6, r * 0.25, -r * 1.05, -r * 0.2, -r * 1.12, -r * 0.42, -r * 0.92, -r * 0.45, -r * 0.62, -r * 0.12]).fill({ color: 0xf0b63c, alpha: 0.9 }).stroke({ width: 3, color: 0xfff0b8 });
      g.circle(0, r * 0.05, r * 0.3).stroke({ width: 3, color: 0xfff6d0 }).moveTo(-r * 0.21, r * 0.05).lineTo(r * 0.21, r * 0.05).moveTo(0, -r * 0.16).lineTo(0, r * 0.26).stroke({ width: 3, color: 0xfff6d0 });
      a.anchor.set(0.5); a.tint = 0xffc64a; a.blendMode = 'add'; a.scale.set(r / 15); a.alpha = 0.5;
      c.addChild(a, g); st.fx.addChild(c);
      void st.sky(0x2a1a06, 0.4, 0.4); play('rise');
      await st.over(0.65, (k) => { c.position.set(x, -r * 1.4 + r * 2.2 * k); c.alpha = k; c.scale.set(0.8 + 0.2 * k); st.spark(x + st.rnd(-1, 1) * r, r, 0, 60, { tint: 0xffd070, size: 12 }); });
      const y0 = c.y, y1 = y - r * 0.55;
      await st.over(0.2, (k) => { c.y = y0 + (y1 - y0) * k; c.scale.set(1 + 0.1 * k, 1 - 0.12 * k); }, 'in');
      play('thunder'); st.shake(24); st.hitStop(0.09); st.flash(0xffdf9a, 0.45); void st.ring(x, y, r * 2.2, 0xffc64a, 0.8); st.cloud(x, y, 14, 0xb08a50, r * 0.8, 30);
      for (const t of to) { void t.recoil(); hit(t, 1); }
      const crack = st.shape('normal'); for (let i = 0; i < 9; i++) { const q = (i / 9) * 6.28, l = r * st.rnd(0.8, 1.5); crack.moveTo(x, y).lineTo(x + Math.cos(q) * l * 0.5 + st.rnd(-6, 6), y + Math.sin(q) * l * 0.17).lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l * 0.32); } crack.stroke({ width: 1.5, color: 0x1a120c, alpha: 0.7 });
      await st.over(0.6, (k) => { c.alpha = 1 - k; crack.alpha = 1 - k * k; });
      crack.destroy(); c.destroy({ children: true }); await st.sky(0, 0, 0.3);
    },
  },
  thunder: {
    label: 'Heavenly Thunder', realm: 'core', text: 'The sky goes dark and tribulation lightning answers.',
    async run(st, f, to, hit) {
      const t = to[0], y = t.y - t.h * 0.1, [hx, hy] = f.hand;
      st.burst(hx, hy, 26, 0x9fdcff, 420); void st.lightning(hx, hy, 0.5, 0x7fc8ff);
      const eye = await vortex(st, t.cx, 0x7a5cff, 0x0a0820, 0.62);
      for (let i = 0; i < 3; i++) { void st.lightning(t.cx + st.rnd(-90, 90), y + st.rnd(-10, 30), 0.2); play('steel'); st.flash(0xcfc4ff, 0.25, 0.2); await st.wait(0.2); }
      play('thunder'); void st.lightning(t.cx, y, 0.7, 0x9a86ff, undefined, 1.6); void st.lightning(t.cx + 14, y, 0.5, 0xffffff); st.flash(0xffffff, 0.6, 0.35);
      st.hitStop(0.06); st.shake(32); void st.ring(t.cx, y, st.W * 0.5, 0xb9a2ff, 0.8); st.burst(t.cx, t.cy, 60, 0xb9a2ff, 760);
      for (const o of to) { void o.recoil(1.2); hit(o, 1); if (o !== t) void st.lightning(o.cx, o.cy, 0.5, 0x9a86ff, [t.cx, t.cy]); }
      void st.slowMo(0.3, 0.6); await st.wait(0.45); await eye();
    },
  },
  phantom: {
    label: 'Dharma Form', realm: 'core', text: 'A giant golden image of the caster rises behind and strikes with them.',
    async run(st, f, to, hit) {
      const eye = await vortex(st, f.cx, 0xffc64a, 0x1a0f04, 0.5), H = Math.min(st.floor * 1.02, f.h * 2.2), s = new Sprite(f.skin.tex), g = new Sprite(f.skin.tex), box = new Container(), k0 = (H * f.skin.size) / f.skin.tex.height;
      for (const p of [s, g]) { p.anchor.set(f.skin.cx, 1); p.scale.set(k0 * f.dir, k0); }
      s.tint = 0xffc860; s.alpha = 0.5; g.tint = 0xffd98a; g.blendMode = 'add'; g.alpha = 0.55;
      box.addChild(s, g); f.root.parent!.addChildAt(box, 0);
      play('bell'); st.shake(8);
      await st.over(0.8, (k) => { box.position.set(f.cx - f.dir * f.h * 0.1, f.y + H * 0.25 * (1 - k)); box.alpha = k; st.spark(f.cx + st.rnd(-0.6, 0.6) * H * 0.6, f.y, 0, -260, { tint: 0xffd36b, size: 16, life: 1 }); });
      await st.wait(0.25);
      const [x, y] = mid(to), x0 = box.x;
      play('swing'); await st.over(0.18, (k) => { box.x = x0 + (x - x0) * 0.35 * k; }, 'in');
      play('thunder'); void st.slash(x, y, Math.min(st.W * 0.6, H * 0.7), f.dir * -0.5, 0xffc64a, 0.6); void st.slash(x, y, Math.min(st.W * 0.5, H * 0.6), f.dir * 0.6, 0xfff0b8, 0.5);
      st.flash(0xffe2a0, 0.55); st.hitStop(0.1); st.shake(30); void st.ring(x, st.floor * 0.95, st.W * 0.6, 0xffc64a, 0.9);
      for (const t of to) { st.burst(t.cx, t.cy, 24, 0xffd36b, t.h * 3); void t.recoil(1.2); hit(t, 1); }
      void st.slowMo(0.35, 0.5);
      await st.over(0.7, (k) => { box.alpha = 1 - k; });
      box.destroy({ children: true }); await eye();
    },
  },
  skySword: {
    label: 'Heaven-Splitting Sword', realm: 'core', text: 'A sword longer than the mountain is tall comes down out of the clouds.',
    async run(st, _f, to, hit) {
      const [x] = mid(to), y = Math.max(...to.map((t) => t.y)), L = st.H * 0.95, eye = await vortex(st, x, 0x8fe6ff, 0x06141f, 0.6), s = st.swordShape(L, 0x8fe6ff);
      s.rotation = Math.PI / 2; s.position.set(x, -L * 0.7); st.fx.addChild(s); play('rise');
      await st.over(0.8, (k) => { s.y = -L * 0.7 + L * 0.42 * k; st.spark(x + st.rnd(-0.1, 0.1) * L, st.rnd(0, 0.4) * st.H, 0, 200, { tint: 0xbff2ff, size: 14 }); });
      const y0 = s.y;
      await st.over(0.14, (k) => { s.y = y0 + (y - L * 0.56 - y0) * k; }, 'in');
      play('thunder'); play('steel'); st.flash(0xe8fbff, 0.7, 0.45); st.hitStop(0.12); st.shake(36);
      const beam = new Sprite(st.dot); beam.anchor.set(0.5); beam.tint = 0x9fecff; beam.blendMode = 'add'; beam.position.set(x, y - L * 0.4); st.fx.addChild(beam);
      void st.ring(x, y, st.W * 0.65, 0x8fe6ff, 0.9); st.cloud(x, y, 14, 0x9fc8d0, st.W * 0.14, 40);
      for (const t of to) { st.burst(t.cx, t.cy, 26, 0xbff2ff, t.h * 3); void t.recoil(1.2); hit(t, 1); }
      void st.slowMo(0.35, 0.5);
      await st.over(0.7, (k) => { s.alpha = 1 - k ** 2; beam.scale.set((st.W * 0.35 * (1 - k)) / 64, (L * 2) / 64); beam.alpha = 1 - k; });
      s.destroy({ children: true }); beam.destroy(); await eye();
    },
  },
  lotus: {
    label: 'Nine-Flame Lotus', realm: 'core', text: 'A lotus of fire opens under the enemy, closes, and bursts.',
    async run(st, _f, to, hit) {
      const [x] = mid(to), y = Math.max(...to.map((t) => t.y)), r = Math.min(st.W * 0.26, st.H * 0.3), eye = await vortex(st, x, 0xff7a2c, 0x1c0603, 0.55), c = new Container(), rows: Graphics[] = [];
      for (const [n, len, tint, a] of [[9, 1, 0xe2401c, 0.75], [9, 0.76, 0xff8a2c, 0.8], [9, 0.5, 0xffd36b, 0.9]]) {
        const g = new Graphics();
        for (let i = 0; i < n; i++) { const q = -Math.PI * (0.03 + (0.94 * i) / (n - 1)), l = r * len, ox = Math.cos(q), oy = Math.sin(q) * 0.85, w = r * 0.17 * len; g.moveTo(0, 0).quadraticCurveTo(ox * l * 0.5 - oy * w * 1.7, oy * l * 0.5 + ox * w * 1.7, ox * l, oy * l).quadraticCurveTo(ox * l * 0.5 + oy * w * 1.7, oy * l * 0.5 - ox * w * 1.7, 0, 0).fill({ color: tint, alpha: a }).stroke({ width: 1.5, color: 0xfff0b8, alpha: 0.8 }); }
        rows.push(g); c.addChild(g);
      }
      const core = new Sprite(st.dot); core.anchor.set(0.5); core.tint = 0xffb04a; core.blendMode = 'add'; core.scale.set(r / 16); core.alpha = 0.6; c.addChildAt(core, 0);
      c.position.set(x, y + 4); st.fx.addChild(c); play('fire');
      const flames = () => st.spark(x + st.rnd(-0.8, 0.8) * r, y - st.rnd(0, 0.5) * r, 0, -220, { tint: 0xff8a2c, size: r * 0.14, life: 0.7 });
      await st.over(0.85, (_k, raw) => { rows.forEach((g, i) => { const k = Math.min(1, Math.max(0, raw * 1.6 - i * 0.2)); g.scale.set(0.25 + 0.75 * k, k); }); c.alpha = Math.min(1, raw * 4); flames(); }, 'line');
      for (const t of to) hit(t, 0.35);
      await st.over(0.4, (_k, raw) => { c.scale.set(1 + Math.sin(raw * 12) * 0.04); flames(); flames(); }, 'line');
      await st.over(0.22, (k) => { c.scale.set(1 - 0.75 * k, 1 - 0.55 * k); }, 'in');
      play('thunder'); st.flash(0xffb060, 0.65, 0.45); st.hitStop(0.1); st.shake(32); st.cloud(x, y - r * 0.3, 26, 0xff6a1c, r * 0.9, 120); st.burst(x, y - r * 0.3, 50, 0xffc060, 800); void st.ring(x, y, st.W * 0.6, 0xff9a3c, 0.8);
      for (const t of to) { void t.recoil(1.2); hit(t, 0.65); }
      c.destroy({ children: true }); void st.slowMo(0.4, 0.4); await st.wait(0.5); await eye();
    },
  },
};

/** Clouds turn around a hole in the darkened sky. Returns how to close it. */
async function vortex(st: Stage, x: number, tint: number, night: number, dark: number): Promise<() => Promise<void>> {
  const c = new Container(), g = new Graphics(), a = new Sprite(st.dot), r = st.W * 0.42;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const q = r * (0.3 + i * 0.2), s = j * 2.1 + i * 0.8; g.moveTo(Math.cos(s) * q, Math.sin(s) * q).arc(0, 0, q, s, s + 1.4).stroke({ width: r * 0.05 * (1 - i * 0.18), color: tint, alpha: 0.5 - i * 0.09, cap: 'round' }); }
  a.anchor.set(0.5); a.tint = tint; a.scale.set(r / 24); a.alpha = 0.55;
  c.addChild(a, g); c.scale.set(1, 0.3); c.position.set(x, st.H * 0.05); for (const o of c.children) o.blendMode = 'add';
  st.fx.addChildAt(c, 0); play('rise'); void st.sky(night, dark, 0.5);
  let open = true;
  void (async () => { while (open) await st.over(0.4, () => { g.rotation += 0.03; }, 'line'); })();
  await st.over(0.5, (k) => { c.alpha = k; });
  return async () => { void st.sky(0, 0, 0.45); await st.over(0.45, (k) => { c.alpha = 1 - k; }); open = false; await st.wait(0.45); c.destroy({ children: true }); };
}

/** The whole act: close-up for the strong, the pose, the spell, and back. */
export async function castSpell(st: Stage, f: Figure, id: SpellId, to: Figure[], hit: Hit, close = true): Promise<void> {
  if (!to.length) return;
  if (close) await st.cutIn(f, SPELLS[id].label);
  f.pose('act');
  if (REALM_LOOK[f.actor.realm].power < 1) await st.wait(0.05);
  await SPELLS[id].run(st, f, to, hit);
  if (!f.down) f.pose('idle');
}
