// Merv's painted buildings and garden objects, placed by the middle of their foot.
import { T } from './World';

const url = (name: string) => new URL(`sect/${name}`, document.baseURI).href;
/** Width over height of each picture in next/public/sect. */
const RATIO = {
  'hall-1': 560 / 390, 'hall-2': 640 / 556, 'hall-3': 700 / 820, wing1: 400 / 279, wing2: 400 / 348,
  pine: 240 / 231, blossom: 240 / 238, maple: 240 / 232, darktree: 200 / 193, bamboo: 220 / 244, pavilion: 320 / 362, lion: 120 / 186, censer: 170 / 206, rock: 130 / 244,
};
export type Garden = 'pine' | 'blossom' | 'maple' | 'darktree' | 'bamboo' | 'pavilion' | 'lion' | 'censer' | 'rock';
export const REGION_MAP = url('region.jpg');

function Painted({ name, ratio, x, y, w, flip = false }: { name: string; ratio: number; x: number; y: number; w: number; flip?: boolean }) {
  const h = w / ratio;
  return (
    <g transform={`translate(${x * T} ${y * T})${flip ? ' scale(-1 1)' : ''}`}>
      <ellipse cx={w * 1} cy={-w * 0.25} rx={w * T * 0.44} ry={w * T * 0.07} fill="#000" opacity="0.2" />
      <image href={url(`${name}.webp`)} x={(-w / 2) * T} y={-h * T} width={w * T} height={h * T} />
    </g>
  );
}

/** A garden object, w tiles wide, standing at x, y. */
export const Prop = ({ kind, x, y, w, flip }: { kind: Garden; x: number; y: number; w: number; flip?: boolean }) => <Painted name={kind} ratio={RATIO[kind]} x={x} y={y} w={w} flip={flip} />;

/** Which painting shows this Main Hall level. */
export const hallStage = (level: number) => (level >= 5 ? 3 : level >= 3 ? 2 : 1) as 1 | 2 | 3;
export const hallPicture = (level: number) => ({ href: url(`hall-${hallStage(level)}.webp`), ratio: RATIO[`hall-${hallStage(level)}`] });
/** Main Hall in three stages; each level also makes it a little wider. */
export function Hall({ x, y, level }: { x: number; y: number; level: number }) {
  const st = hallStage(level);
  return <Painted name={`hall-${st}`} ratio={RATIO[`hall-${st}`]} x={x} y={y} w={[0, 9, 10, 10, 11, 10.6, 11.4][Math.min(6, level)]} />;
}
/** The other halls: the same paintings with their own roof colour. */
export function Wing({ kind, x, y, level }: { kind: 'library' | 'alchemy' | 'talisman' | 'forge' | 'hall'; x: number; y: number; level: number }) {
  const st = level >= 3 ? 2 : 1;
  return <Painted name={`${kind}-${st}`} ratio={kind === 'hall' ? RATIO['hall-1'] : st === 2 ? RATIO.wing2 : RATIO.wing1} x={x} y={y} w={kind === 'hall' ? 4.2 : 5.6 + ((level - 1) % 2) * 0.5 + (level >= 5 ? 0.4 : 0)} />;
}
