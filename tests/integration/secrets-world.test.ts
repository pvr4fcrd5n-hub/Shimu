/** Secretos in the world: a surprise that is cut short may start again; one already counted does not start by itself. */
import { describe, expect, it } from 'vitest';
import type { SecretCue, SecretLook } from '../../src/engine/api';
import { PLACES } from '../../src/data/secrets';
import { SecretsWorld } from '../../src/engine/world/secrets';

const LOOK: SecretLook = { seen: [], ducks: [], bigDuck: 'none', boots: 0, hasBoot: false, whisper: null, calm: false };
const nothing = new Proxy({}, { get: () => () => undefined });

/** A player sitting in the meadow of Bosque Susurro, and a clock moved by hand. */
function meadow() {
  const cues: SecretCue[] = [], M = PLACES.meadow;
  const w = new SecretsWorld(nothing as never, c => cues.push(c));
  const isl = { def: { id: 'bosque', props: [] }, heightAt: () => 0, terrain: {} };
  const a = { x: M.x, y: 0, z: M.z, speed: 0, walking: false, face() {}, critter: { emoting: 'sit', play() {}, stop() {} } };
  w.set(LOOK); w.setIsland(isl as never);
  let t = 0;
  const go = (sec: number, free = true): void => {
    for (let k = 0; k < Math.round(sec * 20); k++) { t += 0.05; w.update({ dt: 0.05, t, a, isl, night: false, potion: { size: 1, effect: null }, hour: 12 } as never, free, true); }
  };
  const scenes = (): boolean[] => cues.flatMap(c => (c.what === 'scene' ? [c.on] : []));
  const done = (): number => cues.filter(c => c.what === 'done').length;
  return { w, a, go, scenes, done };
}

describe('secrets in the world', () => {
  it('a screen in the middle ends it uncounted, and it can start again', () => {
    const m = meadow();
    m.go(8); expect(m.w.busy).toBe(true);
    m.go(0.5, false);
    expect(m.w.busy).toBe(false); expect(m.done()).toBe(0); expect(m.scenes()).toEqual([true, false]);
    m.go(7); expect(m.w.busy).toBe(true);
  });

  it('a celebration right after it was counted does not make it start by itself', () => {
    const m = meadow();
    for (let k = 0; k < 400 && !m.done(); k++) m.go(0.1);
    expect(m.done()).toBe(1);
    m.go(0.5, false); m.go(12);
    expect(m.w.busy).toBe(false); expect(m.scenes()).toEqual([true, false]);
    m.a.x += 20; m.go(0.2); m.a.x -= 20; m.go(7); // away and back: again, for fun
    expect(m.w.busy).toBe(true);
  });

  it('gives the screen back while the last sheep sleeps on', () => {
    const m = meadow();
    m.go(27);
    expect(m.done()).toBe(1); expect(m.w.busy).toBe(true); expect(m.scenes()).toEqual([true, false]);
    m.a.x += 3; m.go(3);
    expect(m.w.busy).toBe(false); expect(m.scenes()).toEqual([true, false]);
  });
});
