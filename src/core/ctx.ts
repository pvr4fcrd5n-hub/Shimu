/**
 * Shared execution context for core logic (lead-owned contract, like types.ts).
 * Core functions are pure over an immer draft: `fn(save, ctx, ...args)`.
 * They must take time from `ctx.now`/`ctx.day` and randomness from `ctx.rng` — never Date.now()/Math.random().
 */
import type { DayKey, GameEvent, Ms } from './types';
import type { LearningApi } from './learning/api';
import type { Catalogs } from '../data/schema';

/** Seedable random source. */
export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Integer in [min, max], inclusive. */
  int(min: number, max: number): number;
  pick<T>(arr: readonly T[]): T;
  /** Returns a new shuffled array. */
  shuffle<T>(arr: readonly T[]): T[];
  chance(p: number): boolean;
  weighted<T>(items: readonly T[], weight: (item: T) => number): T;
}

export interface Ctx {
  now: Ms;
  day: DayKey;
  rng: Rng;
  /** Static catalogs (items, friends, islands, quest templates…). Never import src/data files from core. */
  data: Catalogs;
  learning: LearningApi;
  emit(e: GameEvent): void;
}

export type ErrorCode =
  | 'not_found' | 'not_allowed' | 'not_enough_pearls' | 'not_owned' | 'already_done' | 'no_passes'
  | 'locked' | 'limit_reached' | 'invalid' | 'wrong_pin' | 'out_of_season' | 'empty'
  // Mi mascota (core/pet.ts)
  | 'no_pet' | 'has_pet' | 'egg' | 'not_ready' | 'not_hungry' | 'clean' | 'played' | 'not_food' | 'bad_slot' | 'taken';

export type Result<T = void> = { ok: true; value: T } | { ok: false; error: ErrorCode };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const okVoid: Result<void> = { ok: true, value: undefined };
export const fail = <T = never>(error: ErrorCode): Result<T> => ({ ok: false, error });
