/**
 * Vitest config for the pacing simulations in tools/sim (not part of `npm test`).
 *   npx vitest run --config tools/sim/vitest.config.ts --maxWorkers=1
 */
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tools/sim/**/*.sim.test.ts'],
    testTimeout: 1_800_000,
    hookTimeout: 1_800_000,
  },
});
