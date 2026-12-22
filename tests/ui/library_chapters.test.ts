/** Biblioteca Mágica, stories by chapters: the screen's pure rules (src/ui/screens/library/chapters.ts) and who is who. */
import { describe, expect, it } from 'vitest';
import { BODIES } from '../../src/data/stories/all';
import { chapterAt, chapterSpan, markPage, moonOn, questionsOf } from '../../src/ui/screens/library/chapters';
import { takePart, withPart } from '../../src/ui/screens/parent/StoryFamilyCard';

const page = (n: number) => ({ ask: '', right: '', wrong: ['', ''] as [string, string], page: n });
const st = { pages: Array(9).fill({ text: '', scene: { set: 'room' } }), quiz: [page(2), page(3), page(8)], chapters: [{ from: 1, title: 'A' }, { from: 4, title: 'B' }, { from: 7, title: 'C' }] } as never;

describe('chapters', () => {
  it('knows the chapter of a page, its pages and its questions', () => {
    expect([1, 3, 4, 6, 7, 9].map(n => chapterAt(st, n))).toEqual([0, 0, 1, 1, 2, 2]);
    expect(chapterSpan(st, 1)).toEqual({ from: 4, to: 6 });
    expect(chapterSpan(st, 2)).toEqual({ from: 7, to: 9 });
    expect([0, 1, 2].map(c => questionsOf(st, c))).toEqual([[0, 1], [], [2]]);
  });
  it('the moon grows page by page and is only full when the chapter is over', () => {
    expect([4, 5, 6].map(n => moonOn(st, n))).toEqual([0, 1 / 3, 2 / 3]);
  });
  it('a look back at a finished chapter does not lose the place', () => {
    expect(markPage(st, 2, 1)).toBe(4);
    expect(markPage(st, 5, 1)).toBe(5);
  });
  it('a short story is all one: its last page ends it and every question is asked there', () => {
    const s = BODIES.farolito!;
    expect(chapterSpan(s, chapterAt(s, 1))).toEqual({ from: 1, to: s.pages.length });
    expect(questionsOf(s, 0)).toEqual(s.quiz.map((_, i) => i));
  });
});

describe('who is who', () => {
  it('nobody is two people: the parts are swapped', () => {
    expect(takePart({ a: { id: 'p1' }, b: { id: 'p2' } }, 'b', 'p1')).toEqual({ a: { id: 'p2' }, b: { id: 'p1' } });
    expect(takePart({ a: { id: 'p1' }, b: { name: 'Mar' } }, 'b', 'p1')).toEqual({ a: { name: 'Mar' }, b: { id: 'p1' } });
    expect(takePart({ a: { id: 'p1' } }, 'c', 'p1')).toEqual({ c: { id: 'p1' } });
  });
  it('an empty name goes back to the book', () => { expect(withPart({ pa: 'Rio' }, 'pa', null)).toEqual({}); });
});
