// Every place on the sect view that can be touched, and what is waiting to be done there.
import { BUILDINGS, bedCount, unplanted, bigEvents, breakthroughReady, buildCost, canBuild, idleWorkshops, partyFor, POSTS, rankGoals, stonesValue, type BuildingId, type GameState, type PostId } from '../sim';

export type PlaceId = BuildingId | 'gate' | 'store' | 'yard' | 'woods' | 'village' | 'market' | 'tower' | 'rift' | 'hill' | 'patriarch';
export interface PlaceInfo { icon: string; label: string; text: string; posts: PostId[] }

const POSTS_AT: Partial<Record<BuildingId, PostId[]>> = {
  hall: ['steward'], array: ['formation'], garden: ['gardener'], alchemy: ['alchemist'], forge: ['smith'], library: ['scripture'],
  talismanRoom: ['talisman'], infirmary: ['healer'], wall: ['guardian'],
};
const buildings = Object.fromEntries((Object.keys(BUILDINGS) as BuildingId[]).map((b) => [b, { icon: BUILDINGS[b].icon, label: BUILDINGS[b].label, text: BUILDINGS[b].text, posts: POSTS_AT[b] ?? [] }])) as Record<BuildingId, PlaceInfo>;

export const PLACES: Record<PlaceId, PlaceInfo> = {
  ...buildings,
  gate: { icon: '⛩️', label: 'Sect gate', text: 'Hopefuls wait here to be taken in. Guards watch the road.', posts: ['gate', 'guardian'] },
  store: { icon: '📦', label: 'Storehouse', text: 'Everything the sect owns, and what the workshops should make.', posts: [] },
  yard: { icon: '🥋', label: 'Training yard', text: 'Everyone, their standing orders and their stipends.', posts: ['instructor'] },
  woods: { icon: '🌲', label: 'Demon Woods', text: 'Hunting grounds, and the way out to unknown places.', posts: ['hunter'] },
  village: { icon: '🛖', label: 'Village', text: 'Jobs, secret realms, auctions and tournaments: all the news of the valley.', posts: ['mission'] },
  market: { icon: '🏮', label: 'Jade Lake market', text: 'Rumours of unexplored places, and goods your steward can fetch.', posts: ['steward'] },
  tower: { icon: '🗼', label: 'Watchtower', text: 'The map of the region.', posts: ['scout'] },
  rift: { icon: '🕳️', label: 'Next big event', text: 'What is coming, who goes, and what would help.', posts: [] },
  hill: { icon: '🪦', label: 'Ancestral Hill', text: 'The dead, and the lessons of old defeats.', posts: [] },
  patriarch: { icon: '🧙', label: 'You, the patriarch', text: 'Your own cultivation and how you spend your days.', posts: [] },
};

export interface Signal { place: PlaceId; icon: string; text?: string; tone: 'do' | 'warn' | 'grow'; say: string }

/** One bubble at most over each place, the most pressing first. */
export function signals(s: GameState): Signal[] {
  const out: Signal[] = [];
  const add = (x: Signal) => { if (!out.some((o) => o.place === x.place)) out.push(x); };
  const next = bigEvents(s).find((e) => e.kind === 'realm');
  if (next && !partyFor(s, next).length) add({ place: 'rift', icon: next.icon, text: s.day >= next.opens ? 'open' : `${next.opens - s.day}d`, tone: 'do', say: `${next.label}: choose who goes` });
  const ready = s.disciples.filter((d) => !d.partyId && breakthroughReady(s, d)).length;
  if (ready && !s.tribulation) add({ place: 'array', icon: '⚡', text: ready > 1 ? `${ready}` : undefined, tone: 'do', say: 'ready to break through' });
  if (s.candidates.length) add({ place: 'gate', icon: '👋', text: `${s.candidates.length}`, tone: 'do', say: 'hopefuls waiting' });
  const goals = rankGoals(s);
  if (goals.length && goals.every((g) => g.done) && !s.trial) add({ place: 'hall', icon: '🎌', text: 'Rise', tone: 'do', say: 'ready for a higher rank' });
  for (const { post } of idleWorkshops(s)) { const b = POSTS[post].needs; if (b) add({ place: b, icon: '💤', tone: 'warn', say: 'nobody works here' }); }
  if (s.buildings.garden > 0 && !s.disciples.some((d) => d.post === 'gardener')) add({ place: 'garden', icon: '💤', tone: 'warn', say: 'nobody works here' });
  const hurt = s.disciples.filter((d) => d.injuryDays > 0 && !d.partyId).length;
  if (hurt) add({ place: s.buildings.infirmary > 0 ? 'infirmary' : 'dorms', icon: '🤕', text: `${hurt}`, tone: 'warn', say: 'wounded' });
  const talk = s.rumours?.filter((r) => r.price <= stonesValue(s)).length;
  if (talk) add({ place: 'market', icon: '🗣️', text: `${talk}`, tone: 'grow', say: 'rumours for sale' });
  if (unplanted(s).length && (s.beds ?? []).filter(Boolean).length >= bedCount(s) && s.buildings.garden > 0) add({ place: 'garden', icon: '🌱', tone: 'grow', say: 'a new plant needs a bed' });
  if (s.jobs.length) add({ place: 'village', icon: '❗', text: `${s.jobs.length}`, tone: 'grow', say: 'jobs on the board' });
  if (!s.construction) for (const b of Object.keys(BUILDINGS) as BuildingId[]) if (!upgradeBar(s, b)) add({ place: b, icon: s.buildings[b] ? '⬆️' : '🔨', tone: 'grow', say: s.buildings[b] ? 'can be raised' : 'can be built' });
  return out.filter((x) => x.place !== 'wall');
}

/** Why a building can't be built or raised right now, or null if it can. */
export function upgradeBar(s: GameState, b: BuildingId): string | null {
  const lvl = s.buildings[b];
  if (lvl >= BUILDINGS[b].max) return 'Highest level';
  const locked = canBuild(s, b);
  if (locked) return `🔒 ${locked}`;
  if (b !== 'hall' && lvl >= s.buildings.hall + 1) return 'Raise the Main Hall first';
  if (s.construction) return `The builders are busy on the ${BUILDINGS[s.construction.building].label} for ${s.construction.daysLeft} days`;
  const short = buildCost(s, b) - stonesValue(s);
  return short > 0 ? `Needs ${Math.ceil(short)} more 💠` : null;
}
