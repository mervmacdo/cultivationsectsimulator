// Turns what the rules decided into a scene: raids and beast tides as a war, a champion's challenge as a
// duel, and fights on the road as party against party. It only shows results; sim/battle.ts decides them.
import { REALMS, isAvailable, power, type Battle, type Disciple, type Element, type GameState, type RealmId, type Skirmish } from '../../sim';
import { robeColor } from '../art/robe';
import { REALM_LOOK, type Actor, type Figure, type Realm } from './figure';
import { castSpell, spellFor } from './spells';
import { Stage } from './stage';
import { play } from './sound';

const ELEMENT_GLOW: Record<Element, number> = { metal: 0xe8f0ff, wood: 0x7fe3a0, water: 0x6fb6ff, fire: 0xff9a4c, earth: 0xf0c060, lightning: 0xb9a2ff, ice: 0xa6ecff };
const SOLDIERS = 9;
export interface Bars { line: number; foes: number }

/** The main root decides the spells; a signature skill's element wins, since it is their own path. */
const rootOf = (d: Disciple): Element | undefined => d.signature?.element ?? d.elements?.[0];
/** Everything past Core fights with Core's spells for now. */
const look = (r: RealmId): Realm => (r === 'qi' || r === 'foundation' ? r : 'core');
export function actorOf(d: Disciple): Actor {
  const el = rootOf(d);
  return { id: d.id, name: d.name, realm: look(d.realm), art: d.hallElder ? 'elder' : ['sword', 'body', 'beast'].includes(d.talent) ? 'sword' : 'woman', robe: robeColor(d), glow: el ? ELEMENT_GLOW[el] : REALM_LOOK[look(d.realm)].glow };
}
/** The realm a fighter of this strength would be at. */
export const realmOf = (strength: number): Realm => (strength >= REALMS.core.power(1) ? 'core' : strength >= REALMS.foundation.power(1) ? 'foundation' : 'qi');
const wolf = (i: number, king = false): Actor => ({ id: `wolf${i}`, name: king ? 'The Beast King' : 'Demon wolf', realm: 'qi', art: 'wolf', glow: 0xff5a3a, scale: king ? 1.4 : 1, tint: king ? 0xffc0b0 : [0xffffff, 0xc8c0e0, 0xe0c0b8][i % 3] });
const raider = (i: number, robe: string, realm: Realm): Actor => ({ id: `foe${i}`, name: 'Raider', realm, art: i % 2 ? 'woman' : 'sword', robe, glow: 0xff9a7a });

export class Director {
  private elements = new Map<string, Element | undefined>();
  private constructor(readonly st: Stage, private onBars: (b: Bars) => void) {}
  static async open(host: HTMLElement, onBars: (b: Bars) => void): Promise<Director> { return new Director(await Stage.create(host), onBars); }
  close(): void { this.st.destroy(); }

  // ---- the walls --------------------------------------------------------------------------------
  private rival(s: GameState, b: Battle) { return s.rivals.find((r) => r.id === b.rival); }
  private champion(s: GameState, b: Battle): Actor {
    const r = this.rival(s, b);
    return b.kind === 'tide' ? wolf(0, true) : { id: 'champion', name: `${r?.name ?? 'Raider'} champion`, realm: realmOf(b.champion), art: 'elder', robe: r?.color ?? '#6b3a3a', glow: 0xff9a7a };
  }
  /** Both armies take the field, as strong as the battle says they are now. */
  async muster(s: GameState): Promise<void> {
    const b = s.battle!, r = this.rival(s, b);
    const home = s.disciples.filter(isAvailable).sort((x, y) => power(s, y) - power(s, x)).slice(0, b.used.includes('allHands') ? SOLDIERS + 2 : SOLDIERS);
    home.forEach((d) => this.learn(d));
    const allies = b.allies.flatMap((id) => { const a = s.rivals.find((x) => x.id === id); return [0, 1].map((i) => ({ ...raider(i, a?.color ?? '#4d7a3e', realmOf((a?.strength ?? 0) / 2)), id: `${id}${i}`, name: a?.name ?? 'Ally', glow: 0x9fe3cf })); });
    const troop = realmOf(b.foesMax / 6);
    const foes = [this.champion(s, b), ...Array.from({ length: SOLDIERS }, (_, i) => (b.kind === 'tide' ? wolf(i + 1) : raider(i, r?.color ?? '#6b3a3a', troop)))];
    await this.st.cast('war', [...home.map(actorOf), ...allies], foes);
    this.st.thin('left', b.line / b.lineMax, true);
    this.st.thin('right', b.foes / b.foesMax, true);
  }
  private learn(d: Disciple): void { this.elements.set(d.id, rootOf(d)); }
  private async cast(f: Figure, to: Figure[], hit: (t: Figure, share: number) => void = () => {}): Promise<void> {
    // The element is read as the spell starts, because a dragon takes its colour from it.
    const id = spellFor(f.actor.realm, this.elements.get(f.actor.id));
    await castSpell(this.st, f, id, to, hit);
  }

