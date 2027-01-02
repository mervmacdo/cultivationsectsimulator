// Each disciple's own day: rest, learn, cultivate, work their post, and decide what they want.
// The patriarch sets posts and policies; everything below happens without a click.
import {
  BOON, INFIRMARY, BOOST_DAYS, BOTTLENECK, CRAFT_GAIN, CRAFT_TIER, GRUDGE, NEXT_REALM, SPROUT, STUDY, DROP_CHANCE, HUNT, HUNT_CLASH, HUNT_GROUNDS, HOSTILE, ITEMS, EVERYDAY_PILLS, LEARN_DAYS, POST_CONTRIBUTION, POSTS, PURSE_BURN, REALMS, SCROLL_REST, SMITH_DIG,
} from './data';
import { pushEvent } from './events';
import { chance, pick, randInt } from './rng';
import {
  atPeak, dailyQi, elderBoost, healRate, recoveryDays, lifespanDays, power, nextRealmAllowed, onPost, postSpeed, qiFor, realmIndex,
} from './rules';
import { affinity, learnSpeed, sig } from './persona';
import { gain } from './stones';
import { arm, desire, foundStones, payOwn, shareTreasures, studyOwn, takePill, useOwn } from './spoils';
import { breakBottleneck, breakerFor, epiphany, rollBottleneck } from './bottleneck';
import { isActive, readScroll, readyFor, scrollFor, techDay } from './techniques';
import { addItem, injure, log, meet, note, pushNews, takeItem } from './state';
import { regard } from './memory';
import { craftSpeed, idleReason, studying, takeUpCraft } from './craft';
import { sprout, tendBeds } from './garden';
import { groundFor } from './ranks';
import type { HuntGround } from './data';
import type { Disciple, GameState } from './types';

export function discipleDay(s: GameState, d: Disciple, offline: boolean): void {
  d.ageDays++;
  d.fx = [];
  d.fought = false;
  if (d.pillDays > 0) d.pillDays--;
  if (d.driveDays) d.driveDays--;
  for (const k of Object.keys(d.boosts ?? {})) if (d.boosts![k] > 0) d.boosts![k]--;
  techDay(s, d, !d.partyId);
  if (d.partyId) {
    d.activity = 'away';
    return;
  }
  if (d.injuryDays > 0) {
    d.healing = (d.healing ?? 0) + healRate(s) + (sig(d, 'guard') ? 1 : 0);
    d.injuryDays = Math.max(0, d.injuryDays - Math.floor(d.healing));
    d.healing = d.injuryDays > 0 ? d.healing % 1 : 0;
    d.activity = 'resting';
    d.thought = d.injuryDays > 0 ? `${s.buildings.infirmary > 0 ? 'In the infirmary' : 'Recovering'}: ${recoveryDays(s, d)} more days.` : 'Back on my feet.';
    const wounded = d.injuryDays;
    if (d.injuryDays >= 8 && (useOwn(d, 'serpentElixir') || buyFromHall(s, d, 'serpentElixir', () => true, () => {}))) d.injuryDays = 0;
    if (d.injuryDays >= 4 && useOwn(d, 'healPill')) d.injuryDays = Math.ceil(d.injuryDays / 2);
    const bought = buyFromHall(s, d, 'healPill', () => d.injuryDays >= 4, () => (d.injuryDays = Math.ceil(d.injuryDays / 2)));
    // No points and no stones: the physician takes one from the stores for them.
    if (!bought && d.injuryDays >= 4 && onPost(s, 'healer').length && takeItem(s, 'healPill')) {
      d.injuryDays = Math.ceil(d.injuryDays / 2);
      note(s, 'healPill', `${onPost(s, 'healer')[0].name} gives ${d.name} a Healing Pill from the stores.`);
    }
    if (d.injuryDays < wounded) {
      d.fx.push('🩹 Takes a pill');
      d.thought = d.injuryDays > 0 ? `That pill helped: ${recoveryDays(s, d)} more days.` : 'The pill closed the wound. Back on my feet.';
    }
    d.mood = Math.max(0, d.mood - 0.2);
    return;
  }

  // Lazy disciples skip a day now and then.
  if (d.traits.includes('lazy') && chance(s, 0.2)) {
    d.activity = 'idle';
    d.thought = pick(s, ['Napping under the pines.', 'Watching the koi. Work can wait.', 'Gossiping by the well.']);
    return;
  }

  learn(s, d);
  epiphany(s, d);
  cultivate(s, d);
  if (d.post !== 'none') work(s, d);
  else {
    d.activity = 'cultivating';
    d.thought = d.pillDays > 0 ? 'The pill warms my meridians. Qi flows fast today.' : d.purse > 0 ? 'Burning spirit stones to cultivate in seclusion.' : 'Cultivating in seclusion.';
  }
  decide(s, d, offline);
}

