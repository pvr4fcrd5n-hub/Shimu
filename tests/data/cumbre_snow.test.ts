import { describe, expect, it } from 'vitest';
import { SNOW_FLAKES, snowAmount } from '../../src/engine/world/fx';
import { CUMBRE } from '../../src/data/islands/cumbre';
import { ISLAND_DEFS } from '../../src/data/islands';

describe('snow on the mountain', () => {
  const high = CUMBRE.colors.high!;

  it('none on the meadow, rising through the rock band, all of it on the snow', () => {
    expect(snowAmount(0.5, high.rockAt, high.snowAt)).toBe(0);
    expect(snowAmount(high.rockAt, high.rockAt, high.snowAt)).toBe(0);
    expect(snowAmount(high.snowAt, high.rockAt, high.snowAt)).toBe(1);
    expect(snowAmount(5.34, high.rockAt, high.snowAt)).toBe(1); // the summit deck
    const mid = snowAmount((high.rockAt + high.snowAt) / 2, high.rockAt, high.snowAt);
    expect(mid).toBeCloseTo(0.5, 5);
    let last = 0;
    for (let y = 0; y <= 6; y += 0.05) {
      const a = snowAmount(y, high.rockAt, high.snowAt);
      expect(a).toBeGreaterThanOrEqual(last - 1e-12);
      expect(a).toBeGreaterThanOrEqual(0); expect(a).toBeLessThanOrEqual(1);
      last = a;
    }
  });

  it('a degenerate band is a clean step, never NaN', () => {
    expect(snowAmount(2, 3, 3)).toBe(0);
    expect(snowAmount(3, 3, 3)).toBe(1);
  });

  it('calm: few flakes, fewer on lower quality', () => {
    expect(SNOW_FLAKES.high).toBeGreaterThanOrEqual(60);
    expect(SNOW_FLAKES.high).toBeLessThanOrEqual(120);
    expect(SNOW_FLAKES.medium).toBeLessThan(SNOW_FLAKES.high);
    expect(SNOW_FLAKES.low).toBeLessThan(SNOW_FLAKES.medium);
  });

  it('only the Cumbre snows, and it has the mountain bands snow needs', () => {
    for (const def of Object.values(ISLAND_DEFS)) expect(!!def.ambient.snow, def.id).toBe(def.id === 'cumbre');
    expect(high.snowAt).toBeGreaterThan(high.rockAt);
  });
});
