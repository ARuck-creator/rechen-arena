// Profile, XP, Level, Serien und Abzeichen.
import { cardsInGroup, cardsOf, type ModuleId } from './cards';
import type { CardState } from './leitner';

export interface Settings {
  /** Zielzeit in Sekunden für "schnell" (wird je Modul skaliert) */
  targetSec: number;
  sound: boolean;
  voice: boolean;
}

/** Tempo eines Modus: Durchschnitt der richtigen Antworten in ms, letzte Übung und persönlicher Rekord. */
export interface SpeedRecord {
  last: number;
  best?: number;
}

export interface Profile {
  id: string;
  name: string;
  avatar: string;
  color: string;
  createdAt: number;
  xp: number;
  streak: number;
  lastDay: number; // letzter Übungstag, -1 = nie
  jokerWeek: number; // Woche, in der der Joker zuletzt benutzt wurde
  badges: Record<string, number>; // Abzeichen-ID -> Tag
  cards: Record<string, CardState>;
  stats: { answered: number; correct: number; bestCombo: number; sessions: number };
  settings: Settings;
  /** Tempo je Modus (Schlüssel = Modul-ID oder "challenge") */
  speed: Record<string, SpeedRecord>;
  challengeDay: number; // Tag der letzten geschafften Tages-Challenge, -1 = nie
  challenges: number; // geschaffte Tages-Challenges insgesamt
}

export const AVATARS = ['🦖', '🦄', '🐉', '🦊', '🐼', '🦁', '🐸', '🐙', '🤖', '👽', '🦈', '🐯', '🦉', '🐵', '🚀', '⚡'];
export const COLORS = ['#ff4d6d', '#ff9f1c', '#ffd60a', '#2ec4b6', '#3a86ff', '#8338ec', '#06d6a0', '#ff70a6'];

export function newProfile(name: string, avatar: string, color: string): Profile {
  return {
    id: Math.random().toString(36).slice(2, 10),
    name,
    avatar,
    color,
    createdAt: Date.now(),
    xp: 0,
    streak: 0,
    lastDay: -1,
    jokerWeek: -1,
    badges: {},
    cards: {},
    stats: { answered: 0, correct: 0, bestCombo: 0, sessions: 0 },
    settings: { targetSec: 4, sound: true, voice: true },
    speed: {},
    challengeDay: -1,
    challenges: 0,
  };
}

/**
 * Ergänzt Felder, die in neueren Versionen dazugekommen sind. Vorhandene Werte
 * (Fächer, XP, Serie, Abzeichen, Einstellungen) bleiben unverändert.
 */
export function migrateProfile(raw: Partial<Profile> & { id: string }): Profile {
  const base = newProfile(raw.name ?? '', raw.avatar ?? '🦖', raw.color ?? '#8338ec');
  return {
    ...base,
    ...raw,
    xp: raw.xp ?? 0,
    streak: raw.streak ?? 0,
    lastDay: raw.lastDay ?? -1,
    jokerWeek: raw.jokerWeek ?? -1,
    badges: raw.badges ?? {},
    cards: raw.cards ?? {},
    stats: { ...base.stats, ...raw.stats },
    settings: { ...base.settings, ...raw.settings },
    speed: raw.speed ?? {},
    challengeDay: raw.challengeDay ?? -1,
    challenges: raw.challenges ?? 0,
  };
}

// ---------- XP und Level ----------

export const comboMultiplier = (combo: number) => Math.min(5, 1 + Math.floor(combo / 5));

export function xpFor(correct: boolean, fast: boolean, combo: number) {
  if (!correct) return 0;
  return (10 + (fast ? 5 : 0)) * comboMultiplier(combo);
}

export const TITLES = [
  'Zahlen-Zwerg',
  'Plus-Pinguin',
  'Minus-Maus',
  'Rechen-Ritter',
  'Ziffern-Zauberer',
  'Mathe-Monster',
  'Turbo-Tüftler',
  'Blitz-Baron',
  'Kopfrechen-König',
  'Zahlen-Zyklop',
  'Mega-Mathematiker',
  'Hyper-Hirn',
  'Rechen-Rakete',
  'Ultra-Genie',
  'Zahlen-Drache',
  'Legendärer Lösungs-Lord',
  'Kosmischer Kalkulator',
  'Galaktischer Rechen-Imperator',
  'Universums-Überrechner',
  'Allmächtiger Mathe-Gott',
];

/** XP, die für ein Level insgesamt nötig sind (Level 1 = 0). */
export const xpForLevel = (level: number) => 50 * (level - 1) * level;

export function levelOf(xp: number) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, title: TITLES[Math.min(level, TITLES.length) - 1], progress: (xp - from) / (to - from), toNext: to - xp };
}

// ---------- Tägliche Serie mit Joker ----------

export const weekOf = (day: number) => Math.floor((day + 3) / 7);

/** Aktualisiert die Serie am Ende einer Übung. Gibt true zurück, wenn der Joker benutzt wurde. */
export function updateStreak(p: Profile, day: number): boolean {
  if (p.lastDay === day) return false;
  let usedJoker = false;
  if (p.lastDay === day - 1) p.streak++;
  else if (p.lastDay === day - 2 && p.jokerWeek !== weekOf(day)) {
    p.streak++;
    p.jokerWeek = weekOf(day);
    usedJoker = true;
  } else p.streak = 1;
  p.lastDay = day;
  return usedJoker;
}

/** Serie, wie sie heute angezeigt wird (0, wenn sie schon gerissen ist). */
export function currentStreak(p: Profile, day: number) {
  if (p.lastDay >= day - 1) return p.streak;
  if (p.lastDay === day - 2 && p.jokerWeek !== weekOf(day)) return p.streak;
  return 0;
}

