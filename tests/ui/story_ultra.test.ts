/** How much of Ultravioleta is seen, scene by scene (src/ui/screens/story/ultraLook.ts). */
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import type { Beat } from '../../src/data/campaign/types';
import { sceneLook, wearsSpecs } from '../../src/ui/screens/story/ultraLook';

const story = CATALOGS.campaign!, ch = story.chapters.findIndex(c => c.guest), steps = story.chapters[ch]!.steps;
const first = steps.findIndex(s => s.scene.some(b => 'cue' in b && b.cue === 'pop'));
const at = (step: number, n: number, specs: boolean) => sceneLook(story, ch, step, steps[step]!.scene.slice(0, n), specs);

describe('the light nobody sees', () => {
  it('is not seen at all before she jumps out, glasses or not', () => {
    expect(first).toBeGreaterThan(0);
    for (const specs of [true, false]) {
      for (let s = 0; s < first; s++) expect(at(s, steps[s]!.scene.length, specs)).toBe('unseen');
      expect(at(first, 1, specs)).toBe('unseen');
    }
  });
  it('is whole in that scene from the cue on, whatever is worn and answered', () => {
    const pop = steps[first]!.scene.findIndex(b => 'cue' in b && b.cue === 'pop');
    const answer: Beat = { who: 'ultra', say: '…' };
    for (const specs of [true, false]) {
      expect(at(first, pop + 1, specs)).toBe('whole');
      expect(sceneLook(story, ch, first, [...steps[first]!.scene.slice(0, pop + 2), answer], specs)).toBe('whole');
    }
  });
  it('afterwards depends on the glasses', () => {
    for (let s = first + 1; s < steps.length; s++) { expect(at(s, 1, true)).toBe('whole'); expect(at(s, 1, false)).toBe('lines'); }
    expect(wearsSpecs({ outfit: { face: 'o_camp_specs' } } as never)).toBe(true);
    expect(wearsSpecs({ outfit: {} } as never)).toBe(false);
    expect(wearsSpecs(null)).toBe(false);
  });
});
