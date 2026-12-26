import { useState } from 'react';
import {
  AMBITIONS, REWARD_COST, attemptBreakthrough, breakthroughChance, canBreakthrough, capacity, dailyQi, disciplePower,
  rewardDisciple, status, giveHealingPill, giveQiPill,
} from '../../sim';
import { Bar, DiscipleSummary, QiBar, statusText, type PanelProps } from '../common';
import { DutySelect, dutyProgress } from './Duties';

export function DisciplesPanel({ state, run }: PanelProps) {
  const [usePill, setUsePill] = useState<Record<string, boolean>>({});
  if (state.disciples.length === 0) {
    return <p className="empty">The sect stands empty. Visit the Gate to recruit disciples.</p>;
  }
  return (
    <div>
      <p className="muted">
        {state.disciples.length} / {capacity(state)} disciples. Upkeep: {state.disciples.length} 💠 per day.
      </p>
      <div className="cards">
        {state.disciples.map((d) => {
          const st = status(d);
          const ready = canBreakthrough(d);
          const pill = !!usePill[d.id] && state.pills.foundation > 0;
          const t = d.treasureId ? state.treasures.find((x) => x.id === d.treasureId) : undefined;
          return (
            <div key={d.id} className={`card ${ready ? 'ready' : ''}`}>
              <DiscipleSummary d={d} />
              <QiBar d={d} />
              <div className="row small">
                <DutySelect state={state} d={d} run={run} />
                {dutyProgress(d) && <span className="muted">{dutyProgress(d)}</span>}
              </div>
              <div className="row small">
                <span>{statusText(d)}</span>
                {st === 'cultivating' && <span className="muted">+{dailyQi(state, d).toFixed(1)} qi/day</span>}
                {d.qiPillDays > 0 && <span className="buff">💊 {d.qiPillDays}d</span>}
              </div>
              <div className="row small">
                <span title="Expedition power">⚔️ {Math.round(disciplePower(state, d))}</span>
                <span title="Contribution points">🏅 {Math.floor(d.contribution)}</span>
                <span title="Own spirit stones">👛 {d.purse}</span>
                {t && <span title={`+${t.power} power`}>💎 {t.name}</span>}
              </div>
              {d.ambition && (
                <div className="small muted">
                  Ambition: {AMBITIONS[d.ambition.kind].text(d.ambition.goal)} ({d.ambition.progress}/{d.ambition.goal})
                </div>
              )}
              <div className="row small loyalty">
                <span>Loyalty</span>
                <Bar value={d.loyalty} max={100} className={d.loyalty < 30 ? 'low' : ''} />
                <span>{Math.floor(d.loyalty)}</span>
              </div>
              {ready && (
                <div className="breakthrough">
                  <div>
                    Foundation breakthrough: <strong>{Math.round(breakthroughChance(d, pill) * 100)}%</strong>
                  </div>
                  {state.pills.foundation > 0 && (
                    <label className="small">
                      <input
                        type="checkbox"
                        checked={pill}
                        onChange={(e) => setUsePill({ ...usePill, [d.id]: e.target.checked })}
                      />{' '}
                      Use Foundation Pill ({state.pills.foundation})
                    </label>
                  )}
                  <button className="primary" onClick={() => run((s) => attemptBreakthrough(s, d.id, pill))}>
                    Attempt breakthrough
                  </button>
                  <div className="muted small">Failure halves qi and injures; the worst 5% of rolls cripple for a year.</div>
                </div>
              )}
              <div className="actions">
                <button
                  disabled={state.pills.qiGathering < 1 || st === 'expedition'}
                  onClick={() => run((s) => giveQiPill(s, d.id))}
                  title="+50% qi for 10 days"
                >
                  💊 Qi pill ({state.pills.qiGathering})
                </button>
                <button
                  disabled={state.pills.healing < 1 || st !== 'recovering'}
                  onClick={() => run((s) => giveHealingPill(s, d.id))}
                  title="Halves remaining recovery"
                >
                  🩹 Heal ({state.pills.healing})
                </button>
                <button
                  disabled={state.resources.stones < REWARD_COST || d.loyalty >= 100}
                  onClick={() => run((s) => rewardDisciple(s, d.id))}
                  title="+15 loyalty"
                >
                  🎁 Reward ({REWARD_COST}💠)
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
