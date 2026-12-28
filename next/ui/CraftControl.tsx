// How a known recipe is made: one at a time on the patriarch's order, or automatically up to a target.
import { ITEMS, automate, holdCraft, orderOne, setPolicies } from '../sim';
import type { PanelProps } from './common';

export function CraftControl({ state, run, recipe }: PanelProps & { recipe: string }) {
  const makes = ITEMS[recipe].makes!;
  const key = ITEMS[recipe].kind === 'recipe' ? 'pillTargets' : 'forgeTargets';
  const cur = state.policies[key][makes] ?? 0;
  const mode = state.craftMode?.[recipe];
  const made = state.seen?.includes(`made:${makes}`);
  const set = (n: number) => run((s) => setPolicies(s, { [key]: { ...s.policies[key], [makes]: Math.max(0, n) } }));
  if (!mode) {
    return (
      <span>
        <span className="muted">{state.items[makes] ?? 0} of</span> <button onClick={() => set(cur - 1)}>−</button> <strong>{cur}</strong> <button onClick={() => set(cur + 1)}>+</button>
      </span>
    );
  }
  return (
    <span className="craftControl">
      {mode === 'once'
        ? <button onClick={() => run((s) => holdCraft(s, recipe))}>Call off</button>
        : <button className="primary" onClick={() => run((s) => orderOne(s, recipe))}>{made ? 'Make one' : 'Make the first one'}</button>}
      {made && <button onClick={() => run((s) => automate(s, recipe, cur))}>Make automatically</button>}
    </span>
  );
}
