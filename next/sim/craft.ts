// The workshops: what each alchemist, smith, talisman master and scripture keeper makes next, and why a
// thing is not being made. The game and every screen that explains it use the same answers.
import { STUDY, CRAFT_TIER, FOUNDATION_BREW_GAP, ITEMS, POSTS, BUILDINGS } from './data';
import { postSpeed } from './persona';
import { daoBonus, elderBoost, isAvailable } from './rules';
import { addItem, takeItem } from './state';
import type { BuildingId, Disciple, GameState, PostId } from './types';

type Kind = 'recipe' | 'plan' | 'pattern';
const KIND: Partial<Record<PostId, Kind>> = { alchemist: 'recipe', smith: 'plan', talisman: 'pattern', scripture: 'pattern' };
const HALL: Partial<Record<PostId, BuildingId>> = { alchemist: 'alchemy', smith: 'forge', talisman: 'talismanRoom' };

/** The order that makes things from this recipe, plan or pattern. */
export function crafterPost(recipe: string): PostId {
  const it = ITEMS[recipe];
  return it.kind === 'recipe' ? 'alchemist' : it.kind === 'plan' ? 'smith' : ((it.by ?? 'talisman') as PostId);
}

/** Every recipe, plan or pattern this order works from, known or not. */
export function craftsOf(post: PostId): string[] {
  return Object.keys(ITEMS).filter((id) => ITEMS[id].kind === KIND[post] && crafterPost(id) === post);
}

export function craftTarget(s: GameState, recipe: string): number {
  const t = ITEMS[recipe].kind === 'recipe' ? s.policies.pillTargets : s.policies.forgeTargets;
  return t[ITEMS[recipe].makes!] ?? 0;
}

/** Does the sect want one more of these made? On the patriarch's order, or up to the target. */
function wanted(s: GameState, recipe: string): boolean {
  const mode = s.craftMode?.[recipe];
  return mode ? mode === 'once' : (s.items[ITEMS[recipe].makes!] ?? 0) < craftTarget(s, recipe);
}

/** Days of craft one day of work is worth. */
export function craftSpeed(s: GameState, d: Disciple, post: PostId): number {
  const hall = HALL[post];
  const base = postSpeed({ ...d, post }) * (d.traits.includes('ambitious') ? 1.1 : 1) * (1 + (d.craftSkill ?? 0) / 100) * (1 + daoBonus(s, 'pill'));
  return hall ? base * (1 + 0.25 * (s.buildings[hall] - 1)) * elderBoost(s, hall) : base;
}

export const canMaster = (d: Disciple, recipe: string) => CRAFT_TIER[ITEMS[recipe].tier ?? 1] <= (d.craftSkill ?? 0);

const inStock = (s: GameState, recipe: string) => Object.entries(ITEMS[recipe].inputs ?? {}).every(([m, q]) => (s.items[m] ?? 0) >= q);

/** The unknown recipe or plan this crafter is trying to work out: the simplest whose ingredients are all in store. */
export const studying = (s: GameState, d: Disciple): string | undefined => craftsOf(d.post)
  .filter((id) => !(s.items[id] ?? 0) && ITEMS[id].value <= STUDY.max && canMaster(d, id) && inStock(s, id))
  .sort((a, b) => ITEMS[a].value - ITEMS[b].value)[0];

