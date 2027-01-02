import { describe, expect, it } from 'vitest';
import { advanceDays, build, healRate, newGame, parseSave, recoveryDays, serialize, setPost, type GameState } from '..';
import { ruinBuilding } from '../state';

const hurt = (level: number, physicians = 0): GameState => {
  const s = newGame(3);
  s.items.healPill = 0; // pills would hide what the infirmary does
  s.buildings.alchemy = 0; // nor may fresh ones be brewed
  s.buildings.infirmary = level;
  s.disciples[0].injuryDays = 40;
  for (let i = 0; i < physicians; i++) s.disciples[i + 1].post = 'healer';
  return s;
};
const after = (s: GameState, days: number) => advanceDays(s, days).disciples[0].injuryDays;

// Why: an injured disciple is lost work. The infirmary has to shorten that visibly, and more so with staff.
describe('infirmary', () => {
  it('heals no faster without one, faster with one, fastest with a physician', () => {
    expect(after(hurt(0), 8)).toBe(32);
    expect(after(hurt(2), 8)).toBe(28);
    expect(after(hurt(2, 1), 8)).toBeLessThan(28);
  });
  it('tells the player a recovery time that comes true', () => {
    const s = hurt(3, 1);
    const days = recoveryDays(s, s.disciples[0]);
    expect(days).toBeLessThan(40 / healRate(hurt(3)));
    expect(after(s, days - 1)).toBeGreaterThan(0);
    expect(after(s, days)).toBe(0);
  });
  it('can be built by a brand new sect, and physicians gather herbs when nobody is hurt', () => {
    const s = newGame(3);
    s.stones.low = 1000;
    expect(build(s, 'infirmary').ok).toBe(true);
    const t = hurt(1, 1);
    t.disciples[0].injuryDays = 0;
    const id = t.disciples[1].id;
    expect(setPost(t, id, 'healer').ok || t.disciples[1].post === 'healer').toBe(true);
    expect(advanceDays(t, 20).disciples[1].made?.herb ?? 0).toBeGreaterThan(0);
  });
});

// Why: an earthquake took a player's library and nothing said so; they thought the game had none.
describe('destroyed buildings', () => {
  it('are remembered until rebuilt', () => {
    let s = newGame(3);
    for (const b of Object.keys(s.buildings) as (keyof GameState['buildings'])[]) s.buildings[b] = 0;
    s.buildings.hall = 1;
    s.buildings.garden = 1;
    ruinBuilding(s);
    expect(s.lost).toEqual(['garden']);
    s.stones.low = 5000;
    const r = build(s, 'garden');
    if (!r.ok) throw new Error(r.error);
    r.state.construction!.daysLeft = 1;
    s = advanceDays(r.state, 1);
    expect(s.buildings.garden).toBe(1);
    expect(s.lost).toEqual([]);
  });
  it('are found in saves from before the infirmary', () => {
    const save = JSON.parse(serialize(newGame(3), 1));
    save.version = 12;
    delete save.state.buildings.infirmary;
    save.state.log.push({ day: 5, text: 'The earthquake brings down part of the Library (now level 0).', tone: 'bad' });
    const { state } = parseSave(JSON.stringify(save));
    expect(state.lost).toEqual(['library']);
    expect(state.buildings.infirmary).toBe(0);
  });
});
