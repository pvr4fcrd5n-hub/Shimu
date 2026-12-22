/**
 * Stories read by chapters (level 4): which chapter a page is in, its questions and how full its moon
 * is. Chapters count from 0 here and from 1 on the screen. A story without chapters is all one.
 */
import type { StoryBody } from '../../../data/stories';

type Body = Pick<StoryBody, 'pages' | 'quiz' | 'chapters'>;

/** The chapter `page` belongs to. */
export function chapterAt(st: Body, page: number): number {
  let at = 0;
  st.chapters?.forEach((c, i) => { if (page >= c.from) at = i; });
  return at;
}

/** First and last page of a chapter. */
export function chapterSpan(st: Body, c: number): { from: number; to: number } {
  return { from: st.chapters?.[c]?.from ?? 1, to: (st.chapters?.[c + 1]?.from ?? st.pages.length + 1) - 1 };
}

/** Which of the story's questions (places in `quiz`) are asked at the end of a chapter; without chapters, all. */
export function questionsOf(st: Body, c: number): number[] {
  const all = st.quiz.map((_, i) => i);
  if (!st.chapters?.length) return all;
  const { from, to } = chapterSpan(st, c);
  return all.filter(i => st.quiz[i]!.page >= from && st.quiz[i]!.page <= to);
}

/** How full the moon of the chapter being read is on `page`: new on its first page, full only when it is finished. */
export function moonOn(st: Body, page: number): number {
  const { from, to } = chapterSpan(st, chapterAt(st, page));
  return (page - from) / (to - from + 1);
}

/** Where the mark goes: a look back at a chapter already finished does not lose the place. */
export const markPage = (st: Body, page: number, done: number): number => Math.max(page, chapterSpan(st, done).from);

/** Long pages are set a step (or two) smaller, so a normal one fits without scrolling. */
export function pageSize(chars: number, paragraphs: number): 0 | 1 | 2 {
  const load = chars + (paragraphs - 1) * 22;
  return load > 285 ? 2 : load > 215 ? 1 : 0;
}
