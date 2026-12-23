/** Las doce uvas (docs/GAME_DESIGN.md "Las doce uvas"): when, what it pays, the three wishes, the letters, and the round. */
(globalThis as unknown as { process: { env: Record<string, string> } }).process.env.TZ = 'America/Mexico_City';

import { describe, expect, it } from 'vitest';
import { CATALOGS } from '../../src/data';
import { GRAPES_SAY, SKY_NAMES, SKY_SHAPES } from '../../src/data/grapes';
import { CONFIG } from '../../src/core/config';
import { eatGrapes, grapeRound, grapesOpen, grapesYear, makeWishes } from '../../src/core/grapes';
import { ensureDay } from '../../src/core/quests';
import { setFlag } from '../../src/core/world';
import * as sel from '../../src/core/selectors';
import { createRng } from '../../src/core/util/rng';
import { createHarness, prof, type Harness } from './fixtures';
import { expectOk, localMs } from '../integration/helpers';

const cat = CATALOGS.grapes!, THREE = ['leer', 'bici', 'familia'];
const at = (y: number, m: number, d: number, h = 10): Harness => createHarness({ profiles: 2, data: CATALOGS, now: localMs(y, m, d, h) });
const eat = (h: Harness) => h.run((s, ctx) => eatGrapes(s, ctx, h.pid()));
const wish = (h: Harness, ids: string[] = THREE) => h.run((s, ctx) => makeWishes(s, ctx, h.pid(), ids));
const info = (h: Harness) => sel.grapes(h.save, { data: CATALOGS, now: h.now, day: h.ctx().day } as sel.SelectorEnv, h.pid())!;
const letters = (h: Harness, title: string) => prof(h).mailbox.filter(l => l.title.startsWith(title));

