// Beginning again from level 1. The present sect is put away safely first, and can be taken up again.
import { useEffect, useState } from 'react';
import { dateLabel, type GameState } from '../sim';
import type { BackupInfo } from './storage';

export function NewSect({ state, first, onStart, onKeep }: { state: GameState; first: boolean; onStart: (name: string) => Promise<boolean>; onKeep: () => void }) {
  const [name, setName] = useState('Azure Cloud Sect');
  const [busy, setBusy] = useState(false);
  return (
    <div className="modalBack">
      <div className="modal newSect" role="dialog" aria-label="Start a new sect">
        <h2>🌱 {first ? 'The game has a new beginning' : 'Start a new sect'}</h2>
        <p>Four disciples, one hall, and eight days until the mountain opens. The game now turns around one thing: <b>the next big event</b>.</p>
        <ol className="small">
          <li><b>See it coming:</b> a rift, an attack or a tournament, with a date.</li>
          <li><b>Prepare:</b> choose who goes, then arm, feed and drill them. Every button shows what it does to your odds.</li>
          <li><b>Risk it,</b> and make the calls while they are out.</li>
          <li><b>Share the spoils.</b> Those you pass over will remember.</li>
          <li><b>Grow:</b> the next one is bigger.</li>
        </ol>
        <label className="small">Name your sect<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
        <p className="small good">🔒 {state.sectName} ({dateLabel(state.day)}) is put away safely first. You can go back to it from the ☰ menu.</p>
        <button className="primary big" disabled={busy || !name.trim()} onClick={async () => { setBusy(true); if (!(await onStart(name.trim()))) setBusy(false); }}>{busy ? 'Putting your sect away safely…' : 'Begin from level 1'}</button>
        <button className="big" disabled={busy} onClick={onKeep}>{first ? `Keep playing ${state.sectName}` : 'Cancel'}</button>
      </div>
    </div>
  );
}

/** Earlier sects, to go back to. Going back puts the present one away in the same way. */
export function EarlierSects({ list, onLoad }: { list: () => Promise<BackupInfo[]>; onLoad: (id: string) => Promise<void> }) {
  const [all, setAll] = useState<BackupInfo[] | null>(null);
  useEffect(() => { list().then(setAll).catch(() => setAll([])); }, [list]);
  if (!all) return <p className="hint">Looking for earlier sects…</p>;
  if (!all.length) return <p className="hint">No earlier sects put away yet.</p>;
  return <>{all.map((b) => <button key={b.id} onClick={() => onLoad(b.id)}>↩ {b.label}</button>)}</>;
}
