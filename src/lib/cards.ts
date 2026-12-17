// Aufgabenkatalog Grundschule. Jede Karte ist eine Leitner-Karteikarte.

export type ModuleId = 'mal' | 'geteilt' | 'pm20' | 'pm100' | 'erg100';

export interface Task {
  text: string;
  answer: number;
}

export interface Card {
  id: string;
  module: ModuleId;
  /** Gruppen für Abzeichen, z. B. "reihe-7" */
  groups: string[];
  /** Reihenfolge, in der neue Karten eingeführt werden */
  order: number;
  make: (rnd?: () => number) => Task;
}

export interface ModuleInfo {
  id: ModuleId;
  name: string;
  short: string;
  emoji: string;
  /** Faktor auf die Zielzeit, schwerere Module bekommen mehr Zeit */
  timeFactor: number;
}

export const MODULES: ModuleInfo[] = [
  { id: 'mal', name: 'Einmaleins', short: '7 · 8', emoji: '✖️', timeFactor: 1 },
  { id: 'geteilt', name: 'Geteilt', short: '56 : 8', emoji: '➗', timeFactor: 1.25 },
  { id: 'pm20', name: 'Plus & Minus bis 20', short: '8 + 7', emoji: '➕', timeFactor: 1 },
  { id: 'pm100', name: 'Plus & Minus bis 100', short: '47 + 36', emoji: '💯', timeFactor: 2 },
  { id: 'erg100', name: 'Ergänzen auf 100', short: '63 + ? = 100', emoji: '🎯', timeFactor: 1.5 },
];

export const moduleInfo = (id: ModuleId) => MODULES.find((m) => m.id === id)!;

const MUL = '·';
const MINUS = '−';

// Reihenfolge der Einmaleins-Reihen: leichte Reihen zuerst.
export const ROW_ORDER = [2, 10, 5, 1, 3, 4, 9, 6, 7, 8];
const rank = (n: number) => ROW_ORDER.indexOf(n);

const pick = (rnd: () => number, min: number, max: number) =>
  min + Math.floor(rnd() * (max - min + 1));

