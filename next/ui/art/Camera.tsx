// A window onto a drawn world: drag to move, pinch or scroll to zoom, tap what you see.
// Moving slides the finished drawing (cheap for a phone); it is drawn again, sharp, when the hand lifts
// or when the slide would show its edge.
import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, type ReactNode, type Ref } from 'react';
import { localPoint } from '../frame';

export interface CameraHandle {
  /** Glide to a spot; z keeps the present zoom when left out. */
  fly(x: number, y: number, z?: number): void;
  /** Everything at once, or back to where it was. */
  whole(): void;
}
interface Box { x: number; y: number; w: number; h: number }
type V = { x: number; y: number };

/** How much more than the window is drawn, so there is something to slide in. */
const OVER = 1.5;
const MAX_Z = 3.6;
/** A finger that moves less than this has tapped. */
const SLOP = 9;

export function Camera({ ref, world, start, inset, target = null, wide = 38 * 16, label, className, onTouch, onTap, children }: {
  ref?: Ref<CameraHandle>; world: Box; start: V; /** Room taken by an open sheet, right and below: what is looked at sits in the part still visible. */
  inset?: V;
  /** Someone to keep in the middle, until the player moves the view. */
  target?: V | null;
  /** World units across the window at the usual zoom. */
  wide?: number;
  label: string; className: string; onTouch?: () => void; onTap?: () => void; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const moving = useRef(false);
  const held = useRef<ReactNode>(null);
  // While a hand moves the view, the drawing stands still: nothing else competes for the phone's time.
  if (!moving.current) held.current = children;
  const cb = useRef({ onTouch, inset: inset ?? { x: 0, y: 0 }, target });
  cb.current = { onTouch, inset: inset ?? { x: 0, y: 0 }, target };

  const cam = useMemo(() => {
    const now = { x: start.x, y: start.y, z: 0 };
    const drawn = { x: 0, y: 0, z: 0 };
    let w = 0, h = 0, raf = 0;
    let goal: { x: number; y: number; z: number } | null = null;
    let glide: V | null = null;
    let before: { x: number; y: number; z: number } | null = null;
    const minZ = () => Math.max(w / world.w, h / world.h);
    const usual = () => Math.max(minZ(), Math.min(2.1, Math.max(1.05, w / wide)));
    const clampTo = (p: { x: number; y: number; z: number }) => {
      p.z = Math.max(minZ(), Math.min(Math.max(MAX_Z, minZ()), p.z));
      const hw = w / 2 / p.z, hh = h / 2 / p.z;
      const right = cb.current.inset.x / p.z, below = cb.current.inset.y / p.z; // what lies under the sheet may be pulled out from under it
      p.x = Math.max(world.x + hw, Math.min(world.x + world.w - hw + right, p.x));
      p.y = Math.max(world.y + hh, Math.min(world.y + world.h - hh + below, p.y));
      return p;
    };
    const draw = () => {
      const el = svg.current;
      if (!el || !w) return;
      Object.assign(drawn, now);
      const vw = (w * OVER) / now.z, vh = (h * OVER) / now.z;
      el.setAttribute('viewBox', `${now.x - vw / 2} ${now.y - vh / 2} ${vw} ${vh}`);
      el.style.transform = '';
      el.style.setProperty('--iz', String(1 / now.z));
      el.classList.toggle('far', now.z < 0.95);
      box.current?.setAttribute('data-zoom', now.z.toFixed(2));
    };
    const show = () => {
      const el = svg.current;
      if (!el) return;
      clampTo(now);
      const k = now.z / drawn.z;
      const tx = (drawn.x - now.x) * now.z, ty = (drawn.y - now.y) * now.z;
      const spare = (half: number) => (half * OVER * k) - half;
      if (k > 2 || Math.abs(tx) > spare(w / 2) || Math.abs(ty) > spare(h / 2)) return draw();
      el.style.transform = `translate(${tx}px, ${ty}px) scale(${k})`;
    };
    const stop = () => { goal = null; glide = null; };
    const step = () => {
      raf = 0;
      const t = cb.current.target;
      if (t && !moving.current) goal = { x: t.x + cb.current.inset.x / 2 / now.z, y: t.y + cb.current.inset.y / 2 / now.z, z: goal?.z ?? now.z };
      if (goal) {
        const g = clampTo({ ...goal });
        now.x += (g.x - now.x) * 0.16; now.y += (g.y - now.y) * 0.16; now.z += (g.z - now.z) * 0.16;
        if (Math.hypot(g.x - now.x, g.y - now.y) * now.z < 0.6 && Math.abs(g.z / now.z - 1) < 0.004) { Object.assign(now, g); goal = null; draw(); return; } else show();
      } else if (glide) {
        now.x -= glide.x / now.z; now.y -= glide.y / now.z;
        glide.x *= 0.93; glide.y *= 0.93;
        show();
        if (Math.hypot(glide.x, glide.y) < 0.3) { glide = null; settle(); return; }
      } else if (!t) return;
      raf = requestAnimationFrame(step);
    };
    const go = () => { if (!raf) raf = requestAnimationFrame(step); };
    const settle = () => { moving.current = false; svg.current?.classList.remove('moving'); draw(); };
    return {
      now, show, draw, stop, go, settle, usual,
      size(nw: number, nh: number) { const first = !w; w = nw; h = nh; if (first) now.z = usual(); clampTo(now); draw(); },
      zoomAt(p: V, k: number) {
        // The point under the fingers stays under them.
        const wx = now.x + (p.x - w / 2) / now.z, wy = now.y + (p.y - h / 2) / now.z;
        now.z = Math.max(minZ(), Math.min(MAX_Z, now.z * k));
        now.x = wx - (p.x - w / 2) / now.z; now.y = wy - (p.y - h / 2) / now.z;
      },
      throwBy(v: V) { glide = v; go(); },
      fly(x: number, y: number, z?: number) { glide = null; if (moving.current) settle(); const zz = z ?? Math.max(now.z, usual()); goal = { x: x + cb.current.inset.x / 2 / zz, y: y + cb.current.inset.y / 2 / zz, z: zz }; go(); },
      whole() {
        glide = null;
        if (moving.current) settle();
        if (now.z > minZ() * 1.05) { before = { ...now }; goal = { x: world.x + world.w / 2, y: now.y, z: minZ() }; } else goal = before ?? { x: start.x, y: start.y, z: usual() };
        go();
      },
      end() { cancelAnimationFrame(raf); raf = 0; },
    };
    // The world and the starting point are fixed for the life of the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({ fly: cam.fly, whole: cam.whole }), [cam]);
  useLayoutEffect(() => {
    const el = box.current!;
    const fit = () => cam.size(el.clientWidth, el.clientHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => { ro.disconnect(); cam.end(); };
  }, [cam]);
  useEffect(() => { if (target) cam.go(); }, [cam, target]);

  useEffect(() => {
    const el = box.current!;
    const on = new Map<number, V>();
    let from: V | null = null;
    let dragged = false;
    let speed: V = { x: 0, y: 0 };
    let last = 0;
    const grab = () => { cam.stop(); cb.current.onTouch?.(); moving.current = true; svg.current?.classList.add('moving'); };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const p = localPoint(el, e);
      if (!on.size) { dragged = false; from = p; }
      on.set(e.pointerId, p);
      cam.stop();
      speed = { x: 0, y: 0 };
      if (on.size === 2) { dragged = true; grab(); }
    };
    const move = (e: PointerEvent) => {
      const was = on.get(e.pointerId);
      if (!was) return;
      const p = localPoint(el, e);
      if (!dragged) {
        if (from && Math.hypot(p.x - from.x, p.y - from.y) < SLOP) return;
        dragged = true;
        grab();
      }
      if (on.size === 1) {
        const dx = p.x - was.x, dy = p.y - was.y;
        cam.now.x -= dx / cam.now.z; cam.now.y -= dy / cam.now.z;
        speed = { x: speed.x * 0.6 + dx * 0.4, y: speed.y * 0.6 + dy * 0.4 };
        last = e.timeStamp;
      } else {
        const other = [...on].find(([id]) => id !== e.pointerId)![1];
        const mid = { x: (was.x + other.x) / 2, y: (was.y + other.y) / 2 };
        const to = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        cam.zoomAt(mid, Math.hypot(p.x - other.x, p.y - other.y) / Math.max(20, Math.hypot(was.x - other.x, was.y - other.y)));
        cam.now.x -= (to.x - mid.x) / cam.now.z; cam.now.y -= (to.y - mid.y) / cam.now.z;
        speed = { x: 0, y: 0 };
      }
      on.set(e.pointerId, p);
      cam.show();
    };
    const up = (e: PointerEvent) => {
      if (!on.delete(e.pointerId) || on.size || !dragged) return;
      if (e.type === 'pointerup' && e.timeStamp - last < 60 && Math.hypot(speed.x, speed.y) > 2) cam.throwBy(speed);
      else cam.settle();
    };
    // A drag that ends on a building is not a tap on it.
    const click = (e: MouseEvent) => { if (dragged) { e.stopPropagation(); e.preventDefault(); } };
    let wheelEnd = 0;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      if (!moving.current) grab(); else cam.stop();
      cam.zoomAt(localPoint(el, e), Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * 0.006));
      cam.show();
      clearTimeout(wheelEnd);
      wheelEnd = window.setTimeout(cam.settle, 160);
    };
    el.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    el.addEventListener('wheel', wheel, { passive: false });
    return () => {
      clearTimeout(wheelEnd);
      el.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
      el.removeEventListener('wheel', wheel);
    };
  }, [cam]);

  return (
    <div className="camera" ref={box}>
      <svg ref={svg} className={className} role="img" aria-label={label} style={{ width: `${OVER * 100}%`, height: `${OVER * 100}%`, left: `${(1 - OVER) * 50}%`, top: `${(1 - OVER) * 50}%` }} onClick={() => onTap?.()}>
        {held.current}
      </svg>
    </div>
  );
}
