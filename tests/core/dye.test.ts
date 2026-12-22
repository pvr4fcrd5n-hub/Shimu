/** Taller de color: the packed number, prices, going back, and that no rule ever sees a drawing id. */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { cleanDye, dressed, drawId, drawnOutfit, dyeCost, dyedColors, dyeItem, dyeKey, dyeOf, packDye, paintedId, splitId, unpackDye } from '../../src/core/dye';
import { buyItem } from '../../src/core/shop';
import { equip } from '../../src/core/wardrobe';
import { setWish } from '../../src/core/wishes';
import * as sel from '../../src/core/selectors';
import { CATALOGS, itemColors, itemDef, itemModel } from '../../src/data';
import { DYES } from '../../src/data/dyes';
import { OUTFIT_MODELS, RIDE_MODELS } from '../../src/data/modelKit';
import { createHarness, type Harness } from './fixtures';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const pieces = CATALOGS.itemList.filter(i => i.kind === 'outfit');
const two = pieces.find(i => i.outfit!.colors?.length === 2)!;
const cap = pieces.find(i => i.id === 'o_cap_mint') ?? two;

function family(): Harness {
  const h = createHarness({ data: CATALOGS, profiles: 2 });
  h.run(s => { const p = s.profiles[h.pid()]!; p.wallet.pearls = 100; p.inventory[two.id] = 1; });
  return h;
}
const me = (h: Harness) => h.save.profiles[h.pid()]!;
const env = (h: Harness) => ({ data: h.data, day: h.ctx().day, now: h.now });

describe('a colour this version does not know', () => {
  it('stays as it is while the other part is painted, and cannot be asked for', () => {
    const h = family();
    h.run(s => { s.profiles[h.pid()]!.stats[dyeKey(two.id)] = packDye([88, 0]); });
    const paint = (parts: number[]) => h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, parts));
    expect(paint([77, 3])).toEqual({ ok: false, error: 'invalid' });
    expect(paint([88, 88])).toEqual({ ok: false, error: 'invalid' });
    expect(me(h).wallet.pearls).toBe(100);
    expect(paint([88, 3])).toMatchObject({ ok: true, value: { spent: CONFIG.dye.perPart } });
    expect(unpackDye(dyeOf(me(h), two.id), 2)).toEqual([88, 3]);
  });
});

describe('the packed number', () => {
  it('gives back what went in, for up to six parts', () => {
    for (const parts of [[0], [5], [0, 12], [24, 0, 1], [99, 99, 99, 99, 99, 99], [0, 0, 7]]) expect(unpackDye(packDye(parts), parts.length)).toEqual(parts);
    expect(packDye([0, 0, 0])).toBe(0);
    expect(packDye([4, 12])).toBe(1204);
    expect(Number.isSafeInteger(packDye([99, 99, 99, 99, 99, 99]))).toBe(true);
  });

  it('any number a bad save could hold gives valid colours', () => {
    const bad: unknown[] = [undefined, null, NaN, Infinity, -Infinity, -3, 1.5, 1e300, 2 ** 53, Number.MAX_SAFE_INTEGER, 99, 9999, 6000, '12', {}, true];
    for (const n of bad) {
      for (const it of [two, cap]) {
        const base = it.outfit!.colors!;
        const got = dyedColors(base, n, DYES);
        expect(got).toHaveLength(base.length);
        for (const c of got) expect(c).toMatch(HEX);
      }
    }
    for (let n = 0; n < 12000; n += 7) for (const c of itemColors(`${two.id}~${n}`)!) expect(c).toMatch(HEX);
    for (const id of [`${two.id}~`, `${two.id}~x`, `${two.id}~-4`, `${two.id}~1e400`, `${two.id}~3~4`]) {
      expect(itemModel(id)).toBe(itemModel(two.id));
      expect(itemColors(id)).toHaveLength(2);
    }
  });

  it('a saved number that is not a paint is no paint', () => {
    for (const v of [NaN, -5, 0.5, 2 ** 60]) expect(dyeOf({ stats: { [dyeKey(two.id)]: v } }, two.id)).toBe(0);
    expect(dyeOf({ stats: {} }, 'constructor')).toBe(0);
  });
});

describe('the paint pots', () => {
  it('24 or more, each with its own number, name and colour, and numbers that fit in a save', () => {
    expect(DYES.length).toBeGreaterThanOrEqual(24);
    for (const key of ['n', 'name', 'en', 'hex'] as const) expect(new Set(DYES.map(d => d[key])).size).toBe(DYES.length);
    for (const d of DYES) { expect(d.n).toBeGreaterThan(0); expect(d.n).toBeLessThan(CONFIG.dye.base); expect(d.hex).toMatch(HEX); }
  });

  it('the numbers in the saves keep their colour for ever (add at the end, never change these)', () => {
    expect(DYES.filter(d => d.n <= 24).sort((a, b) => a.n - b.n).map(d => d.name)).toEqual([
      'Algodón de Azúcar', 'Rosa Chicle', 'Rosa Mexicano', 'Cereza', 'Coral', 'Durazno', 'Mandarina', 'Oro', 'Limón', 'Menta', 'Trébol', 'Bosque',
      'Azul Laguna', 'Mar Profundo', 'Cielo', 'Mezclilla', 'Noche', 'Mora', 'Uva', 'Lavanda', 'Nube', 'Malvavisco', 'Cajeta', 'Chocolate',
    ]);
  });

  it('no piece has more parts than a number can hold, no id has the mark, and every part has a name', () => {
    const byId = new Map([...OUTFIT_MODELS, ...RIDE_MODELS].map(m => [m.id, m]));
    for (const i of pieces) {
      expect(i.outfit!.colors?.length ?? 0, i.id).toBeLessThanOrEqual(CONFIG.dye.maxParts);
      expect(i.id).not.toContain('~');
      expect(byId.get(i.outfit!.model)?.colors.length ?? 0, i.id).toBeGreaterThanOrEqual(i.outfit!.colors?.length ?? 0);
    }
  });
});

