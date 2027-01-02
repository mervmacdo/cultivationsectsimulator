// A disciple drawn from their data: path sets the held item and accent, realm and layer set the robe,
// realm sets the aura. Looks (skin, hair) come from a hash of their id so they never change.
import type { Disciple, Talent as Path } from '../../sim';
import { TALENTS as PATHS, realmIndex } from '../../sim';
import { robeColor } from './robe';
import { FIG, artOf, useFigure } from './figures';
import { BLADE, WOODEN } from './weapon';

const INK = '#1f2522';
const SKINS = ['#f1d5b5', '#e2b98f', '#c99368'];
const HAIRS = ['long', 'bun', 'short', 'crown'] as const;

function hash(s: string): number {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  return h;
}

export function rankOf(d: Pick<Disciple, 'realm' | 'layer'>): 'outer' | 'inner' | 'core' {
  if (d.realm !== 'qi') return 'core';
  return d.layer >= 6 ? 'inner' : 'outer';
}

export const RANK_LABEL = { outer: 'Outer disciple', inner: 'Inner disciple', core: 'Core disciple' };

function robeColors(d: Disciple): { robe: string; trim: string } {
  // Same robe as in the sect view: realm colour, deeper with each layer; elders in purple.
  return { robe: robeColor(d), trim: realmIndex(d.realm) >= 2 ? '#b8862b' : PATHS[d.talent].color };
}

function auraSize(d: Disciple): number {
  return realmIndex(d.realm) >= 2 ? 120 + d.layer * 6 : d.realm === 'foundation' ? 56 + d.layer * 6 : 14 + d.layer * 4;
}

function Item({ path, accent, blade }: { path: Path; accent: string; blade: string }) {
  switch (path) {
    case 'sword':
      return (
        <g>
          <line x1="122" y1="146" x2="150" y2="52" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <line x1="122" y1="146" x2="150" y2="52" stroke={blade} strokeWidth="4" strokeLinecap="round" />
          <line x1="113" y1="138" x2="133" y2="144" stroke={INK} strokeWidth="4" strokeLinecap="round" />
        </g>
      );
    case 'alchemy':
      return (
        <g>
          <circle cx="130" cy="156" r="12" fill="#c08a3e" />
          <circle cx="130" cy="138" r="7" fill="#c08a3e" />
          <rect x="127" y="126" width="6" height="6" fill="#6b4a1f" />
          <path d="M130 120 q-6 -10 2 -18 q6 -8 -2 -16" stroke="#9fb5ad" strokeWidth="2" fill="none" />
        </g>
      );
    case 'formation':
      return (
        <g>
          <circle cx="80" cy="24" r="17" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="4 3" />
          <path d="M80 9 L93 32 L67 32 Z" fill="none" stroke={accent} strokeWidth="1.5" />
        </g>
      );
    case 'beast':
      return (
        <g>
          <path d="M14 186 q2 -22 16 -28 l4 -10 l5 9 q10 0 14 8 l8 4 q-4 6 -10 5 q-2 12 -8 12 Z" fill="#8a8f96" />
          <circle cx="38" cy="160" r="1.6" fill={INK} />
          <path d="M14 186 q-10 -6 -8 -18" stroke="#8a8f96" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      );
    case 'body':
      return (
        <g>
          <rect x="30" y="138" width="16" height="12" rx="3" fill="#e8e0cf" stroke={INK} strokeWidth="1.5" />
          <rect x="114" y="138" width="16" height="12" rx="3" fill="#e8e0cf" stroke={INK} strokeWidth="1.5" />
        </g>
      );
    case 'talisman':
      return (
        <g>
          <g transform="rotate(-12 136 70)">
            <rect x="128" y="52" width="14" height="34" fill="#e9cf6a" />
            <path d="M135 58 v22 M131 64 h8 M131 72 h8" stroke="#b3362a" strokeWidth="1.6" />
          </g>
          <g transform="rotate(10 24 92)">
            <rect x="17" y="76" width="14" height="34" fill="#e9cf6a" />
            <path d="M24 82 v22 M20 88 h8" stroke="#b3362a" strokeWidth="1.6" />
          </g>
        </g>
      );
  }
}