// ---------- Abzeichen ----------

// ---------- Tempo und Zielzeit ----------

/** Mindestanzahl richtiger Antworten, damit eine Übung als Tempo zählt. */
export const MIN_SPEED_SAMPLES = 5;

export interface SpeedResult {
  counted: boolean;
  avgMs: number;
  /** Positiv = schneller als bei der letzten Übung in diesem Modus. */
  deltaMs: number | null;
  record: boolean;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Verbucht das Tempo einer Übung. Zählt nur ab ausreichend richtigen Antworten. */
export function recordSpeed(p: Profile, key: string, samplesMs: number[]): SpeedResult {
  const prev = p.speed[key];
  if (samplesMs.length < MIN_SPEED_SAMPLES) return { counted: false, avgMs: Math.round(mean(samplesMs)), deltaMs: null, record: false };
  const avgMs = Math.round(mean(samplesMs));
  const deltaMs = prev ? prev.last - avgMs : null;
  const record = prev?.best !== undefined && avgMs < prev.best;
  p.speed[key] = { last: avgMs, best: prev?.best === undefined ? avgMs : Math.min(prev.best, avgMs) };
  return { counted: true, avgMs, deltaMs, record };
}

/**
 * Neue Zielzeit nach einem Level-Up: gemessene Durchschnittszeit (ohne Modul-Faktor) + 10 %.
 * Geht in beide Richtungen, bleibt aber zwischen 1 und 15 Sekunden. Auf halbe Sekunden gerundet.
 */
export function tuneTarget(normAvgMs: number): number {
  const sec = (normAvgMs * 1.1) / 1000;
  return Math.min(15, Math.max(1, Math.round(sec * 2) / 2));
}

export interface SessionStats {
  module: ModuleId | 'bonus' | 'challenge';
  answered: number;
  correct: number;
  maxCombo: number;
  xp: number;
}

export interface Badge {
  id: string;
  emoji: string;
  name: string;
  desc: string;
  check: (p: Profile, s?: SessionStats) => boolean;
}

const mastered = (p: Profile, ids: string[]) => ids.length > 0 && ids.every((id) => p.cards[id]?.box === 5);

export const BADGES: Badge[] = [
  { id: 'erste-uebung', emoji: '🐣', name: 'Es geht los!', desc: 'Erste Übung geschafft', check: (p) => p.stats.sessions >= 1 },
  { id: 'combo-10', emoji: '🔥', name: 'Feuerwerk', desc: '10er-Combo', check: (p) => p.stats.bestCombo >= 10 },
  { id: 'combo-25', emoji: '🌋', name: 'Vulkan', desc: '25er-Combo', check: (p) => p.stats.bestCombo >= 25 },
  { id: 'combo-50', emoji: '☄️', name: 'Meteoritenhagel', desc: '50er-Combo', check: (p) => p.stats.bestCombo >= 50 },
  { id: 'perfekt', emoji: '💎', name: 'Fehlerlos', desc: 'Übung mit mindestens 15 Aufgaben ohne Fehler', check: (_p, s) => !!s && s.answered >= 15 && s.correct === s.answered },
  { id: 'richtig-100', emoji: '💯', name: 'Hunderter', desc: '100 richtige Antworten', check: (p) => p.stats.correct >= 100 },
  { id: 'richtig-1000', emoji: '🏆', name: 'Tausender', desc: '1000 richtige Antworten', check: (p) => p.stats.correct >= 1000 },
  { id: 'challenge-1', emoji: '🏁', name: 'Tagesziel', desc: 'Tages-Challenge geschafft', check: (p) => p.challenges >= 1 },
  { id: 'serie-3', emoji: '📅', name: 'Dranbleiber', desc: '3 Tage in Folge geübt', check: (p) => p.streak >= 3 },
  { id: 'serie-7', emoji: '🗓️', name: 'Wochen-Held', desc: '7 Tage in Folge geübt', check: (p) => p.streak >= 7 },
  { id: 'serie-30', emoji: '👑', name: 'Monats-Monarch', desc: '30 Tage in Folge geübt', check: (p) => p.streak >= 30 },
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => ({
    id: `reihe-${n}`,
    emoji: '⭐',
    name: `${n}er-Reihe gemeistert`,
    desc: `Alle Aufgaben mit der ${n} in Fach 5`,
    check: (p: Profile) => mastered(p, cardsInGroup(`reihe-${n}`).map((c) => c.id)),
  })),
  { id: 'meister-geteilt', emoji: '🥷', name: 'Teil-Ninja', desc: 'Alle Geteilt-Aufgaben in Fach 5', check: (p) => mastered(p, cardsOf('geteilt').map((c) => c.id)) },
  { id: 'meister-pm20', emoji: '🚀', name: 'Zwanziger-Rakete', desc: 'Plus & Minus bis 20 gemeistert', check: (p) => mastered(p, cardsOf('pm20').map((c) => c.id)) },
  { id: 'meister-pm100', emoji: '🛸', name: 'Hunderter-Ufo', desc: 'Plus & Minus bis 100 gemeistert', check: (p) => mastered(p, cardsOf('pm100').map((c) => c.id)) },
  { id: 'meister-erg100', emoji: '🎯', name: 'Volltreffer', desc: 'Ergänzen auf 100 gemeistert', check: (p) => mastered(p, cardsOf('erg100').map((c) => c.id)) },
];

/** Vergibt neue Abzeichen und gibt sie zurück. */
export function awardBadges(p: Profile, day: number, s?: SessionStats): Badge[] {
  const won: Badge[] = [];
  for (const b of BADGES) {
    if (!p.badges[b.id] && b.check(p, s)) {
      p.badges[b.id] = day;
      won.push(b);
    }
  }
  return won;
}
