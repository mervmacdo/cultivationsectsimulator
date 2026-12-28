// The painted figures. Merv made the pictures; robes are recoloured here, because a robe shows cultivation.
import { Texture } from 'pixi.js';

export type ArtId = 'sword' | 'woman' | 'elder' | 'wolf';
interface Pose { src: string; /** Point that lines up with the middle of the idle pose. */ cx: number; /** Height beside the idle pose. */ size: number; face: [number, number, number] }
export const ART: Record<ArtId, { idle: Pose; act: Pose; facing: 1 | -1 }> = {
  sword: { facing: 1, idle: { src: 'sword', cx: 0.5, size: 1, face: [0.27, 0, 0.56] }, act: { src: 'sword-act', cx: 0.506, size: 0.776, face: [0.41, 0, 0.47] } },
  woman: { facing: 1, idle: { src: 'woman', cx: 0.5, size: 1, face: [0.25, 0, 0.53] }, act: { src: 'woman-act', cx: 0.486, size: 0.997, face: [0.25, 0, 0.6] } },
  elder: { facing: 1, idle: { src: 'elder', cx: 0.5, size: 1, face: [0.33, 0, 0.6] }, act: { src: 'elder-act', cx: 0.501, size: 0.996, face: [0.33, 0, 0.6] } },
  wolf: { facing: -1, idle: { src: 'wolf', cx: 0.5, size: 1, face: [0, 0, 0.6] }, act: { src: 'wolf-act', cx: 0.493, size: 0.91, face: [0, 0, 0.6] } },
};
/** Which pixels are robe (hue range, saturation range, least brightness) and how bright the painted robe is. */
const ROBE: Partial<Record<ArtId, { hue?: [number, number]; sat: [number, number]; min: number; ref: number }>> = {
  sword: { sat: [0, 0.17], min: 0.36, ref: 0.95 },
  woman: { hue: [190, 262], sat: [0.12, 1], min: 0.15, ref: 0.86 },
  elder: { hue: [235, 335], sat: [0.1, 1], min: 0.08, ref: 0.5 },
};

export interface Skin { tex: Texture; canvas: HTMLCanvasElement; w: number; h: number }
const base = () => new URL('battle/', document.baseURI).href;
const images = new Map<string, Promise<HTMLImageElement>>();
const skins = new Map<string, Promise<Skin>>();

export function image(file: string): Promise<HTMLImageElement> {
  let p = images.get(file);
  if (!p) {
    p = new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => { images.delete(file); bad(new Error(`${file} did not load`)); }; i.src = base() + file; });
    images.set(file, p);
  }
  return p;
}
export function texture(src: HTMLImageElement | HTMLCanvasElement): Texture {
  const t = Texture.from(src, true);
  t.source.autoGenerateMipmaps = true;
  return t;
}
/** A painted pose with its robe in this colour (or as painted). */
export function skin(art: ArtId, pose: 'idle' | 'act', robe?: string): Promise<Skin> {
  const key = `${art}-${pose}-${robe ?? ''}`;
  let p = skins.get(key);
  if (!p) {
    p = paint(art, pose, robe);
    p.catch(() => skins.delete(key));
    skins.set(key, p);
  }
  return p;
}
async function paint(art: ArtId, pose: 'idle' | 'act', robe?: string): Promise<Skin> {
  const img = await image(`${ART[art][pose].src}.webp`), rule = ROBE[art];
  const h = Math.round((robe ? 760 : 1000) * ART[art][pose].size), w = Math.round((img.width * h) / img.height);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.imageSmoothingQuality = 'high';
  g.drawImage(img, 0, 0, w, h);
  if (robe && rule) {
    const px = g.getImageData(0, 0, w, h), d = px.data;
    const to = [1, 3, 5].map((i) => parseInt(robe.slice(i, i + 2), 16));
    const bare = skinCells(d, w, h);
    for (let i = 0; i < d.length; i += 4) {
      const n = i / 4;
      if (!d[i + 3] || bare[Math.floor(n / w / CELL) * Math.ceil(w / CELL) + Math.floor((n % w) / CELL)]) continue;
      const [r, gr, b] = [d[i], d[i + 1], d[i + 2]], hi = Math.max(r, gr, b), lo = Math.min(r, gr, b), span = hi - lo, sat = hi ? span / hi : 0;
      if (hi / 255 < rule.min || sat < rule.sat[0] || sat > rule.sat[1]) continue;
      if (rule.hue) {
        const hue = !span ? 0 : (60 * (hi === r ? ((gr - b) / span + 6) % 6 : hi === gr ? (b - r) / span + 2 : (r - gr) / span + 4));
        if (hue < rule.hue[0] || hue > rule.hue[1]) continue;
      }
      const f = hi / 255 / rule.ref;
      for (let k = 0; k < 3; k++) d[i + k] = f <= 1 ? to[k] * f : to[k] + (255 - to[k]) * Math.min(1, (f - 1) * 0.9);
    }
    g.putImageData(px, 0, 0);
  }
  return { tex: texture(c), canvas: c, w, h };
}

/** Faces and hands have pale highlights that look like white cloth, so cells in or beside skin are left alone. */
const CELL = 8;
function skinCells(d: Uint8ClampedArray, w: number, h: number): boolean[] {
  const cw = Math.ceil(w / CELL), ch = Math.ceil(h / CELL), n = new Float32Array(cw * ch);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], sat = (r - b) / (r || 1);
    if (d[i + 3] > 128 && r > 165 && r > g && g > b && sat > 0.19 && sat < 0.55 && (g - b) / (r - b) < 0.62) n[Math.floor(y / CELL) * cw + Math.floor(x / CELL)]++;
  }
  return Array.from(n, (_, i) => {
    const near = (r: number) => {
      let sum = 0;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) sum += n[i + dy * cw + dx] ?? 0;
      return sum / (CELL * CELL * (2 * r + 1) ** 2);
    };
    return near(1) > 0.3 || near(2) > 0.24;
  });
}
