// Leitner-System mit fünf Fächern. Richtig und schnell steigt auf,
// richtig aber langsam bleibt, falsch fällt zurück in Fach 1.

export interface CardState {
  box: number; // 1 bis 5
  due: number; // Tag (siehe today()), ab dem die Karte wieder dran ist
  seen: number;
  right: number;
  wrong: number;
}

/** Wiederholungsabstand in Tagen je Fach (Index = Fach). */
export const INTERVALS = [0, 0, 1, 3, 7, 21];
export const MAX_BOX = 5;
/** Höchstens so viele Karten liegen gleichzeitig in Fach 1. */
export const MAX_BOX1 = 12;
export const SESSION_SIZE = 20;

/** Lokaler Kalendertag als fortlaufende Zahl. */
export function today(now: Date = new Date()): number {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
}

export function answer(
  prev: CardState | undefined,
  correct: boolean,
  fast: boolean,
  day: number,
): CardState {
  const s: CardState = prev ? { ...prev } : { box: 1, due: day, seen: 0, right: 0, wrong: 0 };
  s.seen++;
  if (!correct) {
    s.wrong++;
    s.box = 1;
  } else {
    s.right++;
    if (fast) s.box = Math.min(MAX_BOX, s.box + 1);
  }
  s.due = day + INTERVALS[s.box];
  return s;
}

/**
 * Wählt die Karten einer Übung: fällige zuerst (niedrige Fächer vorn),
 * dann neue Karten in Einführungsreihenfolge, solange Fach 1 nicht überläuft.
 */
export function pickSession(
  orderedIds: string[],
  states: Record<string, CardState | undefined>,
  day: number,
  size = SESSION_SIZE,
  maxBox1 = MAX_BOX1,
): string[] {
  const due = orderedIds
    .filter((id) => states[id] && states[id]!.due <= day)
    .sort((a, b) => states[a]!.box - states[b]!.box || states[a]!.due - states[b]!.due)
    .slice(0, size);
  const box1 = orderedIds.filter((id) => states[id]?.box === 1).length;
  const free = Math.max(0, Math.min(size - due.length, maxBox1 - box1));
  const fresh = orderedIds.filter((id) => !states[id]).slice(0, free);
  return [...due, ...fresh];
}

export function boxCounts(ids: string[], states: Record<string, CardState | undefined>) {
  const counts = [0, 0, 0, 0, 0, 0]; // Index 0 = noch neu
  for (const id of ids) counts[states[id]?.box ?? 0]++;
  return counts;
}

export function dueCount(ids: string[], states: Record<string, CardState | undefined>, day: number) {
  return ids.filter((id) => states[id] && states[id]!.due <= day).length;
}

export function shuffle<T>(arr: T[], rnd: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