function learn(s: GameState, d: Disciple): void {
  if (!d.learning) return;
  const mentor = Math.max(0, ...s.disciples.filter((o) => o !== d && !o.partyId).map((o) => sig(o, 'mentor')));
  d.learning.days -= (onPost(s, 'scripture').length ? 2 : 1) * learnSpeed(d) * (1 + mentor / 100) * elderBoost(s, 'library');
  if (d.learning.days > 0) return;
  const item = ITEMS[d.learning.item];
  if (item.kind === 'method') d.method = d.learning.item;
  else if (!d.skills.includes(d.learning.item)) d.skills.push(d.learning.item);
  const text = `${d.name} masters the ${item.label}. ${item.text}`;
  log(s, text, 'good');
  note(s, d.learning.item, text);
  pushNews(s, item.icon, text);
  if (d.ambition?.kind === 'method' && d.ambition.target === d.learning.item) fulfil(s, d);
  d.learning = null;
}

function cultivate(s: GameState, d: Disciple): void {
  const before = atPeak(d);
  const qi = dailyQi(s, d);
  if (d.purse >= PURSE_BURN[d.realm]) d.purse -= PURSE_BURN[d.realm];
  if (d.bottleneck) {
    d.qi = Math.min(d.qi, qiFor(d));
    return; // stalled until something breaks it
  }
  d.qi += qi;
  while (d.layer < 9 && d.qi >= qiFor(d)) {
    if (BOTTLENECK.minorAt.includes(d.layer) && rollBottleneck(s, d, 'minor')) {
      d.qi = qiFor(d);
      return;
    }
    d.qi -= qiFor(d);
    d.layer++;
    if (d.layer === 6 && d.realm === 'qi') log(s, `${d.name} reaches Qi Condensation 6 and becomes an inner disciple.`, 'good');
  }
  if (d.layer === 9 && d.qi >= qiFor(d)) {
    d.qi = qiFor(d);
    if (NEXT_REALM[d.realm] && rollBottleneck(s, d, 'major')) return;
    if (!before) log(s, `${d.name} reaches the peak of ${REALMS[d.realm].label}.`, 'good');
  }
}

