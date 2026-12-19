/**
 * Gran Telescopio: the "Constelación del día" rules (src/core/telescope.ts), with the real catalog.
 * No save field of its own: the per-day marker lives in `world.collected`, discoveries in the Álbum.
 */
import { describe, expect, it } from 'vitest';
import {
  TELESCOPE_KEY, TELESCOPE_NEW_KEY, discoveredCount, discoveredList, observeConstellation, repasoFor, telescopeToday,
} from '../../src/core/telescope';
import { telescope as telescopeView } from '../../src/core/selectors';
import { migrate } from '../../src/core/save/migrations';
import { CONFIG } from '../../src/core/config';
import { createGame, createManualClock } from '../../src/core/game';
import { SAVE_VERSION, type SaveFile } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { createHarness, fixtureCatalogs, localMs, prof, type Harness } from './fixtures';

const LIST = CATALOGS.constellations!;
const T = CONFIG.telescope;

function harness(): Harness {
  return createHarness({ profiles: 2, now: localMs(2026, 12, 20, 10), data: CATALOGS });
}

const today = (h: Harness, i = 0) => telescopeToday(prof(h, i), h.data, h.ctx().day);
const observe = (h: Harness, id?: string, i = 0) =>
  h.run((s, ctx) => observeConstellation(s, ctx, h.pid(i), id ?? telescopeToday(s.profiles[h.pid(i)], ctx.data, ctx.day)!.constellation.id));

