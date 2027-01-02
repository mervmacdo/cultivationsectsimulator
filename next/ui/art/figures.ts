// Merv's painted cultivators at sect-map size. A robe shows cultivation, so each picture carries a second half that
// says where the robe and the blade are, and both are dyed here to the disciple's own colours.
// The pictures are made from next/public/battle by next/tools/figures.py.
import { useEffect, useState } from 'react';
import type { Disciple } from '../../sim';

export type Art = 'sword' | 'woman' | 'elder';
export type FigPose = 'stand' | 'sit' | 'act';
/** Width over height, and height beside a standing figure. */
export const FIG: Record<Art, Record<FigPose, { ratio: number; size: number }>> = {
  sword: { stand: { ratio: 197 / 300, size: 1 }, sit: { ratio: 197 / 206, size: 0.69 }, act: { ratio: 215 / 233, size: 0.78 } },
  woman: { stand: { ratio: 206 / 300, size: 1 }, sit: { ratio: 206 / 206, size: 0.69 }, act: { ratio: 211 / 300, size: 1 } },
  elder: { stand: { ratio: 171 / 300, size: 1 }, sit: { ratio: 170 / 206, size: 0.69 }, act: { ratio: 169 / 300, size: 1 } },
};
const url = (name: string) => new URL(`sect/fig-${name}.webp`, globalThis.document?.baseURI ?? 'http://localhost/').href;
export const WOLF = url('wolf');

/** Which painting a disciple is, here, on their card and in battle. */
export const artOf = (d: Pick<Disciple, 'talent' | 'hallElder'>): Art => (d.hallElder ? 'elder' : ['sword', 'body', 'beast'].includes(d.talent) ? 'sword' : 'woman');

const made = new Map<string, string>();
const making = new Map<string, Promise<string>>();
const sheets = new Map<string, Promise<HTMLImageElement>>();

function sheet(name: string): Promise<HTMLImageElement> {
  let p = sheets.get(name);
  if (!p) {
    p = new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { sheets.delete(name); bad(new Error(`${name} did not load`)); }; i.src = url(name); });
    sheets.set(name, p);
  }
  return p;
}
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

async function dye(name: string, robe: string, blade?: string): Promise<string> {
  const img = await sheet(name);
  const w = img.width / 2, h = img.height;
  const c = document.createElement('canvas');
  c.width = img.width; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const pic = g.getImageData(0, 0, w, h), map = g.getImageData(w, 0, w, h).data, d = pic.data;
  const cloth = rgb(robe), steel = blade && rgb(blade);
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const on = map[i + 2] / 255, f = on > 0.05 ? map[i] / on / 170 : 0, edge = steel ? Math.min(1, map[i + 1] / 130) : 0;
    for (let k = 0; k < 3; k++) {
      if (on > 0.05) d[i + k] += ((f <= 1 ? cloth[k] * f : cloth[k] + (255 - cloth[k]) * Math.min(1, (f - 1) * 0.9)) - d[i + k]) * on;
      if (steel && edge > 0.05) d[i + k] += (steel[k] * (0.55 + 0.45 * (map[i + 1] / 200)) - d[i + k]) * edge;
    }
  }
  c.width = w;
  g.putImageData(pic, 0, 0);
  return c.toDataURL();
}

/** The dyed picture, or undefined until it is ready (or if it can't be loaded). */
export function useFigure(art: Art, pose: FigPose, robe: string, blade?: string): string | undefined {
  const name = pose === 'stand' ? art : `${art}-${pose}`;
  const steel = art === 'sword' ? blade : undefined;
  const key = `${name} ${robe} ${steel ?? ''}`;
  const [, ready] = useState('');
  useEffect(() => {
    if (made.has(key)) return;
    let on = true;
    if (!making.has(key)) making.set(key, dye(name, robe, steel).then((x) => { made.set(key, x); return x; }).finally(() => making.delete(key)));
    making.get(key)!.then(() => on && ready(key), () => {});
    return () => { on = false; };
  }, [key, name, robe, steel]);
  return made.get(key);
}
