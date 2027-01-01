// Speicherung im Browser (IndexedDB). Alles bleibt auf dem Gerät.
import { migrateProfile, type Profile } from './game';

const DB = 'rechen-arena';
const STORE = 'profiles';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const req = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(req.result);
    t.onerror = () => reject(t.error);
  });
}

// Gespeicherte Profile werden beim Laden ergänzt, nie ersetzt: Fächer, XP und Serie bleiben erhalten.
export const loadProfiles = async (): Promise<Profile[]> =>
  (await tx<Profile[]>('readonly', (s) => s.getAll() as IDBRequest<Profile[]>)).map(migrateProfile);
export const saveProfile = (p: Profile) => tx('readwrite', (s) => s.put(p));
export const deleteProfile = (id: string) => tx('readwrite', (s) => s.delete(id));

/** Bittet Safari, die Daten nicht automatisch zu löschen. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist();
  } catch {
    /* egal */
  }
}

// ---------- Sicherung als Datei ----------

export function exportBackup(profiles: Profile[]) {
  const blob = new Blob([JSON.stringify({ app: 'rechen-arena', version: 1, profiles }, null, 1)], {
    type: 'application/json',
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `rechen-arena-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function importBackup(file: File): Promise<Profile[]> {
  const data = JSON.parse(await file.text());
  if (data?.app !== 'rechen-arena' || !Array.isArray(data.profiles)) throw new Error('Keine Rechen-Arena-Sicherung');
  const profiles = (data.profiles as Partial<Profile>[]).map((p) => migrateProfile(p as Profile));
  for (const p of profiles) await saveProfile(p);
  return profiles;
}
