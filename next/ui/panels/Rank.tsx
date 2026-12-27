// The sect's rank: where it stands, what it must do to rise, and the promotion trial.
import { BUILDINGS, HUNT_GROUNDS, SECT_RANKS, TRIAL, beginTrial, rankGoals, trialFor, trialOdds } from '../../sim';
import { type PanelProps } from '../common';

export function RankCard({ state, run }: PanelProps) {
  const r = state.sectRank ?? 0;
  const info = SECT_RANKS[r];
  const next = SECT_RANKS[r + 1];
  const goals = rankGoals(state);
  const trial = trialFor(state);
  const ready = goals.every((g) => g.done);
  const wait = (state.trialAfter ?? 0) - state.day;
  const odds = trial ? Math.round(trialOdds(trial) * 100) : 0;
  return (
    <div className="rankCard">
      <div className="rankHead">
        <span className="rankFlags">{'🎌'.repeat(r + 1)}</span>
        <div>
          <b>Rank {r + 1}: {info.label}</b>
          <div className="small muted">{info.aim}</div>
        </div>
      </div>
      {next ? (
        <>
          <div className="small"><b>To become a {next.label}:</b></div>
          <ul className="goals">
            {goals.map((g) => (
              <li key={g.text} className={g.done ? 'done' : ''}>
                <span>{g.done ? '✓' : '○'} {g.text}</span>
                <span className="gnum">{Math.min(g.have, g.need)}/{g.need}</span>
                <span className="gbar"><span style={{ width: `${Math.min(100, (100 * g.have) / g.need)}%` }} /></span>
              </li>
            ))}
          </ul>
          {trial && (
            <div className="small trialBox">
              <b>Promotion trial: {trial.label}.</b> {trial.text} Now {Math.round(trial.score)} against {trial.need}: <b>{odds}% to pass</b>.
              {' '}Fail and the sect loses {Math.round(TRIAL.failStones * 100)}% of its stones and {TRIAL.failRenown} renown, and waits {TRIAL.cooldown} days.
            </div>
          )}
          {state.trial ? (
            <p className="small good">⚔️ {trial?.label} under way: judged in {state.trial.ends - state.day} days. Odds now {odds}%.</p>
          ) : (
            <button className="primary" disabled={!ready || wait > 0} onClick={() => run((s) => beginTrial(s))}>
              {wait > 0 ? `Recovering face: ${wait} days` : ready ? `Begin ${trial?.label} (${odds}%)` : 'Meet every goal to call the trial'}
            </button>
          )}
          <div className="small muted">
            Rising opens: {[...next.buildings.map((b) => BUILDINGS[b].label), `Main Hall level ${next.hallMax}`, ...next.hunts.map((h) => HUNT_GROUNDS[h].label)].join(', ')}.
          </div>
        </>
      ) : (
        <p className="small">The highest rank in the region. A branch sect on the continent comes with the continent itself.</p>
      )}
    </div>
  );
}
