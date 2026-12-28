// What an order will likely do, in numbers, before the player gives it. Pure: never touches the RNG.
import { BUILDINGS, CRAFT_TIER, DEFAULT_HUNT, HUNT, HUNT_GROUNDS, ITEMS, POSTS, TITHE } from './data';
import { affinity, postSpeed, sigValue } from './persona';
import { dailyQi, elderBoost, onPost, power, rankOf } from './rules';
import type { Disciple, GameState, PostId } from './types';

export interface Forecast {
  /** Short line for the order button. */
  short: string;
  /** Fuller sentence: what changes, and what it risks. */
  long: string;
  /** Cultivation per day on this order. */
  qi: number;
}

const r = (n: number) => (n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);

/** What the next craft would be for a crafter on this post, or why there is none. */
function nextCraft(s: GameState, d: Disciple, kind: 'recipe' | 'plan' | 'pattern', targets: Record<string, number>, post: PostId, speed: number): string {
  const skill = d.craftSkill ?? 0;
  const known = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === kind && (s.items[id] ?? 0) > 0 && (kind !== 'pattern' || ITEMS[id].by === post));
  if (!known.length) return 'knows nothing to make yet';
  const able = known.filter((id) => CRAFT_TIER[ITEMS[id].tier ?? 1] <= skill);
  const wanted = able.filter((id) => (s.items[ITEMS[id].makes!] ?? 0) < (targets[ITEMS[id].makes!] ?? 0));
  if (!wanted.length) return able.length < known.length ? 'stocks full; harder recipes need more mastery' : 'stocks at target: raise a target to make more';
  const ready = wanted.find((id) => Object.entries(ITEMS[id].inputs ?? {}).every(([m, q]) => (s.items[m] ?? 0) >= q));
  if (!ready) {
    const id = wanted[0];
    const miss = Object.entries(ITEMS[id].inputs ?? {}).filter(([m, q]) => (s.items[m] ?? 0) < q).map(([m]) => ITEMS[m].label);
    return `waiting for ${miss.join(', ')}`;
  }
  const it = ITEMS[ready];
  return `a ${ITEMS[it.makes!].label} every ~${Math.max(1, Math.round(it.days! / Math.max(0.1, speed * (1 + skill / 100))))} days`;
}

export function postForecast(s: GameState, d: Disciple, post: PostId): Forecast {
  const f = rawForecast(s, d, post);
  if (post === 'none' || !f.long) return f;
  const sec = dailyQi(s, { ...d, post: 'none' } as Disciple);
  return { ...f, long: `${f.long} Cultivates ${r(f.qi)} qi a day (${r(sec)} in seclusion).` };
}

