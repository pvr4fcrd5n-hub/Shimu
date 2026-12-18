/**
 * Dev only (never shipped, never imported by the game): plain stand-in models for furniture shapes
 * nobody has modelled yet, so room tests show pieces of the right size instead of pink cubes.
 * Registers ONLY shapes that have no factory. tools/room.mjs loads it with --standins.
 */
import { FURNITURE_MODELS } from '../data/modelKit';
import { Geo } from '../engine/kit/geo';
import { lighten, shade } from '../engine/kit/palette';
import { defineModels, hasModel, str, type ModelFn } from '../engine/models/types';

const C = 0.5;

export function registerStandins(): string[] {
  const added: string[] = [];
  const defs: Record<string, ModelFn> = {};
  for (const m of FURNITURE_MODELS) {
    if (hasModel(m.id)) continue;
    added.push(m.id);
    defs[m.id] = p => {
      const c0 = str(p, 'c0', '#E9C9A8'), c1 = str(p, 'c1', '#FFC9D6');
      const g = new Geo();
      const w = m.w * C * 0.86, d = m.d * C * 0.86;
      if (m.kind === 'rug') g.box(m.w * C * 0.92, 0.024, m.d * C * 0.92, { at: [0, 0.012, 0], c: c0 }, 0.012);
      else if (m.kind === 'wallhang') {
        g.box(w, m.h, 0.06, { at: [0, 0, 0.03], c: { y: [shade(c0, 0.15), c0] } }, 0.03);
        g.box(w * 0.7, m.h * 0.6, 0.03, { at: [0, 0, 0.065], c: lighten(c1, 0.2) }, 0.012);
      } else if (m.kind === 'surface') {
        g.cyl(0.13, 0.15, m.h * 0.55, { at: [0, m.h * 0.275, 0], c: c0 }, 14);
        g.ball(0.15, { at: [0, m.h * 0.75, 0], s: [1, 0.8, 1], c: c1, glow: m.glow ? 1.2 : 0 }, 12);
      } else {
        const top = m.top ?? m.h;
        g.box(w, top, d, { at: [0, top / 2, 0], c: { y: [shade(c0, 0.2), c0] } }, Math.min(w, d, top) * 0.18);
        if (m.h > top + 0.05) g.box(w * 0.9, m.h - top, 0.1, { at: [0, top + (m.h - top) / 2, -d / 2 + 0.05], c: c1 }, 0.04);
        if (m.glow) g.ball(0.16, { at: [0, m.h, 0], c: '#FFEFB5', glow: 1.2 }, 12);
      }
      return { hard: g };
    };
  }
  defineModels(defs);
  return added;
}
