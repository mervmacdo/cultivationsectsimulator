// The tribulation, live: storm clouds, lightning strike by strike, and the chance to step in between strikes.
import { useEffect, useState } from 'react';
import {
  NEXT_REALM, REALMS, TRIBULATION, patriarchReady, type TribulationLive, aidTribulation, closeTribulation, tribulationStrike, type TribulationAid,
} from '../sim';
import { robeColor } from './art/robe';
import type { PanelProps } from './common';

const GAP_S = 5; // seconds between strikes unless you hold

export function TribulationScene({ state, run }: PanelProps) {
  const t = state.tribulation;
  const L = t?.live;
  const d = t ? state.disciples.find((x) => x.id === t.discipleId) : undefined;
  const [left, setLeft] = useState(GAP_S);
  const [hold, setHold] = useState(false);
  const struck = L?.struck ?? 0;

  useEffect(() => setLeft(GAP_S), [struck]);
  useEffect(() => {
    if (!L || L.done || hold) return;
    const id = setInterval(() => setLeft((n) => n - 1), 1000);
    return () => clearInterval(id);
  }, [L, hold]);
  useEffect(() => {
    if (L && !L.done && !hold && left <= 0) run(tribulationStrike);
  }, [left, L, hold, run]);

  if (!t || !L) return null;
  const next = d ? NEXT_REALM[d.realm] : null;
  // After success the disciple has already risen a realm.
  const target = L.done === 'ascended' && d ? d.realm : next ?? 'foundation';
  const who = d?.name ?? 'The disciple';
  const cover = Math.min(0.9, L.shield + L.boost);
  const expect = Math.round(TRIBULATION.waveDamage[target] * (1 - cover) * (1 - Math.min(1, L.block)));
  const aid = (a: TribulationAid) => run((s) => aidTribulation(s, a));
  const stonesCost = TRIBULATION.stonesCost[target];
  const robe = d ? robeColor(d) : '#ece5d3';

  return (
    <div className="tribScene" role="dialog" aria-label="Tribulation">
      <div className="tribCard">
        <div className="tribHead">
          <strong>⚡ {who}: {REALMS[target].label} tribulation</strong>
          <span>Strike {Math.min(L.struck + (L.done ? 0 : 1), L.waves)} of {L.waves}</span>
        </div>
        <Storm L={L} robe={robe} />
        {!L.done ? (
          <>
            <p className="small tnext">Next strike in <strong>{hold ? '—' : Math.max(0, left)}s</strong> · about <strong>{expect}</strong> damage{expect >= L.hp ? <span className="bad"> · this could finish them!</span> : ''}</p>
            <div className="taids">
              <button onClick={() => aid('heal')} disabled={(state.items.healPill ?? 0) < 1 || (L.heals ?? 0) >= TRIBULATION.maxHeals}>🩹 Healing pill (+{TRIBULATION.healPill}) · {state.items.healPill ?? 0} in store, {TRIBULATION.maxHeals - (L.heals ?? 0)} more can help</button>
              <button onClick={() => aid('talisman')} disabled={(state.items.talismanCharge ?? 0) < 1 || L.block >= 0.8 || (L.tals ?? 0) >= TRIBULATION.maxTalismans}>📜 Talisman (blocks {Math.round(TRIBULATION.talismanBlock * 100)}%) · {state.items.talismanCharge ?? 0} in store, {TRIBULATION.maxTalismans - (L.tals ?? 0)} more can help</button>
              <button onClick={() => aid('stones')} disabled={L.boost > 0}>💠 Pour {stonesCost} stones into the array (+{Math.round(TRIBULATION.stonesBoost * 100)}% shield)</button>
              <button className="danger" onClick={() => aid('patriarch')} disabled={L.patriarchUsed || !patriarchReady(state)}>🧙 Take the next strike yourself (once, −{TRIBULATION.patriarchRenown} renown)</button>
            </div>
            <div className="row">
              <button onClick={() => setHold(!hold)}>{hold ? '▶ Let the storm continue' : '⏸ Hold'}</button>
              <button className="primary" onClick={() => run(tribulationStrike)}>⚡ Strike now</button>
            </div>
          </>
        ) : (
          <div className="row">
            <p className="small">{L.done === 'ascended' ? `${who} has reached ${REALMS[target].label}!` : L.done === 'died' ? `${who} did not survive.` : `${who} survives, badly burned, and can try again when healed.`}</p>
            <button className="primary" onClick={() => run(closeTribulation)}>Return to the sect</button>
          </div>
        )}
      </div>
    </div>
  );
}

