// The patriarch: a cultivator too, and the one who walks ahead. Their stance decides whether the sect is
// taught, governed or left alone; their Dao strengthens everyone; and no disciple can pass Core Formation
// until the patriarch has. Their own tribulation can fail and wound them, but never kills them.
import { DAOS, ITEMS, NEXT_REALM, PATRIARCH, REALMS, STANCES, TREASURE_EFFECT, TRIBULATION, TRIBULATION_PILL, ARRAY_QI } from './data';
import { act, type ActionResult } from './actions';
import { rand, randInt } from './rng';
import { isAvailable, onPost, patriarchReady, power, qiFor, realmIndex, REALM_ORDER } from './rules';
import { addItem, injure, log, pushNews, takeItem } from './state';
import { remember } from './memory';
import { scar } from './graves';
import { pay } from './stones';
import type { DaoId, GameState, Patriarch, Stance } from './types';

/** For saves from before the patriarch cultivated: a little ahead of the strongest disciple. */
export function patriarchFor(s: GameState): Patriarch {
  const best = [...s.disciples].sort((a, b) => realmIndex(b.realm) - realmIndex(a.realm) || b.layer - a.layer)[0];
  const p: Patriarch = { realm: 'foundation', layer: 1, qi: 0, stance: 'govern', dao: null, hurt: 0 };
  if (best && realmIndex(best.realm) >= 1) {
    p.realm = REALM_ORDER[Math.min(2, realmIndex(best.realm))];
    p.layer = Math.min(9, best.layer + 2);
  }
  return p;
}

export function patriarchQi(s: GameState): number {
  const p = s.patriarch;
  if (p.hurt > 0) return 0;
  return PATRIARCH.base * REALMS[p.realm].qiMult * STANCES[p.stance].qi * (1 + ARRAY_QI * s.buildings.array)
    * (1 + TREASURE_EFFECT.spiritVein.qi * Math.min(TREASURE_EFFECT.spiritVein.max, s.items.spiritVein ?? 0));
}

export const patriarchAtPeak = (p: Patriarch) => p.layer === 9 && p.qi >= qiFor(p);

function addQi(s: GameState, qi: number): void {
  const p = s.patriarch;
  const before = patriarchAtPeak(p);
  p.qi += qi;
  while (p.layer < 9 && p.qi >= qiFor(p)) {
    p.qi -= qiFor(p);
    p.layer++;
    log(s, `The patriarch reaches ${REALMS[p.realm].label} ${p.layer}.`, 'good');
  }
  if (p.layer < 9) return;
  p.qi = Math.min(p.qi, qiFor(p));
  if (!before && patriarchAtPeak(p) && NEXT_REALM[p.realm]) {
    pushNews(s, '⚡', `You stand at the peak of ${REALMS[p.realm].label}. The heavens are waiting: open 🧙 Patriarch when you dare.`);
    log(s, `The patriarch stands at the peak of ${REALMS[p.realm].label}.`, 'big');
  }
}

/** Mutates s. Living through something teaches more than sitting: a share of the current layer. */
export function insight(s: GameState, from: keyof typeof PATRIARCH.insight): void {
  addQi(s, PATRIARCH.insight[from] * qiFor(s.patriarch));
}

export function patriarchDay(s: GameState, offline: boolean): void {
  const p = s.patriarch;
  if (p.hurt > 0) {
    if (--p.hurt === 0) log(s, 'Your wounds have closed. The patriarch walks the halls again.', 'good');
    return;
  }
  if (p.stance === 'seclusion' && !pay(s, PATRIARCH.burn[p.realm])) {
    p.stance = 'govern';
    log(s, 'There are no stones left to burn. The patriarch comes out of seclusion.', 'bad');
    if (!offline) pushNews(s, '🚪', 'The treasury is empty and your seclusion is broken.');
  }
  addQi(s, patriarchQi(s));
}

