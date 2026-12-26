// Major breakthroughs: the heavens test the disciple with waves of lightning. The sect's
// preparation (pill, protector, array, formation master, talismans) weakens each wave.
import { ITEMS, NEXT_REALM, PERMADEATH, SIGNATURE, TRIBULATION, TRIBULATION_PILL } from './data';
import { affinity } from './persona';
import { rand } from './rng';
import { isAvailable, onPost, realmIndex } from './rules';
import { injure, log, takeItem } from './state';
import { progressAmbition } from './ai';
import type { Disciple, GameState, Tribulation } from './types';

export function tribulationShield(s: GameState, t: Tribulation): number {
  const d = s.disciples.find((x) => x.id === t.discipleId);
  if (!d) return 0;
  let shield = 0;
  const pill = TRIBULATION_PILL[d.realm];
  if (t.usePill && (s.items[pill] ?? 0) > 0) shield += TRIBULATION.pill * affinity(d, ITEMS[pill].element);
  const prot = t.protectorId ? s.disciples.find((x) => x.id === t.protectorId) : undefined;
  if (prot && isAvailable(prot) && realmIndex(prot.realm) >= 1) shield += TRIBULATION.protector;
  shield += Math.min(0.3, s.buildings.array * TRIBULATION.arrayPerLevel);
  if (onPost(s, 'formation').length) shield += TRIBULATION.formationMaster;
  shield += Math.min(4, t.talismans, s.items.talismanCharge ?? 0) * TRIBULATION.talisman;
  return Math.min(0.85, shield);
}

export function endurance(d: Disciple): number {
  return 60 + d.constitution * 6 + (d.skills.includes('goldenBell') ? 25 : 0) + (d.traits.includes('brave') ? 5 : 0)
    + (d.traits.includes('calm') ? 15 : 0) + (d.signature?.kind === 'guard' ? SIGNATURE.guardEndurance : 0);
}

/** Rough odds for the preparation screen: the share of 400 simulated tribulations survived. */
export function survivalOdds(s: GameState, t: Tribulation): number {
  const d = s.disciples.find((x) => x.id === t.discipleId);
  const next = d ? NEXT_REALM[d.realm] : null;
  if (!d || !next) return 0;
  const shield = tribulationShield(s, t);
  const waves = TRIBULATION.waves[next];
  const dmg = TRIBULATION.waveDamage[next];
  const hp = endurance(d);
  let ok = 0;
  // Deterministic sweep instead of RNG, so the UI doesn't touch the game's seed.
  const N = 400;
  for (let i = 0; i < N; i++) {
    let h = hp;
    for (let w = 0; w < waves; w++) h -= dmg * (0.7 + (((i * 7919 + w * 104729) % 1000) / 1000) * 0.6) * (1 - shield);
    if (h > 0) ok++;
  }
  return ok / N;
}

/** Mutates s. Called on the tribulation's day. */
export function resolveTribulation(s: GameState, offline: boolean): void {
  const t = s.tribulation!;
  s.tribulation = null;
  const d = s.disciples.find((x) => x.id === t.discipleId);
  if (!d) return;
  const next = NEXT_REALM[d.realm];
  if (!next) return;
  const shield = tribulationShield(s, t);
  if (t.usePill) takeItem(s, TRIBULATION_PILL[d.realm]);
  takeItem(s, 'talismanCharge', Math.min(4, t.talismans, s.items.talismanCharge ?? 0));
  const waves = TRIBULATION.waves[next];
  let hp = endurance(d);
  log(s, `Storm clouds gather over the sect. ${d.name}'s tribulation begins: ${waves} waves of heavenly lightning.`, 'big');
  for (let w = 1; w <= waves; w++) {
    const dmg = Math.round(TRIBULATION.waveDamage[next] * (0.7 + rand(s) * 0.6) * (1 - shield));
    hp -= dmg;
    if (hp <= 0) {
      log(s, `Wave ${w} strikes for ${dmg}. ${d.name} falls.`, 'bad');
      break;
    }
    log(s, `Wave ${w} strikes for ${dmg}. ${d.name} endures.`, 'info');
  }
  if (hp > 0) {
    d.realm = next;
    d.layer = 1;
    d.qi = 0;
    d.mood = Math.min(100, d.mood + 25);
    d.loyalty = Math.min(100, d.loyalty + 10);
    s.renown += TRIBULATION.renown[next];
    progressAmbition(s, d, 'realm');
    log(s, `${d.name} survives the tribulation and reaches ${next === 'foundation' ? 'Foundation Establishment' : 'Core Formation'}! The whole valley saw the lightning. +${TRIBULATION.renown[next]} renown.`, 'big');
    return;
  }
  d.qi = Math.floor(d.qi / 2);
  if (hp < -40 && PERMADEATH && !offline) {
    s.disciples = s.disciples.filter((x) => x !== d);
    log(s, `${d.name} is reduced to ash by the heavens. The sect mourns.`, 'bad');
    for (const o of s.disciples) o.mood = Math.max(0, o.mood - 10);
    return;
  }
  injure(d, 60);
  d.mood = Math.max(0, d.mood - 20);
  log(s, `${d.name} survives, badly burned, and loses half their qi. They can try again when healed.`, 'bad');
}
