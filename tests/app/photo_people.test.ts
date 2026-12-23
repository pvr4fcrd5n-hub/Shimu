/** Modo foto: where everybody stands, what the picture has to hold, and who can be invited. */
import { describe, expect, it } from 'vitest';
import { talk } from '../../src/core/friends';
import { CATALOGS } from '../../src/data';
import { PHOTO_POSES } from '../../src/data/photo';
import type { PhotoPose } from '../../src/engine/api';
import { rowOf, sizeOf, type Body } from '../../src/engine/world/photo';
import { people, placeNear } from '../../src/ui/screens/photo/people';
import { createHarness, localMs } from '../core/fixtures';

const one = (kind: Body['kind'], pose: PhotoPose): Body => ({ kind, pose, half: kind === 'pet' ? 0.24 : kind === 'lumi' ? 0.18 : 0.36, tall: kind === 'pet' ? 0.55 : 1.25 });
const CASTS: Body['kind'][][] = [['me'], ['me', 'friend'], ['me', 'pet'], ['me', 'lumi'], ['me', 'friend', 'friend'], ['me', 'friend', 'pet', 'lumi'], ['me', 'friend', 'friend', 'friend', 'pet', 'lumi']];

describe('the row', () => {
  it('nobody stands inside anybody else, whatever they do', () => {
    for (const { id } of PHOTO_POSES) for (const cast of CASTS) for (const mine of ['smile', id] as PhotoPose[]) {
      const all = cast.map(k => one(k, k === 'me' ? mine : id)), at = rowOf(all), name = `${mine}/${id} ${cast.join()}`;
      expect(at.every(p => Number.isFinite(p.x) && Number.isFinite(p.z)), name).toBe(true);
      all.forEach((a, i) => all.forEach((b, j) => {
        if (j <= i || a.kind === 'lumi' || b.kind === 'lumi') return; // (Lumi floats over a shoulder)
        const near = Math.hypot(at[i]!.x - at[j]!.x, at[i]!.z - at[j]!.z), pet = a.kind === 'pet' || b.kind === 'pet';
        expect(near, `${name} ${i}-${j}`).toBeGreaterThan((a.half + b.half) * (pet || id === 'hug' ? 0.84 : 0.99));
      }));
      const box = sizeOf(all, at);
      at.forEach((p, i) => { expect(p.x - all[i]!.half, name).toBeGreaterThanOrEqual(box.left - 0.08); expect(p.x + all[i]!.half, name).toBeLessThanOrEqual(box.right + 0.08); });
    }
  });

  it('the player is in the middle', () => {
    const at = rowOf((['me', 'friend', 'friend'] as const).map(k => one(k, 'wave')));
    expect(at[1]!.x).toBeGreaterThan(at[0]!.x);
    expect(at[2]!.x).toBeLessThan(at[0]!.x);
    expect(Math.abs(at[0]!.x)).toBeLessThan(0.02);
  });
});

describe('who can come', () => {
  it('Lumi, the family and the friends already met; a sibling is asked for by the id their visitor has on the island', () => {
    const h = createHarness({ profiles: 2, now: localMs(2027, 3, 1, 10), data: CATALOGS }), pid = h.pid();
    expect(people(h.save, h.ctx(), pid).map(p => p.key)).toEqual(['lumi', `p:${h.pid(1)}`]);
    expect(people(h.save, h.ctx(), pid)[1]!.guest).toMatchObject({ id: h.pid(1) });
    h.run((s, ctx) => talk(s, ctx, pid, 'tula'));
    expect(people(h.save, h.ctx(), pid).map(p => p.key)).toEqual(['lumi', `p:${h.pid(1)}`, 'tula']);
  });

  it('the place has a name near something, and none in the open sea', () => {
    expect(placeNear('shimu', { x: 0, z: 8 })).toBe('Fuente');
    expect(placeNear('shimu', { x: 90, z: 90 })).toBeNull();
  });
});