function rawForecast(s: GameState, d: Disciple, post: PostId): Forecast {
  const as = { ...d, post } as Disciple;
  const qi = dailyQi(s, as);
  const info = POSTS[post];
  if (info.needs && s.buildings[info.needs] < 1) return { short: 'needs building', long: `Needs the ${BUILDINGS[info.needs].label} first. They would sit idle.`, qi };
  const speed = postSpeed(as) * (d.traits.includes('ambitious') ? 1.1 : 1);
  const p = power(s, d);
  switch (post) {
    case 'none':
      return { short: `${r(qi)} qi/day`, long: `Cultivates 25% faster (${r(qi)} qi a day) and works no post.`, qi };
    case 'gardener': {
      const herbs = speed * (1 + 0.5 * (s.buildings.garden - 1)) * (1 + sigValue(d, 'herbWhisper') / 100) * elderBoost(s, 'garden') * 30;
      return { short: `≈${r(herbs)} 🌿/mo`, long: `About ${r(herbs)} spirit herbs a month, and now and then a rare spirit grass. Safe.`, qi };
    }
    case 'hunter': {
      const g = HUNT_GROUNDS[s.policies.huntGround ?? DEFAULT_HUNT] ?? HUNT_GROUNDS[DEFAULT_HUNT];
      const kills = Math.min(1, HUNT.chance * speed * (1 + (affinity(d, g.element) - 1) * 0.5)) * 30;
      const stones = kills * ((HUNT.stones[0] + HUNT.stones[1]) / 2) * (1 + d.layer / 5) * g.reward;
      const risk = Math.min(95, Math.round(100 * (1 - (1 - HUNT.injury * Math.max(1, g.danger / Math.max(1, p / 40))) ** kills)));
      return {
        short: `≈${r(stones * TITHE)} 💠/mo · ${risk}% hurt`,
        long: `About ${r(kills)} kills a month in the ${g.label}: ≈${r(stones * TITHE)} stones to the sect (they keep ≈${r(stones * (1 - TITHE))}), plus ${ITEMS[g.drop].label.toLowerCase()} and demon cores. About a ${risk}% chance of an injury each month.`,
        qi,
      };
    }
    case 'alchemist': {
      const what = nextCraft(s, as, 'recipe', s.policies.pillTargets, post, speed * (1 + 0.25 * (s.buildings.alchemy - 1)) * elderBoost(s, 'alchemy'));
      return { short: what.startsWith('a ') ? `⚗️ ${what.replace(/^a /, '')}` : what, long: `Brews toward your pill targets: ${what}.`, qi };
    }
    case 'smith': {
      const what = nextCraft(s, as, 'plan', s.policies.forgeTargets, post, speed * (1 + 0.25 * (s.buildings.forge - 1)) * elderBoost(s, 'forge'));
      return { short: what.startsWith('a ') ? `🔨 ${what.replace(/^a /, '')}` : what, long: `Forges toward your targets: ${what}.`, qi };
    }
    case 'talisman': {
      const what = nextCraft(s, as, 'pattern', s.policies.forgeTargets, post, speed);
      return { short: what.startsWith('a ') ? `📜 ${what.replace(/^a /, '')}` : what, long: `Writes talismans toward your targets: ${what}.`, qi };
    }
    case 'scripture':
      return { short: `≈${r(speed * 2 * 30)} 💠/mo`, long: `Manuals learnt twice as fast for everyone. Writes Scrolls of Insight if it knows the text, otherwise copies scrolls: ≈${r(speed * 2 * 30)} stones a month.`, qi };
    case 'gate':
      return { short: `+${r(p * 0.7)} defence`, long: `Defends at full strength (+${r(p * 0.7)} defence over staying inside), warns of raids 4 days early, halves poaching and screens one more recruit a month.`, qi };
    case 'guardian':
      return { short: `+${r(p * 1.2)} defence`, long: `Defends at 1.5x power (+${r(p * 1.2)} defence) and can protect a tribulation. Never leaves the sect.`, qi };
    case 'formation':
      return { short: `+5% qi all`, long: `Everyone cultivates 5% faster, tribulations are 10% safer, and defence rises by ${r(p * 0.5)}.`, qi };
    case 'scout':
      return { short: 'realm intel', long: 'Learns the danger and treasure of upcoming secret realms and warns of raids 4 days early.', qi };
    case 'steward':
      return { short: 'errands', long: 'Lets you send shopping errands to the market and bid at auctions.', qi };
    case 'mission': {
      const crew = s.disciples.filter((x) => x.post === 'mission' && x.id !== d.id).length + 1;
      return { short: `${crew} on missions`, long: `Takes jobs from the board with the ${crew - 1} other(s) on this order whenever they are strong enough. Rewards and some risk.`, qi };
    }
    case 'instructor': {
      const juniors = s.disciples.filter((x) => x.id !== d.id && ['outer', 'inner'].includes(rankOf(x))).length;
      return { short: `+25% qi for ${juniors}`, long: `${juniors} outer and inner disciples cultivate 25% faster${onPost(s, 'instructor').length ? ' (already covered by another instructor)' : ''}.`, qi };
    }
  }
  return { short: '', long: '', qi };
}
