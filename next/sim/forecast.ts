// What an order will likely do, in numbers, before the player gives it. Pure: never touches the RNG.
import { BUILDINGS, DEFAULT_HUNT, HUNT, HUNT_GROUNDS, INFIRMARY, ITEMS, POSTS, TITHE } from './data';
import { craftSpeed, idleReason, nextCraft } from './craft';
import { affinity, postSpeed, sigValue } from './persona';
import { dailyQi, elderBoost, healRate, onPost, power, rankOf } from './rules';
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

/** What a crafter would make first on this post, or why nothing. */
function craftForecast(s: GameState, d: Disciple, post: PostId): string {
  const id = nextCraft(s, d, post);
  if (!id) return idleReason(s, d, post);
  const days = r(ITEMS[id].days! / Math.max(0.1, craftSpeed(s, d, post)));
  return `a ${ITEMS[ITEMS[id].makes!].label} in ~${days} day${days === 1 ? '' : 's'}`;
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
      return { short: `≈${r(herbs)} 🌿/mo`, long: `About ${r(herbs)} spirit herbs a month, and now and then a rare spirit grass. Tends the special beds too. Safe.`, qi };
    }
    case 'healer': {
      const now = healRate(s), then = healRate({ ...s, disciples: s.disciples.map((x) => (x.id === d.id ? as : x)) });
      return { short: `heals ×${r(then)}`, long: `The injured recover ${r(then)}× as fast as with no care at all (now ×${r(now)}). When nobody is hurt, gathers about ${r(speed * INFIRMARY.herbs * 30)} spirit herbs a month.`, qi };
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
      const what = craftForecast(s, as, post);
      return { short: what.startsWith('a ') ? `⚗️ ${what.replace(/^a /, '')}` : what, long: `Brews everything below your pill targets in turn. First: ${what}.`, qi };
    }
    case 'smith': {
      const what = craftForecast(s, as, post);
      return { short: what.startsWith('a ') ? `🔨 ${what.replace(/^a /, '')}` : what, long: `Forges everything below your targets in turn. First: ${what}.`, qi };
    }
    case 'talisman': {
      const what = craftForecast(s, as, post);
      return { short: what.startsWith('a ') ? `📜 ${what.replace(/^a /, '')}` : what, long: `Writes everything below your targets in turn. First: ${what}.`, qi };
    }
    case 'scripture': {
      const what = craftForecast(s, as, post);
      const sells = `≈${r(speed * 2 * 30)} 💠/mo`;
      return { short: what.startsWith('a ') ? `📃 ${what.replace(/^a /, '')}` : sells, long: `Manuals learnt twice as fast for everyone. Writes the scrolls below your targets (${what}), and between them sells copies for ${sells.replace(' 💠/mo', '')} stones a month.`, qi };
    }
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
