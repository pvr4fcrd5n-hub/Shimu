/**
 * The models made for the lessons (src/engine/models/lesson/) are heavy and only some books show them:
 * they are fetched the first time a book needs one. `bringModels` answers null when there is nothing to wait for.
 */
import { PROPS } from '../../data/stories/props';
import type { Story } from '../../data/stories/types';
import { hasModel } from '../models';

let coming: Promise<void> | null = null;

const missing = (s: Story): boolean => s.pages.some(p => (p.scene.props ?? []).some(q => { const m = PROPS[q.is]?.model; return !!m && !hasModel(m); }));

export function bringModels(s: Story): Promise<void> | null {
  if (!missing(s)) return null;
  // (without them the book still opens: only those things are not on the page; the next book asks again)
  return coming ??= import('../models/lesson').then(() => undefined, () => { coming = null; });
}
