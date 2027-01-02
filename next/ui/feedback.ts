// Turns "state before" and "state after" a player action into a plain result: what changed, in numbers,
// and who it is about. Shown in a card at the bottom of the screen wherever the player has scrolled.
import { DAOS, STANCES, daoBonus, qiFor, realmLabel, BUILDINGS, HALL_ELDER, dailyQi, ITEMS, POSTS, RANK_LABEL, REALMS, craftStatus, defence, power, rankOf, recoveryDays, stonesValue, trialFor, trialOdds, type GameState } from '../sim';

export interface Result {
  id: number;
  ok: boolean;
  title: string;
  lines: string[];
  /** Disciple the result is about, for the Watch button. */
  who?: string;
}

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
const label = (id: string) => ITEMS[id]?.label ?? id;

export function describe(a: GameState, b: GameState): Omit<Result, 'id' | 'ok'> {
  if (a.battle?.done === 'fallen' && !b.battle) return { title: '🔥 You escape to rebuild', lines: [`${b.disciples.length} disciple${b.disciples.length === 1 ? '' : 's'} left to rebuild the sect. No one will attack the ruins for a while.`] };
  const lines: string[] = [];
  let title = '';
  // The patriarch.
  const p = a.patriarch, q = b.patriarch;
  if (p.stance !== q.stance) {
    title = `${STANCES[q.stance].icon} ${STANCES[q.stance].label}`;
    lines.push(STANCES[q.stance].text);
    if (q.back && q.back > b.day) lines.push(`The stone door opens in ${q.back - b.day} days.`);
  }
  if (p.dao !== q.dao && q.dao) {
    title = `${DAOS[q.dao].icon} ${DAOS[q.dao].label}`;
    lines.push(DAOS[q.dao].text(Math.round(daoBonus(b, q.dao) * 100)), 'It deepens with every realm you climb.');
  }
  if (p.realm !== q.realm || p.layer !== q.layer) lines.push(`You: ${realmLabel(p)} → ${realmLabel(q)}.`);
  else if (q.qi > p.qi) lines.push(`Your qi ${Math.round((p.qi / qiFor(p)) * 100)}% → ${Math.round((q.qi / qiFor(q)) * 100)}% of the layer.`);
  if (q.refineAfter !== p.refineAfter) title ||= '🔥 Stones refined into qi';
  if (b.war && !a.war) { title ||= '⚔️ War'; lines.push(`The first assault comes in ${b.war.next - b.day} days. Man the walls, or raid their camp first (🗺️ Map, then Rivals).`); }
  if (a.war && !b.war && !a.battle) title ||= '🏳️ Peace';
  if (a.war && b.war && a.war.army !== b.war.army) { title ||= '🔥 Their camp burns'; lines.push(`Their army ${a.war.army} → ${b.war.army}.`); }
  else if (a.war && b.war && a.war.raided !== b.war.raided) title ||= '🩸 The night raid fails';
  if ((a.reckonings?.length ?? 0) > (b.reckonings?.length ?? 0)) title ||= '🕯️ It is done';
  if (a.incense !== b.incense) { title ||= '🕯️ Incense on the hill'; lines.push('Everyone\'s mood +4.'); }
  let who: string | undefined;

  // Disciples: new orders, joins, leaves, techniques.
  for (const d of b.disciples) {
    const was = a.disciples.find((x) => x.id === d.id);
    if (!was) {
      title ||= `${d.name} joins the sect`;
      who ??= d.id;
      lines.push(`${d.name} joins as ${RANK_LABEL[rankOf(d)].toLowerCase()} (${REALMS[d.realm].label} ${d.layer}).`);
      continue;
    }
    if (was.post !== d.post) {
      const p = POSTS[d.post];
      title ||= `${d.name}: ${p.icon} ${p.label}`;
      who ??= d.id;
      lines.push(`${POSTS[was.post].icon} ${POSTS[was.post].label} → ${p.icon} ${p.label}. Starts tomorrow and walks there in the sect view.`);
    }
    if (was.injuryDays > d.injuryDays && a.day === b.day) {
      title ||= `🩹 ${d.name} takes the pill`;
      who ??= d.id;
      lines.push(d.injuryDays ? `Wounded for ${recoveryDays(a, was)} → ${recoveryDays(b, d)} more days.` : `${d.name} is back on their feet.`);
    }
    if (was.spirit > d.spirit + 0.5) {
      title ||= `${d.name} casts a technique`;
      who ??= d.id;
      lines.push(`Qi in their dantian ${Math.round(was.spirit)} → ${Math.round(d.spirit)}.`);
    }
    if (d.weapon && was.weapon !== d.weapon) {
      title ||= `${ITEMS[d.weapon].icon} ${d.name} carries the ${label(d.weapon)}`;
      who ??= d.id;
      lines.push(`Power ${Math.round(power(a, was))} → ${Math.round(power(b, d))}. You can see it on their back in the sect view.`);
    }
    if (d.learning && !was.learning) {
      title ||= `📖 ${d.name} studies the ${label(d.learning.item)}`;
      who ??= d.id;
    }
    if (d.skills.concat('sig').some((k) => (d.tech?.[k]?.lvl ?? 1) > (was.tech?.[k]?.lvl ?? 1) || (d.tech?.[k]?.uses ?? 0) > (was.tech?.[k]?.uses ?? 0)) && (a.items.practiceScroll ?? 0) + (a.items.insightScroll ?? 0) > (b.items.practiceScroll ?? 0) + (b.items.insightScroll ?? 0)) {
      title ||= `📃 ${d.name} studies a scroll`;
      who ??= d.id;
    }
    if (was.hallElder !== d.hallElder) {
      title ||= d.hallElder === 'hall' ? `🏯 ${d.name} joins the Main Hall council` : d.hallElder ? `${d.name}: elder of the ${BUILDINGS[d.hallElder].label}` : `${d.name} steps down`;
      who ??= d.id;
      if (d.hallElder === 'hall') lines.push(`Council ${a.disciples.filter((x) => x.hallElder === 'hall').length} → ${b.disciples.filter((x) => x.hallElder === 'hall').length} elders. ${d.name} stays home from now on; 🏯 shows above them.`);
      else lines.push(d.hallElder ? `${BUILDINGS[d.hallElder].label} now has an elder: ${HALL_ELDER[d.hallElder]?.text ?? ''} ${d.name} stays home from now on. 🏛️ shows above them.` : `The ${BUILDINGS[was.hallElder!].label} loses its elder bonus.`);
    }
    if (b.heir === d.id && a.heir !== d.id) {
      title ||= `👑 ${d.name} named heir`;
      who ??= d.id;
      lines.push(`Heir qi ${Math.round(dailyQi(a, was))} → ${Math.round(dailyQi(b, d))} a day. The sect gains renown each month while they live.`);
    }
    if (was.realm !== d.realm || was.layer !== d.layer) lines.push(`${d.name}: ${REALMS[was.realm].label} ${was.layer} → ${REALMS[d.realm].label} ${d.layer}.`);
    if (was.bottleneck && !d.bottleneck) lines.push(`${d.name}'s bottleneck breaks. Cultivation flows again.`);
    if (was.contribution !== d.contribution && Math.abs(was.contribution - d.contribution) >= 1) lines.push(`${d.name}'s points ${Math.round(was.contribution)} → ${Math.round(d.contribution)}.`);
  }
  for (const d of a.disciples) {
    if (!b.disciples.some((x) => x.id === d.id) && !b.parties.some((p) => p.memberIds.includes(d.id))) {
      title ||= `${d.name} leaves the sect`;
      lines.push(`${d.name} is gone from the roster (${b.disciples.length} disciples now).`);
    }
  }
  // Breakthroughs.
  if (!!a.tribulation !== !!b.tribulation) {
    const t = b.tribulation ?? a.tribulation!;
    const name = a.disciples.find((d) => d.id === t.discipleId)?.name ?? 'The disciple';
    if (b.tribulation) {
      title ||= `⚡ Preparing ${name}`;
      lines.push('Choose the support on the card at the top, then press Begin. Nothing happens until you do.');
    } else if (!t.live) {
      title ||= `${name} waits`;
      lines.push('They stay at their peak and can break through whenever you decide.');
    }
  }
  // Neighbouring sects.
  for (const r of b.rivals) {
    const was = a.rivals.find((x) => x.id === r.id);
    if (r.ally && !was?.ally) title ||= `🤝 Allied with the ${r.name}`;
    else if (r.giftDay !== was?.giftDay) title ||= `🎁 Gifts sent to the ${r.name}`;
  }
  if (a.battle && !b.battle) title ||= a.battle.done === 'won' ? '⚔️ The sect stands' : '⚔️ The battle is over';
  // Parties sent out.
  for (const p of b.parties) {
    if (a.parties.some((x) => x.id === p.id)) continue;
    const names = p.memberIds.map((id: string) => a.disciples.find((d) => d.id === id)?.name ?? '?').join(', ');
    title ||= `Party sets out`;
    who ??= p.memberIds[0];
    lines.push(`${names} set out. Back in about ${p.daysLeft} days.`);
  }
  // Promotion trial called.
  if (b.trial && !a.trial) {
    const tr = trialFor(b)!;
    title ||= `⚔️ ${tr.label} begins`;
    lines.push(`Judged in ${b.trial.ends - b.day} days: ${Math.round(tr.score)} against ${tr.need}, ${Math.round(trialOdds(tr) * 100)}% to pass. Raise it before then to improve the odds. The flags at the gate turn red.`);
  }
  // Building.
  if (b.construction && (!a.construction || a.construction.building !== b.construction.building)) {
    const bd = BUILDINGS[b.construction.building];
    title ||= `${bd.icon} Building ${bd.label}`;
    lines.push(`${bd.label} ${a.buildings[b.construction.building]} → ${a.buildings[b.construction.building] + 1} in ${b.construction.daysLeft} days. ${bd.text}`);
  }
  if (a.construction && !b.construction && a.day === b.day) {
    const k = a.construction.building;
    title ||= `🏗️ Work on the ${BUILDINGS[k].label} stops`;
    lines.push(a.buildings[k] ? `It stays at level ${a.buildings[k]}. The builders are free.` : 'The ground is empty again. The builders are free.');
  }
  // Treasury and stores.
  const sv = Math.round(stonesValue(b) - stonesValue(a));
  if (sv) lines.push(`Treasury ${Math.round(stonesValue(a))} → ${Math.round(stonesValue(b))} stones (${sign(sv)}).`);
  const ids = new Set([...Object.keys(a.items), ...Object.keys(b.items)]);
  const moved: string[] = [];
  for (const id of ids) {
    const n = Math.round((b.items[id] ?? 0) - (a.items[id] ?? 0));
    if (n) moved.push(`${label(id)} ${sign(n)}`);
  }
  if (moved.length) lines.push(`Stores: ${moved.slice(0, 5).join(', ')}${moved.length > 5 ? '…' : ''}.`);
  const dr = Math.round(b.renown - a.renown);
  if (dr) lines.push(`Renown ${Math.round(a.renown)} → ${Math.round(b.renown)}.`);
  const df = Math.round(defence(b) - defence(a));
  if (df) lines.push(`Defence ${Math.round(defence(a))} → ${Math.round(defence(b))}.`);
  if (!!a.arms !== !!b.arms) {
    title ||= b.arms ? '🔔 Call to arms' : '🔕 Back to work';
    lines.push(b.arms ? 'Alchemists, gardeners and other craftsmen can be chosen for wars and special events until the next one is over.' : 'Craftsmen and gardeners stay at their work again. Anyone already chosen still goes.');
  }
  // Policies.
  for (const id of new Set([...Object.keys(a.craftMode ?? {}), ...Object.keys(b.craftMode ?? {})])) {
    const now = b.craftMode?.[id];
    if (a.craftMode?.[id] === now) continue;
    const name = label(ITEMS[id].makes!);
    title ||= now === 'once' ? `One ${name} ordered` : now ? `${name}: only on your order` : `${name} is now made automatically`;
    lines.push(craftStatus(b, id).text);
  }
  for (const key of ['pillTargets', 'forgeTargets'] as const) {
    for (const id of new Set([...Object.keys(a.policies[key]), ...Object.keys(b.policies[key])])) {
      const x = a.policies[key][id] ?? 0;
      const y = b.policies[key][id] ?? 0;
      if (x === y) continue;
      title ||= `Target for ${label(id)}`;
      const have = b.items[id] ?? 0;
      lines.push(`Keep ${x} → ${y} ${label(id)} in stock (have ${have}). ${y > have ? 'Crafters will make more when they have the ingredients.' : 'Nothing more will be made until stock falls below it.'}`);
    }
  }
  for (const r of Object.keys(b.policies.stipend) as (keyof typeof b.policies.stipend)[]) {
    if (a.policies.stipend[r] !== b.policies.stipend[r]) {
      const n = b.disciples.filter((d) => rankOf(d) === r).length;
      title ||= 'Stipend changed';
      lines.push(`${RANK_LABEL[r]} stipend ${a.policies.stipend[r]} → ${b.policies.stipend[r]} a month: ${sign((b.policies.stipend[r] - a.policies.stipend[r]) * n)} stones a month for ${n} disciple(s). More stones = faster cultivation.`);
    }
  }
  for (const id of new Set([...Object.keys(a.policies.hall), ...Object.keys(b.policies.hall)])) {
    if (a.policies.hall[id] === b.policies.hall[id]) continue;
    title ||= 'Contribution Hall';
    lines.push(b.policies.hall[id] === undefined ? `${label(id)} taken off the hall.` : `${label(id)} offered for ${b.policies.hall[id]} points. Disciples buy it with points they earned.`);
  }
  if (a.policies.huntGround !== b.policies.huntGround) {
    title ||= 'Hunting ground changed';
    lines.push(`Hunters now go to a new ground from tomorrow. Check a hunter's order for the new odds.`);
  }
  // Events answered and new log lines.
  if (b.events.length < a.events.length) title ||= 'Decision made';
  // The log is capped, so find where the old one ended rather than counting lines.
  const end = a.log[a.log.length - 1];
  let from = end ? b.log.length : 0;
  while (from > 0 && !(b.log[from - 1].day === end.day && b.log[from - 1].text === end.text)) from--;
  const fresh = b.log.slice(from);
  for (const l of fresh.slice(-3)) if (!/takes up a new order|takes a seat on the Main Hall|is made elder of/.test(l.text)) lines.push(l.text);
  return { title: title || 'Done', lines: lines.slice(0, 7), who };
}
