// Bottlenecks: sometimes a disciple's cultivation stalls at a layer (minor) or at a realm's peak
// (major). Qi stops flowing until something breaks it: a pill, a heaven-grown fruit, a hard-won
// expedition or battle, the patriarch's guidance, a sudden epiphany, or a journey of enlightenment.
import { BOTTLENECK } from './data';
import { chance } from './rng';
import { log } from './state';
import type { Disciple, GameState } from './types';

/** Rolls once per layer whether they hit a bottleneck here. True if they are now stuck. */
export function rollBottleneck(s: GameState, d: Disciple, kind: 'minor' | 'major'): boolean {
  const key = `${d.realm}${d.layer}`;
  if (d.btChecked === key) return !!d.bottleneck;
  d.btChecked = key;
  const p = BOTTLENECK[kind] * (1 - d.comprehension / (kind === 'minor' ? 20 : 25));
  if (!chance(s, p)) return false;
  d.bottleneck = { kind, since: s.day };
  d.thought = kind === 'major' ? 'My qi will not rise. Something blocks the way to the next realm.' : 'My cultivation has stalled. I need a spark.';
  log(s, `${d.name} hits a ${kind === 'major' ? 'great bottleneck at the peak of their realm' : 'bottleneck'}: their cultivation has stopped. A pill, a hard-won battle or expedition, your guidance or a moment of insight could break it.`, kind === 'major' ? 'big' : 'bad');
  return true;
}

export function breakBottleneck(s: GameState, d: Disciple, how: string): void {
  if (!d.bottleneck) return;
  const major = d.bottleneck.kind === 'major';
  d.bottleneck = null;
  d.mood = Math.min(100, d.mood + 10);
  d.thought = 'The block is gone. Qi flows again!';
  log(s, `${d.name} breaks through their ${major ? 'great ' : ''}bottleneck ${how}.`, major ? 'big' : 'good');
}

/** A chance a stuck disciple breaks free after an experience (expedition, battle). */
export function tryBreak(s: GameState, d: Disciple, odds: { minor: number; major: number }, how: string): void {
  if (d.bottleneck && chance(s, odds[d.bottleneck.kind])) breakBottleneck(s, d, how);
}

/** Daily: a sudden epiphany, likelier for calm, curious and clever minds. */
export function epiphany(s: GameState, d: Disciple): void {
  if (!d.bottleneck) return;
  const mind = (d.traits.includes('calm') || d.traits.includes('curious') ? 1.5 : 1) * (d.comprehension / 5);
  if (chance(s, BOTTLENECK.epiphany[d.bottleneck.kind] * mind)) breakBottleneck(s, d, 'in a sudden flash of insight while meditating');
}

/** Pills that break a bottleneck. */
export function breakerFor(d: Disciple): string[] {
  if (!d.bottleneck) return [];
  return d.bottleneck.kind === 'minor' ? ['clarityPill', 'meridianPill', 'daoFruit'] : ['meridianPill', 'daoFruit'];
}
