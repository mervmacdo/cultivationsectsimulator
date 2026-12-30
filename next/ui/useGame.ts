// Owns the live game: clock, autosave, offline catch-up. The simulation itself is in src/sim.
import { useCallback, useEffect, useRef, useState } from 'react';
import { openStore, type SaveStore } from './storage';
import { describe, type Result } from './feedback';
import {
  advanceDays, applyOffline, dateLabel, MS_PER_DAY, newGame, parseSave, serialize, STORAGE_KEY,
  type ActionResult, type GameState, type OfflineReport, type Speed,
} from '../sim';

const AUTOSAVE_MS = 30_000;
const TICK_MS = 100;
/** A gap longer than this (sleeping laptop, frozen tab) is treated as time away. */
const AWAY_GAP_MS = 60_000;

/** The first morning: word of the rift is already out, so there is something to get ready for at once. */
const firstDay = (s: GameState) => advanceDays(s, 1, { interactive: true });

export interface Boot {
  store: SaveStore;
  state: GameState;
  speed: Speed;
  report: OfflineReport | null;
  loadError: string | null;
}

/** Loads the saved game (or starts a new one) and applies time passed while away. */
export async function boot(): Promise<Boot> {
  const store = await openStore();
  const raw = await store.load();
  if (!raw) return { store, state: firstDay(newGame()), speed: 0, report: null, loadError: null };
  try {
    const save = parseSave(raw);
    if (save.speed === 0) return { store, state: save.state, speed: 0, report: null, loadError: null };
    const { state, report } = applyOffline(save.state, Date.now() - save.savedAt);
    return { store, state, speed: save.speed, report, loadError: null };
  } catch (e) {
    // Never silently destroy a playthrough: keep the unreadable save under a backup key.
    try {
      localStorage.setItem(`${STORAGE_KEY}-backup-${Date.now()}`, raw);
    } catch {
      /* storage unavailable */
    }
    return { store, state: newGame(), speed: 0, report: null, loadError: (e as Error).message };
  }
}

export function useGame(initial: Boot) {
  const { store } = initial;
  const [state, setState] = useState<GameState>(initial.state);
  const [speed, setSpeed] = useState<Speed>(initial.speed);
  const [report, setReport] = useState<OfflineReport | null>(initial.report);
  const [notice, setNotice] = useState<string | null>(
    initial.loadError ? `Your save could not be loaded (${initial.loadError}). A backup copy was kept; a new game has started.` : null,
  );
  const [dayProgress, setDayProgress] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const resultId = useRef(0);
  const saveSoon = useRef(0);

  const stateRef = useRef(state);
  const speedRef = useRef(speed);
  stateRef.current = state;
  speedRef.current = speed;
  const accRef = useRef(0);
  const lastTickRef = useRef(Date.now());

  const save = useCallback(() => {
    store.save(serialize(stateRef.current, speedRef.current)).catch(() => {
      setNotice('Autosave failed. Export your save to keep it safe.');
    });
  }, [store]);

  // Clock
  useEffect(() => {
    const id = setInterval(() => {
      const now = Date.now();
      const delta = now - lastTickRef.current;
      lastTickRef.current = now;
      if (speedRef.current === 0 || stateRef.current.tribulation?.live || stateRef.current.battle || stateRef.current.skirmish || stateRef.current.reveals?.length || stateRef.current.reckonings?.length || stateRef.current.haul || stateRef.current.patriarch.trib) return;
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
        const next = advanceDays(stateRef.current, days, { interactive: true });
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
  const run = useCallback((fn: (s: GameState) => ActionResult, quiet = false): boolean => {
    const before = stateRef.current;
    const r = fn(before);
    if (!r.ok) {
      // Shown in the result card, which sits where the player is looking (the notice bar is far up on a phone).
      setResult({ id: ++resultId.current, ok: false, title: "Can't do that", lines: [r.error] });
      return false;
    }
    if (!quiet) setResult({ id: ++resultId.current, ok: true, ...describe(before, r.state) });
    stateRef.current = r.state;
    setState(r.state);
    // A choice is kept even if the app is closed right after it, not only at the next autosave.
    window.clearTimeout(saveSoon.current);
    saveSoon.current = window.setTimeout(save, 1000);
    return true;
  }, [save]);

  const dismissResult = useCallback(() => setResult(null), []);

  const exportSave = useCallback(async () => {
    const text = serialize(stateRef.current, speedRef.current);
    setNotice(await store.exportFile(`sect-save-day-${stateRef.current.day}.json`, text));
  }, [store]);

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

  /** Puts the present sect away. Nothing is replaced unless the copy was read back intact. */
  const putAway = useCallback(async (): Promise<boolean> => {
    const s = stateRef.current;
    const paused = speedRef.current;
    speedRef.current = 0; // the copy is of this very moment
    try {
      await store.backup(serialize(s, 0), `${s.sectName}, ${dateLabel(s.day)}`);
      return true;
    } catch (e) {
      speedRef.current = paused;
      setNotice(`Your sect could not be put away safely (${(e as Error).message}), so nothing was changed. Export your save first, then try again.`);
      return false;
    }
  }, [store]);

  const take = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    accRef.current = 0;
    setSpeed(0);
    setReport(null);
    save();
    window.setTimeout(save, 3000); // again, in case another write was still under way
  }, [save]);

  const startNew = useCallback(async (name: string): Promise<boolean> => {
    if (!(await putAway())) return false;
    const fresh = newGame();
    fresh.sectName = name.slice(0, 40);
    take(firstDay(fresh));
    return true;
  }, [putAway, take]);

  const goBack = useCallback(async (id: string) => {
    try {
      const old = parseSave(await store.loadBackup(id)).state; // readable before anything is touched
      old.begun = true;
      if (!(await putAway())) return;
      take(old);
      setNotice(`Back at ${old.sectName}, ${dateLabel(old.day)}. The game is paused.`);
    } catch (e) {
      setNotice(`That sect could not be opened: ${(e as Error).message}`);
    }
  }, [store, putAway, take]);
  const earlier = useCallback(() => store.backups(), [store]);

  return {
    state, speed, setSpeed, run, report, dismissReport: () => setReport(null),
    notice, dismissNotice: () => setNotice(null), result, dismissResult, dayProgress, exportSave, importSave, startNew, goBack, earlier, storeLabel: store.label,
  };
}
