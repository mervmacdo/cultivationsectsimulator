// What disciples find is split: the sect takes 60%, the finder keeps 40% and picks which
// treasures are theirs. They use what they keep (equip it, study it, save it for their own
// tribulation) and sell the rest. They also buy from the sect with contribution or their own stones.
import { BOOST_DAYS, GRADE_VALUE, GREEDY_TITHE, INSTITUTE_RATE, ITEMS, SELL_RATE, NEXT_REALM, PURSE_BURN, STONES_PER_POINT, TITHE, TRIBULATION_PILL } from './data';
import { gain, pay } from './stones';
import { chance } from './rng';
import { addItem, log, meet, note, pushNews } from './state';
import { fulfil } from './ai';
import type { Disciple, GameState, Grade } from './types';

function keepRate(d: Disciple): number {
  return 1 - (d.traits.includes('greedy') ? GREEDY_TITHE : TITHE);
}

/** Stones a disciple brings back: the sect gets its share, the rest goes to their purse. Returns what the sect got. */
export function foundStones(s: GameState, finders: Disciple[], grade: Grade, n: number): number {
  if (n <= 0 || !finders.length) return 0;
  const rate = finders.reduce((a, d) => a + keepRate(d), 0) / finders.length;
  const kept = Math.floor(n * rate) + (chance(s, (n * rate) % 1) ? 1 : 0);
  gain(s, grade, n - kept);
  const each = (kept * GRADE_VALUE[grade]) / finders.length;
  for (const d of finders) d.purse += Math.floor(each);
  return n - kept;
}

/** How much a disciple wants a treasure for themselves. 0 means only for selling. */
export function desire(d: Disciple, id: string): number {
  const it = ITEMS[id];
  if (!it) return 0;
  if (it.kind === 'artifact') return (it.power ?? 0) > (d.weapon ? ITEMS[d.weapon].power ?? 0 : 0) ? it.value * 2 : 0;
  if (it.kind === 'skill') return !d.skills.includes(id) && d.skills.length < 3 && d.learning?.item !== id ? it.value * 2 : 0;
  if (it.kind === 'method') return (it.qiMult ?? 0) > (ITEMS[d.method].qiMult ?? 0) && d.learning?.item !== id ? it.value * 2 : 0;
  if (NEXT_REALM[d.realm] && id === TRIBULATION_PILL[d.realm] && !d.bag.includes(id)) return it.value * 2;
  if (['clarityPill', 'meridianPill', 'daoFruit'].includes(id)) return d.bottleneck ? it.value * 2 : it.value * 1.2;
  if (id === 'thunderWardPill') return NEXT_REALM[d.realm] && !d.bag?.includes(id) ? it.value * 1.5 : 0;
  if (id === 'longevityPill') return it.value * 1.5;
  if (id === 'marrowPill') return d.constitution < 10 ? it.value * 2 : 0;
  if (id === 'lotusPill') return d.comprehension < 10 ? it.value * 2 : 0;
  if (id === 'bambooPill') return d.mastery < 50 ? it.value * 2 : 0;
  if (id === 'calmPill') return d.mood < 60 ? it.value * 1.5 : it.value * 1.2;
  if (id === 'ginsengPill') return it.value * 1.5;
  if (['qiPill', 'healPill', 'talismanCharge', 'mushroomPill', 'wolfBloodPill', 'serpentElixir'].includes(id)) return it.value * 1.2;
  return 0;
}

/** Treasures found together: each finder earns their share and picks in turn; the sect gets the rest. */
export function shareTreasures(s: GameState, finders: Disciple[], items: string[]): string[] {
  // Sect treasures always go to the vault.
  for (const id of items.filter((x) => ITEMS[x]?.kind === 'treasure')) {
    addItem(s, id);
    log(s, `A sect treasure! The ${ITEMS[id].label} goes to the vault. ${ITEMS[id].text}`, 'big');
  }
  items = items.filter((x) => ITEMS[x]?.kind !== 'treasure');
  const left = [...items];
  const kept: string[] = [];
  if (!finders.length) return kept;
  for (const d of finders) d.share = (d.share ?? 0) + (keepRate(d) * items.length) / finders.length;
  let picked = true;
  while (left.length && picked) {
    picked = false;
    for (const d of [...finders].sort((a, b) => b.share - a.share)) {
      if (d.share < 1 || !left.length) continue;
      // Their favourite, or failing that the most valuable to sell.
      left.sort((a, b) => desire(d, b) - desire(d, a) || ITEMS[b].value - ITEMS[a].value);
      const id = left.shift()!;
      d.share -= 1;
      receive(s, d, id);
      kept.push(`${d.name.split(' ')[1]}: ${ITEMS[id].label}`);
      picked = true;
    }
  }
  for (const id of left) addItem(s, id);
  return kept;
}