function buildCards(): Card[] {
  const cards: Card[] = [];

  // Einmaleins: eine Karte je Paar, Tauschaufgaben gekoppelt (7·8 und 8·7).
  for (let a = 1; a <= 10; a++) {
    for (let b = a; b <= 10; b++) {
      const hi = Math.max(rank(a), rank(b));
      const lo = Math.min(rank(a), rank(b));
      cards.push({
        id: `mal:${a}x${b}`,
        module: 'mal',
        groups: a === b ? [`reihe-${a}`] : [`reihe-${a}`, `reihe-${b}`],
        order: hi * 100 + lo,
        make: (rnd = Math.random) => {
          const [x, y] = rnd() < 0.5 ? [a, b] : [b, a];
          return { text: `${x} ${MUL} ${y}`, answer: a * b };
        },
      });
    }
  }

  // Geteilt als Umkehraufgabe: (a·b) : b, Divisor 2 bis 10.
  for (let b = 2; b <= 10; b++) {
    for (let a = 1; a <= 10; a++) {
      cards.push({
        id: `geteilt:${a * b}:${b}`,
        module: 'geteilt',
        groups: ['geteilt'],
        order: Math.max(rank(a), rank(b)) * 100 + Math.min(rank(a), rank(b)),
        make: () => ({ text: `${a * b} : ${b}`, answer: a }),
      });
    }
  }

  // Plus und Minus bis 20 mit Zehnerübergang.
  for (let a = 2; a <= 9; a++) {
    for (let b = 11 - a; b <= 9; b++) {
      const s = a + b;
      cards.push({
        id: `pm20:${a}+${b}`,
        module: 'pm20',
        groups: ['pm20'],
        order: s * 10 + a,
        make: () => ({ text: `${a} + ${b}`, answer: s }),
      });
      cards.push({
        id: `pm20:${s}-${b}`,
        module: 'pm20',
        groups: ['pm20'],
        order: 200 + s * 10 + b,
        make: () => ({ text: `${s} ${MINUS} ${b}`, answer: a }),
      });
    }
  }

  // Plus und Minus bis 100: Musterkarten, die Zahlen werden jedes Mal neu gewürfelt.
  const patterns: { key: string; make: (rnd: () => number) => Task }[] = [
    {
      key: 'add-ze-z',
      make: (rnd) => {
        const a = pick(rnd, 11, 79);
        const z = pick(rnd, 1, Math.floor((99 - a) / 10)) * 10;
        return { text: `${a} + ${z}`, answer: a + z };
      },
    },
    {
      key: 'add-ze-e-ue',
      make: (rnd) => {
        let a: number;
        do a = pick(rnd, 12, 89);
        while (a % 10 < 2);
        const e = pick(rnd, 10 - (a % 10), 9);
        return { text: `${a} + ${e}`, answer: a + e };
      },
    },
    {
      key: 'add-ze-ze',
      make: (rnd) => {
        const a = pick(rnd, 11, 78);
        const ea = a % 10;
        const e = pick(rnd, 0, Math.min(9 - ea, 9));
        const z = pick(rnd, 1, Math.max(1, Math.floor((99 - a - e) / 10)));
        const b = z * 10 + e;
        return { text: `${a} + ${b}`, answer: a + b };
      },
    },
    {
      key: 'add-ze-ze-ue',
      make: (rnd) => {
        let a: number, b: number;
        do {
          a = pick(rnd, 12, 79);
          b = pick(rnd, 12, 79);
        } while (a % 10 + (b % 10) < 10 || a + b > 100);
        return { text: `${a} + ${b}`, answer: a + b };
      },
    },
    {
      key: 'sub-ze-z',
      make: (rnd) => {
        const a = pick(rnd, 21, 99);
        const z = pick(rnd, 1, Math.floor(a / 10) - 1) * 10;
        return { text: `${a} ${MINUS} ${z}`, answer: a - z };
      },
    },
    {
      key: 'sub-ze-e-ue',
      make: (rnd) => {
        let a: number;
        do a = pick(rnd, 21, 98);
        while (a % 10 > 7);
        const e = pick(rnd, (a % 10) + 1, 9);
        return { text: `${a} ${MINUS} ${e}`, answer: a - e };
      },
    },
    {
      key: 'sub-ze-ze',
      make: (rnd) => {
        let a: number, b: number;
        do {
          a = pick(rnd, 31, 99);
          b = pick(rnd, 11, a - 10);
        } while (b % 10 > a % 10);
        return { text: `${a} ${MINUS} ${b}`, answer: a - b };
      },
    },
    {
      key: 'sub-ze-ze-ue',
      make: (rnd) => {
        let a: number, b: number;
        do {
          a = pick(rnd, 31, 98);
          b = pick(rnd, 12, a - 10);
        } while (b % 10 <= a % 10);
        return { text: `${a} ${MINUS} ${b}`, answer: a - b };
      },
    },
  ];
  patterns.forEach((p, i) => {
    for (let n = 1; n <= 3; n++) {
      cards.push({
        id: `pm100:${p.key}:${n}`,
        module: 'pm100',
        groups: ['pm100'],
        order: i * 10 + n,
        make: (rnd = Math.random) => p.make(rnd),
      });
    }
  });

  // Ergänzen auf 100: erst Zehner, dann Fünfer, dann der Rest.
  for (let a = 1; a <= 99; a++) {
    const tier = a % 10 === 0 ? 0 : a % 5 === 0 ? 1 : 2;
    cards.push({
      id: `erg100:${a}`,
      module: 'erg100',
      groups: ['erg100'],
      order: tier * 1000 + a,
      make: () => ({ text: `${a} + ? = 100`, answer: 100 - a }),
    });
  }

  return cards;
}

export const CARDS: Card[] = buildCards();
export const CARD_BY_ID = new Map(CARDS.map((c) => [c.id, c]));

export const cardsOf = (module: ModuleId) =>
  CARDS.filter((c) => c.module === module).sort((a, b) => a.order - b.order);

export const cardsInGroup = (group: string) => CARDS.filter((c) => c.groups.includes(group));
