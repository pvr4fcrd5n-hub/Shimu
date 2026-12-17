/**
 * Loads every screen module in this folder (each one calls `defineScreen`). A module that fails
 * to load is reported and skipped, so one broken screen never takes the whole app down.
 */
const modules = import.meta.glob('./*.tsx');

export async function loadScreens(): Promise<void> {
  await Promise.all(Object.entries(modules).map(([path, load]) => load().catch(err => { console.error('[screens] could not load', path, err); })));
}
