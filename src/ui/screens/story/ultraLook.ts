/**
 * How much of Ultravioleta can be seen (docs/GAME_DESIGN.md "El secreto del Faro"). Until she jumps out in her
 * chapter there is nothing of her; from then on she is whole for whoever wears the Lentes de Abeja and an outline for the rest.
 */
import { CONFIG } from '../../../core/config';
import type { Profile } from '../../../core/types';
import type { Beat, Campaign } from '../../../data/campaign/types';
import { useSave } from '../../app/context';
import type { UltraLook } from './Ultra';

export const wearsSpecs = (p: Profile | null | undefined): boolean => !!p && Object.values(p.outfit).includes(CONFIG.campaign.specs);
export const useSpecs = (pid: string | null): boolean => useSave(s => wearsSpecs(pid ? s.profiles[pid] : null), [pid]);

const pops = (beats: readonly Beat[]): boolean => beats.some(b => 'cue' in b && b.cue === 'pop');

/** In a scene: `told` is what was said so far, the line on screen included. */
export function sceneLook(story: Campaign | undefined, chapter: number, step: number, told: readonly Beat[], specs: boolean): UltraLook {
  const c = story?.chapters[chapter], known = specs ? 'whole' : 'lines';
  if (!c?.guest) return known;
  const first = c.steps.findIndex(s => pops(s.scene));
  if (step < first) return 'unseen';
  return step > first ? known : pops(told) ? 'whole' : 'unseen';
}
