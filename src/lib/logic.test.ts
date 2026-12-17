import { describe, expect, it } from 'vitest';
import { CARDS, cardsOf } from './cards';
import { answer, pickSession, MAX_BOX1, type CardState } from './leitner';
import { awardBadges, levelOf, newProfile, updateStreak, weekOf } from './game';

describe('Aufgabenkatalog', () => {
  it('hat eindeutige IDs und die erwarteten Mengen', () => {
    expect(new Set(CARDS.map((c) => c.id)).size).toBe(CARDS.length);
    expect(cardsOf('mal').length).toBe(55);
    expect(cardsOf('geteilt').length).toBe(90);
    expect(cardsOf('pm20').length).toBe(72);
    expect(cardsOf('pm100').length).toBe(24);
    expect(cardsOf('erg100').length).toBe(99);
  });

  it('erzeugt korrekte Aufgaben im Zahlenraum bis 100', () => {
    for (const c of CARDS) {
      for (let i = 0; i < 200; i++) {
        const t = c.make();
        const expr = t.text.replace('·', '*').replace('−', '-').replace(':', '/');
        if (c.module === 'erg100') {
          const a = Number(t.text.split(' ')[0]);
          expect(a + t.answer).toBe(100);
          break;
        }
        // eslint-disable-next-line no-new-func
        expect(Function(`return ${expr}`)()).toBe(t.answer);
        expect(t.answer).toBeGreaterThanOrEqual(0);
        expect(t.answer).toBeLessThanOrEqual(100);
        if (c.module !== 'pm100') break;
      }
    }
  });

  it('Musterkarten halten ihr Muster ein', () => {
    const ue = CARDS.filter((c) => c.id.startsWith('pm100:add-ze-ze-ue'));
    for (let i = 0; i < 500; i++) {
      const [a, b] = ue[0].make().text.split(' + ').map(Number);
      expect((a % 10) + (b % 10)).toBeGreaterThanOrEqual(10);
    }
    const subUe = CARDS.find((c) => c.id.startsWith('pm100:sub-ze-ze-ue'))!;
    for (let i = 0; i < 500; i++) {
      const [a, b] = subUe.make().text.split(' − ').map(Number);
      expect(b % 10).toBeGreaterThan(a % 10);
    }
  });

  it('führt beim Einmaleins die 2er-Reihe zuerst ein', () => {
    expect(cardsOf('mal')[0].id).toBe('mal:2x2');
  });
});

describe('Leitner', () => {
  it('schnell und richtig steigt auf, langsam bleibt, falsch fällt auf 1', () => {
    let s = answer(undefined, true, true, 100);
    expect(s).toMatchObject({ box: 2, due: 101 });
    s = answer(s, true, false, 101);
    expect(s).toMatchObject({ box: 2, due: 102 });
    s = answer(s, true, true, 102);
    expect(s).toMatchObject({ box: 3, due: 105 });
    s = answer(s, false, false, 105);
    expect(s).toMatchObject({ box: 1, due: 105, wrong: 1 });
  });

  it('bleibt in Fach 5 und wiederholt dann nach 21 Tagen', () => {
    const s = answer({ box: 5, due: 0, seen: 4, right: 4, wrong: 0 }, true, true, 50);
    expect(s).toMatchObject({ box: 5, due: 71 });
  });

  it('nimmt fällige Karten zuerst und begrenzt neue Karten über Fach 1', () => {
    const ids = cardsOf('mal').map((c) => c.id);
    expect(pickSession(ids, {}, 10).length).toBe(MAX_BOX1);
    const states: Record<string, CardState> = {};
    ids.slice(0, 10).forEach((id) => (states[id] = { box: 1, due: 10, seen: 1, right: 0, wrong: 1 }));
    ids.slice(10, 15).forEach((id) => (states[id] = { box: 3, due: 20, seen: 3, right: 3, wrong: 0 }));
    const s = pickSession(ids, states, 10);
    expect(s.slice(0, 10)).toEqual(ids.slice(0, 10));
    expect(s.length).toBe(12); // nur 2 neue, weil Fach 1 schon 10 hat
    expect(s.slice(10)).toEqual(ids.slice(15, 17));
  });
});

describe('Spiel', () => {
  it('berechnet Level', () => {
    expect(levelOf(0).level).toBe(1);
    expect(levelOf(99).level).toBe(1);
    expect(levelOf(100).level).toBe(2);
    expect(levelOf(300).level).toBe(3);
  });

  it('zählt Serien mit einem Joker pro Woche', () => {
    const p = newProfile('Test', '🦖', '#fff');
    updateStreak(p, 700);
    updateStreak(p, 701);
    expect(p.streak).toBe(2);
    expect(updateStreak(p, 703)).toBe(true); // ein Tag ausgelassen, Joker
    expect(p.streak).toBe(3);
    expect(p.jokerWeek).toBe(weekOf(703));
    updateStreak(p, 706);
    expect(p.streak).toBe(1);
  });

  it('vergibt Abzeichen nur einmal', () => {
    const p = newProfile('Test', '🦖', '#fff');
    p.stats.sessions = 1;
    p.stats.bestCombo = 12;
    expect(awardBadges(p, 5).map((b) => b.id)).toEqual(['erste-uebung', 'combo-10']);
    expect(awardBadges(p, 6)).toEqual([]);
  });
});