function work(s: GameState, d: Disciple): void {
  const post = POSTS[d.post];
  if (post.needs && s.buildings[post.needs] < 1) {
    d.activity = 'idle';
    d.thought = `I can't work as ${post.label.toLowerCase()} without a building for it.`;
    return;
  }
  d.activity = 'working';
  d.contribution += POST_CONTRIBUTION;
  const speed = postSpeed(d) * (d.traits.includes('ambitious') ? 1.1 : 1);
  switch (d.post) {
    case 'gate':
      d.thought = 'Watching the mountain road.';
      return;
    case 'guardian':
      d.thought = 'Walking the walls.';
      d.mastery = Math.min(50, d.mastery + 0.1);
      return;
    case 'formation':
      d.thought = 'Tuning the array lines.';
      return;
    case 'instructor':
      d.thought = 'Correcting the juniors\u2019 breathing.';
      return;
    case 'steward':
      d.thought = 'Balancing the sect ledgers.';
      return;
    case 'mission':
      d.thought = s.jobs.length ? 'Waiting for the others to set out on a job.' : 'No jobs on the board. Training until one comes.';
      d.mastery = Math.min(50, d.mastery + 0.05);
      return;
    case 'gardener': {
      d.craft += speed * (1 + 0.5 * (s.buildings.garden - 1)) * (1 + sig(d, 'herbWhisper') / 100) * elderBoost(s, 'garden');
      const herbs = Math.floor(d.craft);
      d.craft -= herbs;
      addItem(s, 'herb', herbs);
      credit(d, 'herb', herbs);
      if (herbs) d.fx!.push(`+${herbs} 🌿`);
      if (chance(s, 0.015 * s.buildings.garden * speed * (sig(d, 'herbWhisper') ? 2 : 1))) {
        addItem(s, 'rareHerb');
        credit(d, 'rareHerb', 1);
        d.fx!.push('+1 🍀');
        log(s, `${d.name} coaxes a rare spirit grass from the garden.`, 'good');
      }
      const ripe = tendBeds(s, d.name, speed * (1 + sig(d, 'herbWhisper') / 100) * elderBoost(s, 'garden'));
      for (const id of ripe) {
        addItem(s, id);
        credit(d, id, 1);
        d.fx!.push(`+1 ${ITEMS[id].icon}`);
      }
      d.thought = ripe.length ? `The ${ITEMS[ripe[0]].label.toLowerCase()} is ripe. A fine harvest.` : 'The spirit herbs are coming along.';
      return;
    }
    case 'healer': {
      const patients = s.disciples.filter((x) => x.injuryDays > 0 && !x.partyId).length;
      if (patients) {
        d.thought = `Changing bandages for ${patients} ${patients > 1 ? 'patients' : 'patient'}.`;
        d.fx!.push('🩹');
        return;
      }
      d.craft += speed * INFIRMARY.herbs;
      const herbs = Math.floor(d.craft);
      d.craft -= herbs;
      addItem(s, 'herb', herbs);
      credit(d, 'herb', herbs);
      if (herbs) d.fx!.push(`+${herbs} 🌿`);
      d.thought = 'Every bed is empty. Time to gather medicinal herbs.';
      return;
    }
    case 'alchemist':
    case 'smith':
    case 'talisman':
      craftToward(s, d);
      return;
    case 'scripture':
      if (craftToward(s, d)) return;
      d.craft += speed;
      if (d.craft >= 15) {
        d.craft -= 15;
        gain(s, 'low', 30);
        credit(d, 'stones', 30);
        d.fx!.push('+30 💠');
        d.thought = 'Sold a copied scroll for 30 stones.';
      } else d.thought = 'Copying the old scriptures.';
      return;
    case 'hunter': {
      const ground = HUNT_GROUNDS[groundFor(s, d)];
      d.thought = `Tracking demon spoor in the ${ground.label}.`;
      const bane = d.signature?.element === ground.element ? sig(d, 'realmBane') / 100 : 0;
      if (!chance(s, HUNT.chance * speed * (1 + (affinity(d, ground.element) - 1) * 0.5) * (1 + bane))) return;
      readyFor(s, d, 'fight');
      if (huntClash(s, d, ground)) return;
      if (chance(s, DROP_CHANCE)) {
        shareTreasures(s, [d], [ground.drop]);
        credit(d, ground.drop, 1);
      }
      const herb = sprout(s, SPROUT.hunt, `${d.name} digs up a % in the ${ground.label} and carries it home alive.`, ground.element);
      if (herb) { credit(d, herb, 1); d.fx!.push(`+1 ${ITEMS[herb].icon}`); }
      const big = realmIndex(d.realm) >= 1;
      const bounty = 1 + sig(d, 'huntBounty') / 100;
      const low = Math.round(randInt(s, HUNT.stones[0], HUNT.stones[1]) * (1 + d.layer / 5) * ground.reward * bounty);
      if ((big || ground.reward >= 4) && chance(s, 0.3 * ground.reward / 2)) foundStones(s, [d], 'mid', 1);
      credit(d, 'stones', foundStones(s, [d], 'low', low));
      d.contribution += 2;
      d.fought = true;
      d.fx!.push(`+${low} 💠`);
      const core = chance(s, Math.min(0.8, HUNT.core * ground.reward * bounty));
      if (core) {
        shareTreasures(s, [d], ['demonCore']);
        credit(d, 'demonCore', 1);
        d.fx!.push('+1 🔮');
      }
      // Deep grounds hide old treasures.
      if (ground.danger >= 3 && chance(s, 0.004 * ground.danger)) shareTreasures(s, [d], [pick(s, ['spiritVein', 'formationDisk'])]);
      // Stronger cultivators shrug off dangerous grounds.
      const risk = ground.danger / Math.max(1, power(s, d) / 40);
      const hurt = chance(s, HUNT.injury * Math.max(1, risk) * (isActive(d, 'goldenBell') ? 0.5 : 1) * (d.traits.includes('timid') ? 0.5 : 1));
      if (hurt) {
        injure(d, 6);
        log(s, `${d.name} slays a demon in the ${ground.label} but is clawed (${low} stones).`, 'bad');
      } else if (core) log(s, `${d.name} brings home a demon core and ${low} stones.`, 'good');
      d.thought = `Slew a demon: ${low} stones${core ? ' and a core' : ''}.`;
      return;
    }
    case 'scout': {
      const next = s.calendar.filter((c) => c.kind === 'realm' && c.intel < 2 && c.announce <= s.day).sort((a, b) => a.opens - b.opens)[0];
      if (next && chance(s, 0.06 * speed)) {
        next.intel++;
        credit(d, 'intel', 1);
        log(s, `${d.name} brings back intel on an upcoming secret realm.`, 'info');
      }
      d.thought = next ? 'Scouting the realm entrance.' : 'Watching the passes.';
      return;
    }
    case 'none':
      return;
  }
}

