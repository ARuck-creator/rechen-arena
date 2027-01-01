import { describe, expect, it } from 'vitest';
import { CARDS, CARD_BY_ID, cardsOf, type ModuleId } from './cards';
import { CHALLENGE_ORDER, formatClock, formatSec, freeSlot, spreadAnswers } from './session';
import { MIN_SPEED_SAMPLES, newProfile, recordSpeed, tuneTarget } from './game';

describe('Übungsablauf', () => {
  it('ordnet Aufgaben so, dass gleiche Ergebnisse nicht direkt aufeinander folgen', () => {
    const modules: ModuleId[] = ['mal', 'geteilt', 'pm20', 'erg100'];
    for (const m of modules) {
      for (let run = 0; run < 30; run++) {
        const ids = cardsOf(m).map((c) => c.id);
        const tasks = ids.map((id) => ({ answer: CARD_BY_ID.get(id)!.make().answer }));
        const out = spreadAnswers(tasks, (t) => t.answer);
        expect(out.length).toBe(tasks.length);
        for (let i = 1; i < out.length; i++) expect(out[i].answer).not.toBe(out[i - 1].answer);
      }
    }
  });

  it('lässt freien Platz für eine wiederholte Aufgabe', () => {
    const answers = [5, 6, 7, 8, 9, 10, 11];
    expect(freeSlot(answers, 1, 7)).toBe(1); // neben Platz 1 stehen 5 und 6: frei
    expect(freeSlot(answers, 2, 7)).toBe(4); // die 7 steht auf 2, also erst ab 4 frei
    expect(freeSlot([7, 7, 7], 0, 7)).toBe(3); // kein freier Platz, also ans Ende
  });

  it('beginnt die Tages-Challenge mit leichten Übungen und kennt alle Übungsarten', () => {
    expect(CHALLENGE_ORDER).toHaveLength(5);
    expect(new Set(CHALLENGE_ORDER).size).toBe(5);
    expect(CHALLENGE_ORDER[0]).toBe('pm20');
    expect(CHALLENGE_ORDER[CHALLENGE_ORDER.length - 1]).toBe('pm100');
    expect(CARDS.some((c) => c.module === 'pm100')).toBe(true);
  });

  it('zeigt die Zeit als m:ss und Sekunden mit Komma', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(9_999)).toBe('0:09');
    expect(formatClock(605_000)).toBe('10:05');
    expect(formatSec(3_240)).toBe('3,2');
  });
});

describe('Tempo und Zielzeit', () => {
  const samples = (n: number, ms: number) => Array.from({ length: n }, () => ms);

  it('zählt das Tempo erst ab genügend richtigen Antworten', () => {
    const p = newProfile('T', '🦖', '#fff');
    const r = recordSpeed(p, 'mal', samples(MIN_SPEED_SAMPLES - 1, 3000));
    expect(r.counted).toBe(false);
    expect(p.speed.mal).toBeUndefined();
  });

  it('vergleicht nur mit der eigenen letzten Übung und merkt sich den Rekord', () => {
    const p = newProfile('T', '🦖', '#fff');
    let r = recordSpeed(p, 'mal', samples(5, 4000));
    expect(r).toMatchObject({ counted: true, avgMs: 4000, deltaMs: null, record: false });
    r = recordSpeed(p, 'mal', samples(5, 3600));
    expect(r).toMatchObject({ deltaMs: 400, record: true });
    r = recordSpeed(p, 'mal', samples(5, 3800));
    expect(r).toMatchObject({ deltaMs: -200, record: false });
    expect(p.speed.mal).toEqual({ last: 3800, best: 3600 });
  });

  it('setzt die Zielzeit auf gemessene Zeit + 10 % und begrenzt sie', () => {
    expect(tuneTarget(3000)).toBe(3.5); // 3,3 s auf halbe Sekunden gerundet
    expect(tuneTarget(6000)).toBe(6.5); // geht auch nach oben
    expect(tuneTarget(500)).toBe(1); // untere Grenze
    expect(tuneTarget(60000)).toBe(15); // obere Grenze
  });
});
