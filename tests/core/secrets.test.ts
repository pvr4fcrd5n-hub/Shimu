/** Secretos: what is paid (once), what is remembered, and what may be shown (src/core/secrets.ts), with the real catalog. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { RESERVED_IDS, findDuck, giveBoot, seeBigDuck, seeSecret, throwPearl } from '../../src/core/secrets';
import { secretBook, whisper } from '../../src/core/selectors';
import { SAVE_VERSION, type SaveFile } from '../../src/core/types';

import { CATALOGS } from '../../src/data';
import { DUCKS, SECRETS, WISHES } from '../../src/data/secrets';
import { createHarness, prof, type Harness } from './fixtures';

const S = CONFIG.secrets;
const make = (islands = ['shimu', 'coral', 'bosque', 'cumbre']): Harness => {
  const h = createHarness({ profiles: 2, data: CATALOGS });
  h.run(s => { s.profiles[h.pid(0)]!.islands.unlocked = islands.slice() as never; });
  return h;
};
const p = (h: Harness, i = 0) => prof(h, i);
const see = (h: Harness, id: string) => h.run((s, ctx) => seeSecret(s, ctx, h.pid(0), id));
const duck = (h: Harness, id: string) => h.run((s, ctx) => findDuck(s, ctx, h.pid(0), id));
const book = (h: Harness, i = 0) => secretBook(h.save, { data: CATALOGS, day: h.ctx().day } as never, h.pid(i))!;
const tell = (h: Harness) => whisper(h.save, { data: CATALOGS, day: h.ctx().day } as never, h.pid(0));
const boxes = (h: Harness) => p(h).boxes.length;

describe('a secret', () => {
  it('pays once, is remembered as a number, and can be seen for ever', () => {
    const h = make();
    const pearls = p(h).wallet.pearls, xp = p(h).xp;
    const a = see(h, 'lumi');
    expect(a).toMatchObject({ ok: true, value: { first: true, found: 1, total: SECRETS.length } });
    expect(p(h).wallet.pearls - pearls).toBe(S.reward.pearls);
    expect(p(h).xp - xp).toBe(S.reward.xp);
    for (let i = 0; i < 5; i++) expect(see(h, 'lumi')).toMatchObject({ ok: true, value: { first: false, found: 1, reward: {} } });
    expect(p(h).wallet.pearls - pearls).toBe(S.reward.pearls);
    expect(p(h).stats['sec:lumi']).toBe(6);
    expect(p(h, 1).stats['sec:lumi']).toBeUndefined();
    expect(see(h, 'nada')).toMatchObject({ ok: false, error: 'not_found' });
  });

  it('5 bring a Cajita, 10 a Cajota, all of them the glasses; the mouse gives her chair; each thing once', () => {
    const h = make();
    SECRETS.forEach((s, i) => {
      const before = boxes(h);
      const r = see(h, s.id);
      if (!r.ok) throw new Error(r.error);
      const tier = S.boxes.find(b => b.found === i + 1)?.box;
      expect(r.value.reward.boxes ?? [], s.id).toEqual(tier ? [tier] : []);
      if (tier) expect(boxes(h)).toBeGreaterThan(before);
      expect(p(h).inventory.o_glasses_secret ?? 0, s.id).toBe(i + 1 === SECRETS.length ? 1 : 0);
    });
    expect(p(h).inventory.fu_mouse_chair).toBe(1);
    const n = boxes(h);
    for (const s of SECRETS) see(h, s.id);
    expect(boxes(h)).toBe(n);
    expect([p(h).inventory.o_glasses_secret, p(h).inventory.fu_mouse_chair]).toEqual([1, 1]);
    expect(book(h)).toMatchObject({ hidden: 0, next: [] });
  });

  it('changes nothing in the shape of a save', () => {
    const h = make();
    const shape = (s: SaveFile) => Object.keys(s.profiles[h.pid(0)]!).sort();
    const before = shape(h.save);
    see(h, 'raton'); duck(h, 'luna');
    expect(shape(h.save)).toEqual(before);
    expect(h.save.v).toBe(SAVE_VERSION);
  });
});

describe('the ducks', () => {
  it('each is found once; the twelfth brings the hat and the Pato Enorme, who arrives once', () => {
    const h = make();
    expect(h.run((s, ctx) => seeBigDuck(s, ctx, h.pid(0)))).toMatchObject({ ok: false });
    DUCKS.forEach((d, i) => {
      const last = i + 1 === DUCKS.length;
      expect(duck(h, d.id)).toMatchObject({ ok: true, value: { first: true, found: i + 1, prize: last ? 'o_hat_duck' : null } });
      expect(duck(h, d.id)).toMatchObject({ ok: true, value: { first: false, found: i + 1, prize: null } });
      expect(book(h).bigDuck).toBe(last ? 'new' : 'none');
    });
    expect(p(h).inventory.o_hat_duck).toBe(1);
    h.run((s, ctx) => seeBigDuck(s, ctx, h.pid(0)));
    expect(book(h).bigDuck).toBe('here');
  });
});

describe('the notebook', () => {
  it('says nothing before the first secret or duck', () => {
    const h = make();
    expect(book(h).open).toBe(false);
    see(h, 'fuente');
    expect(book(h).open).toBe(true);
    expect(book(h, 1).open).toBe(false);
    const k = make();
    duck(k, 'capitan');
    expect(book(k).open).toBe(true);
  });

  it('shows the next three riddles, only of open islands; the others are only counted', () => {
    const h = make(['shimu']);
    see(h, 'lumi');
    const home = SECRETS.filter(s => !s.island || s.island === 'shimu').length;
    expect(book(h).next).toHaveLength(S.riddles);
    expect(book(h).found.map(s => s.id)).toEqual(['lumi']);
    for (const s of SECRETS.filter(q => !q.island || q.island === 'shimu')) see(h, s.id);
    expect(book(h)).toMatchObject({ next: [], hidden: SECRETS.length - home });
    expect(book(h).ducks.filter(d => d.riddle).map(d => d.id)).toEqual(DUCKS.filter(d => d.island === 'shimu').map(d => d.id));
    h.run(s => { s.profiles[h.pid(0)]!.islands.unlocked.push('coral'); });
    expect(book(h).next.map(s => s.id)).toEqual(SECRETS.filter(s => s.island === 'coral').map(s => s.id));
  });

  it('the shell whispers a different riddle each time, never one already found, and has an answer for who knows them all', () => {
    const h = make(['shimu', 'coral']);
    see(h, 'lumi');
    const heard: string[] = [];
    const open = SECRETS.filter(s => s.id !== 'lumi' && s.id !== 'concha' && (!s.island || ['shimu', 'coral'].includes(s.island))).length;
    for (let i = 0; i < open; i++) { heard.push(tell(h)!); see(h, 'concha'); }
    expect(new Set(heard).size).toBe(open);
    expect(heard).not.toContain(SECRETS[0]!.riddle);
    expect(heard).not.toContain(SECRETS.find(s => s.id === 'concha')!.riddle);
    for (const s of SECRETS) see(h, s.id);
    for (const d of DUCKS) duck(h, d.id);
    expect(tell(h)).toBeNull();
  });
});

describe('Don Pulpo\'s boots', () => {
  const give = (h: Harness) => h.run((s, ctx) => giveBoot(s, ctx, h.pid(0)));
  it('takes one from the Mochila each time, eight in all, and shows how many on his riddle', () => {
    const h = make();
    expect(give(h)).toMatchObject({ ok: false, error: 'not_owned' });
    h.run(s => { s.profiles[h.pid(0)]!.inventory.f_boot = 10; });
    see(h, 'lumi');
    for (let i = 1; i <= S.boots; i++) {
      expect(give(h)).toEqual({ ok: true, value: { boots: i, of: S.boots } });
      // begun: always in sight, though it is not one of the first riddles
      expect(book(h).next.find(s => s.id === 'pulpo')).toMatchObject({ boots: { n: i, of: S.boots } });
      expect(book(h).next).toHaveLength(S.riddles);
    }
    expect(give(h)).toMatchObject({ ok: false, error: 'already_done' });
    expect(p(h).inventory.f_boot).toBe(10 - S.boots);
    see(h, 'pulpo');
    expect(book(h).next.some(s => s.id === 'pulpo')).toBe(false);
  });
});

describe('a wish at the fountain', () => {
  const wish = (h: Harness) => h.run((s, ctx) => throwPearl(s, ctx, h.pid(0)));
  it('costs one pearl, goes down the list in turn (no luck), gives back the pearl of the fish and brings a boot each round', () => {
    const h = make();
    h.run(s => { s.profiles[h.pid(0)]!.wallet.pearls = 20; });
    const ids: string[] = [];
    for (let round = 1; round <= 2; round++) {
      for (const w of WISHES) {
        const before = p(h).wallet.pearls;
        const r = wish(h);
        if (!r.ok) throw new Error(r.error);
        ids.push(r.value.wish.id);
        expect(before - p(h).wallet.pearls, w.id).toBe(w.back ? 0 : S.wishPearls);
      }
      expect(p(h).inventory.f_boot).toBe(round);
    }
    expect(ids).toEqual([...WISHES, ...WISHES].map(w => w.id));
    h.run(s => { s.profiles[h.pid(0)]!.wallet.pearls = 0; });
    expect(wish(h)).toMatchObject({ ok: false, error: 'not_enough_pearls' });
    expect(p(h).stats['sec:wishes']).toBe(16);
  });
});

describe('the catalog', () => {
  it('fifteen secrets and twelve ducks, ids that never collide, prizes that exist, short words', () => {
    expect(SECRETS).toHaveLength(15);
    expect(DUCKS).toHaveLength(12);
    expect(WISHES).toHaveLength(8);
    for (const list of [SECRETS, DUCKS]) expect(new Set(list.map(s => s.id)).size).toBe(list.length);
    for (const s of SECRETS) {
      expect(RESERVED_IDS).not.toContain(s.id);
      expect(s.riddle.length, s.id).toBeLessThanOrEqual(80);
      expect(s.line.length, s.id).toBeLessThanOrEqual(48);
    }
    const c = CATALOGS.secrets!;
    for (const id of [c.prizes.secrets, c.prizes.ducks, c.boots.item, ...SECRETS.flatMap(s => s.gift ?? []), ...WISHES.flatMap(w => w.item ?? [])]) expect(CATALOGS.items[id], id).toBeDefined();
  });
});
