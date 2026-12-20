/* Parejas: find the two cards that go together. Early levels pair two pictures; "word" levels pair a
   picture with its English word (the word is said when its card turns). No timer and no way to lose:
   the round ends when every pair is found. */
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { parejasDeck } from '../../../core/games';
import { createRng } from '../../../core/util/rng';
import type { ItemId } from '../../../core/types';
import { useApp, useThumb } from '../../app/context';
import { Icon, cx } from '../../kit';
import { CardBack } from './art';
import { useTimers, type RoundProps } from './shared';

interface Grid { cols: number; rows: number; cw: number; ch: number; gap: number }

/** The roomiest layout for `n` cards in a box of w × h: the widest cards that fit, each between
    4:5 (when the width is what limits) and square (when the height is). Sizes in whole pixels. */
function gridFor(n: number, w: number, h: number): Grid {
  const gap = Math.round(Math.max(6, Math.min(12, w * 0.016)));
  let best: Grid = { cols: 2, rows: Math.ceil(n / 2), cw: 0, ch: 0, gap };
  let top = -Infinity;
  for (let cols = 2; cols <= 8; cols++) {
    const rows = Math.ceil(n / cols);
    const maxW = Math.min(190, (w - (cols - 1) * gap) / cols);
    const maxH = (h - (rows - 1) * gap) / rows;
    const cw = Math.floor(Math.min(maxW, maxH));
    const ch = Math.floor(Math.min(maxH, cw * 1.25));
    const score = cw - (cols * rows - n) * 0.5 + ch * 0.001;   // empty places cost a little; taller wins a tie
    if (cw > 0 && ch > 0 && score > top) { top = score; best = { cols, rows, cw, ch, gap }; }
  }
  return best;
}
const sameGrid = (a: Grid, b: Grid): boolean => a.cols === b.cols && a.rows === b.rows && a.cw === b.cw && a.ch === b.ch && a.gap === b.gap;

/** Letter widths of the display font (bold), in em, measured once in the browser. Anything else counts as a wide letter. */
const EM: Record<string, number> = {
  a: 0.64, b: 0.63, c: 0.56, d: 0.63, e: 0.64, f: 0.53, g: 0.63, h: 0.66, i: 0.29, j: 0.28, k: 0.62, l: 0.35, m: 0.93,
  n: 0.64, o: 0.64, p: 0.63, q: 0.66, r: 0.49, s: 0.55, t: 0.55, u: 0.65, v: 0.59, w: 0.79, x: 0.65, y: 0.62, z: 0.59,
};
/** How wide the longest word of a card's text is, in em, with a little air: the card sizes its letters so that word fits. */
const widthOf = (text: string): number => {
  const widest = Math.max(...text.split(/\s+/).map(w => [...w].reduce((n, c) => n + (EM[c] ?? 0.82), 0)));
  return Math.round(widest * 103) / 100;
};

function CardPic({ item }: { item: ItemId }) {
  const src = useThumb({ kind: 'item', item, size: 192 });
  return <span class="g-par__pic">{src ? <img src={src} alt="" draggable={false} /> : <Icon name="sparkle" size={36} />}</span>;
}

export function Parejas({ level, seed, onWin }: RoundProps) {
  const app = useApp();
  const items = app.game.data.items;
  const deck = useMemo(() => parejasDeck(level, createRng(seed), app.game.data), [level, seed]);
  const [up, setUp] = useState<number[]>([]);      // cards turned now (at most two), by position
  const [done, setDone] = useState<number[]>([]);  // pairs found
  const [miss, setMiss] = useState(false);
  const [tries, setTries] = useState(0);
  const [flash, setFlash] = useState<{ key: number; en: string; es: string } | null>(null);
  const busy = useRef(false);
  const found = useRef(0);
  const { later } = useTimers();

  const box = useRef<HTMLDivElement>(null);
  const [grid, setGrid] = useState(() => gridFor(deck.cards.length, window.innerWidth - 40, window.innerHeight - 190));
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = (): void => {
      const cs = getComputedStyle(el);
      const w = el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const h = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      if (w > 0 && h > 0) setGrid(g => { const n = gridFor(deck.cards.length, w, h); return sameGrid(n, g) ? g : n; });
    };
    measure();
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [deck]);

  const english = (item: ItemId): string => items[item]?.find?.english ?? '';

  const tap = (i: number): void => {
    const card = deck.cards[i];
    if (busy.current || up.includes(i) || done.includes(card.pair)) return;
    app.audio.sfx('cardFlip');
    if (card.face === 'word') app.say(english(card.item), 'en');
    if (up.length === 0) { setUp([i]); return; }
    const first = up[0];
    busy.current = true;
    setUp([first, i]);
    setTries(t => t + 1);
    if (deck.cards[first].pair === card.pair) {
      later(430, () => {
        app.audio.sfx('matchPair');
        const en = english(card.item);
        setFlash({ key: i * 100 + first, en, es: items[card.item]?.name ?? '' });
        if (!deck.words && en) app.say(en, 'en');
        setDone(d => [...d, card.pair]);
        setUp([]);
        busy.current = false;
        found.current += 1;
        if (found.current >= deck.pairs) later(1100, onWin);
      });
    } else {
      later(380, () => setMiss(true));
      later(1050, () => {
        app.audio.sfx('cardFlip', { pitch: 0.82, gain: 0.7 });
        setMiss(false);
        setUp([]);
        busy.current = false;
      });
    }
  };

  return (
    <>
      <div class="s-games__status">
        <span class="s-games__stat"><Icon name="heart" size={20} />Parejas <b>{done.length}/{deck.pairs}</b></span>
        <span class="s-games__stat">Intentos <b>{tries}</b></span>
      </div>
      <div class="s-games__board">
        {flash && flash.en && (
          <p key={flash.key} class="s-games__flash" role="status"><span lang="en">{flash.en}</span><small>{flash.es}</small></p>
        )}
        <div class="g-par" ref={box}>
          <div class="g-par__grid" style={{ '--cols': grid.cols, '--card': `${grid.cw}px`, '--card-h': `${grid.ch}px`, '--gap': `${grid.gap}px` }}>
            {deck.cards.map((card, i) => {
              const isDone = done.includes(card.pair);
              const isUp = up.includes(i);
              const state = isDone ? 'done' : isUp ? 'up' : 'down';
              const name = items[card.item]?.name ?? '';
              const label = state === 'down' ? `Carta ${i + 1}` : card.face === 'word' ? `En inglés: ${english(card.item)}` : name;
              return (
                <button
                  key={i} type="button" class={cx('g-par__card', miss && isUp && 'is-miss')} data-face={card.face} data-state={state}
                  style={{ '--i': i }} aria-label={label} aria-pressed={state !== 'down'} onClick={() => tap(i)}
                >
                  <span class="g-par__inner">
                    <span class="g-par__back"><CardBack /></span>
                    <span class="g-par__front">
                      {card.face === 'word'
                        ? <span class="g-par__word" lang="en" style={{ '--w': widthOf(english(card.item)) }}><Icon name="speaker" size={20} mono />{english(card.item)}</span>
                        : <CardPic item={card.item} />}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
