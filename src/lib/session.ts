// Übungsablauf: Reihenfolge der Tages-Challenge, Abstand gleicher Ergebnisse, Zeitanzeige.
import type { ModuleId } from './cards';

/** Tages-Challenge: Stufe für Stufe, von leicht nach schwer. Immer nur eine Übungsart. */
export const CHALLENGE_ORDER: ModuleId[] = ['pm20', 'erg100', 'mal', 'geteilt', 'pm100'];

/** Tagesziel der Challenge in Minuten. Danach darf weitergeübt werden. */
export const CHALLENGE_MINUTES = 10;

/**
 * Ordnet Aufgaben so, dass direkt aufeinanderfolgende Aufgaben nicht dasselbe Ergebnis haben.
 * Zuerst ein Durchgang in zufälliger Reihenfolge, danach werden Reste getauscht.
 * Geht so weit wie möglich; bei extrem ungleicher Verteilung bleibt ein Rest.
 */
export function spreadAnswers<T>(items: T[], answerOf: (t: T) => number): T[] {
  const rest = [...items];
  const out: T[] = [];
  while (rest.length) {
    const last = out.length ? answerOf(out[out.length - 1]) : NaN;
    let k = rest.findIndex((t) => answerOf(t) !== last);
    if (k < 0) k = 0;
    out.push(rest.splice(k, 1)[0]);
  }
  // Reparatur: Paar (k-1, k) mit gleichem Ergebnis, Tausch mit einer anderen Stelle, wenn danach keins mehr entsteht.
  const clash = (k: number) => k > 0 && k < out.length && answerOf(out[k - 1]) === answerOf(out[k]);
  for (let i = 1; i < out.length; i++) {
    if (!clash(i)) continue;
    for (let j = 0; j < out.length && clash(i); j++) {
      if (j === i) continue;
      [out[i], out[j]] = [out[j], out[i]];
      if ([i, i + 1, j, j + 1].some(clash)) [out[i], out[j]] = [out[j], out[i]];
    }
  }
  return out;
}

/**
 * Sucht den nächsten Platz ab Index `at`, an dem eine Aufgabe mit diesem Ergebnis
 * weder vor noch nach einer gleichen Aufgabe steht.
 */
export function freeSlot(answers: number[], at: number, answer: number): number {
  const n = answers.length;
  const clash = (k: number) => (k < n && answers[k] === answer) || (k > 0 && answers[k - 1] === answer);
  let i = Math.min(at, n);
  while (i < n && clash(i)) i++;
  return i;
}

/** Zeit als m:ss, zum Beispiel 6:05. */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** Sekunden mit einer Nachkommastelle, deutsch: 3,2 */
export const formatSec = (ms: number) => (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
