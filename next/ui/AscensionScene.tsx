// The patriarch's own tribulation, struck by hand: nothing falls until you say so.
import { NEXT_REALM, REALMS, TRIBULATION, aidAscension, ascensionStrike, closeAscension, standIn, type AscensionAid } from '../sim';
import { realmRobe } from './art/robe';
import { Storm } from './TribulationScene';
import type { PanelProps } from './common';

export function AscensionScene({ state, run }: PanelProps) {
  const p = state.patriarch;
  const L = p.trib;
  if (!L) return null;
  const target = L.done === 'ascended' ? p.realm : NEXT_REALM[p.realm]!;
  const aid = (a: AscensionAid) => run((s) => aidAscension(s, a), true);
  const expect = Math.round(TRIBULATION.waveDamage[target] * (1 - Math.min(0.9, L.shield + L.boost)) * (1 - Math.min(1, L.block)));
  const items = state.items;
  const elder = standIn(state);
  return (
    <div className="tribScene" role="dialog" aria-label="Your tribulation">
      <div className="tribCard">
        <div className="tribHead">
          <strong>⚡ Your {REALMS[target].label} tribulation</strong>
          <span>Strike {Math.min(L.struck + (L.done ? 0 : 1), L.waves)} of {L.waves}</span>
        </div>
        <Storm L={L} robe={realmRobe(p.realm, 9)} big />
        {!L.done ? (
          <>
            <p className="small tnext">The next strike should hit for about <strong>{expect}</strong>, give or take a third.{expect * 1.3 >= L.hp && <span className="bad"> It could break you.</span>}</p>
            <div className="taids">
              <button onClick={() => aid('heal')} disabled={!items.healPill || (L.heals ?? 0) >= TRIBULATION.maxHeals}>🩹 Healing pill (+{TRIBULATION.healPill}) · {items.healPill ?? 0} in store, {TRIBULATION.maxHeals - (L.heals ?? 0)} more can help</button>
              <button onClick={() => aid('talisman')} disabled={!items.talismanCharge || L.block >= 0.8 || (L.tals ?? 0) >= TRIBULATION.maxTalismans}>📜 Talisman (blocks {TRIBULATION.talismanBlock * 100}%) · {items.talismanCharge ?? 0} in store, {TRIBULATION.maxTalismans - (L.tals ?? 0)} more can help</button>
              <button onClick={() => aid('stones')} disabled={L.boost > 0}>💠 Pour {TRIBULATION.stonesCost[target]} stones into the array</button>
              <button className="danger" onClick={() => aid('elder')} disabled={!!L.elder || !elder}>{L.elder ? '🙇 A disciple has already stood with you' : elder ? `🙇 Let ${elder.name} take the next strike (badly hurt)` : '🙇 No disciple at Foundation can stand with you'}</button>
            </div>
            <button className="primary wide" onClick={() => run(ascensionStrike, true)}>⚡ Face the next strike</button>
          </>
        ) : (
          <>
            <p className="small">{L.done === 'ascended'
              ? `You open your eyes and the whole valley is kneeling. You have reached ${REALMS[target].label}, and the disciples behind you can see the road.`
              : `You wake in the hall with the healers over you. Half your qi is gone, and for ${p.hurt} days the sect must stand without you.`}</p>
            <button className="primary wide" onClick={() => run(closeAscension, true)}>Return to the sect</button>
          </>
        )}
      </div>
    </div>
  );
}