/** A day at the workshop: finish as many pieces as the day's work allows. False if there is nothing to make. */
function craftToward(s: GameState, d: Disciple): boolean {
  const speed = craftSpeed(s, d, d.post);
  // New ingredients in the stores: experiment and work out a recipe or plan nobody taught them.
  const id = studying(s, d);
  if (id) {
    s.study = { ...s.study, [id]: (s.study?.[id] ?? 0) + speed };
    if (s.study[id] >= STUDY.base + ITEMS[id].value * STUDY.perValue) {
      delete s.study[id];
      addItem(s, id);
      const text = `${d.name} experiments with the ingredients in store and works out how to make the ${ITEMS[ITEMS[id].makes!].label}!`;
      log(s, text, 'big');
      note(s, ITEMS[id].makes!, text);
    }
  }
  const before = d.making;
  let job = takeUpCraft(s, d);
  if (!job) {
    d.thought = `Nothing to make: ${idleReason(s, d, d.post)}.`;
    if (d.post === 'smith' && (s.items.ore ?? 0) < SMITH_DIG.upTo) {
      const n = Math.max(1, Math.round(SMITH_DIG.perDay * speed));
      addItem(s, 'ore', n);
      credit(d, 'ore', n);
      d.craftSkill = Math.min(50, (d.craftSkill ?? 0) + SMITH_DIG.skill);
      d.fx!.push(`+${n} ${ITEMS.ore.icon}`);
      d.thought = 'Digging and smelting ore for the next piece.';
    }
    return false;
  }
  if (job !== before) d.craft = 0;
  d.craft += speed;
  while (job && d.craft >= ITEMS[job].days!) {
    d.craft -= ITEMS[job].days!;
    finishCraft(s, d, job);
    d.making = undefined;
    job = takeUpCraft(s, d);
  }
  if (job) d.thought = `Working on a ${ITEMS[ITEMS[job].makes!].label} (${Math.min(99, Math.floor((d.craft / ITEMS[job].days!) * 100))}%).`;
  else d.thought = `The last piece is done. ${idleReason(s, d, d.post)}.`;
  return true;
}