describe('painting', () => {
  it('15 pearls for each part that changes, and only for those', () => {
    const h = family();
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [3, 0]))).toEqual({ ok: true, value: { spent: 15, parts: [3, 0] } });
    expect(me(h).wallet.pearls).toBe(85);
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [3, 13]))).toMatchObject({ value: { spent: 15 } });
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [9, 14]))).toMatchObject({ value: { spent: 30 } });
    expect(me(h).wallet.pearls).toBe(40);
    expect(me(h).stats.pearlsSpent).toBe(60);
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [9, 14]))).toEqual({ ok: false, error: 'already_done' });
    expect(me(h).wallet.pearls).toBe(40);
  });

  it('back to the original is free, one part or all, and leaves nothing behind', () => {
    const h = family();
    h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [3, 13]));
    expect(me(h).wallet.pearls).toBe(70);
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [3, 0]))).toMatchObject({ value: { spent: 0 } });
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), two.id, [0, 0]))).toMatchObject({ value: { spent: 0 } });
    expect(me(h).wallet.pearls).toBe(70);
    expect(dyeKey(two.id) in me(h).stats).toBe(false);
  });

  it('a pot of the very same colour is no paint: nobody pays for what does not change', () => {
    const same = pieces.map(i => ({ i, d: DYES.find(d => d.hex.toLowerCase() === i.outfit!.colors?.[0]?.toLowerCase()) })).find(x => x.d)!;
    const parts = same.i.outfit!.colors!.map((_, k) => (k ? 0 : same.d!.n));
    expect(cleanDye(same.i, parts, DYES)).toEqual(parts.map(() => 0));
  });

  it('says no without taking a pearl: not owned, not enough, wrong colours, not clothes', () => {
    const h = family();
    const other = pieces.find(i => i.id !== two.id && i.outfit!.colors?.length === 2 && !me(h).inventory[i.id])!;
    const err = (item: string, parts: number[]) => h.run((s, ctx) => dyeItem(s, ctx, h.pid(), item, parts));
    expect(err(other.id, [1, 0])).toEqual({ ok: false, error: 'not_owned' });
    for (const parts of [[77, 0], [1], [1, 2, 3], [-1, 0], [1.5, 0], [NaN, 0]]) expect(err(two.id, parts)).toEqual({ ok: false, error: 'invalid' });
    expect(err(CATALOGS.itemList.find(i => i.kind === 'find')!.id, [1])).toEqual({ ok: false, error: 'invalid' });
    h.run(s => { s.profiles[h.pid()]!.wallet.pearls = 14; });
    expect(err(two.id, [1, 0])).toEqual({ ok: false, error: 'not_enough_pearls' });
    expect(me(h).wallet.pearls).toBe(14);
    expect(dyeCost([1, 2], [0, 5])).toBe(CONFIG.dye.perPart);
  });
});

describe('drawing ids', () => {
  it('what is worn is drawn painted everywhere, for its own player only', () => {
    const h = family();
    h.run((s, ctx) => { equip(s, ctx, h.pid(), two.id); return dyeItem(s, ctx, h.pid(), two.id, [3, 0]); });
    const slot = two.outfit!.slot, id = `${two.id}~3`;
    expect(dressed(h.save, h.pid())[slot]).toBe(id);
    expect(itemColors(id)).toEqual([DYES.find(d => d.n === 3)!.hex, two.outfit!.colors![1]]);
    expect(itemDef(id)).toBe(CATALOGS.items[two.id]);
    // as the sibling sees them
    expect(sel.visitCard(h.save, env(h), h.pid())!.outfit[slot]).toBe(id);
    expect(sel.otherProfiles(h.save, h.pid(1)).find(p => p.id === h.pid())!.outfit[slot]).toBe(id);
    // the sibling's own copy of the same piece keeps its colours
    h.run((s, ctx) => { s.profiles[h.pid(1)]!.inventory[two.id] = 1; return equip(s, ctx, h.pid(1), two.id); });
    expect(dressed(h.save, h.pid(1))[slot]).toBe(two.id);
    // an outfit with nothing painted is the very same object (no new look key each time)
    expect(drawnOutfit({ stats: {} }, me(h).outfit)).toBe(me(h).outfit);
    expect(splitId(paintedId('a', 12))).toEqual({ item: 'a', packed: 12 });
    expect(drawId(me(h), 'unknown')).toBe('unknown');
  });

  it('nothing saved holds one and no rule takes one', () => {
    const h = family();
    h.run((s, ctx) => { equip(s, ctx, h.pid(), two.id); return dyeItem(s, ctx, h.pid(), two.id, [3, 0]); });
    expect(JSON.stringify(h.save)).not.toContain('~');
    const id = `${two.id}~3`;
    const before = JSON.stringify(h.save.profiles);
    expect(h.run((s, ctx) => equip(s, ctx, h.pid(), id)).ok).toBe(false);
    expect(h.run((s, ctx) => dyeItem(s, ctx, h.pid(), id, [1, 0])).ok).toBe(false);
    expect(h.run((s, ctx) => buyItem(s, ctx, h.pid(), id)).ok).toBe(false);
    expect(h.run((s, ctx) => setWish(s, ctx, h.pid(), id, true)).ok).toBe(false);
    expect(JSON.stringify(h.save.profiles)).toBe(before);
  });
});
