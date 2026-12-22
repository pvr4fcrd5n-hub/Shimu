/**
 * Who lives in Lunaria: the looks that the six stories share, so everybody is the same person from one
 * story to the next. A story takes the ones it needs: `cast: { fai: FAI, collector: COLLECTOR }`.
 */
import type { CastLook } from '../types';

/** The crystal fox. (Later in the stories it has a new name, but it looks the same.) */
export const FAI: CastLook = { critter: 'zorrito', skin: 'crystal', fur: '#CFEFFF', belly: '#FFFFFF', accent: '#8FD8FF', eyes: 'sparkle', es: 'zorro de cristal', en: 'crystal fox' };

export const LUNARIA_CAST: Record<string, CastLook> = { fai: FAI };
