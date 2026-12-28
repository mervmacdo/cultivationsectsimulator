// Techniques are cast, not worn. Each cast spends the disciple's own spiritual qi and lasts a
// few days: longer at higher realms, with practice (technique level), with a weapon of the same
// element, and for library techniques, with a root that suits the technique's element.
import { ITEMS, POSTS, PRACTICE_USES, SIG_EFFECTS, SIG_TECH, SKILL_TECH, SPIRIT, TECH_LEVEL } from './data';
import type { TechInfo, TechUse } from './data';
import { affinity, sigValue } from './persona';
import { log } from './state';
import type { Disciple, Element, GameState } from './types';

export function maxSpirit(d: Pick<Disciple, 'realm' | 'layer'>): number {
  return Math.round(SPIRIT.max[d.realm] * (1 + SPIRIT.perLayer * (d.layer - 1)));
}

/** Techniques this disciple knows: 'sig' for their signature, then library skills. */
export function techIds(d: Disciple): string[] {
  return [...(d.signature ? ['sig'] : []), ...d.skills.filter((k) => SKILL_TECH[k])];
}

export function techInfo(d: Disciple, id: string): TechInfo | undefined {
  return id === 'sig' ? (d.signature ? SIG_TECH[d.signature.kind] : undefined) : SKILL_TECH[id];
}

export function techName(d: Disciple, id: string): string {
  return id === 'sig' ? d.signature?.name ?? '' : ITEMS[id]?.label ?? id;
}

function techElement(d: Disciple, id: string): Element | undefined {
  return id === 'sig' ? d.signature?.element : ITEMS[id]?.element;
}

export function techLevel(d: Disciple, id: string): number {
  return d.tech?.[id]?.lvl ?? 1;
}

/** Qi per cast. A stronger signature costs more; practice makes it cheaper. */
export function techCost(d: Disciple, id: string): number {
  const info = techInfo(d, id);
  if (!info) return Infinity;
  const strength = id === 'sig' && d.signature ? sigValue(d, d.signature.kind) / SIG_EFFECTS[d.signature.kind].base : 1;
  return Math.max(1, Math.round(info.cost * strength * (1 - TECH_LEVEL.costPerLevel * (techLevel(d, id) - 1))));
}

/** Days one cast lasts. */
export function techDays(d: Disciple, id: string): number {
  const info = techInfo(d, id);
  if (!info) return 0;
  const el = techElement(d, id);
  let days = info.days * TECH_LEVEL.realmDays[d.realm] * (1 + TECH_LEVEL.durPerLevel * (techLevel(d, id) - 1));
  if (el && d.weapon && ITEMS[d.weapon]?.element === el) days *= TECH_LEVEL.weaponMatch;
  if (id !== 'sig') days *= affinity(d, el);
  return Math.max(1, Math.round(days));
}

export function isActive(d: Disciple, id: string): boolean {
  return (d.tech?.[id]?.left ?? 0) > 0;
}

/** Casts a technique if it isn't active and they have the qi. True if it is active afterwards. */
export function cast(s: GameState, d: Disciple, id: string, quiet = false): boolean {
  if (!techInfo(d, id)) return false;
  if (isActive(d, id)) return true;
  const cost = techCost(d, id);
  if (d.spirit < cost) return false;
  d.spirit -= cost;
  d.tech ??= {};
  const t = (d.tech[id] ??= { lvl: 1, uses: 0, left: 0 });
  t.left = techDays(d, id);
  d.fx?.push(`✨ ${techName(d, id)}`);
  if (practise(d, id, 1) && !quiet) log(s, `${d.name}'s ${techName(d, id)} reaches level ${t.lvl}: it lasts longer and costs less qi.`, 'good');
  return true;
}

/** Mutates d. Counts uses toward the next level. True if a level was gained. */
function practise(d: Disciple, id: string, uses: number): boolean {
  const t = d.tech[id];
  t.uses += uses;
  if (t.lvl >= TECH_LEVEL.max || t.uses < t.lvl * TECH_LEVEL.usesPer) return false;
  t.uses -= t.lvl * TECH_LEVEL.usesPer;
  t.lvl++;
  return true;
}

/** The technique a scroll would teach them: insight goes to their first, practice to their weakest. */
export function scrollFor(d: Disciple, scroll: string): string | undefined {
  const open = techIds(d).filter((id) => techLevel(d, id) < TECH_LEVEL.max);
  return scroll === 'insightScroll' ? open[0] : scroll === 'practiceScroll' ? open.sort((a, b) => techLevel(d, a) - techLevel(d, b))[0] : undefined;
}

/** Mutates d. Reads a scroll and says what came of it. */
export function readScroll(d: Disciple, scroll: string): string {
  const id = scrollFor(d, scroll)!;
  d.tech ??= {};
  const t = (d.tech[id] ??= { lvl: 1, uses: 0, left: 0 });
  const up = scroll === 'insightScroll' ? !!++t.lvl : practise(d, id, PRACTICE_USES);
  d.fx?.push(`📃 ${techName(d, id)}`);
  return up ? `${techName(d, id)} reaches level ${t.lvl}` : `practises the ${techName(d, id)} (${t.uses} of ${t.lvl * TECH_LEVEL.usesPer} uses to level ${t.lvl + 1})`;
}

/** Casts every technique they know that helps in this situation. */
export function readyFor(s: GameState, d: Disciple, use: TechUse, quiet = true): void {
  for (const id of techIds(d)) if (techInfo(d, id)!.use.includes(use)) cast(s, d, id, quiet);
}

/** Each day: active techniques wear off a day, the dantian refills, and everyday techniques are cast. */
export function techDay(s: GameState, d: Disciple, home: boolean): void {
  d.tech ??= {};
  for (const t of Object.values(d.tech)) if (t.left > 0) t.left--;
  const max = maxSpirit(d);
  const rate = SPIRIT.regen * (home && d.post === 'none' ? SPIRIT.seclusion : 1);
  d.spirit = Math.min(max, (d.spirit ?? max) + max * rate);
  if (!home) return;
  // Keep qi back for fights if they know a fighting technique.
  const fighter = techIds(d).some((id) => techInfo(d, id)!.use.some((u) => u === 'fight' || u === 'raid'));
  const reserve = fighter ? max * SPIRIT.reserve : 0;
  for (const id of techIds(d)) {
    const info = techInfo(d, id)!;
    if (isActive(d, id) || d.spirit - techCost(d, id) < reserve) continue;
    if (wanted(s, d, id, info)) cast(s, d, id, true);
  }
}

function wanted(s: GameState, d: Disciple, id: string, info: TechInfo): boolean {
  if (info.use.includes('heal') && d.injuryDays > 0) return true;
  if (d.injuryDays > 0) return false;
  if (info.use.includes('home')) {
    if (id === 'sig' && d.signature?.kind === 'mentor') return s.disciples.some((o) => o !== d && o.learning);
    return true;
  }
  if (info.use.includes('work') && d.post !== 'none') {
    if (info.posts) return info.posts.includes(d.post);
    return POSTS[d.post].suits.includes(d.talent); // the artisan heart works on suited posts
  }
  return false;
}
