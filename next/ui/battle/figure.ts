// A flat painting that breathes, sways in the wind, leans and recoils, by bending a mesh, and wears the
// signs of its cultivation: wisps for Qi, a flying sword for Foundation, a halo and golden core for Core.
import { Container, Graphics, Mesh, MeshPlane, Sprite, type Buffer, type Texture } from 'pixi.js';
import { ART, type ArtId, type Skin } from './art';
import type { Stage } from './stage';

export type Realm = 'qi' | 'foundation' | 'core';
export interface Actor {
  id: string;
  name: string;
  realm: Realm;
  art: ArtId;
  /** Robe colour. Left out: as painted. */
  robe?: string;
  tint?: number;
  /** Colour of their qi. */
  glow: number;
  /** Beside the usual size. */
  scale?: number;
}
export const REALM_LOOK = {
  qi: { power: 0.6, lift: 0, glow: 0xe9fbff },
  foundation: { power: 1, lift: 0.07, glow: 0x7fb8ff },
  core: { power: 1.7, lift: 0.12, glow: 0xffd36b },
};
interface PoseMesh { tex: Texture; mesh: MeshPlane; light: Mesh; buf: Buffer; rest: Float32Array; cx: number; size: number }

export class Figure {
  root = new Container();
  shade: Sprite;
  private body = new Container();
  private halo?: Container;
  private ride?: Container;
  private poses: Record<'idle' | 'act', PoseMesh>;
  private now: PoseMesh;
  private haloY = 0;
  private phase = Math.random() * 6;
  private home?: [Container, number];
  x = 0; y = 0; h = 100;
  dx = 0; dy = 0; lean = 0; squash = 0; zoom = 1; fade = 1; turn = 0;
  down = false;
  readonly dir: 1 | -1; // the way they face on stage

