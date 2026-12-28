// Workshops standing empty: what isn't being made because nobody has the order, with one tap to fix it.
import { ITEMS, POSTS, idleWorkshops, setPost } from '../sim';
import type { PanelProps } from './common';
import { bestFor } from './panels/Explore';

export function IdleWorkshops({ state, run }: PanelProps) {
  const idle = idleWorkshops(state);
  if (!idle.length) return null;
  return (
    <div className="sheetBox idleShops">
      <b>Nobody is making these</b>
      {idle.map(({ post, makes }) => {
        const d = bestFor(state, post);
        return (
          <div key={post} className="small">
            {makes.map((id) => `${ITEMS[id].icon} ${ITEMS[id].label}`).join(', ')}: no one is on the {POSTS[post].label} order.{' '}
            <button className="primary small" disabled={!d} onClick={() => d && run((s) => setPost(s, d.id, post))}>
              {d ? `${POSTS[post].icon} Put ${d.name} on it (now ${POSTS[d.post].label})` : 'No one is free'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