describe('Constelación del día', () => {
  it('the first visit offers the first constellation; joining it discovers it in the Álbum and pays', () => {
    const h = harness();
    const t = today(h)!;
    expect(t).toMatchObject({ index: 0, isNew: true, done: false });
    expect(t.constellation.id).toBe(LIST[0].id);
    const p0 = prof(h);
    const pearls = p0.wallet.pearls, stars = p0.wallet.stars, xp = p0.xp;
    const inv = { ...p0.inventory };

    const r = observe(h);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value).toMatchObject({ id: LIST[0].id, item: LIST[0].item, isNew: true, discovered: 1, total: 12 });
    expect(r.value.reward).toEqual({ pearls: T.discoverPearls, xp: T.discoverXp });
    const p = prof(h);
    expect(p.album.finds[LIST[0].item]).toBe(1);
    expect(p.wallet.pearls).toBe(pearls + T.discoverPearls);
    expect(p.wallet.stars).toBe(stars); // never stars
    expect(p.xp + 100 * (p.level - 1)).toBeGreaterThanOrEqual(xp); // XP went in (a level-up may reset the bar)
    expect(p.inventory).toEqual(inv); // never in the Mochila
    expect(p.world.collected[TELESCOPE_KEY]).toBe(h.ctx().day);
    // the reward event carries what the HUD shows
    const ev = h.eventsOf('reward').at(-1)!;
    expect(ev.reward).toMatchObject({ pearls: T.discoverPearls, xp: T.discoverXp });
    expect(ev.reward.stars).toBeUndefined();
    // the twin's telescope is their own
    expect(today(h, 1)).toMatchObject({ index: 0, done: false });
  });

  it('a second try the same day pays nothing; the screen still shows today\'s one, done', () => {
    const h = harness();
    observe(h);
    const pearls = prof(h).wallet.pearls;
    expect(observe(h, LIST[0].id)).toEqual({ ok: false, error: 'already_done' });
    expect(observe(h, LIST[1].id)).toEqual({ ok: false, error: 'already_done' });
    expect(prof(h).wallet.pearls).toBe(pearls);
    expect(prof(h).album.finds[LIST[0].item]).toBe(1);
    expect(today(h)).toMatchObject({ index: 0, isNew: true, done: true });
  });

  it('only today\'s constellation can be joined', () => {
    const h = harness();
    expect(observe(h, LIST[3].id)).toEqual({ ok: false, error: 'invalid' });
    expect(observe(h, '')).toEqual({ ok: false, error: 'invalid' });
    expect(prof(h).world.collected[TELESCOPE_KEY]).toBeUndefined();
  });

  it('the next day brings the next one, in order', () => {
    const h = harness();
    observe(h);
    h.advanceDays(1);
    expect(today(h)).toMatchObject({ index: 1, isNew: true, done: false });
    observe(h);
    h.advanceDays(3); // skipped days lose nothing: the next one simply waits
    expect(today(h)).toMatchObject({ index: 2, isNew: true, done: false });
    expect(discoveredList(prof(h), h.data).map(c => c.id)).toEqual([LIST[0].id, LIST[1].id]);
  });

  it('the 4th and 8th give a small box, the 12th a big box and the Cuentaestrellas sticker', () => {
    const h = harness();
    const boxesAt: Record<number, string[]> = {};
    for (let n = 1; n <= 12; n++) {
      const before = prof(h).boxes.length;
      const r = observe(h);
      if (!r.ok) throw new Error(r.error);
      expect(r.value.discovered).toBe(n);
      expect(r.value.reward.stars).toBeUndefined();
      // level-ups bring their own boxes: count the telescope's
      boxesAt[n] = prof(h).boxes.slice(before).filter(b => b.source === 'telescope').map(b => b.tier);
      if (n < 12) expect(prof(h).album.stickers).not.toContain('st_constelaciones');
      h.advanceDays(1);
    }
    expect(boxesAt[4]).toEqual(['small']);
    expect(boxesAt[8]).toEqual(['small']);
    expect(boxesAt[12]).toEqual(['big']);
    for (const n of [1, 2, 3, 5, 6, 7, 9, 10, 11]) expect(boxesAt[n], `#${n}`).toEqual([]);
    const p = prof(h);
    expect(p.album.stickers).toContain('st_constelaciones');
    expect(CATALOGS.stickers[T.allSticker]).toBe('st_constelaciones');
    expect(discoveredCount(p, h.data)).toBe(12);
    for (const c of LIST) expect(p.album.finds[c.item], c.id).toBe(1);
    for (const c of LIST) expect(p.inventory[c.item] ?? 0, c.id).toBe(0);
  });

  it('after all 12: a daily repaso (never yesterday\'s) pays a few pearls and nothing else', () => {
    const h = harness();
    for (let n = 0; n < 12; n++) { observe(h); h.advanceDays(1); }
    const lastId = LIST[11].id;
    let prev: string = lastId; // the 12th was discovered yesterday
    const seen = new Set<string>();
    for (let d = 0; d < 30; d++) {
      const t = today(h)!;
      expect(t.isNew).toBe(false);
      expect(t.done).toBe(false);
      expect(t.constellation.id, `day ${d}`).not.toBe(prev);
      seen.add(t.constellation.id);
      const p0 = prof(h);
      const before = { pearls: p0.wallet.pearls, xp: p0.xp, level: p0.level, boxes: p0.boxes.length, finds: { ...p0.album.finds }, stickers: p0.album.stickers.length };
      const r = observe(h);
      if (!r.ok) throw new Error(r.error);
      expect(r.value).toMatchObject({ isNew: false, discovered: 12, reward: { pearls: T.repeatPearls } });
      const p = prof(h);
      expect(p.wallet.pearls).toBe(before.pearls + T.repeatPearls);
      expect([p.xp, p.level]).toEqual([before.xp, before.level]);
      expect(p.boxes.length).toBe(before.boxes);
      expect(p.album.finds).toEqual(before.finds);
      expect(p.album.stickers.length).toBe(before.stickers);
      expect(observe(h, t.constellation.id)).toEqual({ ok: false, error: 'already_done' });
      expect(today(h)).toMatchObject({ isNew: false, done: true });
      expect(today(h)!.constellation.id).toBe(t.constellation.id);
      prev = t.constellation.id;
      h.advanceDays(1);
    }
    expect(seen.size).toBe(12); // every one comes back
  });

  it('the repaso is deterministic per day and player', () => {
    const h = harness();
    for (let n = 0; n < 12; n++) { observe(h, undefined, 0); observe(h, undefined, 1); h.advanceDays(1); }
    h.advanceDays(2);
    const day = h.ctx().day;
    const a = repasoFor(prof(h, 0), h.data, day)!.id;
    expect(repasoFor(prof(h, 0), h.data, day)!.id).toBe(a);
    const seq = (i: number) => Array.from({ length: 12 }, (_, k) => repasoFor(prof(h, i), h.data, `2027-02-${String(k + 1).padStart(2, '0')}`)!.id).join();
    expect(seq(0)).toBe(seq(0));
    expect(seq(0)).not.toBe(seq(1)); // each player has their own order
  });

  it('done today survives a reload and frees up the next day (the save normaliser keeps the marker)', () => {
    const h = harness();
    observe(h);
    const loaded = migrate(JSON.parse(JSON.stringify(h.save)), h.now)!;
    expect(loaded.v).toBe(SAVE_VERSION);
    expect(loaded.profiles[h.pid()].world.collected[TELESCOPE_KEY]).toBe(h.ctx().day);
    expect(loaded.profiles[h.pid()].world.collected[TELESCOPE_NEW_KEY]).toBe(h.ctx().day);
    h.save = loaded;
    expect(today(h)).toMatchObject({ index: 0, isNew: true, done: true });
    expect(observe(h, LIST[0].id)).toEqual({ ok: false, error: 'already_done' });
    h.advanceDays(1);
    expect(today(h)).toMatchObject({ index: 1, done: false });
  });

  it('an old save (no marker, no constellations) loads unchanged and plays', () => {
    const h = harness();
    const old = JSON.parse(JSON.stringify(h.save)) as SaveFile;
    for (const p of Object.values(old.profiles)) {
      for (const k of Object.keys(p.world.collected)) if (k.startsWith('cu_')) delete p.world.collected[k];
      for (const c of LIST) delete p.album.finds[c.item];
    }
    const loaded = migrate(JSON.parse(JSON.stringify(old)), h.now)!;
    expect(loaded.v).toBe(old.v);
    expect(loaded.profiles[h.pid()].album).toEqual(old.profiles[h.pid()].album);
    h.save = loaded;
    expect(today(h)).toMatchObject({ index: 0, isNew: true, done: false });
    expect(observe(h).ok).toBe(true);
  });

  it('a failed observe (constellation item missing from the catalog) leaves the save as it was', () => {
    const items = { ...CATALOGS.items };
    delete items[LIST[0].item];
    const h = createHarness({ profiles: 1, now: localMs(2026, 12, 20, 10), data: { ...CATALOGS, items } });
    const before = structuredClone(prof(h));
    expect(observe(h, LIST[0].id)).toEqual({ ok: false, error: 'not_found' });
    expect(prof(h).world.collected[TELESCOPE_KEY]).toBeUndefined();
    expect(prof(h)).toEqual(before);
  });

  it('catalogs without constellations: the telescope offers nothing and pays nothing', () => {
    const h = createHarness({ profiles: 1, data: fixtureCatalogs() });
    expect(telescopeToday(prof(h), h.data, h.ctx().day)).toBeNull();
    expect(h.run((s, ctx) => observeConstellation(s, ctx, h.pid(), 'osa_mayor'))).toEqual({ ok: false, error: 'empty' });
    expect(prof(h).world.collected[TELESCOPE_KEY]).toBeUndefined();
  });

  it('the selector: first time, today\'s reward preview, the discovered row', () => {
    const h = harness();
    const env = { data: h.data, day: h.ctx().day };
    let v = telescopeView(h.save, env, h.pid());
    expect(v).toMatchObject({ firstTime: true, total: 12, discovered: [], reward: { pearls: T.discoverPearls, xp: T.discoverXp } });
    expect(v.today?.constellation.id).toBe(LIST[0].id);
    observe(h);
    v = telescopeView(h.save, env, h.pid());
    expect(v).toMatchObject({ firstTime: false, reward: null });
    expect(v.today).toMatchObject({ done: true, isNew: true });
    expect(v.discovered.map(c => c.id)).toEqual([LIST[0].id]);
    // the 4th shows its box in the preview
    for (let n = 1; n < 3; n++) { h.advanceDays(1); observe(h); }
    h.advanceDays(1);
    v = telescopeView(h.save, { data: h.data, day: h.ctx().day }, h.pid());
    expect(v.reward).toEqual({ pearls: T.discoverPearls, xp: T.discoverXp, boxes: ['small'] });
  });

  it('through the game façade: the action pays once and is written at once', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => { store.set(k, v); }, removeItem: (k: string) => { store.delete(k); } };
    const clock = createManualClock(localMs(2026, 12, 20, 10));
    const game = createGame({ storage, data: CATALOGS, clock, scheduler: null, strict: true });
    game.actions.createProfile({ name: 'Uno', avatar: { species: 'conejito', fur: '#ffffff', belly: '#ffeeee', accent: '#ff99aa', eyes: 'sparkle' } });
    const r = game.actions.observeConstellation(LIST[0].id);
    expect(r.ok).toBe(true);
    expect(game.actions.observeConstellation(LIST[0].id)).toEqual({ ok: false, error: 'already_done' });
    // a game started from what was written (no flush) sees it done
    const again = createGame({ storage, data: CATALOGS, clock, scheduler: null, strict: true });
    const pid = again.store.get().activeProfile!;
    expect(again.store.get().profiles[pid].album.finds[LIST[0].item]).toBe(1);
    expect(again.actions.observeConstellation(LIST[0].id)).toEqual({ ok: false, error: 'already_done' });
  });
});
