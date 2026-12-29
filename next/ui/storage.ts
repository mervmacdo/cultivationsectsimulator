// Where saves live. On GitHub Pages: browser localStorage. Inside a Claude artifact,
// localStorage may be missing, so saves go to the artifact's per-person database
// (private to the signed-in viewer) with localStorage as a fallback.
import { STORAGE_KEY } from '../sim';

export interface BackupInfo { id: string; label: string; savedAt: number }

export interface SaveStore {
  /** Puts a copy away under its own name and reads it back. Throws unless the copy is really there. */
  backup(text: string, label: string): Promise<void>;
  backups(): Promise<BackupInfo[]>;
  loadBackup(id: string): Promise<string>;
  /** Shown to the player so they know where their game is kept. */
  label: string;
  load(): Promise<string | null>;
  save(text: string): Promise<void>;
  /** Offers the save as a file. Returns a message for the player. */
  exportFile(filename: string, text: string): Promise<string>;
}

type ClaudeRuntime = { use(name: string): Promise<any> };
const claude = (globalThis as { claude?: ClaudeRuntime }).claude;

function withTimeout<T>(p: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

const local = {
  get(): string | null {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  },
  set(text: string): boolean {
    try {
      localStorage.setItem(STORAGE_KEY, text);
      return true;
    } catch {
      return false;
    }
  },
};

const BACKUPS = `${STORAGE_KEY}-earlier`;
const newest = (l: BackupInfo[]) => [...l].sort((a, b) => b.savedAt - a.savedAt);
const localBackups = {
  async backup(text: string, label: string) {
    const info = { id: `earlier-${Date.now()}`, label, savedAt: Date.now() };
    localStorage.setItem(`${STORAGE_KEY}-${info.id}`, text);
    if (localStorage.getItem(`${STORAGE_KEY}-${info.id}`) !== text) throw new Error('The copy could not be read back.');
    localStorage.setItem(BACKUPS, JSON.stringify([...(JSON.parse(localStorage.getItem(BACKUPS) ?? '[]') as BackupInfo[]), info]));
  },
  async backups() { return newest(JSON.parse(localStorage.getItem(BACKUPS) ?? '[]') as BackupInfo[]); },
  async loadBackup(id: string) {
    const text = localStorage.getItem(`${STORAGE_KEY}-${id}`);
    if (!text) throw new Error('That sect could not be found.');
    return text;
  },
};

function downloadViaAnchor(filename: string, text: string): string {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
  return `Saved ${filename}.`;
}

async function copyFallback(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return 'Save copied to the clipboard. Paste it into a note or file to keep it.';
  } catch {
    return 'This browser blocked both downloads and the clipboard, so the save could not be exported here.';
  }
}

function browserStore(): SaveStore {
  return {
    label: 'this browser',
    ...localBackups,
    load: async () => local.get(),
    save: async (text) => {
      if (!local.set(text)) throw new Error('Browser storage is full or blocked.');
    },
    exportFile: async (filename, text) => downloadViaAnchor(filename, text),
  };
}

async function artifactStore(rt: ClaudeRuntime): Promise<SaveStore> {
  const [db, user, downloads] = await Promise.all([
    withTimeout(rt.use('db'), 10_000, null),
    withTimeout(rt.use('user'), 10_000, null),
    withTimeout(rt.use('downloads'), 10_000, null),
  ]);
  const id: string | null = user ? await withTimeout(user.id() as Promise<string>, 10_000, null).catch(() => null) : null;
  const doc = db && id ? db.doc(`data/users/${id}/save-next`) : null;
  let lastWritten: string | null = null;
  let inFlight = false;

  const at = (name: string) => db.doc(`data/users/${id}/${name}`);
  const listed = async (): Promise<BackupInfo[]> => {
    const snap = await at('earlier-sects').get();
    return snap.exists ? ((snap.data().list as BackupInfo[]) ?? []) : [];
  };
  const kept = doc ? {
    async backup(text: string, label: string) {
      const info = { id: `earlier-${Date.now()}`, label, savedAt: Date.now() };
      const list = await listed();
      await at(info.id).set({ text, label, savedAt: info.savedAt });
      const back = await at(info.id).get();
      if (!back.exists || back.data().text !== text) throw new Error('The copy could not be read back.');
      await at('earlier-sects').set({ list: [...list, info] });
    },
    async backups() { return newest(await listed()); },
    async loadBackup(bid: string) {
      const snap = await at(bid).get();
      if (!snap.exists) throw new Error('That sect could not be found.');
      return snap.data().text as string;
    },
  } : localBackups;

  return {
    ...kept,
    label: doc ? 'your Claude account' : 'this browser',
    async load() {
      if (doc) {
        try {
          const snap = await doc.get();
          if (snap.exists && typeof snap.data().text === 'string') return snap.data().text as string;
        } catch {
          /* fall through to the browser copy */
        }
      }
      return local.get();
    },
    async save(text) {
      local.set(text);
      if (!doc) return;
      if (text === lastWritten || inFlight) return; // one write at a time, only on change
      inFlight = true;
      try {
        await doc.set({ text, savedAt: Date.now() });
        lastWritten = text;
      } finally {
        inFlight = false;
      }
    },
    async exportFile(filename, text) {
      if (downloads) {
        try {
          await downloads.save({ filename, data: text });
          return `Saved ${filename}.`;
        } catch {
          /* declined or refused: offer the clipboard instead */
        }
      }
      return copyFallback(text);
    },
  };
}

export function openStore(): Promise<SaveStore> {
  return claude ? artifactStore(claude) : Promise.resolve(browserStore());
}