  constructor(private st: Stage, public actor: Actor, readonly side: 'left' | 'right', private skins: { idle: Skin; act: Skin }, layer: Container, private showAura: boolean) {
    this.dir = side === 'left' ? 1 : -1;
    this.shade = new Sprite(st.dot);
    this.shade.anchor.set(0.5);
    this.shade.tint = 0x0a0610;
    this.poses = { idle: this.make(skins.idle, 'idle'), act: this.make(skins.act, 'act') };
    this.now = this.poses.idle;
    if (showAura && actor.art !== 'wolf') this.dress();
    this.root.addChild(this.body);
    layer.addChild(this.shade, this.root);
    this.pose('idle');
  }
  private make(s: Skin, pose: 'idle' | 'act'): PoseMesh {
    const mesh = new MeshPlane({ texture: s.tex, verticesX: 7, verticesY: 14 });
    const light = new Mesh({ geometry: mesh.geometry, texture: s.tex }) as Mesh;
    const buf = mesh.geometry.getBuffer('aPosition'), a = ART[this.actor.art][pose];
    mesh.tint = this.actor.tint ?? 0xffffff;
    light.blendMode = 'add'; light.alpha = 0;
    this.body.addChild(mesh, light);
    return { tex: s.tex, mesh, light, buf, rest: Float32Array.from(buf.data as Float32Array), cx: a.cx, size: a.size };
  }
  private dress(): void {
    const { realm, glow } = this.actor;
    if (realm === 'foundation') {
      const s = this.st.swordShape(100, glow);
      s.rotation = this.dir === 1 ? 0 : Math.PI;
      this.ride = s;
      this.root.addChild(s);
    }
    if (realm === 'core') {
      const c = new Container(), g = new Graphics(), soft = new Sprite(this.st.dot);
      soft.anchor.set(0.5); soft.tint = 0xffc64a; soft.scale.set(2.2); soft.alpha = 0.4; soft.blendMode = 'add';
      g.circle(0, 0, 40).stroke({ width: 2.5, color: 0xffe7a0 }).circle(0, 0, 31).stroke({ width: 1, color: 0xffd36b });
      for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.moveTo(Math.cos(a) * 42, Math.sin(a) * 42).lineTo(Math.cos(a) * (i % 3 ? 47 : 54), Math.sin(a) * (i % 3 ? 47 : 54)).stroke({ width: 2.5, color: 0xffe7a0 }); }
      g.blendMode = 'add';
      c.addChild(soft, g);
      this.halo = c;
      this.root.addChild(c);
    }
  }
  /** The skin of the current pose, for afterimages and phantoms. */
  get skin(): { tex: Texture; cx: number; size: number } { return this.now; }
  get face(): HTMLCanvasElement { return this.skins.act.canvas; }
  get w(): number { return (this.h * this.skins.idle.w) / this.skins.idle.h; }
  get cx(): number { return this.x + this.dx; }
  get cy(): number { return this.y + this.dy - this.h * (0.5 + this.lift); }
  /** Where spells leave from: the outstretched hand, or the jaws. */
  get hand(): [number, number] {
    const [a, b] = this.actor.art === 'wolf' ? [0.6, 0.55] : this.actor.art === 'elder' ? [0.14, 0.68] : [0.31, 0.8];
    return [this.cx + this.dir * a * this.h, this.y + this.dy - this.h * (b + this.lift)];
  }
  private get lift(): number { return this.showAura && this.actor.art !== 'wolf' && !this.down ? REALM_LOOK[this.actor.realm].lift : 0; }
  place(x: number, y: number, h: number): void { this.x = x; this.y = y; this.h = h * (this.actor.scale ?? 1); }

  pose(name: 'idle' | 'act'): void {
    this.now = this.poses[name];
    for (const p of [this.poses.idle, this.poses.act]) p.mesh.visible = p.light.visible = p === this.now;
  }
  /** In front of everyone while they act, then back in their row. */
  front(on: boolean): void {
    if (on && !this.home) { const row = this.root.parent!; this.home = [row, row.getChildIndex(this.root)]; this.st.actors.addChild(this.root); }
    else if (!on && this.home) { const [row, i] = this.home; row.addChildAt(this.root, Math.min(i, row.children.length)); this.home = undefined; }
  }
  update(t: number): void {
    const p = this.now, d = p.buf.data as Float32Array, r = p.rest, w = p.tex.width, h = p.tex.height, wolf = this.actor.art === 'wolf';
    const wind = (wolf ? 0.012 : 0.009) * h, breath = wolf ? 0.018 : 0.006, flip = ART[this.actor.art].facing !== this.dir;
    if (!this.down) {
      for (let i = 0; i < d.length; i += 2) {
        const u = r[i] / w - 0.5, v = 1 - r[i + 1] / h, edge = Math.abs(u) * 2; // v: 0 at the feet, 1 at the head
        d[i] = r[i] + wind * (Math.sin(t * 1.5 + this.phase) * v * 0.5 + Math.sin(t * 2.6 + v * 5 + u * 3 + this.phase) * edge * edge * 1.1 * Math.min(1, v * 3)) + (flip ? -1 : 1) * this.lean * v * v * h;
        d[i + 1] = r[i + 1] - Math.sin(t * 2 + this.phase) * v * h * breath + this.squash * v * h;
      }
      p.buf.update();
    }
    const s = ((this.h * p.size) / h) * this.zoom, bob = this.lift ? Math.sin(t * 1.7 + this.phase) * this.h * 0.012 : 0;
    this.body.scale.set(s * (flip ? -1 : 1), s);
    this.body.pivot.set(w * p.cx, h);
    this.body.rotation = this.turn;
    this.root.position.set(this.x + this.dx, this.y + this.dy - this.lift * this.h + bob);
    this.root.alpha = this.fade;
    this.shade.position.set(this.x + this.dx, this.y + Math.min(0, this.dy) * 0.2 - this.h * 0.02);
    this.shade.scale.set((this.w * 0.95) / 64, (this.h * 0.12) / 64);
    this.shade.alpha = (this.lift ? 0.4 : 0.6) * this.fade;
    if (this.ride) { this.ride.visible = !this.down; this.ride.scale.set((this.h * 0.55 * this.zoom) / 100); this.ride.position.set(0, this.h * 0.012); }
    if (this.halo) {
      this.halo.visible = !this.down;
      this.haloY += (-this.h * 0.86 * p.size * this.zoom - this.haloY) * (this.haloY ? 0.18 : 1);
      this.halo.position.set(-this.dir * this.h * 0.02, this.haloY); this.halo.scale.set((this.h * this.zoom) / 230);
      this.halo.children[1].rotation = t * 0.4; this.halo.children[0].alpha = 0.32 + Math.sin(t * 2.4) * 0.1;
      this.root.setChildIndex(this.halo, 0);
    }
  }
  /** Loose qi around the body, more and brighter with each realm. */
  aura(): void {
    if (!this.showAura || this.down || this.actor.art === 'wolf') return;
    const { realm, glow } = this.actor, n = { qi: 0.05, foundation: 0.14, core: 0.3 }[realm];
    if (Math.random() < n) this.st.spark(this.cx + this.st.rnd(-0.3, 0.3) * this.h, this.y + this.dy - this.st.rnd(0, 0.35) * this.h, 0, -this.h * this.st.rnd(0.2, 0.5), { tint: realm === 'core' ? 0xffd36b : glow, life: 1.1, size: this.h * (realm === 'core' ? 0.05 : 0.035), drag: 0.3 });
  }
  glow(peak = 0.9, sec = 0.3): void { void this.st.over(sec, (k) => { for (const p of [this.poses.idle, this.poses.act]) p.light.alpha = peak * (1 - k); }); }
  /** Leaves a fading copy behind while moving fast. */
  ghost(tint: number, alpha = 0.22): void {
    const s = new Sprite(this.now.tex), f = this.body.scale;
    s.anchor.set(this.now.cx, 1); s.position.copyFrom(this.root.position); s.scale.set(f.x, f.y); s.tint = tint; s.blendMode = 'add';
    this.root.parent!.addChildAt(s, 0);
    void this.st.over(0.32, (k) => { s.alpha = alpha * (1 - k); }).then(() => s.destroy());
  }
  recoil(power = 1): Promise<void> {
    this.glow();
    return this.st.over(0.5, (_, raw) => { const q = Math.sin(raw * Math.PI) * (1 - raw); this.dx = -this.dir * q * this.h * 0.28 * power; this.lean = -this.dir * q * 0.3 * power; this.squash = q * 0.12 * power; }, 'line');
  }
  /** Beaten: people fall, beasts burn away. */
  fall(instant = false): void {
    if (this.down) return;
    this.pose('idle');
    if (instant) { this.down = true; const wolf = this.actor.art === 'wolf'; this.fade = wolf ? 0 : 0.45; this.turn = wolf ? 0 : -this.dir * 1.45; return; }
    this.st.burst(this.cx, this.cy, 22, this.actor.art === 'wolf' ? 0xb04dff : this.actor.glow, this.h * 2.4);
    this.down = true;
    void this.st.over(0.8, (k) => { if (this.actor.art === 'wolf') { this.fade = 1 - k; } else { this.turn = -this.dir * 1.45 * k; this.fade = 1 - 0.55 * k; } });
  }
  stand(): void { this.down = false; this.turn = 0; this.fade = 1; this.dx = this.dy = this.lean = this.squash = 0; this.zoom = 1; this.pose('idle'); }
  destroy(): void { this.front(false); this.shade.destroy(); this.root.destroy({ children: true }); }
}
