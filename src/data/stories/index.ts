export * from './types';
export { SHELVES, STORIES } from './meta';
import { STORIES } from './meta';
import type { Story, StoryMeta } from './types';

export const storyMeta = (id: string): StoryMeta | undefined => STORIES.find(s => s.id === id);

/** A whole story, text and all. null = no such story, or it could not be fetched (no network the first time). */
export async function loadStory(id: string): Promise<Story | null> {
  const meta = storyMeta(id);
  if (!meta) return null;
  try {
    const { BODIES } = await import('./all');
    const body = BODIES[id];
    return body ? { ...meta, ...body } : null;
  } catch { return null; }
}