export function Portrait({ d, size = 120 }: { d: Disciple; size?: number }) {
  const h = hash(d.id + d.name);
  const skin = SKINS[h % SKINS.length];
  const hair = d.talent === 'body' ? 'shaved' : HAIRS[(h >>> 3) % HAIRS.length];
  const { robe, trim } = robeColors(d);
  const accent = rankOf(d) === 'core' ? '#b8862b' : PATHS[d.talent].color;
  const blade = d.weapon ? BLADE[d.weapon] ?? BLADE.ironSword : WOODEN;
  const a = auraSize(d);
  const injured = d.injuryDays > 0;
  const art = artOf(d);
  const painted = useFigure(art, 'stand', robe, blade);
  if (painted) return (
    <svg viewBox="0 0 160 200" width={size} height={size * 1.25} role="img" aria-label={`${d.name}, ${PATHS[d.talent].label} path`}>
      <ellipse cx="80" cy="112" rx={Math.min(80, a)} ry={Math.min(100, a * 1.25)} fill={accent} opacity="0.2" />
      {/* Head to hips: at this size the face and the robe are what tell people apart. */}
      <image href={painted} x={80 - 430 * FIG[art].stand.ratio * 0.5} y="6" width={430 * FIG[art].stand.ratio} height="430" />
      {injured && <rect x="70" y="34" width="44" height="9" rx="2" fill="#f4f1ea" stroke="#a3402f" transform="rotate(-8 90 38)" />}
    </svg>
  );
  const cap = 'M61 70 Q60 50 80 50 Q100 50 99 70 Q92 58 80 58 Q68 58 61 70 Z';
  return (
    <svg viewBox="0 0 160 200" width={size} height={size * 1.25} role="img" aria-label={`${d.name}, ${PATHS[d.talent].label} path`}>
      <ellipse cx="80" cy="112" rx={a} ry={a * 1.25} fill={accent} opacity="0.16" />
      <ellipse cx="80" cy="112" rx={a * 0.72} ry={a * 0.9} fill={accent} opacity="0.14" />
      <ellipse cx="80" cy="190" rx="36" ry="5" fill={INK} opacity="0.15" />
      {/* Sword cultivators hold theirs; everyone else wears it across the back. */}
      {d.weapon && d.talent !== 'sword' && (
        <g>
          <line x1="122" y1="34" x2="44" y2="168" stroke={INK} strokeWidth="8" strokeLinecap="round" />
          <line x1="122" y1="34" x2="44" y2="168" stroke={blade} strokeWidth="5" strokeLinecap="round" />
          <line x1="100" y1="50" x2="120" y2="62" stroke="#6b4b2a" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}
      {hair === 'long' && <path d="M60 64 Q54 100 64 118 L96 118 Q106 100 100 64 Z" fill={INK} />}
      <path d="M56 94 L32 142 L46 150 L64 112 Z" fill={robe} stroke={trim} strokeWidth="2" />
      <path d="M104 94 L128 142 L114 150 L96 112 Z" fill={robe} stroke={trim} strokeWidth="2" />
      <path d="M56 92 Q80 84 104 92 L118 186 Q80 194 42 186 Z" fill={robe} stroke="#b9ad94" strokeWidth="1" />
      <path d="M80 92 L80 188" stroke={trim} strokeWidth="1.5" opacity="0.6" />
      <path d="M68 89 L80 110 L92 89" stroke={trim} strokeWidth="3" fill="none" />
      <rect x="51" y="120" width="58" height="9" fill={trim} />
      <rect x="74" y="76" width="12" height="14" fill={skin} />
      <circle cx="80" cy="68" r="17" fill={skin} />
      <path d="M72 70 h4 M84 70 h4" stroke={INK} strokeWidth="2" strokeLinecap="round" />
      {hair === 'bun' && (
        <>
          <circle cx="80" cy="46" r="9" fill={INK} />
          <path d={cap} fill={INK} />
        </>
      )}
      {hair === 'crown' && (
        <>
          <path d={cap} fill={INK} />
          <rect x="72" y="40" width="16" height="10" rx="2" fill="#b8862b" />
        </>
      )}
      {(hair === 'short' || hair === 'long') && <path d="M61 72 Q58 50 80 50 Q102 50 99 72 Q94 60 80 59 Q66 60 61 72 Z" fill={INK} />}
      {hair === 'shaved' && <path d="M62 64 Q64 52 80 52 Q96 52 98 64" fill="none" stroke="#6b6257" strokeWidth="2" strokeDasharray="1 3" />}
      <Item path={d.talent} accent={accent} blade={blade} />
      {injured && (
        <g>
          <rect x="62" y="60" width="36" height="7" rx="2" fill="#f4f1ea" stroke="#c9bfa8" transform="rotate(-8 80 63)" />
          <path d="M120 40 l8 -8 M124 44 l10 -4" stroke="#a3402f" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}
