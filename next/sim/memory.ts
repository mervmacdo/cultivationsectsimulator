// What disciples remember, and what it makes them feel about each other and the patriarch.
// Memories never fade on their own: `regard` pulls a disciple's loyalty for good, and bonds change
// how they fight together, who they save and how they grieve.
import { BOND, MASTER, MEMORY } from './data';
import { breakBottleneck } from './bottleneck';
import { chance, pick } from './rng';
import { isAvailable, realmIndex } from './rules';
import { log } from './state';
import { bury } from './graves';
import type { Disciple, GameState } from './types';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/** Adds a lasting memory. `regard` is how much more (or less) they think of the patriarch for it. */
export function remember(s: GameState, d: Disciple, icon: string, text: string, regard = 0): void {
  // The same thing happening again renews the memory instead of piling up.
  const all = [...(d.memories ?? []).filter((m) => m.text !== text), { day: s.day, icon, text, regard }];
  // Full: the least important, oldest memory goes.
  while (all.length > MEMORY.max) {
    const least = Math.min(...all.map((m) => Math.abs(m.regard)));
    all.splice(all.findIndex((m) => Math.abs(m.regard) === least), 1);
  }
  d.memories = all;
}

/** What they think of the patriarch, from everything they remember. */
export function regard(d: Disciple): number {
  return clamp((d.memories ?? []).reduce((n, m) => n + m.regard, 0), -MEMORY.regardCap, MEMORY.regardCap);
}

export const bondOf = (a: Disciple, b: Disciple): number => a.bonds?.[b.id] ?? 0;

export type BondKind = 'master' | 'student' | 'friend' | 'rival';
/** What b is to a, or null for nobody special. */
export function bondKind(a: Disciple, b: Disciple): BondKind | null {
  if (a.masterId === b.id) return 'master';
  if (b.masterId === a.id) return 'student';
  const v = bondOf(a, b);
  return v >= BOND.friend ? 'friend' : v <= BOND.rival ? 'rival' : null;
}

/** Moves the bond between two disciples both ways, and says so when they become friends or rivals. */
export function bond(s: GameState, a: Disciple, b: Disciple, by: number): void {
  if (a === b) return;
  const was = bondKind(a, b);
  const v = clamp(bondOf(a, b) + by, -100, 100);
  a.bonds = { ...a.bonds, [b.id]: v };
  b.bonds = { ...b.bonds, [a.id]: v };
  const now = bondKind(a, b);
  if (now === was) return;
  if (now === 'friend') log(s, `${a.name} and ${b.name} have become close friends.`, 'good');
  if (now === 'rival') log(s, `${a.name} and ${b.name} have become bitter rivals.`, 'bad');
}

/** Friends fight better side by side; rivals get in each other's way. */
export function partyBond(members: Disciple[]): number {
  let k = 0;
  members.forEach((a, i) => members.slice(i + 1).forEach((b) => {
    const kind = bondKind(a, b);
    if (kind === 'rival') k -= BOND.party;
    else if (kind) k += BOND.party;
  }));
  return 1 + clamp(k, -BOND.partyCap, BOND.partyCap);
}

export const masterOf = (s: GameState, d: Disciple) => (d.masterId ? s.disciples.find((x) => x.id === d.masterId) : undefined);
export const studentsOf = (s: GameState, d: Disciple) => s.disciples.filter((x) => x.masterId === d.id);

/** Call after someone died and left s.disciples. Those close to them carry it for good. */
export function mourn(s: GameState, dead: Disciple, how: string): void {
  bury(s, dead, how);
  for (const d of s.disciples) {
    const kind = bondKind(d, dead);
    if (kind === 'master') {
      d.masterId = undefined;
      d.mood = Math.max(0, d.mood - 25);
      remember(s, d, '🕯️', `My master ${dead.name} died ${how}.`);
      if (d.bottleneck) breakBottleneck(s, d, `in grief for their master ${dead.name}`);
      else if (chance(s, MASTER.heartDemon)) {
        d.bottleneck = { kind: 'minor', since: s.day };
        log(s, `${d.name} cannot accept the death of their master. A heart demon takes root and their cultivation stops.`, 'bad');
      } else {
        d.driveDays = MASTER.driveDays;
        log(s, `${d.name} swears at ${dead.name}'s grave to live up to their teaching, and trains day and night.`, 'big');
      }
    } else if (kind === 'student') {
      d.mood = Math.max(0, d.mood - 25);
      remember(s, d, '🕯️', `My student ${dead.name} died ${how}. I should have been there.`);
    } else if (kind === 'friend') {
      d.mood = Math.max(0, d.mood - 20);
      remember(s, d, '🕯️', `My friend ${dead.name} died ${how}.`);
    } else if (kind === 'rival') remember(s, d, '🍂', `My rival ${dead.name} died ${how}. We never settled it.`);
    forget(d, dead);
  }
}