  /** Plays everything that changed between two moments of the battle. */
  async show(was: GameState, now: GameState): Promise<void> {
    const a = was.battle, b = now.battle, st = this.st;
    if (!b || !a) return;
    if (b.allies.length > a.allies.length || (b.used.includes('allHands') && !a.used.includes('allHands'))) {
      play('army');
      await this.muster(b.round === a.round ? now : { ...now, battle: { ...b, line: a.line, foes: a.foes } });
      for (const f of st.standing('left')) f.glow(0.9, 0.7);
      await st.wait(0.5);
    }
    if (b.heals > a.heals) await this.heal();
    if (b.used.includes('patriarch') && !a.used.includes('patriarch')) await this.patriarch(a.foes - b.foes);
    if (b.thunder > a.thunder) {
      const to = st.standing('right'), f = st.standing('left')[0];
      if (f && to.length) await castSpell(st, f, 'thunder', to.slice(0, 4), () => {});
    }
    if (b.round === a.round) { this.onBars(b); st.thin('right', b.foes / b.foesMax); }
    if (b.ward > 0 && !st.shielded) await st.raise('left', b.used.includes('formation') ? 0xffd36b : 0x7fe0c4);
    if (b.round > a.round && b.last) {
      if (b.last.duel) await this.duel(was, now);
      else await this.round(b, a);
      if (st.shielded) st.drop();
    }
    if (b.done && !a.done) {
      st.thin(b.done === 'won' ? 'right' : 'left', 0);
      this.onBars(b);
      await st.wait(0.7);
      await st.banner(b.done === 'won' ? 'Victory' : b.done === 'lost' ? 'Defeated' : 'The gate falls', b.done === 'won');
    }
  }
  private async heal(): Promise<void> {
    const st = this.st;
    play('rise');
    for (const f of st.left) { if (f.down) f.stand(); f.glow(0.5, 0.8); for (let i = 0; i < 5; i++) st.spark(f.cx + st.rnd(-0.3, 0.3) * f.h, f.y, 0, -120, { tint: 0x7fe3a0, life: 1, size: 12 }); }
    await st.wait(0.7);
  }
  private async patriarch(blow: number): Promise<void> {
    const st = this.st, f = st.standing('left')[0], to = st.standing('right');
    if (!f || !to.length) return;
    // The strongest steps aside; the patriarch's own dharma form does the rest.
    play('bell'); st.flash(0xffe2a0, 0.4);
    await castSpell(st, f, 'phantom', to, () => {}, false);
    st.number(st.W * 0.72, st.H * 0.35, `−${Math.round(blow)}`, 0xffe08a);
  }
  private async round(b: Battle, a: Battle): Promise<void> {
    const st = this.st, { tactic, hit, hurt, move } = b.last!, many = b.round - a.round > 1;
    const dealt = Math.round(many ? a.foes - b.foes : hit), taken = Math.round(many ? a.line - b.line : hurt);
    const mine = () => { this.onBars({ line: a.line, foes: b.foes }); st.number(st.W * 0.74, st.H * 0.42, `−${dealt}`, 0xffe08a); };
    const theirs = () => { this.onBars({ line: b.line, foes: b.foes }); if (taken > 0) st.number(st.W * 0.26, st.H * 0.42, `−${taken}`, 0xff8a7a); st.thin('left', b.line / b.lineMax); };
    // A different leader opens every round, with the spells of their own realm.
    const leads = st.standing('left').slice(0, 3), f = leads[(b.round - 1) % Math.max(1, leads.length)], foes = st.standing('right');
    if (f && foes.length) {
      let told = false;
      await this.cast(f, foes.slice(0, f.actor.realm === 'qi' ? 2 : f.actor.realm === 'foundation' ? 4 : 10), (t) => { if (!told) { told = true; mine(); } void t.recoil(0.5); });
      if (!told) mine();
    }
    if (tactic === 'hold') {
      await st.volley('left', f?.actor.glow ?? 0xbfe8ff, () => {});
      st.thin('right', b.foes / b.foesMax);
      if (move === 'champion') { const boss = st.standing('right')[0], to = st.standing('left')[0]; if (boss && to) await st.melee(boss, to, () => { void to.recoil(); }); }
      await st.clash('right', theirs);
    } else {
      await st.clash('left', theirs);
      st.thin('right', b.foes / b.foesMax);
    }
    await st.wait(0.25);
  }
  private async duel(was: GameState, now: GameState): Promise<void> {
    const st = this.st, a = was.battle!, b = now.battle!, id = b.last!.duelist, d = was.disciples.find((x) => x.id === id);
    if (d) {
      this.learn(d);
      const won = b.last!.duel === 'won';
      await st.cast('duel', [actorOf(d)], [this.champion(now, b)]);
      await this.single(st.left[0], st.right[0], won, [`${REALMS[d.realm].label}, layer ${d.layer}`, b.kind === 'tide' ? 'Lord of the horde' : `${REALMS[realmOf(b.champion)].label}`]);
      await st.banner(won ? 'Duel won' : 'Duel lost', won);
      await st.wait(0.5); st.clearBanner();
      await this.muster({ ...was, battle: { ...a, ward: 0 } });
    }
    await st.clash(null, () => { this.onBars(b); st.thin('left', b.line / b.lineMax); st.thin('right', b.foes / b.foesMax); });
  }
  /** One against one: an exchange of blows, then the winner's great move. */
  private async single(f: Figure, c: Figure, won: boolean, titles: [string, string]): Promise<void> {
    const st = this.st, blow = async (x: Figure, y: Figure) => st.melee(x, y, () => { void y.recoil(); });
    await st.versus(f, c, titles);
    await blow(c, f); await blow(f, c);
    if (won) { await this.cast(f, [c], () => { void c.recoil(); }); c.fall(); }
    else {
      await this.cast(f, [c], () => { void c.recoil(0.6); });
      if (c.actor.art === 'wolf') await st.cutIn(c, ''); else await castSpell(st, c, spellFor(c.actor.realm), [f], () => { void f.recoil(); });
      if (c.actor.art === 'wolf') await blow(c, f);
      f.fall();
    }
    await st.wait(0.8);
  }

