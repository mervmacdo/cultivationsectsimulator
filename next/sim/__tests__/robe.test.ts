import { describe, expect, it } from 'vitest';
import { COUNCIL_ROBE, ELDER_ROBE, robeColor } from '../../ui/art/robe';

// Why: Merv reads a disciple's level from their robe. Progress inside a realm must show too,
// or a sect full of Qi disciples looks like nobody is growing.
describe('robe colours', () => {
  const lum = (h: string) => [1, 3, 5].reduce((t, i) => t + parseInt(h.slice(i, i + 2), 16), 0);
  it('deepen with every layer inside a realm', () => {
    for (const realm of ['qi', 'foundation', 'core'] as const)
      for (let l = 1; l < 9; l++) expect(lum(robeColor({ realm, layer: l + 1 }))).toBeLessThan(lum(robeColor({ realm, layer: l })));
  });
  it('differ between realms', () => {
    const c = new Set(['qi', 'foundation', 'core'].map((realm) => robeColor({ realm: realm as 'qi', layer: 1 })));
    expect(c.size).toBe(3);
  });
  it('are purple for hall elders and darker purple for the Main Hall council', () => {
    expect(robeColor({ realm: 'foundation', layer: 3, hallElder: 'garden' })).toBe(ELDER_ROBE);
    expect(robeColor({ realm: 'foundation', layer: 3, hallElder: 'hall' })).toBe(COUNCIL_ROBE);
    expect(lum(COUNCIL_ROBE)).toBeLessThan(lum(ELDER_ROBE));
  });
});
