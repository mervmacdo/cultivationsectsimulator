// When the sect falls (sacked by raiders or a beast tide, bankrupt, or emptied of disciples) the
// game does not end. The survivors rebuild from the ashes on the same save.
import { EVENT_DAYS, FALL, ITEMS, TRUCE_DAYS } from './data';
import { pick } from './rng';
import { scar } from './graves';
import { log, makeDisciple, newId } from './state';
import type { Disciple, GameState } from './types';

export type FallCause = 'raid' | 'tide' | 'bankrupt' | 'empty';

const CAUSE_TEXT: Record<FallCause, string> = {
  raid: 'Raiders sack the sect',
  tide: 'The beast tide sweeps over the sect',
  bankrupt: 'The sect is bankrupt and its creditors strip it bare',
  empty: 'The last disciple is gone and the halls stand empty',
};

/** Mutates s. Everything is cut down, but the sect, its knowledge and its survivors remain. */
export function fallSect(s: GameState, cause: FallCause, by?: string, battle?: { escaped: Disciple[]; lost: Disciple[] }): void {
  s.falls = (s.falls ?? 0) + 1;
  // A fallen sect loses a rank and any trial under way.
  s.sectRank = Math.max(0, (s.sectRank ?? 0) - 1);
  s.trial = undefined;
  const lostLevels: string[] = [];
  for (const b of Object.keys(s.buildings) as (keyof GameState['buildings'])[]) {
    const keep = Math.max(b === 'hall' ? 1 : 0, Math.floor(s.buildings[b] * FALL.keepBuildings));
    if (keep < s.buildings[b]) lostLevels.push(b);
    if (keep < 1 && s.buildings[b] > 0) s.lost = [...(s.lost ?? []), b];
    s.buildings[b] = keep;
  }
  s.construction = null;
  s.war = undefined;
  s.loan = undefined;
  s.stones = { low: FALL.stones, mid: 0, high: 0 };
  // Knowledge lives on in the survivors; stores and artifacts are plundered; one treasure is lost.
  for (const [id, n] of Object.entries(s.items)) {
    const k = ITEMS[id]?.kind;
    if (!n || k === 'method' || k === 'skill' || k === 'recipe' || k === 'plan' || k === 'treasure') continue;
    s.items[id] = Math.floor(n * FALL.keepStores);
  }
  const treasures = Object.keys(s.items).filter((id) => ITEMS[id]?.kind === 'treasure' && (s.items[id] ?? 0) > 0);
  const lostTreasure = treasures.length ? pick(s, treasures) : null;
  if (lostTreasure) s.items[lostTreasure]--;
  s.renown = Math.floor(s.renown * FALL.keepRenown);
  s.debt = 0;
  s.warAfter = s.day + TRUCE_DAYS * 2;
  s.truceUntil = s.day + TRUCE_DAYS;
  s.tribulation = null;
  s.events = s.events.filter((e) => e.kind !== 'raid');
  for (const r of s.rivals) {
    if (r.id === by) r.strength *= 1.15;
    r.relation = r.nature ?? r.relation;
  }
  // After a lost battle those who escaped rebuild. Otherwise the faithless scatter and the rest stay.
  const left = battle ? [] : s.disciples.filter((d) => !d.partyId && d.loyalty < FALL.leaveBelow);
  s.disciples = s.disciples.filter((d) => !left.includes(d));
  for (const d of s.disciples) {
    d.mood = Math.max(0, d.mood - 20);
    d.post = 'none';
  }
  // Word spreads that the sect is rebuilding: a few hopefuls come anyway.
  const fresh = s.disciples.length ? 0 : FALL.freshDisciples;
  for (let i = 0; i < fresh; i++) s.disciples.push(makeDisciple(s));
  s.candidates = Array.from({ length: FALL.candidates }, () => makeDisciple(s));

  const parts = [
    `${CAUSE_TEXT[cause]}.`,
    `Buildings are cut down to half, stores are plundered, renown halves${lostTreasure ? `, and the ${ITEMS[lostTreasure].label} is lost` : ''}.`,
    left.length ? `${left.map((d) => d.name).join(', ')} abandon the sect.` : '',
    battle?.lost.length ? `${battle.lost.map((d) => d.name).join(', ')} fell holding the gate.` : '',
    battle?.escaped.length ? `${battle.escaped.map((d) => d.name).join(', ')} escaped with you to rebuild.` : s.disciples.length - fresh > 0 ? `${s.disciples.length - fresh} disciples stay to rebuild.` : `${fresh} young cultivators answer your call to rebuild.`,
    'Your methods, recipes and plans survive with you.',
  ].filter(Boolean);
  log(s, `THE SECT HAS FALLEN. ${parts.join(' ')}`, 'big');
  scar(s, '🔥', `${s.sectName} fell`, parts.join(' '), false);
  s.events.push({ id: newId(s, 'v'), kind: 'fallen', day: s.day, expires: s.day + EVENT_DAYS, ref: cause, b: parts.join(' ') });
}
