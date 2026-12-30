import { describe, expect, it } from 'vitest';
import { BUILDINGS, newGame, recruit, setPost, type BuildingId, type GameState } from '..';
import { H, W, layout, placeSpot } from '../../ui/art/World';
import { PLACES, signals, upgradeBar, type PlaceId } from '../../ui/places';

// The sect view is the menu: a place that can't be reached or is covered by another is a screen the player has lost.
describe('places on the sect view', () => {
  const at = (hall: number): GameState => { const s = newGame(3); s.buildings.hall = hall; return s; };
  for (let hall = 1; hall <= BUILDINGS.hall.max; hall++) {
    it(`Main Hall ${hall}: every place is on the land and no building covers another`, () => {
      const s = at(hall);
      for (const id of Object.keys(PLACES) as PlaceId[]) {
        const p = placeSpot(s, id);
        expect(p.x > 0 && p.x < W && p.y > 0 && p.y < H, id).toBe(true);
      }
      const L = layout(s);
      const all = [...(Object.keys(L.plots) as BuildingId[]).filter((b) => b !== 'wall').map((b) => ({ id: b as string, ...L.plots[b] })), { id: 'store', ...L.store }, { id: 'yard', ...L.yard }];
      for (const a of all) for (const b of all) {
        if (a.id >= b.id) continue;
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart, `${a.id} and ${b.id}`).toBe(true);
      }
    });
  }

  it('calls the player to an empty garden, and stops once someone works there', () => {
    let s = at(1);
    const g = s.disciples.find((d) => d.post === 'gardener')!;
    let r = setPost(s, g.id, 'none'); if (r.ok) s = r.state;
    expect(signals(s).find((x) => x.place === 'garden')?.tone).toBe('warn');
    r = setPost(s, g.id, 'gardener'); if (r.ok) s = r.state;
    expect(signals(s).find((x) => x.place === 'garden')?.tone).not.toBe('warn');
  });

  it('shows hopefuls at the gate only while they wait', () => {
    let s = at(1);
    s.stones.low = 9999;
    while (s.candidates.length) { const r = recruit(s, s.candidates[0].id); if (!r.ok) throw new Error(r.error); s = r.state; }
    expect(signals(s).some((x) => x.place === 'gate')).toBe(false);
  });

  it('never invites the player to raise what cannot be raised', () => {
    const s = at(1);
    s.stones.low = 0;
    for (const x of signals(s)) if (x.say.startsWith('can be')) expect(upgradeBar(s, x.place as BuildingId)).toBeNull();
    expect(upgradeBar(s, 'hall')).toMatch(/Needs|🔒/);
  });
});
