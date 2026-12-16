// Owns the live game: clock, autosave, offline catch-up. The simulation itself is in src/sim.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceDays, applyOffline, dateLabel, MS_PER_DAY, newGame, parseSave, serialize, STORAGE_KEY,
  type ActionResult, type GameState, type OfflineReport, type Speed,
} from '../sim';

const AUTOSAVE_MS = 30_000;
const TICK_MS = 200;
/** A gap longer than this (sleeping laptop, frozen tab) is treated as time away. */
const AWAY_GAP_MS = 60_000;

interface Boot {
  state: GameState;
  speed: Speed;
  report: OfflineReport | null;
  loadError: string | null;
}

function boot(): Boot {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { state: newGame(), speed: 1, report: null, loadError: null };
  try {
    const save = parseSave(raw);
    if (save.speed === 0) return { state: save.state, speed: 0, report: null, loadError: null };
    const { state, report } = applyOffline(save.state, Date.now() - save.savedAt);
    return { state, speed: save.speed, report, loadError: null };
  } catch (e) {
    // Never silently destroy a playthrough: keep the unreadable save under a backup key.
    localStorage.setItem(`${STORAGE_KEY}-backup-${Date.now()}`, raw);
    return { state: newGame(), speed: 0, report: null, loadError: (e as Error).message };
  }
}

export function useGame() {
  const [initial] = useState(boot);
  const [state, setState] = useState<GameState>(initial.state);
  const [speed, setSpeed] = useState<Speed>(initial.speed);
  const [report, setReport] = useState<OfflineReport | null>(initial.report);
  const [notice, setNotice] = useState<string | null>(
    initial.loadError ? `Your save could not be loaded (${initial.loadError}). A backup copy was kept; a new game has started.` : null,
  );
  const [dayProgress, setDayProgress] = useState(0);

  const stateRef = useRef(state);
  const speedRef = useRef(speed);
  stateRef.current = state;
  speedRef.current = speed;
  const accRef = useRef(0);
  const lastTickRef = useRef(Date.now());

  const save = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY, serialize(stateRef.current, speedRef.current));
    } catch {
      setNotice('Autosave failed: browser storage is full or blocked. Export your save to keep it safe.');
    }
  }, []);

  // Clock
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      if (speedRef.current === 0) return;
      if (delta > AWAY_GAP_MS) {
        const { state: next, report: r } = applyOffline(stateRef.current, delta);
        stateRef.current = next;
        setState(next);
        if (r) setReport(r);
        return;
      }
      accRef.current += delta * speedRef.current;
      const days = Math.floor(accRef.current / MS_PER_DAY);
      if (days > 0) {
        accRef.current -= days * MS_PER_DAY;
        const next = advanceDays(stateRef.current, days);
        stateRef.current = next;
        setState(next);
      }
      setDayProgress(accRef.current / MS_PER_DAY);
    }, TICK_MS);
    return () => clearInterval(id);
  }, []);

  // Autosave every 30 s, when the tab is hidden, and on close.
  useEffect(() => {
    const id = setInterval(save, AUTOSAVE_MS);
    const onHide = () => document.visibilityState === 'hidden' && save();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', save);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', save);
    };
  }, [save]);

  // Save right after speed changes so a pause is remembered.
  useEffect(save, [speed, save]);

  /** Apply a player action. Shows the error instead if it fails. */
  const run = useCallback((fn: (s: GameState) => ActionResult): boolean => {
    const r = fn(stateRef.current);
    if (!r.ok) {
      setNotice(r.error);
      return false;
    }
    stateRef.current = r.state;
    setState(r.state);
    return true;
  }, []);

  const exportSave = useCallback(() => {
    const blob = new Blob([serialize(stateRef.current, speedRef.current)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `sect-save-day-${stateRef.current.day}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  }, []);

  const importSave = useCallback(async (file: File) => {
    try {
      const imported = parseSave(await file.text());
      stateRef.current = imported.state;
      setState(imported.state);
      setSpeed(0);
      accRef.current = 0;
      setNotice(`Loaded ${imported.state.sectName}, ${dateLabel(imported.state.day)}. The game is paused.`);
      save();
    } catch (e) {
      setNotice(`Import failed: ${(e as Error).message}`);
    }
  }, [save]);

  const restart = useCallback(() => {
    const fresh = newGame();
    stateRef.current = fresh;
    setState(fresh);
    accRef.current = 0;
    setSpeed(1);
    save();
  }, [save]);

  return {
    state, speed, setSpeed, run, report, dismissReport: () => setReport(null),
    notice, dismissNotice: () => setNotice(null), dayProgress, exportSave, importSave, restart,
  };
}
