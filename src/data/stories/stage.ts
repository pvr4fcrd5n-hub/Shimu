/**
 * Short ways to write the scenes of a `theatre` story (docs/STORIES.md): a place keeps its things from
 * page to page, and every page says who is on stage and what else comes in.
 *
 *   const attic = place('attic', [it('trunk', -0.7, -0.3)], { fx: 'dust' });
 *   { text: '…', scene: attic([on('a', -0.3, 0.2, { look: 'right' }), on('b', 0.3, 0.2)], [it('moon_mirror', 0, -0.4)]) }
 */
import type { CastAt, PropAt, SceneFx, SceneSpec, SetId, TimeId } from './types';

/** Somebody on the stage: who, where, and what they do. */
export const on = (who: CastAt['who'], x: number, z: number, o: Omit<CastAt, 'who' | 'x' | 'z'> = {}): CastAt => ({ who, x, z, ...o });

/** Something on the stage. */
export const it = (is: PropAt['is'], x: number, z: number, o: Omit<PropAt, 'is' | 'x' | 'z'> = {}): PropAt => ({ is, x, z, ...o });

/** A place with the things that are always there. A page there: `(cast, more things, what moves in the air)`. */
export const place = (set: SetId, always: PropAt[] = [], o: { time?: TimeId; fx?: SceneFx } = {}) =>
  (cast: CastAt[] = [], more: PropAt[] = [], fx: SceneFx | undefined = o.fx): SceneSpec =>
    ({ set, ...(o.time ? { time: o.time } : {}), ...(fx ? { fx } : {}), props: [...always, ...more], cast });