function finishCraft(s: GameState, d: Disciple, recipe: string): void {
  const r = ITEMS[recipe];
  const skill = d.craftSkill ?? 0;
  if (r.makes === 'foundationPill') s.foundationBrewed = s.day;
  const before = Math.floor(skill / 5);
  d.craftSkill = Math.min(50, skill + CRAFT_GAIN * (r.tier ?? 1));
  if (Math.floor(d.craftSkill / 5) > before && Object.values(CRAFT_TIER).includes(Math.floor(d.craftSkill / 5) * 5)) {
    log(s, `${d.name}'s craft reaches mastery ${Math.floor(d.craftSkill)}: harder recipes are now within reach.`, 'good');
  }
  const n = chance(s, sig(d, 'doubleCraft') / 100) ? 2 : 1;
  const once = s.craftMode?.[recipe] === 'once';
  if (once) s.seen = [...(s.seen ?? []), `item:${r.makes}`]; // shown as the first one made instead
  addItem(s, r.makes!, n);
  credit(d, r.makes!, n);
  s.craftedTotal = (s.craftedTotal ?? 0) + n;
  d.fx!.push(`+${n} ${ITEMS[r.makes!].icon}`);
  const verb = r.kind === 'recipe' ? 'brews' : r.kind === 'plan' ? 'forges' : 'writes';
  const it = ITEMS[r.makes!];
  const text = `${d.name} ${verb} ${n > 1 ? 'two' : /^[AEIOU]/.test(it.label) ? 'an' : 'a'} ${it.label}${n > 1 ? 's' : ''}.`;
  log(s, text, it.value >= 300 ? 'good' : 'info');
  note(s, r.makes!, text);
  // Made on the patriarch's order: no more until they say so, and the first is shown to them.
  if (once) {
    s.craftMode = { ...s.craftMode, [recipe]: 'hold' };
    if (s.seen?.includes(`made:${r.makes}`)) pushNews(s, it.icon, `${text} It waits in the Storehouse, as you ordered.`);
    meet(s, `made:${r.makes}`);
  }
}

function buyFromHall(s: GameState, d: Disciple, item: string, want: () => boolean, apply: () => void): boolean {
  const price = s.policies.hall[item];
  // The sect keeps its last tribulation pill for the sect's own tribulations.
  // Everyday pills are sold only down to half their target, or the stores would never show any.
  const reserve = ['foundationPill', 'corePill', 'nascentPill', 'thunderWardPill'].includes(item) ? 1 : EVERYDAY_PILLS.includes(item) ? Math.floor((s.policies.pillTargets[item] ?? 0) / 2) : 0;
  // Nothing new goes on sale until the patriarch has seen it.
  if (s.reveals?.includes(`item:${item}`) || s.reveals?.includes(`made:${item}`)) return false;
  if (price === undefined || !want() || (s.items[item] ?? 0) <= reserve || !payOwn(s, d, price)) return false;
  takeItem(s, item);
  if (ITEMS[item].kind === 'pill') note(s, item, `${d.name} buys a ${ITEMS[item].label} from the Hall and takes it.`);
  apply();
  return true;
}

/** Tallies what their current order has produced, so the player can see it pay off. */
function credit(d: Disciple, key: string, n: number): void {
  if (!n) return;
  d.made ??= {};
  d.made[key] = (d.made[key] ?? 0) + n;
}

function useOwnPill(d: Disciple, id: string): boolean {
  return useOwn(d, id) && takePill(d, id);
}

