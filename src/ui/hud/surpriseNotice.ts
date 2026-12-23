/**
 * "¡Santa dejó un regalo en tu puerta!": a parent's present (core/surprise.ts) is told on the island, where its door is.
 * Read from the Buzón and not from the event: it usually arrives while the game opens, before anybody has chosen who
 * plays. Told once each time the game is opened, until its letter or its paper is touched.
 */
import { here } from '../../core/arrive';
import { giverOf } from '../../core/surprise';
import type { Letter } from '../../core/types';
import { isIconName, toast, type Tone } from '../kit';
import type { App } from '../app/context';

export const GIVER_TONE: Record<string, Tone> = { papas: 'berry', santa: 'coral', reyes: 'honey', abuelos: 'peach', otro: 'sky' };

/** `free`: nothing stands over the island now. Returns what to call whenever the interface or the Buzón may have changed. */
export function surpriseNotice(app: App, free: () => boolean): () => void {
  const told = new Set<string>();
  let seen: Letter[] | null = null;
  return () => {
    if (!free() || document.visibilityState === 'hidden') return;
    const save = app.game.store.get(), box = save.activeProfile ? save.profiles[save.activeProfile]?.mailbox : undefined;
    if (!box || box === seen) return;
    seen = box;
    for (const l of box) {
      if (!here(l) || !l.wrap || l.claimed || l.read || told.has(l.id)) continue;
      const by = giverOf(app.game.data, l.from);
      if (!by) continue;
      told.add(l.id);
      // (several from the same giver: one line)
      toast({ text: `¡${by.of[0]!.toUpperCase()}${by.of.slice(1)} ${by.left} un regalo en tu puerta!`, icon: isIconName(by.icon) ? by.icon : 'gift', tone: GIVER_TONE[by.id] ?? 'berry', duration: 6000, id: `surprise-${by.of}` });
    }
  };
}
