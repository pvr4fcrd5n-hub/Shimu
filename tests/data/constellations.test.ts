/**
 * The Gran Telescopio's constellations (src/data/constellations.ts): the design list, the drawing
 * rules for small fingers, short kid texts, and their Álbum items (finds that never spawn).
 */
import { describe, expect, it } from 'vitest';
import { CATALOGS, findsOn, itemEnglish } from '../../src/data';
import { CONSTELLATIONS } from '../../src/data/constellations';
import { ISLANDS } from '../../src/data/islandMeta';
import { BOSQUE } from '../../src/data/islands/bosque';
import { CORAL } from '../../src/data/islands/coral';
import { CUMBRE } from '../../src/data/islands/cumbre';
import { LAGUNA } from '../../src/data/islands/laguna';
import { SHIMU } from '../../src/data/islands/shimu';

const ORDER = ['osa_mayor', 'casiopea', 'cruz_del_sur', 'orion', 'lira', 'cisne', 'leo', 'tauro', 'geminis', 'can_mayor', 'escorpion', 'pegaso'];
const STARS = [7, 5, 5, 7, 5, 6, 8, 7, 8, 7, 9, 8];
const NAMES = ['La Osa Mayor', 'La Reina', 'La Cruz del Sur', 'El Cazador', 'El Arpa', 'El Cisne', 'El León', 'El Toro', 'Los Gemelos', 'El Perro Grande', 'El Escorpión', 'El Caballo con Alas'];
const ENGLISH = ['The Great Bear', 'The Queen', 'The Southern Cross', 'The Hunter', 'The Harp', 'The Swan', 'The Lion', 'The Bull', 'The Twins', 'The Great Dog', 'The Scorpion', 'The Winged Horse'];

describe('constellations', () => {
  it('the 12 of the design, in order, with their kid names, English names and star counts', () => {
    expect(CONSTELLATIONS.map(c => c.id)).toEqual(ORDER);
    expect(CONSTELLATIONS.map(c => c.stars.length)).toEqual(STARS);
    expect(CONSTELLATIONS.map(c => c.name)).toEqual(NAMES);
    expect(CONSTELLATIONS.map(c => c.english)).toEqual(ENGLISH);
    expect(CATALOGS.constellations).toBe(CONSTELLATIONS);
    for (const c of CONSTELLATIONS) if (c.proper) expect(c.proper, c.id).not.toBe(c.name);
  });

  it('stars stay inside 0.1–0.9 and any two are at least 0.2 apart', () => {
    for (const c of CONSTELLATIONS) {
      for (const [x, y] of c.stars) {
        expect(x, c.id).toBeGreaterThanOrEqual(0.1); expect(x, c.id).toBeLessThanOrEqual(0.9);
        expect(y, c.id).toBeGreaterThanOrEqual(0.1); expect(y, c.id).toBeLessThanOrEqual(0.9);
      }
      for (let i = 0; i < c.stars.length; i++) {
        for (let j = i + 1; j < c.stars.length; j++) {
          const d = Math.hypot(c.stars[i][0] - c.stars[j][0], c.stars[i][1] - c.stars[j][1]);
          expect(d, `${c.id} ${i + 1}-${j + 1}`).toBeGreaterThanOrEqual(0.2);
        }
      }
    }
  });

  it('extra lines join two different stars and never repeat a chain step', () => {
    for (const c of CONSTELLATIONS) {
      const chain = new Set(c.stars.slice(1).map((_, i) => [i, i + 1].join('-')));
      for (const [a, b] of c.lines ?? []) {
        expect(Number.isInteger(a) && Number.isInteger(b), c.id).toBe(true);
        expect(a, c.id).not.toBe(b);
        for (const k of [a, b]) { expect(k, c.id).toBeGreaterThanOrEqual(0); expect(k, c.id).toBeLessThan(c.stars.length); }
        expect(chain.has([Math.min(a, b), Math.max(a, b)].join('-')), `${c.id} ${a}-${b}`).toBe(false);
      }
    }
  });

  it('short kid texts: one fact of at most 90 characters, names that fit a card', () => {
    for (const c of CONSTELLATIONS) {
      expect(c.fact.trim().length, c.id).toBeGreaterThan(10);
      expect([...c.fact].length, c.id).toBeLessThanOrEqual(90);
      expect(c.fact, c.id).toMatch(/\.$/);
      expect([...c.name].length, c.id).toBeLessThanOrEqual(22);
      expect(c.english, c.id).toMatch(/^The [A-Z][a-z]+( [A-Z][a-z]+)?$/);
    }
  });

  it('each one has its Álbum find: tag constelacion, Cumbre Estelar, its English name, rarity 2–3, not sellable', () => {
    expect(ISLANDS.some(i => i.id === 'cumbre')).toBe(true);
    const ids = new Set<string>();
    for (const c of CONSTELLATIONS) {
      const it = CATALOGS.items[c.item];
      expect(it, c.id).toBeDefined();
      expect(ids.has(c.item), c.id).toBe(false);
      ids.add(c.item);
      expect(it.kind).toBe('find');
      expect(it.find).toMatchObject({ tag: 'constelacion', islands: ['cumbre'], english: c.english });
      expect(itemEnglish(c.item)).toBe(c.english);
      expect([2, 3]).toContain(it.rarity);
      expect(it.sell).toBeUndefined();
      expect(it.price).toBeUndefined();
      expect(it.name).toBe(c.name);
    }
  });

  it('constellations never spawn on an island and are no tree treasure or shop stock', () => {
    const items = new Set(CONSTELLATIONS.map(c => c.item));
    expect(findsOn('cumbre').some(f => items.has(f.id))).toBe(false);
    for (const isl of [SHIMU, CORAL, BOSQUE, CUMBRE, LAGUNA]) {
      for (const f of isl.finds) for (const it of f.items) expect(items.has(it), `${isl.id} ${f.id}`).toBe(false);
    }
    for (const t of CATALOGS.treeTreasures) expect(items.has(t)).toBe(false);
    for (const t of CATALOGS.tiendita) expect(items.has(t)).toBe(false);
    expect(CATALOGS.stickers.constelaciones).toBe('st_constelaciones');
    expect(CATALOGS.items.st_constelaciones).toMatchObject({ kind: 'sticker', name: 'Calcomanía Cuentaestrellas', desc: '¡Encontraste las 12 constelaciones!' });
  });
});
