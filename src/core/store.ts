/** Tiny immutable store over immer: structural sharing lets UI selectors compare by reference. */
import { produce, type Draft } from 'immer';

export type Listener<S> = (state: S, prev: S) => void;

export interface Store<S> {
  get(): S;
  /** Run a mutation on a draft; listeners fire only if something changed. */
  update(fn: (draft: Draft<S>) => void): S;
  replace(state: S): void;
  subscribe(fn: Listener<S>): () => void;
}

export function createStore<S>(initial: S): Store<S> {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  const notify = (prev: S) => {
    for (const fn of [...listeners]) {
      try { fn(state, prev); } catch (err) { console.error('[store] listener failed', err); }
    }
  };

  return {
    get: () => state,
    update(fn) {
      const prev = state;
      const next = produce(prev, (d: Draft<S>) => { fn(d); });
      if (next !== prev) {
        state = next;
        notify(prev);
      }
      return state;
    },
    replace(next) {
      const prev = state;
      if (next === prev) return;
      state = next;
      notify(prev);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}
