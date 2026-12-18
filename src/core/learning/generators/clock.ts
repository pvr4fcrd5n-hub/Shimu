/**
 * clock: facts "H-MM" (H 1-12; MM every `step` minutes), ordered o'clock, half past, quarter
 * past / to, then the five-minute steps. Forms:
 *  'read'          a clock picture → pick the phrase ("half past three" / "las tres y media");
 *  'choose_clock'  a phrase (shown and said) → pick the clock.
 */
import type { Choice, GeneratorSpec, Question } from '../../types';
import { clockPhrase, digitalTime } from '../words';
import { mcqFrom, parseIntStrict, type Generator } from './common';

export type ClockSpec = Extract<GeneratorSpec, { kind: 'clock' }>;

/** Minutes in teaching order. */
const MINUTE_ORDER = [0, 30, 15, 45, 5, 10, 20, 25, 35, 40, 50, 55];

export function clockMinutes(step: number): number[] {
  return MINUTE_ORDER.filter(m => m % step === 0);
}

function parse(factId: string): [number, number] {
  const m = /^(\d{1,2})-(\d{2})$/.exec(factId);
  if (!m) throw new Error(`clock: bad fact id ${factId}`);
  return [parseIntStrict(m[1]), parseIntStrict(m[2])];
}

const factIdOf = (h: number, m: number): string => `${h}-${m < 10 ? '0' : ''}${m}`;
const wrapHour = (h: number): number => ((h - 1 + 12) % 12) + 1;

type Time = [number, number];

export const clock: Generator<ClockSpec> = {
  facts(spec) {
    const out: { id: string }[] = [];
    for (const m of clockMinutes(spec.step)) for (let h = 1; h <= 12; h++) out.push({ id: factIdOf(h, m) });
    return out;
  },

  label(_spec, factId) {
    const [h, m] = parse(factId);
    return digitalTime(h, m);
  },

  make(spec, factId, rng, ctx): Question {
    const [h, m] = parse(factId);
    const allowed = new Set(clockMinutes(spec.step));
    const id = `${spec.id}:${factId}`;
    const lang = spec.lang;
    const phrase = clockPhrase(h, m, lang);
    const ask = spec.ask && spec.ask.length ? spec.ask : (['read', 'choose_clock'] as const);
    const form = rng.pick(ask);

    const mistakes: Time[] = [
      [wrapHour(h + 1), m], [wrapHour(h - 1), m],
      [h, (60 - m) % 60], [h, (m + 30) % 60],
      [m === 0 ? 12 : wrapHour(m / 5), (h * 5) % 60], // hands swapped
      [h, (m + spec.step) % 60], [h, (m - spec.step + 60) % 60],
    ].filter((t): t is Time => Number.isInteger(t[0]) && allowed.has(t[1]));
    const all: Time[] = [];
    for (const mm of clockMinutes(spec.step)) for (let hh = 1; hh <= 12; hh++) all.push([hh, mm]);
    const offset = rng.int(0, all.length - 1);
    const fallback = (i: number): Time | null => (i < all.length ? all[(offset + i) % all.length] : null);
    const key = ([hh, mm]: Time) => `${hh}:${mm}`;
    // the explanation is for the child, so it is written in the pack's prompt language
    const explain = ctx.promptLang === 'en'
      ? `${digitalTime(h, m)} is "${phrase}".`
      : `${digitalTime(h, m)} se dice «${phrase}».`;

    if (form === 'choose_clock') {
      const prompt = ctx.promptLang === 'en' ? 'Which clock shows this time?' : '¿Qué reloj marca esta hora?';
      return mcqFrom<Time>({
        answer: [h, m], mistakes, fallback, key, rng,
        toChoice: ([hh, mm]): Choice => ({ visual: { kind: 'clock', h: hh, m: mm } }),
        base: {
          id, prompt, lang: ctx.promptLang, visual: { kind: 'text', value: phrase },
          say: { text: phrase, lang }, autoSay: true, explain, tags: ['hora'],
        },
      });
    }
    const prompt = lang === 'en' ? 'What time is it?' : '¿Qué hora es?';
    return mcqFrom<Time>({
      answer: [h, m], mistakes, fallback, key, rng,
      toChoice: ([hh, mm]): Choice => {
        const text = clockPhrase(hh, mm, lang);
        return { text, say: { text, lang } };
      },
      base: { id, prompt, lang, visual: { kind: 'clock', h, m }, explain, tags: ['hora'] },
    });
  },
};