/** The storm itself and what is left of the one beneath it. Shared with the patriarch's own tribulation. */
export function Storm({ L, robe, big = false }: { L: TribulationLive; robe: string; big?: boolean }) {
  const cover = Math.min(0.9, L.shield + L.boost);
  const hpPct = Math.max(0, L.hp / L.maxHp);
  return (
    <>
        <svg viewBox="0 0 360 300" className="tribSvg">
          <defs>
            <radialGradient id="tsky" cx="0.5" cy="0.1" r="1"><stop offset="0" stopColor="#3a3350" /><stop offset="1" stopColor="#0f0f1c" /></radialGradient>
            <radialGradient id="tdome"><stop offset="0.6" stopColor="#9fe3cf" stopOpacity="0" /><stop offset="1" stopColor="#9fe3cf" stopOpacity="0.8" /></radialGradient>
          </defs>
          <rect width="360" height="300" fill="url(#tsky)" />
          <g className="tclouds">
            {[0, 1, 2, 3, 4, 5].map((i) => <ellipse key={i} cx={40 + i * 56} cy={34 + (i % 2) * 10} rx="60" ry="26" fill={i % 2 ? '#2b2840' : '#3b3656'} />)}
          </g>
          <ellipse cx="180" cy="40" rx="70" ry="16" fill="#5d4f8a" opacity="0.6" className="tvortex" />
          {/* ground and array */}
          <ellipse cx="180" cy="262" rx="150" ry="26" fill="#2c3330" />
          <ellipse cx="180" cy="258" rx="80" ry="14" fill="none" stroke="#2f6f62" strokeWidth="2" />
          <ellipse cx="180" cy="258" rx="58" ry="10" fill="none" stroke="#6fd0b8" strokeWidth="1.5" className={L.boost ? 'tarray on' : 'tarray'} />
          {/* shield dome */}
          <ellipse cx="180" cy="220" rx="62" ry="58" fill="url(#tdome)" opacity={0.25 + cover} />
          {L.block > 0 && <ellipse cx="180" cy="220" rx="66" ry="62" fill="none" stroke={L.block >= 1 ? '#ffd86b' : '#f5dc5a'} strokeWidth="3" strokeDasharray="6 4" className="tspin" />}
          {/* disciple */}
          <g transform={`translate(180 232) scale(${big ? 1.25 : 1})`} className={L.done === 'died' ? 'tgone' : ''}>
            <circle r="26" fill="#ffd86b" opacity={L.done === 'ascended' ? 0.5 : 0.15} className="taura" />
            <ellipse cx="0" cy="12" rx="18" ry="8" fill={robe} stroke="#111" />
            <ellipse cx="0" cy="0" rx="11" ry="13" fill={robe} stroke="#111" />
            <circle cx="0" cy="-17" r="8" fill="#e9c9a5" stroke="#111" />
          </g>
          {/* the strike, replayed each time it lands */}
          {L.last && (
            <g key={L.struck} className="tstrike">
              <path d="M180 48 L168 100 L188 104 L170 160 L192 166 L180 205" stroke="#fff6a0" strokeWidth="5" fill="none" />
              <path d="M180 48 L168 100 L188 104 L170 160 L192 166 L180 205" stroke="#fff" strokeWidth="2" fill="none" />
              <rect width="360" height="300" fill="#fff" className="tflash" />
              <text x="230" y="190" className="tdmg">{L.last.dmg ? `−${L.last.dmg}` : 'Blocked!'}</text>
            </g>
          )}
          {L.done && (
            <text x="180" y="150" textAnchor="middle" className={`tresult ${L.done}`}>
              {L.done === 'ascended' ? 'ASCENDED' : L.done === 'died' ? 'TURNED TO ASH' : 'FALLEN'}
            </text>
          )}
        </svg>
        <div className="thp">
          <div className="tbar"><div style={{ width: `${hpPct * 100}%`, background: hpPct > 0.5 ? '#3f9d6e' : hpPct > 0.25 ? '#d0a02a' : '#c0392b' }} /></div>
          <span className="small">❤️ {Math.max(0, L.hp)} / {L.maxHp} · 🛡️ {Math.round(cover * 100)}%{L.block ? ` · blocks ${Math.round(Math.min(1, L.block) * 100)}% of next` : ''}</span>
        </div>
    </>
  );
}
