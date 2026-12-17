/** Typed bus of GameEvents (toasts, fanfares, engine effects). */
import type { GameEvent } from './types';

export type EventOf<T extends GameEvent['type']> = Extract<GameEvent, { type: T }>;

export interface Bus {
  emit(e: GameEvent): void;
  /** Listen to every event. Returns an unsubscribe function. */
  on(fn: (e: GameEvent) => void): () => void;
  onType<T extends GameEvent['type']>(type: T, fn: (e: EventOf<T>) => void): () => void;
}

export function createBus(): Bus {
  const all = new Set<(e: GameEvent) => void>();
  return {
    emit(e) {
      for (const fn of [...all]) {
        try { fn(e); } catch (err) { console.error('[bus] listener failed', err); }
      }
    },
    on(fn) {
      all.add(fn);
      return () => { all.delete(fn); };
    },
    onType(type, fn) {
      const wrap = (e: GameEvent) => { if (e.type === type) fn(e as EventOf<typeof type>); };
      all.add(wrap);
      return () => { all.delete(wrap); };
    },
  };
}
