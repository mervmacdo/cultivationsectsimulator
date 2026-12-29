import type { Disciple } from '../../sim';

// Robe colour = cultivation, so you can read a disciple's level from across the courtyard:
// white for Qi, blue for Foundation, gold for Core, crimson for Nascent Soul, jade for Soul Formation, a deeper shade with every layer.
// Hall elders wear purple; the Main Hall council wears a darker purple.
const SHADES: Record<Disciple['realm'], [string, string]> = {
  qi: ['#f7f3ea', '#bfb396'],
  foundation: ['#9dbbe6', '#24508f'],
  core: ['#f0cf6a', '#a06e08'],
  nascent: ['#f0907c', '#8f1717'],
  soul: ['#8fe6d6', '#075a55'],
};
export const ELDER_ROBE = '#9466c4';
export const COUNCIL_ROBE = '#4a2468';

function mix(a: string, b: string, t: number): string {
  const p = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return '#' + [0, 1, 2].map((i) => Math.round(p(a, i) + (p(b, i) - p(a, i)) * t).toString(16).padStart(2, '0')).join('');
}

export function realmRobe(realm: Disciple['realm'], layer: number): string {
  const [light, deep] = SHADES[realm];
  return mix(light, deep, (Math.min(9, Math.max(1, layer)) - 1) / 8);
}

export function robeColor(d: Pick<Disciple, 'realm' | 'layer' | 'hallElder'>): string {
  if (d.hallElder === 'hall') return COUNCIL_ROBE;
  if (d.hallElder) return ELDER_ROBE;
  return realmRobe(d.realm, d.layer);
}
