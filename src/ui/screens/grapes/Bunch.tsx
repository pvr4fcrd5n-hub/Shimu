/**
 * The twelve grapes: the question on top (Miss Robin asks for a month, with a lamp for each one that was eaten) and
 * the bunch, a month in English on each grape (it answers when the finger lands: a second finger on the glass makes no click). The rules and the timing are Grapes.tsx's; here it is only drawn.
 */
import type { GrapeAsk } from '../../../core/grapes';
import { GRAPE_MONTHS } from '../../../data/grapes';
import { useThumb } from '../../app/context';
import { IconButton, cx } from '../../kit';

/** From the top: how many in each row, so that they fit into each other like bricks. */
const ROWS = [3, 4, 3, 2];
const STEP = 0.875;
/** Nothing in a real bunch is quite in line: a nudge (hundredths of a grape), a lean and a colour for each. */
const NATURE: [number, number, number, 'uva' | 'verde' | 'rosa'][] = [
  [-2, 1, -3, 'uva'], [0, -4, 2, 'verde'], [2, 2, 3, 'uva'],
  [-1, 1, 2, 'verde'], [0, -2, -3, 'rosa'], [0, 2, 3, 'uva'], [1, 0, -3, 'verde'],
  [-2, 1, -2, 'uva'], [0, 3, 2, 'verde'], [2, -1, -3, 'rosa'],
  [-2, 0, 3, 'verde'], [2, 1, -2, 'uva'],
];
const PLACES = ROWS.flatMap((n, row) => Array.from({ length: n }, (_, i) => ({ x: i - (n - 1) / 2, y: row * STEP, row })))
  .map((p, i) => ({ ...p, x: p.x + NATURE[i]![0] / 100, y: p.y + NATURE[i]![1] / 100, lean: NATURE[i]![2], tone: NATURE[i]![3] }));
const TALL = 1 + (ROWS.length - 1) * STEP;
/** What holds them: seen when they are gone. */
const TWIGS = PLACES.map(p => { const x = p.x * 100, y = p.y * 100 + 26, s = Math.max(-34, y - 58); return `M${(x * 0.02).toFixed(1)} ${s.toFixed(1)}Q${(x * 0.62).toFixed(1)} ${(s + 6).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; });
/** The longest names get smaller letters: the word always fits in its grape. */
const letters = (w: string): number => (w.length > 7 ? 0.194 : w.length > 5 ? 0.215 : 0.26);

export interface Tried { month: number; key: number }

export function Bunch({ bunch, gone, glow, no, onTouch }: { bunch: number[]; gone: readonly number[]; glow: number | null; no: Tried | null; onTouch(month: number): void }) {
  return (
    <div class="s-uvas__bunch" style={{ '--tall': TALL - 1 }}>
      <svg class="s-uvas__stem" viewBox={`-200 -46 400 ${TALL * 100 + 46}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={`M4 -44C-6 -30 3 -14 0 0V${(TALL - 1) * 100 + 8}`} class="is-trunk" />
        {TWIGS.map((d, i) => <path key={i} d={d} />)}
        {PLACES.map((p, i) => <circle key={i} cx={p.x * 100} cy={p.y * 100 + 27} r="5.5" />)}
      </svg>
      <svg class="s-uvas__leaf" viewBox="0 0 110 80" aria-hidden="true">
        <path d="M6 44C10 16 34 20 38 6C50 14 54 12 62 4C66 16 76 18 90 14C86 28 96 34 106 42C92 46 92 56 90 68C78 60 70 66 62 76C54 64 44 66 34 70C34 56 18 58 6 44Z" class="is-leaf" />
        <path d="M8 44C40 40 66 40 96 42M46 41C52 30 56 22 60 14M50 42C54 52 58 60 62 68M72 40C78 32 82 26 86 20M74 42C80 48 84 54 87 60" class="is-vein" />
      </svg>
      {bunch.map((month, i) => {
        const p = PLACES[i]!, w = GRAPE_MONTHS[month]!, off = gone.includes(month), wrong = no?.month === month && !off;
        return (
          <button key={month} type="button" lang="en" data-month={month} disabled={off} aria-label={w.en}
            class={cx('s-uvas__grape', `is-${p.tone}`, off && 'is-gone', wrong && 'is-no', glow === month && !off && 'is-glow', p.x < -1.2 ? 'is-first' : p.x > 1.2 && 'is-last')}
            style={{ '--x': p.x, '--y': p.y, '--lean': `${p.lean}deg`, '--i': i, '--w': letters(w.en), zIndex: wrong ? 9 : glow === month ? 8 : 5 - p.row }}
            onPointerDown={e => { if (e.button === 0) onTouch(month); }} onClick={e => { if (e.detail === 0) onTouch(month); }}>
            <span class="s-uvas__skin" key={wrong ? no!.key : 0}>
              {wrong && <svg class="s-uvas__face" viewBox="0 0 64 34" aria-hidden="true"><path d="M8 15Q15 4 22 15M42 15Q49 4 56 15" /><path d="M23 19H41Q40 32 32 32Q24 32 23 19Z" class="is-mouth" /><circle cx="9" cy="24" r="5" /><circle cx="55" cy="24" r="5" /></svg>}
              <b>{w.en}</b>
            </span>
            {wrong && <em lang="es">= {w.es}</em>}
            {off && <i class="s-uvas__juice" aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

/** What is asked for; between two questions, the one that was right with both its names. */
export function Question({ ask, right, eaten, onSay }: { ask: GrapeAsk | null; right: number | null; eaten: readonly number[]; onSay(): void }) {
  const face = useThumb({ kind: 'npc', npc: 'robin', size: 160 });
  const m = ask ? GRAPE_MONTHS[ask.month]! : null, done = right === null ? null : GRAPE_MONTHS[right]!;
  const text = !ask || !m ? '' : ask.how === 'name' ? m.es : ask.how === 'en' ? m.clueEn : m.clues[ask.how]!;
  return (
    <div class="s-uvas__ask">
      <span class="s-uvas__robin">{face && <img src={face} alt="" draggable={false} />}</span>
      <p aria-live="polite" key={ask ? `a${ask.month}` : `r${right}`} lang={ask?.how === 'en' ? 'en' : 'es'} class={cx(ask ? (ask.how === 'name' ? cx('is-name', m!.es.length > 8 && 'is-wide') : text.length > 36 ? 'is-long' : 'is-clue') : 'is-right')}>
        {ask ? text : done && <><span lang="en">{done.en}</span><small>= {done.es}</small></>}
      </p>
      <IconButton class="s-uvas__say" icon="speaker" tone="sky" label="Oír otra vez" sound={false} disabled={!ask} onClick={onSay} />
      <span class="s-uvas__lamps" role="img" aria-label={`${eaten.length} de 12 uvas`}>
        {Array.from({ length: 12 }, (_, i) => <i key={i} class={cx(i < eaten.length && 'is-lit')} />)}
      </span>
    </div>
  );
}
