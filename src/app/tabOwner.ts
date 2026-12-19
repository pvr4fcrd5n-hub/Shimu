/**
 * The newest tab plays. Two tabs of the game share one saved game and would overwrite each
 * other's progress (worse with the family cloud: each would upload its own copy). So a tab that
 * starts the game writes its own id under `shimu.tab`, and an older tab stops for good the moment
 * it notices: it writes nothing more to the saved game, sends nothing more to the family cloud and
 * shows a card (src/app/TabAway.tsx; "Jugar aquí" reloads it, which makes it the newest one).
 *
 * Nobody is ever kept out: the tab a child has just opened always plays, however many older ones
 * are still around (asleep in the background, in another window, the installed app). There is no
 * lock that a sleeping or crashed tab could keep.
 *
 * An older tab notices in three ways: the browser's `storage` event; a look at the stored id
 * before every write and every cloud request (a tab that was asleep may run a timer before it
 * hears the event); and a look whenever it is shown again (src/app/start.ts).
 */

export const TAB_KEY = 'shimu.tab';

export interface TabStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface TabOwner {
  /** This tab's id; '' for a tab that guards nothing. */
  readonly id: string;
  /**
   * True while this is still the newest tab. Looks at the stored id each time; the first time it
   * is another tab's, the `onAway` listeners run and the answer stays false.
   */
  mine(): boolean;
  /** Runs `fn` once, when another tab has taken over (at once if one already has). */
  onAway(fn: () => void): void;
  /** The same storage, except that writes do nothing once another tab has taken over. */
  storage<T extends TabStorage>(storage: T): TabStorage;
  /** The same request function, except that it fails without a request once another tab has taken over. */
  fetch<A extends unknown[], R>(send: (...args: A) => Promise<R>): (...args: A) => Promise<R>;
  /** Tell it about a `storage` event of the browser (the changed key; null = everything was cleared). */
  heard(key: string | null): void;
}

/** A tab that guards nothing: tests, `?fresh=1`, a browser without storage. */
export const FREE_TAB: TabOwner = {
  id: '',
  mine: () => true,
  onAway: () => undefined,
  storage: s => s,
  fetch: send => send,
  heard: () => undefined,
};

/**
 * Makes this tab the one that plays: writes `id` under `TAB_KEY`. Without working storage there is
 * no saved game to protect, and the tab guards nothing.
 */
export function claimTab(storage: TabStorage | null | undefined, id: string): TabOwner {
  if (!storage || !id) return FREE_TAB;
  const read = (): string | null | undefined => { try { return storage.getItem(TAB_KEY); } catch { return undefined; } };
  const write = (): void => { try { storage.setItem(TAB_KEY, id); } catch { /* full or closed: nothing to guard */ } };
  write();
  if (read() !== id) return FREE_TAB;

  let away = false;
  const listeners: (() => void)[] = [];
  const mine = (): boolean => {
    if (away) return false;
    const now = read();
    if (now === id || now === undefined) return true;
    // the id is gone (the site's data was cleared): this tab still holds the game, it says so again
    if (now === null) { write(); return true; }
    away = true;
    for (const fn of listeners.splice(0)) { try { fn(); } catch { /* one listener never stops the others */ } }
    return false;
  };
  return {
    id,
    mine,
    onAway(fn) { if (away) fn(); else listeners.push(fn); },
    storage: s => ({
      getItem: key => s.getItem(key),
      setItem: (key, value) => { if (mine()) s.setItem(key, value); },
      removeItem: key => { if (mine()) s.removeItem(key); },
    }),
    fetch: send => (...args) => (mine() ? send(...args) : Promise.reject(new Error('tab-away'))),
    heard(key) { if (key === TAB_KEY || key === null) mine(); },
  };
}

let current: TabOwner = FREE_TAB;

/** The page's entry sets it once, before the game loads. */
export function setTab(owner: TabOwner): void { current = owner; }

/** This tab's owner (FREE_TAB until the entry set one). */
export function tab(): TabOwner { return current; }

/** A new id for this page load. */
export function newTabId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  } catch { /* an older browser */ }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}
