// Stände aus Version 1 müssen ein Update unverändert überstehen.
import { describe, expect, it } from 'vitest';
import { CARD_BY_ID } from './cards';
import { answer, pickSession } from './leitner';
import { awardBadges, migrateProfile, type Profile } from './game';

// So sieht ein Profil aus, das mit Version 1 angelegt und geübt wurde (ohne die neuen Felder).
const v1Profile = {
  id: 'k7x2m9qa',
  name: 'Mia',
  avatar: '🦄',
  color: '#ff70a6',
  createdAt: 1765900000000,
  xp: 420,
  streak: 5,
  lastDay: 20800,
  jokerWeek: 2971,
  badges: { 'erste-uebung': 20790, 'combo-10': 20795, 'reihe-2': 20800 },
  cards: {
    'mal:7x8': { box: 4, due: 20821, seen: 6, right: 5, wrong: 1 },
    'mal:2x2': { box: 5, due: 20850, seen: 9, right: 9, wrong: 0 },
    'geteilt:56:8': { box: 2, due: 20801, seen: 2, right: 1, wrong: 1 },
    'pm20:8+7': { box: 1, due: 20800, seen: 1, right: 0, wrong: 1 },
    'pm100:add-ze-z:1': { box: 3, due: 20804, seen: 3, right: 3, wrong: 0 },
    'erg100:63': { box: 1, due: 20800, seen: 1, right: 0, wrong: 1 },
  },
  stats: { answered: 74, correct: 66, bestCombo: 12, sessions: 6 },
  settings: { targetSec: 5, sound: false, voice: true },
} as unknown as Profile;

describe('Update ohne Verlust (Version 1 → 1.1)', () => {
  it('übernimmt Fächer, XP, Serie, Abzeichen und Einstellungen unverändert', () => {
    const p = migrateProfile(structuredClone(v1Profile));
    expect(p.id).toBe(v1Profile.id);
    expect(p.name).toBe('Mia');
    expect(p.xp).toBe(420);
    expect(p.streak).toBe(5);
    expect(p.lastDay).toBe(20800);
    expect(p.jokerWeek).toBe(2971);
    expect(p.badges).toEqual(v1Profile.badges);
    expect(p.cards).toEqual(v1Profile.cards);
    expect(p.stats).toEqual(v1Profile.stats);
    expect(p.settings).toEqual({ targetSec: 5, sound: false, voice: true });
  });

  it('ergänzt die neuen Felder mit sicheren Standardwerten', () => {
    const p = migrateProfile(structuredClone(v1Profile));
    expect(p.speed).toEqual({});
    expect(p.challengeDay).toBe(-1);
    expect(p.challenges).toBe(0);
  });

  it('bleibt bei gleichen Karten-IDs: jede gespeicherte Karte gibt es noch', () => {
    for (const id of Object.keys(v1Profile.cards)) expect(CARD_BY_ID.has(id)).toBe(true);
  });

  it('macht mit den alten Fächern weiter, ohne Fortschritt zu verlieren', () => {
    const p = migrateProfile(structuredClone(v1Profile));
    // Eine Karte aus Fach 4 bleibt nach richtiger, schneller Antwort in Fach 5 …
    const up = answer(p.cards['mal:7x8'], true, true, 20801);
    expect(up.box).toBe(5);
    expect(up.seen).toBe(7);
    // … und eine falsche Antwort wirft sie auf Fach 1 zurück, wie bisher.
    expect(answer(p.cards['mal:7x8'], false, true, 20801).box).toBe(1);
    // Fällige Karten aus V1 werden weiterhin zuerst gewählt, niedrige Fächer vorn.
    const ids = ['mal:7x8', 'geteilt:56:8', 'pm20:8+7'];
    expect(pickSession(ids, p.cards, 20805)).toEqual(['pm20:8+7', 'geteilt:56:8']);
  });

  it('vergibt alte Abzeichen nicht doppelt, neue Abzeichen kommen dazu', () => {
    const p = migrateProfile(structuredClone(v1Profile));
    const won = awardBadges(p, 20900, { module: 'challenge', answered: 1, correct: 1, maxCombo: 1, xp: 1 });
    expect(won.map((b) => b.id)).not.toContain('erste-uebung');
    expect(won.map((b) => b.id)).not.toContain('combo-10');
    p.challenges = 1;
    expect(awardBadges(p, 20900).map((b) => b.id)).toContain('challenge-1');
  });

  it('lässt ein bereits neues Profil unverändert', () => {
    const once = migrateProfile(structuredClone(v1Profile));
    once.speed.mal = { last: 3800, best: 3600 };
    once.challengeDay = 20900;
    once.challenges = 3;
    expect(migrateProfile(structuredClone(once))).toEqual(once);
  });
});
