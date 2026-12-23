/**
 * Spaced repetition (Leitner boxes 0-4) over LearningState.items. Day arithmetic uses DayKeys only.
 *  - a new item right at first try → box 2 (it was already known);
 *  - otherwise right at first try → one box up (max 4);
 *  - a miss (wrong, or right only after a hint / another try) → box 1;
 *  - due = day + intervals[box] (`restDays`: in the last box, longer each time it is right again);
 *    an item is due when due <= today.
 */
import type { DayKey, ItemMastery, LearningState, Ms } from '../types';
import { addDays, diffDays } from '../util/time';
import { LEARNING_CONFIG } from './config';

const C = LEARNING_CONFIG.srs;

/** Is this item new for the child (never answered)? */
export const isNew = (m: ItemMastery | undefined): boolean => !m || m.seen <= 0;

/** Is this item due for review on `day`? (New items are not "due": they are new.) */
export const isDue = (m: ItemMastery | undefined, day: DayKey): boolean => !!m && m.seen > 0 && m.due <= day;

/** The Leitner box an answer moves an item to. */
export function nextBox(m: ItemMastery | undefined, ok: boolean, firstTry: boolean): ItemMastery['box'] {
  if (!(ok && firstTry)) return C.missBox;
  if (isNew(m)) return C.knownBox;
  return Math.min(C.maxBox, (m!.box ?? 0) + 1) as ItemMastery['box'];
}

/** Days an item rests after the answer that left it like this. */
export function restDays(m: Pick<ItemMastery, 'box' | 'run'>): number {
  if (m.box < C.maxBox) return C.intervals[m.box] ?? C.intervals[C.missBox];
  // it climbs one box per right answer, so it reaches the last one with a run of maxBox - 1
  const again = Math.max(0, Math.min(C.mastered.length - 1, m.run - (C.maxBox - 1)));
  return C.mastered[again]!;
}

/** Days since an item was last answered (it is due that many days after its rest began). */
export const daysSince = (m: ItemMastery, day: DayKey): number => diffDays(m.due, day) + restDays(m);

/** Its last answer was a miss, and it is waiting to be asked again. */
export const isMissed = (m: ItemMastery | undefined, day: DayKey): boolean => isDue(m, day) && m!.box <= C.missBox;

/** Record one answered item (call once per item per session: its first presentation). */
export function recordAnswer(learning: LearningState, key: string, ok: boolean, firstTry: boolean, day: DayKey, now: Ms): void {
  if (!learning.items) learning.items = {};
  const prev = learning.items[key];
  const box = nextBox(prev, ok, firstTry);
  const good = ok && firstTry;
  const run = good ? (prev?.run ?? 0) + 1 : 0;
  const next: ItemMastery = {
    box,
    due: addDays(day, restDays({ box, run })),
    seen: (prev?.seen ?? 0) + 1,
    right: (prev?.right ?? 0) + (good ? 1 : 0),
    wrong: (prev?.wrong ?? 0) + (good ? 0 : 1),
    run,
    last: now,
  };
  learning.items[key] = next;
}

/** Kid-facing mastery: 0 nueva, 1 aprendiendo, 2 casi, 3 dominada. */
export function masteryLevel(m: ItemMastery | undefined): 0 | 1 | 2 | 3 {
  if (!m || m.seen <= 0) return 0;
  const box = Math.max(0, Math.min(C.maxBox, Math.floor(m.box ?? 0)));
  return C.levelByBox[box];
}

/** Spanish label of a mastery level, for the screens. */
export const MASTERY_LABELS = ['Nueva', 'Aprendiendo', 'Casi', 'Dominada'] as const;
