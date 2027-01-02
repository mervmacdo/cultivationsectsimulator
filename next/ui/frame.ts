// The game is played wide. When a phone is upright (or its app refuses to turn), the whole game is
// drawn turned a quarter, so holding the phone sideways is enough. Everything inside measures in the
// frame's own directions; only fingers arrive in the screen's.
import { useEffect, useState } from 'react';

const KEY = 'sect-next-upright';
const NARROW = '(orientation: portrait) and (max-width: 700px)';

export function useFrame() {
  const [narrow, setNarrow] = useState(() => matchMedia(NARROW).matches);
  const [upright, setUpright] = useState(() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } });
  useEffect(() => {
    const m = matchMedia(NARROW);
    const f = () => setNarrow(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return {
    turned: narrow && !upright,
    /** Whether there is a choice at all: a wide screen is always played wide. */
    narrow, upright,
    setUpright(on: boolean) { setUpright(on); try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not kept */ } },
  };
}

/** Where a finger is, in the element's own directions. */
export function localPoint(el: HTMLElement, e: { clientX: number; clientY: number }): { x: number; y: number } {
  const r = el.getBoundingClientRect();
  return el.closest('.turned') ? { x: e.clientY - r.top, y: r.right - e.clientX } : { x: e.clientX - r.left, y: e.clientY - r.top };
}
