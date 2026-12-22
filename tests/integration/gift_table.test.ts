/** Regalos in 3D: any cue can come at any time, every moment somebody waits for is told once, and the folded paper is the present. */
import { beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { GiftCue, GiftMoment, GiftTable } from '../../src/engine/api';
import { GIFT_BOWS, GIFT_PAPERS, GIFT_RIBBONS } from '../../src/data/gifts';

/** A canvas that draws nothing: the papers are painted, and here nobody looks. */
beforeAll(() => {
  const ctx: unknown = new Proxy({}, { get: (_t, k) => (k === 'createRadialGradient' || k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : () => ctx), set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => ctx }) };
});

const table = (side: 'wrap' | 'open', item: string | null = 'fu_teddy'): GiftTable => ({
  side, item, doll: 'gatito', card: 1, look: { paper: 'mar', ribbon: 'oro', bow: 'mono' },
  player: { avatar: { species: 'conejito', fur: '#FFE3EE', belly: '#FFFFFF', accent: '#FF9CC0', eyes: 'sparkle' } as GiftTable['player']['avatar'], outfit: {} },
});

async function make(side: 'wrap' | 'open') {
  await import('../../src/engine/models');
  const { GiftScene } = await import('../../src/engine/gift/scene');
  const { Particles } = await import('../../src/engine/world/fx');
  const said: GiftMoment[] = [];
  const scene = new GiftScene(new Particles(), { sound() {}, moment: m => said.push(m) });
  scene.show(table(side)); scene.enter();
  let t = 0;
  const run = (secs: number): void => { for (let k = 0; k < secs * 30; k++) { t += 1 / 30; scene.update(1 / 30, t); } };
  const sane = (): void => scene.group.traverse(o => { for (const v of [...o.position.toArray(), ...o.scale.toArray(), o.rotation.x, o.rotation.y, o.rotation.z]) expect(Number.isFinite(v)).toBe(true); });
  return { scene, said, run, sane };
}

describe('the wrapping table', () => {
  it('wraps, changes its clothes without a moment, and Mimi takes it', async () => {
    const { scene, said, run, sane } = await make('wrap');
    const look = { paper: 'noche', ribbon: 'rosa', bow: 'rosa' };
    scene.cue({ op: 'wrap', look, card: 2 }); run(4);
    expect(said).toEqual(['wrapped']);
    scene.cue({ op: 'wrap', look: { ...look, paper: 'fiesta' }, card: 2 }); run(1);
    scene.cue({ op: 'wrap', look: { ...look, bow: 'rizos' }, card: 4 }); run(1);
    expect(said).toEqual(['wrapped']);
    scene.cue({ op: 'send' }); run(5); sane();
    expect(said).toEqual(['wrapped', 'gone']);
  });

  it('opens in three touches, each told once', async () => {
    const { scene, said, run, sane } = await make('open');
    for (const step of [1, 2, 3] as const) { scene.cue({ op: 'open', step }); run(3); }
    scene.cue({ op: 'pearls' }); run(2); sane();
    expect(said).toEqual(['bow', 'paper', 'thing']);
  });

  it('a hurried finger never loses a moment', async () => {
    const { scene, said, run } = await make('open');
    for (const step of [1, 2, 3] as const) { scene.cue({ op: 'open', step }); run(0.2); }
    run(4);
    expect(said).toEqual(['bow', 'paper', 'thing']);
  });

  it('any order of cues, on both sides, leaves everything where a number can be', async () => {
    let seed = 7;
    const dice = (n: number): number => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
    for (const side of ['wrap', 'open'] as const) {
      const { scene, run, sane } = await make(side);
      for (let k = 0; k < 60; k++) {
        const look = { paper: GIFT_PAPERS[dice(8)]!.id, ribbon: GIFT_RIBBONS[dice(6)]!.id, bow: GIFT_BOWS[dice(3)]!.id };
        const all: GiftCue[] = [{ op: 'thing', item: dice(2) ? 'o_crown_story' : null }, { op: 'wrap', look, card: dice(8) }, { op: 'unwrap' }, { op: 'send' }, { op: 'open', step: (1 + dice(3)) as 1 | 2 | 3 }, { op: 'pearls' }, { op: 'cheer' }];
        scene.cue(all[dice(all.length)]!); run([0.05, 0.4, 1.3, 4][dice(4)]!);
      }
      sane();
    }
  });
});

describe('the paper', () => {
  it('folded shut, it lies on the present it becomes', async () => {
    const { Sheet } = await import('../../src/engine/gift/sheet');
    const { BOX } = await import('../../src/engine/gift/parcel');
    const sheet = new Sheet('mar');
    // (the points move, so the box is worked out again)
    const reach = (): THREE.Box3 => { sheet.root.traverse(o => { ((o as THREE.Mesh).geometry as THREE.BufferGeometry | undefined)?.computeBoundingBox(); }); return new THREE.Box3().setFromObject(sheet.root); };
    for (let k = 0; k < 4; k++) sheet.fold(k, 1, 1, 0);
    const box = reach();
    expect(box.max.x - box.min.x).toBeLessThan(BOX[0] + 0.03);
    expect(box.max.y).toBeLessThan(BOX[1] + 0.03);
    expect(box.max.y).toBeGreaterThan(BOX[1] - 0.02);
    for (let k = 0; k < 4; k++) sheet.fold(k, 0, 0, 0);
    expect(reach().max.y).toBeLessThan(0.12); // (flat, but for the curl of its tips)
  });
});