describe('when the party is', () => {
  it('from Dec 31 to Jan 6, for the year that begins; the small hours belong to the night before', () => {
    expect(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-06', '2027-01-07'].map(grapesOpen)).toEqual([false, true, true, true, false]);
    expect(['2026-12-31', '2027-01-06', '2027-02-01'].map(grapesYear)).toEqual([2027, 2027, 2027]);
    const late = createHarness({ profiles: 1, data: CATALOGS, now: localMs(2027, 1, 1, 0) + 25 * 60_000 }); // 00:25, just after the bells
    expect(info(late)).toMatchObject({ open: true, year: 2027 });
  });
  it('outside of it nothing pays and nothing is asked for', () => {
    const h = at(2026, 12, 30);
    expect(eat(h)).toEqual({ ok: false, error: 'out_of_season' });
    expect(wish(h)).toEqual({ ok: false, error: 'out_of_season' });
    expect(info(h)).toMatchObject({ open: false, eaten: false, wishes: [] });
  });
});

describe('the twelve grapes', () => {
  it('pays once a day: the hat and the sticker the first time, the clock on the third day', () => {
    const h = at(2026, 12, 31), before = prof(h).wallet.pearls, got: (string | null)[] = [];
    for (let d = 0; d < 7; d++) {
      const r = expectOk(eat(h));
      expect(r.first).toBe(d === 0);
      expect(r.reward.pearls).toBe(d === 0 ? CONFIG.grapes.first.pearls : CONFIG.grapes.again.pearls);
      got.push(r.prize);
      const twice = expectOk(eat(h)); // as many times as one likes: for the fun of it
      expect(twice).toEqual({ first: false, reward: {}, prize: null });
      h.advanceDays(1);
    }
    expect(got).toEqual([cat.hat, null, cat.clock, null, null, null, null]);
    expect(prof(h).inventory[cat.hat]).toBe(1);
    expect(prof(h).inventory[cat.clock]).toBe(1);
    expect(prof(h).album.stickers).toContain(CATALOGS.stickers.uvas);
    expect(prof(h).wallet.pearls - before).toBe(CONFIG.grapes.first.pearls + 6 * CONFIG.grapes.again.pearls);
    expect(prof(h).wallet.stars).toBe(0); // stars are for real tasks and lessons
    expect(eat(h)).toEqual({ ok: false, error: 'out_of_season' });
  });
  it('another year begins again, without a second hat', () => {
    const h = at(2027, 1, 2);
    expectOk(eat(h)); expectOk(wish(h));
    h.at(2028, 1, 1, 10);
    expect(info(h)).toMatchObject({ year: 2028, eaten: false, days: 0, wishes: [] });
    expect(expectOk(eat(h))).toMatchObject({ first: true, prize: null });
    expect(prof(h).inventory[cat.hat]).toBe(1);
  });
});

describe('three wishes', () => {
  it('after the grapes, three different ones, and they can be changed while the party lasts', () => {
    const h = at(2026, 12, 31);
    expect(wish(h)).toEqual({ ok: false, error: 'not_allowed' });
    expectOk(eat(h));
    for (const bad of [[], ['leer'], ['leer', 'leer', 'bici'], ['leer', 'bici', 'nada'], [...THREE, 'jugar']]) expect(wish(h, bad)).toEqual({ ok: false, error: 'invalid' });
    expect(expectOk(wish(h)).map(w => w.id)).toEqual(THREE);
    expectOk(wish(h, ['jugar', 'musica', 'nadar']));
    expect(info(h).wishes.map(w => w.id)).toEqual(['jugar', 'musica', 'nadar']);
    h.at(2027, 5, 1, 10); // they are still there in May, for the parent
    expect(info(h).wishes).toHaveLength(3);
    h.at(2028, 1, 2, 10);
    expect(info(h).wishes).toEqual([]);
  });
  it('the game keeps its own marks: the app cannot write them', () => {
    const h = at(2026, 12, 31);
    for (const k of ['uvasYear', 'uvasWishes', 'uvasInvited']) expect(h.run((s, ctx) => setFlag(s, ctx, h.pid(), k, 2027))).toEqual({ ok: false, error: 'not_allowed' });
  });
});

describe('the letters', () => {
  const day = (h: Harness): void => { h.run((s, ctx) => ensureDay(s, ctx, h.pid())); };
  it('Miss Robin invites once, Mimi brings the wishes back once, in February', () => {
    const h = at(2026, 12, 30); day(h);
    expect(letters(h, '¡Hoy se acaba el año!')).toHaveLength(0);
    h.advanceDays(1); day(h); day(h);
    expect(letters(h, '¡Hoy se acaba el año!')).toHaveLength(1);
    expectOk(eat(h)); expectOk(wish(h));
    for (let d = 0; d < 31; d++) { h.advanceDays(1); day(h); }
    expect([h.ctx().day, letters(h, '¡Feliz').length, letters(h, 'Tus tres deseos').length]).toEqual(['2027-01-31', 0, 0]);
    for (let d = 0; d < 3; d++) { h.advanceDays(1); day(h); }
    const l = letters(h, 'Tus tres deseos');
    expect(l).toHaveLength(1);
    expect(l[0]!.gift).toEqual({ pearls: CONFIG.grapes.remind.pearls });
    for (const w of info(h).wishes) expect(l[0]!.body).toContain(w.text);
    expect(l[0]!.body.length).toBeLessThan(CONFIG.limits.letterBodyMax);
  });
  it('who opens the game later gets the other words; without wishes there is no letter in February', () => {
    const h = at(2027, 1, 3); day(h);
    expect(letters(h, '¡Feliz 2027!')).toHaveLength(1);
    expectOk(eat(h));
    h.at(2027, 2, 2, 10); day(h);
    expect(letters(h, 'Tus tres deseos')).toHaveLength(0);
  });
});

describe('a round', () => {
  it('has the twelve months once each, never in the places of a calendar', () => {
    for (const stage of ['peque', 'grande'] as const) for (const again of [false, true]) for (let k = 0; k < 60; k++) {
      const r = grapeRound(stage, again, createRng(k * 7 + 1)), sorted = (l: number[]) => [...l].sort((a, b) => a - b);
      expect(sorted(r.bunch)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
      expect(sorted(r.asks.map(a => a.month))).toEqual(sorted(r.bunch));
      expect(r.bunch.some((m, i) => m === i)).toBe(false);
      const how = r.asks.map(a => a.how);
      if (stage === 'peque' && !again) { expect(r.asks.map(a => a.month)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]); expect(new Set(how)).toEqual(new Set(['name'])); }
      if (stage === 'peque' && again) { expect(how.filter(x => x === 'name')).toHaveLength(6); expect(how).not.toContain('en'); }
      if (stage === 'grande') { expect(how.filter(x => x === 'en')).toHaveLength(6); expect(how).not.toContain('name'); }
    }
  });
});

describe('what is said', () => {
  it('no clue tells the name, and everything is short', () => {
    expect([cat.months.length, cat.wishes.length]).toEqual([12, 12]);
    for (const m of cat.months) {
      expect(m.clues).toHaveLength(2);
      for (const c of m.clues) { expect(c.toLowerCase()).not.toContain(m.es); expect(c.length).toBeLessThanOrEqual(48); }
      expect(m.clueEn.toLowerCase()).not.toMatch(new RegExp(`\\b${m.en.toLowerCase()}\\b`));
    }
    expect(new Set([...cat.months.flatMap(m => m.clues)]).size).toBe(24);
    expect(new Set(cat.wishes.map(w => w.id)).size).toBe(12);
    for (const w of cat.wishes) { expect(w.text.length).toBeLessThanOrEqual(28); expect(w.id).toMatch(/^[a-z]+$/); }
    for (const s of SKY_SHAPES) if (s) expect(SKY_NAMES[s]).toBeTruthy();
    for (const line of Object.values(GRAPES_SAY).flat()) expect(line.length).toBeLessThanOrEqual(75);
    expect(CATALOGS.items[cat.hat]!.kind).toBe('outfit');
    expect(CATALOGS.items[cat.clock]!.kind).toBe('furniture');
  });
});
