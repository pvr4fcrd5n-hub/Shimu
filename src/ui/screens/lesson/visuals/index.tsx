/**
 * Visuals of the study packs (docs/CONTENT_FORMAT.md §4), drawn as crisp inline SVG in the game
 * palette. One component per kind; `Visual` picks it. Sizes: lg = the question's stimulus,
 * md = inside an option card or a teach card, sm = a small tile or a list row.
 */
import type { Visual as VisualSpec } from '../../../../core/types';
import { cx } from '../../../kit';
import { ClockVisual } from './Clock';
import { DotsVisual } from './Dots';
import { FractionVisual } from './Fraction';
import { NumberLineVisual } from './NumberLine';
import { EmojiVisual, IconVisual, TextVisual } from './Simple';

export type VisualSize = 'xl' | 'lg' | 'md' | 'sm';
const PX: Record<VisualSize, number> = { xl: 210, lg: 168, md: 96, sm: 52 };

export function Visual({ v, size = 'lg', class: cls }: { v: VisualSpec; size?: VisualSize; class?: string }) {
  const px = PX[size];
  let body = null;
  switch (v.kind) {
    case 'emoji': body = <EmojiVisual value={v.value} px={px} />; break;
    case 'text': body = <TextVisual value={v.value} px={px} />; break;
    case 'clock': body = <ClockVisual h={v.h} m={v.m} px={px} />; break;
    case 'fraction': body = <FractionVisual shape={v.shape} parts={v.parts} filled={v.filled} px={px} />; break;
    case 'dots': body = <DotsVisual rows={v.rows} cols={v.cols} px={px} />; break;
    case 'numberline': body = <NumberLineVisual min={v.min} max={v.max} step={v.step} mark={v.mark} px={px} />; break;
    case 'icon': body = <IconVisual id={v.id} px={px} />; break;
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
    default: return '';
  }
}