/** Wants and requests: the part that makes them feel alive. */
function decide(s: GameState, d: Disciple, offline: boolean): void {
  // Stuck: try their own pills, then the hall; or ask to wander in search of enlightenment.
  if (d.bottleneck) {
    for (const id of breakerFor(d)) {
      if (useOwn(d, id) || buyFromHall(s, d, id, () => true, () => {})) {
        breakBottleneck(s, d, `with a ${ITEMS[id].label}`);
        break;
      }
    }
    if (d.bottleneck && !s.events.some((e) => e.kind === 'wander' && e.a === d.id) && chance(s, BOTTLENECK.wander)) {
      pushEvent(s, { kind: 'wander', a: d.id }, offline);
    }
  }
  if (atPeak(d) && !d.bottleneck && !d.bag?.includes('thunderWardPill')) {
    buyFromHall(s, d, 'thunderWardPill', () => true, () => d.bag.push('thunderWardPill'));
  }
  buyFromHall(s, d, 'longevityPill', () => d.ageDays > lifespanDays(d) * 0.6, () => (d.ageDays = Math.max(0, d.ageDays - 3600)));
  // Ready for the next realm?
  if (atPeak(d) && !d.bottleneck) {
    const next = nextRealmAllowed(s, d);
    if (!next) {
      const beyond = realmIndex(d.realm) >= 2;
      d.thought = beyond ? 'No manual speaks of what lies beyond Core. I can only follow the patriarch.' : 'My method can take me no further. I need a better one.';
      if (!beyond && !d.ambition) d.ambition = { kind: 'method', target: 'azureCloud', progress: 0, goal: 1 };
    } else d.thought = "I stand at the peak. I await the patriarch's word to face the heavens.";
  }

  // Contribution Hall: pills, then a weapon.
  // A wood-element pill lasts longer for a wood root and fades fast for an earth root.
  const b = (d.boosts ??= {});
  if (!(b.mushroom > 0) && d.pillDays === 0) {
    if (!useOwnPill(d, 'mushroomPill')) buyFromHall(s, d, 'mushroomPill', () => true, () => takePill(d, 'mushroomPill'));
  }
  buyFromHall(s, d, 'qiPill', () => d.pillDays === 0 && !(b.mushroom > 0), () => (d.pillDays += Math.round(10 * affinity(d, ITEMS.qiPill.element))));
  if (['hunter', 'mission', 'guardian', 'gate'].includes(d.post) && !(b.wolfBlood > 0)) {
    if (useOwn(d, 'wolfBloodPill') || buyFromHall(s, d, 'wolfBloodPill', () => true, () => {})) b.wolfBlood = BOOST_DAYS.wolfBlood;
  }
  buyFromHall(s, d, 'marrowPill', () => d.constitution < 10, () => takePill(d, 'marrowPill'));
  buyFromHall(s, d, 'bambooPill', () => d.mastery < 48, () => takePill(d, 'bambooPill'));
  buyFromHall(s, d, 'ginsengPill', () => !(b.ginseng > 0) && !d.bottleneck && !atPeak(d), () => takePill(d, 'ginsengPill'));
  buyFromHall(s, d, 'calmPill', () => d.mood < 50, () => takePill(d, 'calmPill'));
  buyFromHall(s, d, 'lotusPill', () => d.comprehension < 10, () => takePill(d, 'lotusPill'));
  for (const scroll of ['insightScroll', 'practiceScroll']) {
    buyFromHall(s, d, scroll, () => !!scrollFor(d, scroll) && s.day >= (d.readAgain ?? 0), () => {
      d.readAgain = s.day + SCROLL_REST; // time to digest it, and others get a turn
      const text = `${d.name} studies a ${ITEMS[scroll].label}: ${readScroll(d, scroll)}.`;
      log(s, text, 'good');
      note(s, scroll, text);
    });
  }
  for (const w of ['boneSaber', 'demonBlade', 'starSword', 'jadeSword', 'fangSword', 'ironSword']) {
    const better = (ITEMS[w].power ?? 0) > (d.weapon ? ITEMS[d.weapon].power ?? 0 : 0);
    if (buyFromHall(s, d, w, () => better, () => arm(s, d, w, 'buys the % from the Hall'))) break;
  }

  // Their own manuals first, then the library.
  studyOwn(d);
  if (!d.learning && s.buildings.library > 0) {
    const methods = Object.keys(ITEMS).filter(
      (id) => ITEMS[id].kind === 'method' && (s.items[id] ?? 0) > 0 && (ITEMS[id].qiMult ?? 0) > (ITEMS[d.method].qiMult ?? 0),
    );
    const skills = Object.keys(ITEMS).filter((id) => ITEMS[id].kind === 'skill' && (s.items[id] ?? 0) > 0 && !d.skills.includes(id));
    const pickIt = methods[0] ?? (d.skills.length < 3 ? skills[0] : undefined);
    if (pickIt && payOwn(s, d, s.policies.libraryFee)) {
      d.learning = { item: pickIt, days: LEARN_DAYS };
      d.thought = `Studying the ${ITEMS[pickIt].label}.`;
      note(s, pickIt, `${d.name} takes the ${ITEMS[pickIt].label} from the library to study.`);
    }
  }

  // Enough contribution saved up: ask the patriarch for a boon.
  if (d.contribution >= BOON.cost && !s.events.some((e) => e.kind === 'boon' && e.a === d.id) && chance(s, BOON.chance)) {
    const wants = Object.keys(s.items).filter((id) => (s.items[id] ?? 0) > 0 && ['artifact', 'skill', 'method', 'pill'].includes(ITEMS[id]?.kind) && desire(d, id) > ITEMS[id].value * 1.5);
    wants.sort((a, b) => desire(d, b) - desire(d, a));
    d.thought = 'I have served well. Perhaps the patriarch will grant me a boon.';
    pushEvent(s, { kind: 'boon', a: d.id, ref: wants[0] ?? 'guidance' }, offline);
  }

  // New ambitions.
  if (!d.ambition && chance(s, d.traits.includes('ambitious') ? 1 / 25 : 1 / 60)) {
    const opts: Disciple['ambition'][] = [{ kind: 'glory', progress: 0, goal: 2 }];
    if (!d.weapon || (ITEMS[d.weapon].power ?? 0) < 40) opts.push({ kind: 'item', target: 'jadeSword', progress: 0, goal: 1 });
    if (NEXT_REALM[d.realm]) opts.push({ kind: 'realm', progress: 0, goal: 1 });
    if (d.method === 'basicBreath') opts.push({ kind: 'method', target: 'azureCloud', progress: 0, goal: 1 });
    d.ambition = pick(s, opts);
    log(s, `${d.name} resolves to ${ambitionText(d)}.`, 'info');
  }

  // Mood drifts toward calm; loyalty slowly follows mood.
  d.mood += (55 - d.mood) * 0.01;
  if (d.traits.includes('calm')) d.mood = Math.max(40, d.mood);
  // What they remember of the patriarch pulls their loyalty for good.
  const target = Math.max(0, Math.min(100, (d.traits.includes('loyal') ? Math.max(70, d.mood) : d.mood) + regard(d)));
  d.loyalty += (target - d.loyalty) * 0.01;
}

