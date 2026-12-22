/** Laguna Cristal and the saves that knew it as "coming soon": it opens once for whoever has the stars, and Cuarzo's letter gives its box once. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { applyRemoteFeed, setActiveProfile } from '../../src/core/family';
import { claimLetterGift } from '../../src/core/mail';
import { createHarness, localMs } from './fixtures';

const feed = JSON.parse(readFileSync('public/remote/tasks.json', 'utf8')) as unknown;
const news = (feed as { letters: { id: string; body: string }[] }).letters;

describe('Laguna Cristal and older saves', () => {
  it.each([[0, false], [150, false], [199, false], [200, true], [500, true]])('with %i stars: open = %s, one card, one letter with one gift', (stars, open) => {
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 23, 10), data: CATALOGS });
    const p = () => h.save.profiles[h.pid()]!;
    // an older version already read every letter but this one
    h.run(s => { s.family.remote.applied = news.filter(l => l.id !== 'novedades-18').map(l => `letter:${l.id}`); const q = s.profiles[h.pid()]!; q.wallet.stars = stars; q.islands.unlocked = ['shimu', 'coral', 'bosque', 'cumbre']; });
    for (let i = 0; i < 2; i++) {
      h.run((s, ctx) => applyRemoteFeed(s, ctx, feed));
      h.run((s, ctx) => setActiveProfile(s, ctx, h.pid()));
    }
    expect(p().islands.unlocked.includes('numeros')).toBe(open);
    expect(h.eventsOf('island_unlocked').map(e => e.island)).toEqual(open ? ['numeros'] : []);
    const letters = p().mailbox.filter(l => l.title === 'Mi laguna ya está abierta');
    expect(letters).toHaveLength(1);
    expect(letters[0]!.body).toBe(news.find(l => l.id === 'novedades-18')!.body); // whole, not cut
    const boxes = p().boxes.length;
    expect(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(), letters[0]!.id)).ok).toBe(true);
    expect(h.run((s, ctx) => claimLetterGift(s, ctx, h.pid(), letters[0]!.id)).ok).toBe(false);
    expect(p().boxes.length).toBe(boxes + 1);
  });
});
