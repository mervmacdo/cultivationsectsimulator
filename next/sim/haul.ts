// After the event: what came home is laid out before the patriarch, who decides who gets it. The clock
// waits. Whoever helped to win a thing and sees it go to someone else will remember.
import { ITEMS, SHARE } from './data';
import { bond, remember } from './memory';
import { pay, stonesValue } from './stones';
import { desire } from './spoils';
import { log } from './state';
import type { Disciple, GameState, Haul } from './types';

export const strengthNow = (s: GameState) => ({ day: s.day, stones: stonesValue(s), renown: s.renown, items: { ...s.items } });

/** Mutates s. Lays out what was gained since `before`. */
export function openHaul(s: GameState, before: { stones: number; renown: number; items: Record<string, number> }, h: Pick<Haul, 'title' | 'outcome' | 'good' | 'lines' | 'memberIds' | 'names'>): void {
  const items: Record<string, number> = {};
  for (const [id, n] of Object.entries(s.items)) {
    const more = n - (before.items[id] ?? 0);
    if (more > 0) items[id] = more;
  }
  s.haul = { ...h, items, stones: Math.round(stonesValue(s) - before.stones), renown: Math.round(s.renown - before.renown), given: [], fresh: (s.reveals ?? []).filter((k) => k.startsWith('item:')) };
}

/** Those who went and would gladly have this, keenest first. */
export function wanters(s: GameState, item: string): Disciple[] {
  return s.disciples.filter((d) => s.haul?.memberIds.includes(d.id) && !d.partyId && desire(d, item) > 0 && !['pill', 'material'].includes(ITEMS[item].kind))
    .sort((a, b) => b.contribution - a.contribution);
}

/** Mutates s. Someone was given a thing from the haul: gratitude, and a grudge if another had earned it. */
export function haulGiven(s: GameState, d: Disciple, item: string, others: Disciple[]): void {
  const h = s.haul;
  if (!h?.items[item]) return;
  if (!--h.items[item]) delete h.items[item];
  h.given.push(`${d.name}: ${ITEMS[item].label}`);
  remember(s, d, '🎁', `The patriarch gave me the ${ITEMS[item].label} from ${h.title}.`, 6);
  const passed = others.find((o) => o !== d);
  if (!passed) return;
  passed.mood = Math.max(0, passed.mood - 8);
  remember(s, passed, '💢', `I helped win the ${ITEMS[item].label}, and the patriarch gave it to ${d.name}.`, -4);
  bond(s, passed, d, -10);
  log(s, `${passed.name} says nothing as ${d.name} takes the ${ITEMS[item].label}.`, 'info');
}

export const shareOf = (h: Haul) => Math.round(Math.max(0, h.stones) * SHARE.part);

/** Mutates s. Done: the stones are shared or kept, the new things count as seen, and the clock runs on. */
export function closeHaul(s: GameState, share: boolean): string | null {
  const h = s.haul;
  if (!h) return 'There is nothing to share.';
  const went = s.disciples.filter((d) => h.memberIds.includes(d.id));
  const n = shareOf(h);
  if (share && n && went.length && pay(s, n)) {
    for (const d of went) {
      d.purse += Math.floor(n / went.length);
      d.mood = Math.min(100, d.mood + SHARE.mood);
      d.loyalty = Math.min(100, d.loyalty + SHARE.loyalty);
    }
    log(s, `You share ${n} stones with ${went.map((d) => d.name).join(', ')}. They will follow you anywhere.`, 'good');
  }
  s.reveals = (s.reveals ?? []).filter((k) => !h.fresh?.includes(k));
  s.haul = undefined;
  return null;
}
