/** Registry of exercise generators by `GeneratorSpec.kind`. */
import type { GeneratorSpec, Question } from '../../types';
import type { Rng } from '../../ctx';
import type { Fact, GenContext, Generator } from './common';
import { timesTable } from './timesTable';
import { addSub } from './addSub';
import { clock } from './clock';
import { fraction } from './fraction';
import { numberWords } from './numberWords';
import { compare } from './compare';
import { columnOp } from './columnOp';
import { series } from './series';

export type { Fact, GenContext, Generator } from './common';
export { clockMinutes } from './clock';

const REGISTRY: { [K in GeneratorSpec['kind']]: Generator<Extract<GeneratorSpec, { kind: K }>> } = {
  times_table: timesTable,
  add_sub: addSub,
  clock,
  fraction,
  number_words: numberWords,
  compare,
  column_op: columnOp,
  series,
};

function gen(spec: GeneratorSpec): Generator<GeneratorSpec> {
  const kind = spec?.kind;
  const g = typeof kind === 'string' && Object.prototype.hasOwnProperty.call(REGISTRY, kind)
    ? (REGISTRY[kind] as Generator<GeneratorSpec>)
    : undefined;
  if (!g) throw new Error(`unknown generator kind ${(spec as { kind: string }).kind}`);
  return g;
}

/** Every fact of a generator, in teaching order (ids are stable mastery keys). */
export function generatorFacts(spec: GeneratorSpec): Fact[] {
  return gen(spec).facts(spec);
}

/** A concrete question for one fact; the presentation depends on `rng`. */
export function makeFactQuestion(spec: GeneratorSpec, factId: string, rng: Rng, ctx: GenContext): Question {
  return gen(spec).make(spec, factId, rng, ctx);
}

/** Readable form of a fact for parents ("7 × 8", "3:45"). */
export function factLabel(spec: GeneratorSpec, factId: string): string {
  try { return gen(spec).label(spec, factId); } catch { return factId; }
}