export function setStance(state: GameState, stance: Stance): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    if (p.trib) return 'The lightning is already falling.';
    if (p.hurt > 0) return `You are wounded for ${p.hurt} more days.`;
    if (p.stance === stance) return 'You already do.';
    if (p.stance === 'seclusion') p.back = s.day + PATRIARCH.emerge;
    p.stance = stance;
    log(s, stance === 'seclusion' ? 'The stone door closes. The patriarch enters seclusion, and word of it leaves the valley.' : `The patriarch turns to a new task: ${STANCES[stance].label.toLowerCase()}.`, 'info');
  });
}

/** Choose the Dao the sect follows. Changing it later scatters the qi of the current layer. */
export function chooseDao(state: GameState, dao: DaoId): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    if (p.dao === dao) return 'You already walk it.';
    if (p.dao) p.qi = 0;
    p.dao = dao;
    log(s, `The patriarch proclaims the ${DAOS[dao].label}. The whole sect will follow it.`, 'big');
  });
}

export const refineWait = (s: GameState) => Math.max(0, (s.patriarch.refineAfter ?? 0) - s.day);

/** Burn a heap of stones for a leap in qi. */
export function refineStones(state: GameState): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    if (p.hurt > 0) return 'You are wounded.';
    if (refineWait(s)) return `Your meridians need ${refineWait(s)} more days of rest.`;
    if (patriarchAtPeak(p)) return 'Your qi is full. Only the heavens can take you further.';
    const cost = PATRIARCH.refine.cost[p.realm];
    if (!pay(s, cost)) return `Refining takes ${cost} stones.`;
    p.refineAfter = s.day + PATRIARCH.refine.rest;
    log(s, `The patriarch refines ${cost} spirit stones in one night.`, 'info');
    addQi(s, PATRIARCH.refine.gain * qiFor(p));
  });
}

// ---- The patriarch's own tribulation ----

export function patriarchShield(s: GameState): number {
  const pill = (s.items[TRIBULATION_PILL[s.patriarch.realm]] ?? 0) > 0 ? TRIBULATION.pill : 0;
  return pill + Math.min(0.3, s.buildings.array * TRIBULATION.arrayPerLevel) + (onPost(s, 'formation').length ? TRIBULATION.formationMaster : 0);
}
export const patriarchEndurance = (p: Patriarch) => PATRIARCH.endurance + TRIBULATION.body[p.realm];

/** Plain reckoning before it starts: total lightning expected against what they can take, with nobody stepping in. */
export function patriarchOutlook(s: GameState): { damage: number; endurance: number } {
  const next = NEXT_REALM[s.patriarch.realm];
  if (!next) return { damage: 0, endurance: 1 };
  return { damage: Math.round(TRIBULATION.waves[next] * TRIBULATION.waveDamage[next] * (1 - patriarchShield(s))), endurance: patriarchEndurance(s.patriarch) };
}

export function beginAscension(state: GameState): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    const next = NEXT_REALM[p.realm];
    if (!next) return 'There is no realm above this one that anyone has seen.';
    if (!patriarchAtPeak(p)) return 'Your qi is not full yet.';
    if (p.hurt > 0) return `You are wounded for ${p.hurt} more days.`;
    if (p.trib) return 'The lightning is already falling.';
    if (s.battle || s.tribulation?.live) return 'Not now.';
    const shield = patriarchShield(s);
    takeItem(s, TRIBULATION_PILL[p.realm]);
    const hp = patriarchEndurance(p);
    p.trib = { struck: 0, waves: TRIBULATION.waves[next], hp, maxHp: hp, shield, boost: 0, block: 0, patriarchUsed: false, last: null, done: null };
    log(s, `The sky over the whole valley turns black. The patriarch walks out alone to meet the ${REALMS[next].label} tribulation.`, 'big');
  });
}

export type AscensionAid = 'heal' | 'talisman' | 'stones' | 'elder';