/** What the sect can't make yet, and what stands in the way of working each one out. */
export function unknownCraft(s: GameState, post: PostId): { id: string; text: string; busy: boolean }[] {
  const crew = s.disciples.filter((d) => d.post === post);
  const best = crew.length ? Math.floor(Math.max(...crew.map((d) => d.craftSkill ?? 0))) : 0;
  return craftsOf(post).filter((id) => !(s.items[id] ?? 0)).sort((a, b) => ITEMS[a].value - ITEMS[b].value).map((id) => {
    const r = ITEMS[id];
    const by = crew.find((d) => isAvailable(d) && studying(s, d) === id);
    const done = Math.floor(((s.study?.[id] ?? 0) / (STUDY.base + r.value * STUDY.perValue)) * 100);
    const need = CRAFT_TIER[r.tier ?? 1];
    const miss = Object.entries(r.inputs ?? {}).filter(([m, q]) => (s.items[m] ?? 0) < q).map(([m, q]) => `${q} ${ITEMS[m].label.toLowerCase()} (have ${s.items[m] ?? 0})`);
    const text = by ? `${by.name} is working it out: ${done}%.`
      : r.value > STUDY.max ? 'Too deep to be worked out. It must be found.'
        : !crew.length ? `Nobody is on the ${POSTS[post].label} order.`
          : best < need ? `Needs craft mastery ${need} to work out. Your best has ${best}.`
            : miss.length ? `To study it, bring ${miss.join(', ')}.` : 'Next to be studied.';
    return { id, text, busy: !!by };
  });
}

/** Why this can't be made right now, whoever tries, or null. */
function blocked(s: GameState, recipe: string): string | null {
  const it = ITEMS[recipe];
  const have = s.items[it.makes!] ?? 0;
  const target = craftTarget(s, recipe);
  const mode = s.craftMode?.[recipe];
  if (mode === 'hold') return s.seen?.includes(`made:${it.makes}`) ? 'made only when you order one' : 'it waits for your order to make the first one';
  if (!mode && !target) return 'the target is 0: raise it to make some';
  if (!mode && have >= target) return `stock is at its target (${have} of ${target})`;
  if (it.makes === 'foundationPill') {
    const wait = FOUNDATION_BREW_GAP - (s.day - (s.foundationBrewed ?? -FOUNDATION_BREW_GAP));
    if (wait > 0) return `its moonflowers ripen in ${wait} days (one brewing per half year)`;
  }
  const miss = Object.entries(it.inputs ?? {}).filter(([m, q]) => (s.items[m] ?? 0) < q).map(([m, q]) => `${ITEMS[m].label} (${s.items[m] ?? 0} of ${q})`);
  return miss.length ? `short of ${miss.join(', ')}` : null;
}

/** What this crafter could work on today. */
function choices(s: GameState, d: Disciple, post: PostId): string[] {
  const brewing = s.disciples.some((o) => o !== d && o.making === 'foundationRecipe'); // one brewing per half year
  const ordered = (id: string) => s.craftMode?.[id] === 'once' && s.disciples.some((o) => o !== d && o.making === id); // one was asked for
  return craftsOf(post).filter((id) => (s.items[id] ?? 0) > 0 && canMaster(d, id) && !ordered(id) && !blocked(s, id) && !(brewing && id === 'foundationRecipe'));
}

/**
 * What to make next. Everything below target gets an equal share of the crafter's time, so a pill that
 * disciples buy up as fast as it is brewed can't keep all the others waiting forever.
 */
export function nextCraft(s: GameState, d: Disciple, post: PostId): string | undefined {
  const all = choices(s, d, post);
  const taken = new Set(s.disciples.filter((o) => o !== d && o.post === post && isAvailable(o)).map((o) => o.making));
  const free = all.filter((id) => !taken.has(id));
  const start = (id: string) => Math.max(d.turns?.next[id] ?? 0, d.turns?.now ?? 0);
  const fill = (id: string) => (s.items[ITEMS[id].makes!] ?? 0) / craftTarget(s, id);
  const asked = (id: string) => Number(s.craftMode?.[id] === 'once'); // the patriarch's own order goes first
  return (free.length ? free : all).sort((a, b) => asked(b) - asked(a) || start(a) - start(b) || fill(a) - fill(b))[0];
}

/** Mutates s. Keeps to the piece in hand until it is done, then takes up the next and its ingredients. */
export function takeUpCraft(s: GameState, d: Disciple): string | undefined {
  if (d.making && crafterPost(d.making) === d.post) return d.making;
  const id = nextCraft(s, d, d.post);
  d.making = id;
  if (id) {
    for (const [m, q] of Object.entries(ITEMS[id].inputs ?? {})) takeItem(s, m, q);
    const now = Math.max(d.turns?.next[id] ?? 0, d.turns?.now ?? 0);
    d.turns = { now, next: { ...d.turns?.next, [id]: now + ITEMS[id].days! } };
  }
  return id;
}