/** Mutates. They take up a new weapon (how: 'buys the % from the Hall'); the old one goes back to the sect armoury for someone else. */
export function arm(s: GameState, d: Disciple, id: string, how: string): void {
  meet(s, `item:${id}`);
  const old = d.weapon;
  if (old) addItem(s, old);
  d.weapon = id;
  const text = `${d.name} ${how.replace('%', ITEMS[id].label)}${old ? ` and returns the ${ITEMS[old].label} to the armoury` : ''}: ${old ? ITEMS[old].power ?? 0 : 0} → ${ITEMS[id].power} weapon power.`;
  log(s, text, 'good');
  note(s, id, text);
  pushNews(s, ITEMS[id].icon, text);
  if (d.ambition?.kind === 'item' && d.ambition.target === id) fulfil(s, d);
}

/** A disciple takes a treasure for themselves and decides what to do with it. */
export function receive(s: GameState, d: Disciple, id: string): void {
  const it = ITEMS[id];
  d.bag ??= [];
  if (desire(d, id) <= 0) {
    // Ingredients go to the sect's institute for stones, so the alchemists and smiths can use them.
    const price = Math.round(it.value * INSTITUTE_RATE);
    if (it.kind === 'material' && pay(s, price)) {
      addItem(s, id);
      d.purse += price;
      return;
    }
    d.purse += Math.round(it.value * SELL_RATE); // sold at the market
    return;
  }
  if (it.kind === 'artifact') {
    arm(s, d, id, 'keeps the % they found');
  } else if (it.kind === 'skill' || it.kind === 'method') {
    meet(s, `item:${id}`);
    if (!d.learning) d.learning = { item: id, days: 20 };
    else d.bag.push(id);
    log(s, `${d.name} keeps the ${it.label} to study.`, 'good');
  } else {
    meet(s, `item:${id}`);
    if (!takePill(d, id)) d.bag.push(id);
  }
}

/** Pills that act the moment they are taken. False if it should be kept for later. */
export function takePill(d: Disciple, id: string): boolean {
  d.boosts ??= {};
  if (id === 'qiPill') d.pillDays += 10;
  else if (id === 'mushroomPill') d.boosts.mushroom = (d.boosts.mushroom ?? 0) + BOOST_DAYS.mushroom;
  else if (id === 'marrowPill') d.constitution = Math.min(10, d.constitution + 1);
  else if (id === 'lotusPill') d.comprehension = Math.min(10, d.comprehension + 1);
  else if (id === 'longevityPill') d.ageDays = Math.max(0, d.ageDays - 3600);
  else if (id === 'calmPill') { d.mood = Math.min(100, d.mood + 30); d.loyalty = Math.min(100, d.loyalty + 3); }
  else if (id === 'bambooPill') d.mastery = Math.min(50, d.mastery + 2);
  else if (id === 'ginsengPill') d.boosts.ginseng = (d.boosts.ginseng ?? 0) + BOOST_DAYS.ginseng;
  else return false;
  return true;
}

/** Uses one of their own items if they have it. */
export function useOwn(d: Disciple, id: string): boolean {
  const i = d.bag?.indexOf(id) ?? -1;
  if (i < 0) return false;
  d.bag.splice(i, 1);
  return true;
}

/** Starts studying a manual from their bag when free. */
export function studyOwn(d: Disciple): void {
  if (d.learning || !d.bag?.length) return;
  const id = d.bag.find((x) => ['skill', 'method'].includes(ITEMS[x].kind) && desire(d, x) > 0);
  if (id && useOwn(d, id)) d.learning = { item: id, days: 20 };
}

/** Pays a price in contribution points, or from their own purse if points run short. */
export function payOwn(s: GameState, d: Disciple, points: number): 'points' | 'stones' | null {
  if (d.contribution >= points) {
    d.contribution -= points;
    return 'points';
  }
  const stones = points * STONES_PER_POINT;
  if (d.purse - stones >= PURSE_BURN[d.realm] * 10) {
    d.purse -= stones;
    gain(s, 'low', stones);
    return 'stones';
  }
  return null;
}