  // ---- on the road ------------------------------------------------------------------------------
  async skirmish(s: GameState, k: Skirmish): Promise<void> {
    const st = this.st, party = k.members.map((id) => s.disciples.find((d) => d.id === id)).filter((d) => !!d).sort((x, y) => power(s, y) - power(s, x)).slice(0, 4);
    party.forEach((d) => this.learn(d));
    const r = s.rivals.find((x) => x.id === k.rival), best = look(party[0]?.realm ?? 'qi');
    const foes = k.foe === 'beast' ? [wolf(0, true)] : k.foe === 'pack' ? [0, 1, 2, 3].map((i) => wolf(i)) : [0, 1, 2].map((i) => ({ ...raider(i, r?.color ?? '#6b3a3a', best), name: r?.name ?? 'Rival' }));
    await st.cast('party', party.map(actorOf), foes, 'pass');
    if (!party.length) return;
    play('drum'); await st.wait(0.6);
    const total = Math.max(2, party.length);
    for (let i = 0; i < total; i++) {
      const f = st.standing('left')[i % st.standing('left').length], to = st.standing('right');
      if (!f || !to.length) break;
      await this.cast(f, to, (t, share) => { if (share > 0.2) void t.recoil(); });
      if (k.won) st.thin('right', i === total - 1 ? 0 : 1 - (i + 1) / total);
      const x = st.standing('right'), back = x[i % Math.max(1, x.length)], victim = st.standing('left').at(-1 - (i % st.standing('left').length));
      if (back && victim) await st.melee(back, victim, () => { void victim.recoil(); });
    }
    const hurt = st.left.find((f) => f.actor.id === k.hurt);
    if (hurt) { const x = st.standing('right')[0]; if (x && !k.won) await st.melee(x, hurt, () => {}); hurt.fall(); }
    await st.wait(0.4);
    await st.banner(k.won ? 'Victory' : 'Driven back', k.won);
  }
}
