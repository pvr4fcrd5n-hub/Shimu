/** Every story's text, in one file that is only loaded when somebody opens the library. */
import type { StoryBody } from './types';

const files = import.meta.glob<Record<string, StoryBody>>('./text/*.ts', { eager: true });

export const BODIES: Record<string, StoryBody> = Object.fromEntries(Object.values(files).flatMap(m => Object.values(m)).map(b => [b.id, b]));
