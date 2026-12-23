/** La abejita que deletrea: the words of the ten jars can be shown, spelled and said. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { BEE_LEVELS, LETTER_SAY } from '../../src/data/beeWords';
import { LESSON_THINGS } from '../../src/data/lessonThings';

const all = BEE_LEVELS.flatMap(l => l.words.map(word => ({ ...word, level: l.level })));

describe('the words of the jars', () => {
  it('ten jars with ten words at least, whose texts fit', () => {
    expect(BEE_LEVELS.map(l => l.level)).toEqual(Array.from({ length: CONFIG.games.maxLevel }, (_, i) => i + 1));
    for (const l of BEE_LEVELS) {
      expect(l.words.length, l.name).toBeGreaterThanOrEqual(10);
      expect(l.name.length, l.name).toBeLessThanOrEqual(22);
      expect(l.tip.length, l.tip).toBeLessThanOrEqual(60);
      expect(l.near, l.name).toMatch(/^[a-z]+$/);
    }
  });

  it('every word has its picture, letters only, the length of its level and room for two wrong flowers', () => {
    for (const { w, es, is, level } of all) {
      expect(LESSON_THINGS[is], w).toBeTruthy();
      // the picture is called like the word (a T-shirt is a shirt)
      expect(LESSON_THINGS[is]!.en.toLowerCase(), w).toBe(w === 'shirt' ? 't-shirt' : w);
      expect(es, w).toBeTruthy();
      expect(w).toMatch(level === 1 ? /^[a-z]{3}$/ : level === 10 ? /^[a-z]{7,9}$/ : /^[a-z]{3,7}$/);
      expect(new Set(w).size, w).toBeLessThanOrEqual(CONFIG.bee.maxPetals - CONFIG.bee.minWrong);
    }
  });

  it('no word and no picture in two places', () => {
    expect(all.length - new Set(all.map(x => x.w)).size).toBe(0);
    expect(all.length - new Set(all.map(x => x.is)).size).toBe(0);
  });

  it('the twenty-six letters have a name, all different', () => {
    expect(Object.keys(LETTER_SAY).join('')).toBe('abcdefghijklmnopqrstuvwxyz');
    expect(new Set(Object.values(LETTER_SAY)).size).toBe(26);
  });
});
