/**
 * Memory: face-down cards with a pretty back. Tap flips (two at a time); a pair stays open with a soft
 * glow, a miss flips back after a moment. Answers by itself (`true`) once every pair is found.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import { memoryMatch } from '../../../../core/learning';
import { useApp } from '../../../app/context';
import { Icon, cx } from '../../../kit';
import { ChoiceView } from '../shared';
import { useRoomy } from '../visuals';
import type { WidgetProps } from './types';

const FLIP_BACK_MS = 1000;

export function MemoryWidget({ p, big, locked, result, onSubmit, speakChoice }: WidgetProps<'memory'>) {
  const app = useApp();
  const roomy = useRoomy();
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const [miss, setMiss] = useState<number[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sent = useRef(false);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const pairs = p.cards.length / 2;
  const all = !!result || locked && found.length === pairs;

  const flip = (d: number): void => {
    if (locked || sent.current) return;
    if (open.includes(d) || found.includes(p.cards[d].pair) || open.length >= 2) return;
    app.audio.sfx('cardFlip');
    const c = p.cards[d].choice;
    if (c.say) speakChoice(c);
    const next = [...open, d];
    setOpen(next);
    if (next.length < 2) return;
    if (memoryMatch(p, next[0], next[1])) {
      const f = [...found, p.cards[d].pair];
      timers.current.push(setTimeout(() => {
        app.audio.sfx('matchPair');
        setFound(f);
        setOpen([]);
        if (f.length === pairs && !sent.current) {
          sent.current = true;
          timers.current.push(setTimeout(() => onSubmit(true), 450));
        }
      }, 280));
    } else {
      timers.current.push(setTimeout(() => setMiss(next), 520));
      timers.current.push(setTimeout(() => { setOpen([]); setMiss([]); }, FLIP_BACK_MS));
    }
  };

  const n = p.cards.length;
  // whole phrases need wide cards, two by two, and so does a long word ("Wednesday")
  const longest = (t: string): number => Math.max(...t.split(/\s+/).map(w => [...w].length));
  const wide = p.cards.some(c => { if (c.choice.visual?.kind === 'picture') return true; const t = c.choice.text ?? ''; return [...t].length > 16 || (n > 6 && longest(t) > (roomy ? 8 : 7)); });
  const cols = n <= 4 || wide ? 2 : n <= 6 ? 3 : 4;
  const rows = Math.ceil(n / cols);
  // the stylesheet reads the board's shape to keep it inside the page on wide screens
  const shape = `grid-template-columns: repeat(${cols}, minmax(0, 1fr)); --mem-cols: ${cols}; --mem-rows: ${rows};`;
  return (
    <div class={cx('s-lmem', big && 's-lmem--big', wide && 's-lmem--wide')} style={shape} aria-label="Memoria">
      {p.cards.map((card, d) => {
        const isFound = found.includes(card.pair) || all;
        const up = isFound || open.includes(d);
        return (
          <button key={d} type="button" class={cx('s-lmem__card', up && 'is-up', isFound && 'is-found', miss.includes(d) && 'is-miss')}
            onClick={() => flip(d)} aria-label={up ? card.choice.text ?? 'Carta' : `Carta ${d + 1}, boca abajo`} aria-pressed={up}>
            <span class="s-lmem__inner">
              <span class="s-lmem__back" aria-hidden="true">
                <Icon name="shell" size={big ? 40 : 34} />
              </span>
              <span class={cx('s-lmem__front', card.choice.visual?.kind === 'picture' && 'is-photo')}>
                <ChoiceView c={card.choice} size="sm" />
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
