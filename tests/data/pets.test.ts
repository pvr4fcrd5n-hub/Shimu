/**
 * Mi mascota's catalogue (src/data/pets.ts) against the rules' numbers (CONFIG.pet), the finds and
 * the engine's models: every species has its egg, its colour variants, a model and names that fit.
 */
import { describe, expect, it } from 'vitest';
import { CONFIG } from '../../src/core/config';
import { PET_NEEDS, PET_SPECIES } from '../../src/core/types';
import { CATALOGS } from '../../src/data';
import { PET_NEED_NAME, PET_TRICK_NAME, PETS, petLook } from '../../src/data/pets';
import { SPECIES_DEFS } from '../../src/engine/critter/species';

const P = CONFIG.pet;

describe('pets catalogue', () => {
  it('has exactly the species the rules know, each with its own id', () => {
    expect(Object.keys(PETS).sort()).toEqual([...PET_SPECIES].sort());
    for (const id of PET_SPECIES) expect(PETS[id].id).toBe(id);
  });

  it('every species has CONFIG.pet.variants looks of its own model, all different', () => {
    for (const id of PET_SPECIES) {
      const looks = PETS[id].looks;
      expect(looks, id).toHaveLength(P.variants);
      for (const look of looks) {
        expect(look.species, id).toBe(id);
        expect(SPECIES_DEFS[look.species], id).toBeTruthy();
        for (const c of [look.fur, look.belly, look.accent]) expect(c, id).toMatch(/^#[0-9A-F]{6}$/i);
      }
      expect(new Set(looks.map(l => l.fur)).size, id).toBe(looks.length);
    }
  });

  it('petLook wraps a variant out of range instead of failing', () => {
    const first = petLook('pollito', 0);
    expect(first).toMatchObject(PETS.pollito.looks[0]!);
    expect(petLook('pollito', P.variants)).toBe(first);
    expect(petLook('pollito', -1)).toBe(petLook('pollito', P.variants - 1));
    expect(petLook('pollito', Number.NaN)).toBe(first);
  });

  it('a pet changes its looks twice as it grows', () => {
    const stages = Array.from({ length: 10 }, (_, i) => petLook('ranita', 0, i / 9).stage);
    expect(stages).toEqual([0, 0, 0, 1, 1, 1, 1, 2, 2, 2]);
    expect(petLook('ranita', 0, 0.1)).toBe(petLook('ranita', 0, 0.2));
  });

  it('eggs have their own names and never say what is inside', () => {
    const names = PET_SPECIES.map(id => PETS[id].egg.name);
    expect(new Set(names).size).toBe(names.length);
    for (const id of PET_SPECIES) {
      const { egg, name } = PETS[id];
      expect(egg.name, id).toMatch(/^Huevo \S+$/);
      const told = name.toLowerCase().slice(0, 4);
      expect(`${egg.name} ${egg.hint}`.toLowerCase(), id).not.toContain(told);
      expect(egg.hint.length, id).toBeLessThanOrEqual(40);
    }
  });

  it('offers at least four names, each short enough to be kept as written', () => {
    for (const id of PET_SPECIES) {
      const names = PETS[id].names;
      expect(names.length, id).toBeGreaterThanOrEqual(4);
      expect(new Set(names).size, id).toBe(names.length);
      for (const n of names) {
        expect(n, id).toBe(n.trim());
        expect([...n].length, n).toBeGreaterThan(0);
        expect([...n].length, n).toBeLessThanOrEqual(P.nameMax);
      }
    }
  });

  it('what each species loves is something the islands really give', () => {
    const tags = new Set<string>();
    for (const i of Object.values(CATALOGS.items)) if (i.kind === 'find' && i.find?.tag) tags.add(i.find.tag);
    for (const id of PET_SPECIES) {
      expect(P.favourite[id], id).toBeTruthy();
      expect(tags.has(P.favourite[id]), `${id} loves "${P.favourite[id]}"`).toBe(true);
      expect(PETS[id].loves, id).toMatch(/^(la|las|el|los) \S+/);
      expect(PETS[id].a, id).toMatch(/^(un|una) \S+/);
    }
  });

  it('names every need and every trick', () => {
    for (const n of PET_NEEDS) expect(PET_NEED_NAME[n]).toBeTruthy();
    for (const t of ['spin', 'dance'] as const) expect(PET_TRICK_NAME[t]).toBeTruthy();
  });
});
