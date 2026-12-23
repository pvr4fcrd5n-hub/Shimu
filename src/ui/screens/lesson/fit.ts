/**
 * A page of a lesson that is taller than the screen gives up some of its air before anybody has to
 * scroll: first the picture gets smaller, then the picture again and the gaps. The words keep their size.
 * How much it gave is written on the scroller, or on each column when there are two (`data-snug`: 0, 1
 * or 2), and Lesson.css does the rest.
 */
import type { RefObject } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/** The room that must stay under the page's last line, in pixels: enough for a card's own edge. */
const UNDER = 8;
const TIGHTEST = 2;

const SMALLEST = 0.68;

/**
 * A word is never cut in two on a card ("hospit-al" is no word to someone who is learning to read): the text
 * gets smaller until its longest word fits. Only when that is not enough, the word breaks.
 */
function wholeWords(el: HTMLElement): void {
  el.style.fontSize = '';
  el.style.overflowWrap = 'normal';
  const full = parseFloat(getComputedStyle(el).fontSize);
  for (let k = 1; el.scrollWidth > el.clientWidth + 1; k -= 0.04) {
    if (k < SMALLEST) { el.style.overflowWrap = ''; return; }
    el.style.fontSize = `${(full * k).toFixed(1)}px`;
  }
}

/** For the text of an option, a card or a tile: its words stay whole wherever it is put. */
export function useWholeWords(text: string | undefined): RefObject<HTMLSpanElement | null> {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const now = (): void => { if (ref.current && text) wholeWords(ref.current); };
    now();
    window.addEventListener('resize', now);
    return () => window.removeEventListener('resize', now);
  }, [text]);
  return ref;
}

/** Where the bottom of `el` is inside `box`, whatever animation is moving it now. */
function bottomIn(box: HTMLElement, el: HTMLElement): number {
  let y = el.offsetHeight;
  for (let e: HTMLElement | null = el; e && e !== box; e = e.offsetParent as HTMLElement | null) y += e.offsetTop;
  return y;
}

/** Takes as little air as `el` needs to fit in `box`, and writes on `mark` how much it was. */
function settle(box: HTMLElement, el: HTMLElement | null, mark: HTMLElement): void {
  for (let level = 0; level <= TIGHTEST; level++) {
    mark.dataset.snug = String(level);
    if (!el || bottomIn(box, el) + UNDER <= box.clientHeight) break;
  }
  // (its cards may have another shape now)
  for (const t of mark.querySelectorAll<HTMLElement>('.s-lchoice__text')) wholeWords(t);
}

function fit(box: HTMLElement): void {
  const page = box.firstElementChild as HTMLElement | null;
  // a reading is meant to be scrolled, and the last page has its own layout
  const whole = page?.matches('.s-lesson__stage, .s-lesson__single:not(.s-lesson__single--read)') ? page : null;
  const columns = [...(whole?.querySelectorAll<HTMLElement>('.s-lesson__ask, .s-lesson__answer') ?? [])];
  for (const c of columns) delete c.dataset.snug;
  // side by side, each column gives up its own: a short one beside a long one keeps its size
  if (columns.length && box.closest('.is-wide')) { box.dataset.snug = '0'; for (const c of columns) settle(box, c, c); }
  else settle(box, whole, box);
}

/** Fits the page in `box` each time `page` (a name for what is on screen) changes, and when the screen turns. */
export function useSnug(box: RefObject<HTMLElement | null>, page: string): void {
  useLayoutEffect(() => {
    const now = (): void => { if (box.current) fit(box.current); };
    now();
    window.addEventListener('resize', now);
    return () => window.removeEventListener('resize', now);
  }, [page]);
}
