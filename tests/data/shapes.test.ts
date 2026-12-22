/**
 * The shortcuts that make an island quicker to build give the very same island: the ball and the rounded box are
 * three's own, corner by corner, and the noise of the ground is the same number at the same place.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STAND } from '../../src/core/aguas';
import { Geo } from '../../src/engine/kit/geo';
import { paintShade } from '../../src/engine/world/shade';
import { buildModel } from '../../src/engine/models/types';
import '../../src/engine/models';
import { fbm, gridFbm, gridNoise, vnoise } from '../../src/engine/world/terrain';

const near = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  expect(a.length).toBe(b.length);
  let far = 0;
  for (let i = 0; i < a.length; i++) far = Math.max(far, Math.abs(a[i]! - b[i]!));
  return far;
};

describe('shapes worked out once', () => {
  it('a ball is the ball three makes', () => {
    for (const [r, seg] of [[1, 16], [0.03, 8], [0.4, 5], [2.5, 7], [0.21, 24]] as const) {
      const rows = seg <= 5 ? 3 : seg <= 7 ? 4 : Math.max(6, Math.round(seg * 0.7));
      const mine = new Geo().ball(r, { c: '#FF8866' }, seg), three = new Geo().add(new THREE.SphereGeometry(r, seg, rows), { c: '#FF8866' });
      expect(near(mine.pos, three.pos)).toBeLessThan(2e-6);
      expect(near(mine.nor, three.nor)).toBeLessThan(2e-6);
      expect(mine.idx).toEqual(three.idx);
    }
  });

  it('a rounded box is the one three makes, thin and tall ones too', () => {
    for (const [w, h, d, bevel] of [[1, 1, 1, undefined], [2, 0.1, 0.6, 0.03], [0.05, 0.9, 0.05, undefined], [3, 2, 1, 0.4], [0.5, 0.02, 0.5, 0.2]] as const) {
      const r = bevel ?? Math.min(w, h, d) * 0.14, seg = r < 0.035 ? 1 : r < 0.1 ? 2 : 3;
      const mine = new Geo().box(w, h, d, { c: { y: ['#000000', '#FFFFFF'] }, at: [1, 2, 3], rot: [0.3, 0.2, 0.1], s: [1, 2, 0.5] }, bevel);
      const three = new Geo().add(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.0005)), { c: { y: ['#000000', '#FFFFFF'] }, at: [1, 2, 3], rot: [0.3, 0.2, 0.1], s: [1, 2, 0.5] });
      expect(near(mine.pos, three.pos)).toBeLessThan(2e-6);
      expect(near(mine.nor, three.nor)).toBeLessThan(5e-6);
      expect(near(mine.colr, three.colr)).toBeLessThan(5e-5);
      expect(mine.idx).toEqual(three.idx);
    }
  });

  it('the noise of the ground is the same, whatever order it is asked in', () => {
    const one = gridNoise(42), three = gridFbm(17);
    for (let i = 0; i < 4000; i++) {
      const x = Math.sin(i * 1.7) * 30, z = Math.cos(i * 2.3) * 30;
      expect(one(x, z)).toBe(vnoise(x, z, 42));
      expect(three(x * 0.11 + 31, z * 0.11 - 7)).toBe(fbm(x * 0.11 + 31, z * 0.11 - 7, 17));
    }
  });
});

describe('things that change with the save', () => {
  it('are built as they are now without moving anything else: no dice, and the same place on the ground', () => {
    const looks: Record<string, Record<string, string | number | boolean>[]> = {
      casita: [1, 2, 3, 4, 5].flatMap(stage => [{ stage, roof: '#FF9CB4', variant: 0 }, { stage, roof: '#7FC48A', variant: 1 }]),
      garden_plot: [0, 1, 2, 3].map(stage => ({ stage, c0: '#FF7FA5' })),
      town_wheel: [0, 1, 2, 3, 4, 5].map(stage => ({ stage })),
      aguas_stand: [{}, Object.fromEntries(STAND.map(id => [id, true]))],
    };
    for (const [model, all] of Object.entries(looks)) {
      let dice = 0;
      const place = (p: Record<string, string | number | boolean>): string => { const m = buildModel(model, p, () => { dice++; return 0.5; }); return JSON.stringify([m.radius ?? 0, m.colliders ?? []]); };
      const base = place({});
      for (const p of all) if (model === 'aguas_stand') expect(place(p).startsWith(base.slice(0, -2)), 'the stand only adds to it').toBe(true); else expect(place(p), model).toBe(base);
      expect(dice, model).toBe(0);
    }
  });
});

describe('the soft shade on the ground', () => {
  it('is darkest under a thing, fades away at its edge, and keeps the darker where two meet', () => {
    const n = 64, half = 8, out = new Uint8Array(n * n).fill(9), at = (x: number, z: number): number => out[Math.floor(((z + half) / (half * 2)) * n) * n + Math.floor(((x + half) / (half * 2)) * n)]!;
    paintShade(out, n, half, [{ x: 0, z: 0, r: 2, k: 0.8 }, { x: 1, z: 0, r: 2, k: 0.4 }, { x: 7.9, z: -7.9, r: 3, k: 1 }]);
    expect(at(0, 0)).toBe(204);
    expect(at(-1.5, 0)).toBeGreaterThan(0); expect(at(-1.5, 0)).toBeLessThan(at(-0.9, 0));
    expect(at(-2.3, 0)).toBe(0); expect(at(4, 4)).toBe(0);
    expect(at(1, 0)).toBeGreaterThanOrEqual(102); // no lighter than either of them
    expect(at(7.8, -7.8)).toBe(255); // and nothing breaks at the edge of the island
  });
});