/** Mutates s. Called off half way: the ingredients go back to the stores. */
export function dropCraft(s: GameState, d: Disciple): void {
  if (d.making) for (const [m, q] of Object.entries(ITEMS[d.making].inputs ?? {})) addItem(s, m, q);
  d.making = undefined;
  d.craft = 0;
}

/** Why this crafter has nothing to do, naming the first thing the sect wants. */
export function idleReason(s: GameState, d: Disciple, post: PostId): string {
  const known = craftsOf(post).filter((id) => (s.items[id] ?? 0) > 0);
  if (!known.length) return 'the sect knows nothing for me to make yet';
  const wants = known.filter((id) => wanted(s, id));
  if (!wants.length) return 'stocks are at target: raise a target to make more';
  const id = wants.find((x) => canMaster(d, x)) ?? wants[0];
  const name = ITEMS[ITEMS[id].makes!].label;
  return canMaster(d, id) ? `${name}: ${blocked(s, id)}` : `${name} needs craft mastery ${CRAFT_TIER[ITEMS[id].tier ?? 1]}, mine is ${Math.floor(d.craftSkill ?? 0)}`;
}

/** One line on whether a known recipe is being made, and if not, why. */
export function craftStatus(s: GameState, recipe: string): { text: string; ok: boolean } {
  const post = crafterPost(recipe);
  const it = ITEMS[recipe];
  const maker = s.disciples.find((d) => d.making === recipe && d.post === post && isAvailable(d));
  if (maker) return { text: `${maker.name} is making one now (${Math.min(99, Math.floor((maker.craft / it.days!) * 100))}%).`, ok: true };
  const needs = POSTS[post].needs;
  const why = blocked(s, recipe);
  const full = !wanted(s, recipe);
  if (why && full) return { text: `Not being made: ${why}.`, ok: true };
  if (needs && s.buildings[needs] < 1) return { text: `Not being made: the sect has no ${BUILDINGS[needs].label}.`, ok: false };
  const crew = s.disciples.filter((d) => d.post === post);
  if (!crew.length) return { text: `Not being made: nobody is on the ${POSTS[post].label} order.`, ok: false };
  const here = crew.filter(isAvailable);
  if (!here.length) return { text: `Not being made: ${crew.map((d) => d.name).join(', ')} ${crew.length > 1 ? 'are' : 'is'} away or injured.`, ok: false };
  const able = here.filter((d) => canMaster(d, recipe));
  if (!able.length) return { text: `Not being made: needs craft mastery ${CRAFT_TIER[it.tier ?? 1]}. Your best has ${Math.floor(Math.max(...here.map((d) => d.craftSkill ?? 0)))}, and it grows with every piece made.`, ok: false };
  if (why) return { text: `Not being made: ${why}.`, ok: false };
  const busy = able.find((d) => d.making);
  return { text: busy ? `Waiting its turn: ${busy.name} is on a ${ITEMS[ITEMS[busy.making!].makes!].label} first.` : `Next in line for ${able[0].name}.`, ok: true };
}

/** Workshops standing ready with something wanted, but nobody on the order. */
export function idleWorkshops(s: GameState): { post: PostId; makes: string[] }[] {
  return (Object.keys(KIND) as PostId[]).flatMap((post) => {
    const needs = POSTS[post].needs;
    if ((needs && s.buildings[needs] < 1) || s.disciples.some((d) => d.post === post)) return [];
    const makes = craftsOf(post).filter((id) => (s.items[id] ?? 0) > 0 && wanted(s, id)).map((id) => ITEMS[id].makes!);
    return makes.length ? [{ post, makes }] : [];
  });
}

/** Things made that never pile up because disciples buy them from the Contribution Hall. */
export function boughtUp(s: GameState, item: string): number {
  if (s.policies.hall[item] === undefined || (s.items[item] ?? 0) > 1) return 0;
  return Math.round(s.disciples.reduce((n, d) => n + (d.made?.[item] ?? 0), 0));
}
