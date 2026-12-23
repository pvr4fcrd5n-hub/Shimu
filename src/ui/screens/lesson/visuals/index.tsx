/**
 * Visuals of the study packs (docs/CONTENT_FORMAT.md §4), drawn as crisp inline SVG in the game
 * palette. One component per kind; `Visual` picks it. Sizes: lg = the question's stimulus,
 * md = inside an option card or a teach card, sm = a small tile or a list row.
 */
import { useEffect, useState } from 'preact/hooks';
import type { Visual as VisualSpec } from '../../../../core/types';
import { cx } from '../../../kit';
import { ClockVisual } from './Clock';
import { ColumnVisual } from './Column';
import { DotsVisual } from './Dots';
import { FractionVisual } from './Fraction';
import { NumberLineVisual } from './NumberLine';
import { SceneVisual, ThingVisual, WeekVisual, thingName } from './Scene';
import { EmojiVisual, IconVisual, TextVisual } from './Simple';

export type VisualSize = 'xl' | 'lg' | 'md' | 'sm';
const PX: Record<VisualSize, number> = { xl: 210, lg: 168, md: 96, sm: 52 };
/** A small thing in 3D has more to show than an emoji: it gets a little more room. */
const THING_PX: Record<VisualSize, number> = { xl: 200, lg: 176, md: 112, sm: 68 };

/**
 * A roomy page (a tablet): the lesson goes a size up. The same media query as "tablets: a size up"
 * in Lesson.css, which grows the words, tiles and keys; pictures and the teacher grow here.
 */
/** A tablet lying down, or standing up: the lesson page has room for everything a size up. */
export const ROOMY_QUERY = '(min-width: 900px) and (min-height: 640px), (min-width: 700px) and (min-height: 900px)';
const ROOMY_SCALE = 1.3;

export function useRoomy(): boolean {
  const [roomy, setRoomy] = useState(() => typeof matchMedia === 'function' && matchMedia(ROOMY_QUERY).matches);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(ROOMY_QUERY);
    const on = (): void => setRoomy(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return roomy;
}

export function Visual({ v, size = 'lg', class: cls }: { v: VisualSpec; size?: VisualSize; class?: string }) {
  const px = Math.round((v.kind === 'thing' ? THING_PX : PX)[size] * (useRoomy() ? ROOMY_SCALE : 1));
  let body = null;
  switch (v.kind) {
    case 'emoji': body = <EmojiVisual value={v.value} px={px} />; break;
    case 'text': body = <TextVisual value={v.value} px={px} />; break;
    case 'clock': body = <ClockVisual h={v.h} m={v.m} px={px} />; break;
    case 'fraction': body = <FractionVisual shape={v.shape} parts={v.parts} filled={v.filled} px={px} />; break;
    case 'dots': body = <DotsVisual rows={v.rows} cols={v.cols} px={px} />; break;
    case 'numberline': body = <NumberLineVisual min={v.min} max={v.max} step={v.step} mark={v.mark} px={px} />; break;
    case 'column':
      // too small to read as columns in a list row: there it is the plain sum
      body = size === 'sm' ? <TextVisual value={visualText(v)} px={px} /> : <ColumnVisual op={v.op} a={v.a} b={v.b} solved={v.solved} px={px} />;
      break;
    case 'icon': body = <IconVisual id={v.id} px={px} />; break;
    case 'thing': body = <ThingVisual is={v.is} px={px} />; break;
    case 'picture': body = <SceneVisual id={v.id} still={size === 'sm' || size === 'md'} />; break;
    case 'week': body = <WeekVisual on={v.on} is={v.is} px={px} />; break;
    default: return null;
  }
  return <span class={cx('s-lv', `s-lv--${size}`, `s-lv--${v.kind}`, cls)}>{body}</span>;
}

/** A short readable text for a visual (answers in the feedback and the "Para repasar" list). */
export function visualText(v: VisualSpec | undefined): string {
  if (!v) return '';
  switch (v.kind) {
    case 'emoji': case 'text': return v.value;
    case 'clock': return `${v.h}:${v.m < 10 ? '0' : ''}${v.m}`;
    case 'fraction': return `${v.filled}/${v.parts}`;
    case 'dots': return `${v.rows} × ${v.cols}`;
    case 'numberline': return typeof v.mark === 'number' ? String(v.mark) : '';
    case 'column': return `${v.a} ${v.op === 'add' ? '+' : '−'} ${v.b}${v.solved ? ` = ${v.op === 'add' ? v.a + v.b : v.a - v.b}` : ''}`;
    case 'thing': return thingName(v.is);
    default: return '';
  }
}