/** Call after someone left the sect alive. If you sent them away, their friends hold it against you. */
export function farewell(s: GameState, gone: Disciple, how: string, blame = 0): void {
  for (const d of s.disciples) {
    const kind = bondKind(d, gone);
    if (d.masterId === gone.id) d.masterId = undefined;
    if (kind && kind !== 'rival') {
      d.mood = Math.max(0, d.mood - 12);
      remember(s, d, '🚪', `My ${kind} ${gone.name} ${how}.`, -blame);
    }
    forget(d, gone);
  }
}

function forget(d: Disciple, gone: Disciple): void {
  if (!d.bonds) return;
  const { [gone.id]: _, ...rest } = d.bonds;
  d.bonds = rest;
}

/** Once a month, living side by side brings some together and drives others apart. */
export function bondsMonth(s: GameState): void {
  const home = s.disciples.filter((d) => !d.partyId);
  if (home.length < 2) return;
  for (let i = 0; i < Math.ceil(home.length / 3); i++) {
    const a = pick(s, home);
    const b = pick(s, home.filter((x) => x !== a));
    const clash = ['proud', 'greedy', 'ambitious'] as const;
    let warm = 0.5;
    if (a.traits.includes('kind') || b.traits.includes('kind')) warm += 0.2;
    if (a.talent === b.talent || a.background === b.background) warm += 0.1;
    if (clash.some((t) => a.traits.includes(t)) && clash.some((t) => b.traits.includes(t))) warm -= 0.4;
    bond(s, a, b, chance(s, warm) ? BOND.monthly : -BOND.monthly);
  }
}

/** A master and student who would suit each other, if there are any. */
export function apprenticePair(s: GameState): [Disciple, Disciple] | null {
  const home = s.disciples.filter(isAvailable);
  const pairs: [Disciple, Disciple, number][] = [];
  for (const m of home) {
    if (m.masterId || studentsOf(s, m).length >= MASTER.maxStudents) continue;
    for (const d of home) {
      if (d === m || d.masterId || studentsOf(s, d).length || d.realm !== 'qi' || bondOf(m, d) < 0) continue;
      if (realmIndex(m.realm) === realmIndex(d.realm) && m.layer < d.layer + MASTER.layersAbove) continue;
      pairs.push([m, d, bondOf(m, d) + (m.talent === d.talent ? 25 : 0) + (m.elements.some((e) => d.elements.includes(e)) ? 10 : 0)]);
    }
  }
  pairs.sort((a, b) => b[2] - a[2]);
  return pairs.length ? [pairs[0][0], pairs[0][1]] : null;
}

/** First bonds, for a new sect and for saves from before bonds existed. Uses no dice, so seeds stay the same. */
export function seedBonds(s: GameState): void {
  const ds = s.disciples;
  for (let i = 0; i + 3 < ds.length; i += 4) {
    const [a, b, c, d] = ds.slice(i, i + 4);
    a.bonds = { ...a.bonds, [b.id]: 45 };
    b.bonds = { ...b.bonds, [a.id]: 45 };
    c.bonds = { ...c.bonds, [d.id]: -45 };
    d.bonds = { ...d.bonds, [c.id]: -45 };
    const add = (x: Disciple, icon: string, text: string) => (x.memories = [...(x.memories ?? []), { day: s.day, icon, text, regard: 0 }]);
    add(a, '🍵', `${b.name} and I shared a room, and every secret, when we first came here.`);
    add(b, '🍵', `${a.name} and I shared a room, and every secret, when we first came here.`);
    add(c, '💢', `${d.name} once beat me in front of everyone.`);
    add(d, '💢', `${c.name} still can't forgive me for winning our first bout.`);
  }
}