export function ambitionText(d: Disciple): string {
  const a = d.ambition;
  if (!a) return '';
  switch (a.kind) {
    case 'item':
      return `own a ${ITEMS[a.target!].label}`;
    case 'method':
      return `learn the ${ITEMS[a.target!].label}`;
    case 'realm':
      return `break through to the next realm`;
    case 'glory':
      return `come home from ${a.goal} successful missions`;
  }
}

export function fulfil(s: GameState, d: Disciple): void {
  if (!d.ambition) return;
  log(s, `${d.name} fulfils their ambition to ${ambitionText(d)}.`, 'good');
  d.ambition = null;
  d.mood = Math.min(100, d.mood + 20);
  d.loyalty = Math.min(100, d.loyalty + 10);
}

export function progressAmbition(s: GameState, d: Disciple, kind: 'glory' | 'realm'): void {
  if (d.ambition?.kind !== kind) return;
  d.ambition.progress++;
  if (d.ambition.progress >= d.ambition.goal) fulfil(s, d);
}

/** Hunters from a neighbouring sect at the same ground: a scuffle with the hostile, a shared kill with friends. */
function huntClash(s: GameState, d: Disciple, ground: HuntGround): boolean {
  const there = s.rivals.filter((r) => ground.rivals.includes(r.id));
  if (!there.length || !chance(s, HUNT_CLASH)) return false;
  const r = pick(s, there);
  d.fought = true;
  if (r.relation <= HOSTILE) {
    if (chance(s, Math.min(0.8, power(s, d) / (r.strength * 0.6)))) {
      s.renown += 3;
      d.fx!.push('+3 📜');
      r.grudge = Math.min(100, (r.grudge ?? 0) + GRUDGE.huntClash);
      log(s, `${d.name} drives off ${r.name} hunters in the ${ground.label}. +3 renown.`, 'good');
    } else {
      injure(d, 10);
      log(s, `${r.name} hunters ambush ${d.name} in the ${ground.label}.`, 'bad');
    }
  } else {
    r.relation = Math.min(100, r.relation + 2);
    gain(s, 'low', 10);
    d.fx!.push('+10 💠');
    log(s, `${d.name} shares a kill with ${r.name} hunters in the ${ground.label}. Relations warm.`, 'info');
  }
  return true;
}
