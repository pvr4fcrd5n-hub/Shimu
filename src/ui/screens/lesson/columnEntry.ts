/**
 * The answer of a sum in columns is written in the operation itself, one digit per box, starting
 * at the units like on paper. The picture (in the question's stimulus) and the number pad (the
 * answer widget) live in different parts of the lesson page, so they share this small store:
 * one per question on screen, found by the question's key.
 */
import { useEffect, useState } from 'preact/hooks';

export interface ColumnEntryStore {
  /** One digit per column, index 0 = units; null = empty. */
  cells: (string | null)[];
  /** The box the next digit goes to. */
  cursor: number;
  pick(i: number): void;
  type(digit: string): void;
  erase(): void;
  /** The number as it stands ("85"), or null while a box in the middle is still empty. */
  value(): string | null;
  /** The digits typed so far, for "Tú pusiste" (empty boxes shown as a low line). */
  text(): string;
  listeners: Set<() => void>;
}

function create(cols: number): ColumnEntryStore {
  const s: ColumnEntryStore = {
    cells: Array.from({ length: cols }, () => null),
    cursor: 0,
    listeners: new Set(),
    pick(i) {
      if (i < 0 || i >= s.cells.length) return;
      s.cursor = i;
      changed();
    },
    type(digit) {
      if (!/^\d$/.test(digit) || !s.cells.length) return;
      s.cells = s.cells.map((c, i) => (i === s.cursor ? digit : c));
      // on to the next column to the left, like writing the operation on paper
      if (s.cursor < s.cells.length - 1) s.cursor += 1;
      changed();
    },
    erase() {
      if (s.cells[s.cursor] === null && s.cursor > 0) s.cursor -= 1;
      s.cells = s.cells.map((c, i) => (i === s.cursor ? null : c));
      changed();
    },
    value() {
      let hi = s.cells.length - 1;
      while (hi >= 0 && s.cells[hi] === null) hi--;
      if (hi < 0) return null;
      const digits = s.cells.slice(0, hi + 1);
      if (digits.some(d => d === null)) return null;
      return String(Number(digits.reverse().join('')));
    },
    text() {
      let hi = s.cells.length - 1;
      while (hi >= 0 && s.cells[hi] === null) hi--;
      return s.cells.slice(0, hi + 1).reverse().map(d => d ?? '_').join('');
    },
  };
  const changed = (): void => { for (const l of [...s.listeners]) l(); };
  return s;
}

let current: { key: string; store: ColumnEntryStore } | null = null;

/** The store of the question `key` (a new, empty one when the question changes); null without a key. */
export function useColumnEntry(key: string | null, cols: number): ColumnEntryStore | null {
  const [, bump] = useState(0);
  let store: ColumnEntryStore | null = null;
  if (key !== null && cols > 0) {
    if (!current || current.key !== key || current.store.cells.length !== cols) current = { key, store: create(cols) };
    store = current.store;
  }
  useEffect(() => {
    if (!store) return undefined;
    const l = (): void => bump(n => n + 1);
    store.listeners.add(l);
    return () => { store.listeners.delete(l); };
  }, [store]);
  return store;
}