export function aidAscension(state: GameState, aid: AscensionAid): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    const L = p.trib;
    const next = NEXT_REALM[p.realm];
    if (!L || L.done || !next) return 'No tribulation is under way.';
    if (aid === 'heal') {
      if ((L.heals ?? 0) >= TRIBULATION.maxHeals) return `Your body can take no more than ${TRIBULATION.maxHeals} pills.`;
      if (!takeItem(s, 'healPill')) return 'No healing pills left.';
      L.heals = (L.heals ?? 0) + 1;
      L.hp = Math.min(L.maxHp, L.hp + TRIBULATION.healPill);
    } else if (aid === 'talisman') {
      if (L.block >= 0.8) return 'Talismans already cover the next strike.';
      if ((L.tals ?? 0) >= TRIBULATION.maxTalismans) return `The storm burns every talisman after the first ${TRIBULATION.maxTalismans}.`;
      if (!takeItem(s, 'talismanCharge')) return 'No protective talismans left.';
      L.tals = (L.tals ?? 0) + 1;
      L.block = Math.min(0.8, L.block + TRIBULATION.talismanBlock);
    } else if (aid === 'stones') {
      if (L.boost > 0) return 'The array is already blazing for this strike.';
      if (!pay(s, TRIBULATION.stonesCost[next])) return 'Not enough spirit stones.';
      L.boost = TRIBULATION.stonesBoost;
    } else {
      if (L.elder) return 'One of them has already stood with you.';
      const d = standIn(s);
      if (!d) return 'Nobody at Foundation or above is home and unhurt.';
      L.elder = d.id;
      L.block = 1;
      injure(d, randInt(s, 20, 45));
      remember(s, d, '⚡', 'I took a bolt of heaven meant for the patriarch.', 15);
      log(s, `${d.name} throws themselves under the lightning for the patriarch.`, 'big');
    }
  });
}

/** The strongest disciple who would step under the lightning for the patriarch. */
export function standIn(s: GameState) {
  return s.disciples.filter((d) => isAvailable(d) && realmIndex(d.realm) >= 1).sort((a, b) => power(s, b) - power(s, a))[0];
}

export function ascensionStrike(state: GameState): ActionResult {
  return act(state, (s) => {
    const p = s.patriarch;
    const L = p.trib;
    const next = NEXT_REALM[p.realm];
    if (!L || L.done || !next) return 'No tribulation is under way.';
    const dmg = Math.round(TRIBULATION.waveDamage[next] * (0.7 + rand(s) * 0.6) * (1 - Math.min(0.9, L.shield + L.boost)) * (1 - Math.min(1, L.block)));
    L.hp -= dmg;
    L.struck++;
    L.last = { dmg, blocked: L.block > 0 };
    L.boost = 0;
    L.block = 0;
    if (L.hp <= 0) {
      L.done = 'fallen';
      p.qi = Math.floor(p.qi / 2);
      p.hurt = PATRIARCH.failHurt;
      p.stance = 'govern';
      for (const d of s.disciples) d.mood = Math.max(0, d.mood - 12);
      s.renown = Math.floor(s.renown * 0.9);
      scar(s, '⚡', `The heavens refused you at the door of ${REALMS[next].label}`, `Strike ${L.struck} of ${L.waves} broke the patriarch before the eyes of every disciple. Half your qi is gone, a tenth of the sect's renown with it, and for ${p.hurt} days you can neither fight nor teach. Every enemy in the valley knows.`);
      log(s, `The patriarch falls at strike ${L.struck}. ${p.hurt} days of wounds, and the whole valley saw it.`, 'bad');
    } else if (L.struck >= L.waves) {
      L.done = 'ascended';
      p.realm = next;
      p.layer = 1;
      p.qi = 0;
      s.renown += TRIBULATION.renown[next] * 2;
      for (const d of s.disciples) {
        d.mood = Math.min(100, d.mood + 15);
        d.loyalty = Math.min(100, d.loyalty + 8);
      }
      log(s, `THE PATRIARCH REACHES ${REALMS[next].label.toUpperCase()}! Disciples who were lost now see the road ahead. +${TRIBULATION.renown[next] * 2} renown.`, 'big');
      if (realmIndex(next) >= 3 && !(s.items.nascentRecipe ?? 0)) {
        addItem(s, 'nascentRecipe');
        log(s, `You write down what the storm taught you: the ${ITEMS.nascentRecipe.label}.`, 'good');
      }
    }
  });
}

export function closeAscension(state: GameState): ActionResult {
  return act(state, (s) => {
    if (!s.patriarch.trib?.done) return 'The tribulation is not over yet.';
    s.patriarch.trib = undefined;
  });
}

export { patriarchReady };
