/**
 * Outfit models: every wearable in src/data/modelKit.ts (OUTFIT_MODELS) as geometry for the rig.
 *
 * Spaces (see OutfitPart in rig.ts). All measurements are for the STANDARD body; the rig fits
 * hats and glasses to each species.
 *  - head: origin = skull centre. Skull radii SK = (0.30, 0.262, 0.268); top at y = +0.262,
 *    front at z = +0.268, eye line at y ≈ -0.02. Ears poke through hats (that is fine and cute).
 *  - face: origin = skull centre at eye height; eye centres at x = ±0.118, face surface z ≈ 0.248.
 *  - neck: origin = base of the neck (root y = 0.445); the chin hangs to about y = -0.035.
 *  - torso: root space. The torso is a pear: see TORSO (radius, height) and TORSO_Z (depth scale).
 *  - arm: shoulder at the origin, arm hangs along -y to the paw at y ≈ -0.2 (radius ≈ 0.05).
 *  - leg: hip at the origin, foot centre at (0, -0.099, 0.03), sole at y = -0.132.
 *  - hand: grip at the origin, +y up (the rig keeps held things upright).
 */
import { Geo } from '../kit/geo';
import { lighten, shade } from '../kit/palette';
import type { OutfitParts } from './rig';
import type { SpeciesDef } from './species';
import { OUTFITS, SK, SKZ, capShell, def, ellipse, headBand, pick, sleeve, torsoBand, torsoFront, torsoShell } from './outfits/fit';
// the rest of the wardrobe registers itself on import
import './outfits/head';
import './outfits/face';
import './outfits/neck';
import './outfits/body';
import './outfits/back';
import './outfits/hand';
import './outfits/feet';
import './outfits/story';
import './outfits/costumes';
import './outfits/gala';
import './outfits/hero';
import './outfits/stage';
import './outfits/winter';
import './outfits/secrets';
import './outfits/laguna';
import './outfits/bee';
import './outfits/honey';
import './outfits/travel';

export * from './outfits/fit';

// ───────────────────────── the wardrobe ─────────────────────────

// ── head ──

def('head', 'hat_cap', colors => {
  const cap = pick(colors, 0, '#7DB6F2'), visor = pick(colors, 1, '#FFFFFF'), button = pick(colors, 2, '#FFE27A');
  const h = new Geo();
  capShell(h, 0.085, 0.014, { c: { y: [shade(cap, 0.14), cap] } });
  headBand(h, 0.088, 0.016, 0.011, { c: shade(cap, 0.2) });
  h.ball(1, { at: [0, 0.092, SK.c + 0.058], rot: [0.2, 0, 0], s: [0.168, 0.017, 0.128], c: { y: [shade(visor, 0.12), visor] } }, 16);
  h.ball(0.023, { at: [0, SK.b + 0.016, 0], s: [1, 0.7, 1], c: button }, 10);
  // worn a little pushed back
  const g = new Geo();
  g.merge(h, { rot: [-0.1, 0, 0] });
  return { head: g };
});

def('head', 'hat_straw', colors => {
  const straw = pick(colors, 0, '#F5D98B'), ribbon = pick(colors, 1, '#FF9CC0');
  const g = new Geo();
  // brim (a soft lens that droops at the edge), crown, ribbon and bow
  g.lathe([[0.2, 0.176], [0.3, 0.168], [0.4, 0.15], [0.452, 0.132], [0.456, 0.122], [0.4, 0.13], [0.3, 0.146], [0.2, 0.152]], { s: [1, 1, SKZ * 1.04], c: { y: [shade(straw, 0.16), straw] } }, 30);
  g.turned([[0.243, 0.16], [0.238, 0.24], [0.21, 0.3], [0.13, 0.334], [0, 0.34]], { s: [1, 1, SKZ], c: { y: [straw, lighten(straw, 0.12)] } }, 26, 4);
  g.lathe([[0.249, 0.172], [0.25, 0.2], [0.245, 0.222], [0.238, 0.222]], { s: [1, 1, SKZ], c: ribbon }, 26);
  for (const s of [-1, 1]) g.ball(1, { at: [0.2 + s * 0.045, 0.2, -0.13], rot: [0, -0.95, s * 0.3], s: [0.05, 0.034, 0.02], c: ribbon }, 10);
  g.ball(0.02, { at: [0.2, 0.2, -0.132], c: shade(ribbon, 0.15) }, 8);
  return { head: g };
});

// ── face ──

def('face', 'glasses_round', colors => {
  const frame = pick(colors, 0, '#4A3B5C');
  const g = new Geo();
  for (const s of [-1, 1]) {
    g.hoop(0.057, 0.0085, { at: [s * 0.118, 0, 0.264], rot: [0, s * 0.36, 0], c: frame }, 22, 6);
    g.tube([[s * 0.173, 0.004, 0.244], [s * 0.262, 0.012, 0.16], [s * 0.306, 0.016, 0.03]], 0.007, { c: frame }, 8, 5);
  }
  g.tube([[-0.064, 0.012, 0.278], [0, 0.022, 0.288], [0.064, 0.012, 0.278]], 0.0075, { c: frame }, 6, 5);
  return { face: g };
});

// ── neck ──

def('neck', 'scarf', colors => {
  const scarf = pick(colors, 0, '#FF9E8A'), stripe = pick(colors, 1, '#FFF6E4');
  const g = new Geo();
  g.tube(ellipse(-0.012, 0.128, 0.118, 20), 0.041, { s: [1, 0.82, 1], c: { y: [shade(scarf, 0.14), scarf] } }, 28, 8, true);
  // hanging end with two stripes
  const end = new Geo();
  end.box(0.088, 0.17, 0.036, { at: [0, -0.085, 0], c: { y: [shade(scarf, 0.12), scarf] } }, 0.017);
  end.box(0.091, 0.022, 0.039, { at: [0, -0.115, 0], c: stripe }, 0.008);
  end.box(0.091, 0.022, 0.039, { at: [0, -0.15, 0], c: stripe }, 0.008);
  g.merge(end, { at: [0.078, -0.03, 0.128], rot: [0.14, 0, -0.14] });
  g.ball(0.047, { at: [0.078, -0.02, 0.118], s: [1, 0.8, 0.8], c: scarf }, 10);
  return { neck: g };
});

// ── body ──

def('body', 'shirt', colors => {
  const shirt = pick(colors, 0, '#A8DDF5'), trim = pick(colors, 1, '#FFFFFF'), emblem = pick(colors, 2, '#FFE27A');
  const g = new Geo();
  torsoShell(g, 0.17, 0.47, 0.013, { c: { y: [shade(shirt, 0.12), shirt] } });
  torsoBand(g, 0.172, 0.014, 0.011, { c: trim });
  torsoBand(g, 0.466, 0.012, 0.012, { c: trim });
  g.star(0.046, 0.014, { at: [0, 0.3, torsoFront(0, 0.3) + 0.016], rot: [-0.24, 0, 0], c: emblem });
  return { torso: g, arm: () => sleeve(shirt, 0.075, trim), hideBelly: true };
});

// ── back ──

def('back', 'backpack', colors => {
  const pack = pick(colors, 0, '#FF9E8A'), pocket = pick(colors, 1, '#FFE27A'), straps = pick(colors, 2, '#9A6B4F');
  const g = new Geo();
  g.box(0.21, 0.215, 0.125, { at: [0, 0.3, -0.212], c: { y: [shade(pack, 0.15), pack] } }, 0.05);
  g.box(0.135, 0.09, 0.045, { at: [0, 0.255, -0.272], c: pocket }, 0.022);
  g.ball(0.012, { at: [0, 0.28, -0.297], c: straps }, 6);
  g.hoop(0.03, 0.008, { at: [0, 0.405, -0.2], c: straps }, 10, 5, Math.PI);
  for (const s of [-1, 1]) g.tube([[s * 0.075, 0.4, -0.15], [s * 0.1, 0.445, -0.03], [s * 0.118, 0.405, 0.078], [s * 0.15, 0.31, 0.108], [s * 0.186, 0.25, 0.02]], 0.014, { c: straps }, 14, 6);
  return { torso: g };
});

// ── hand ──

def('hand', 'balloon', colors => {
  const c = pick(colors, 0, '#FF9CC0');
  const g = new Geo();
  // the string leans away from the body (the item is held in the right hand, at -x)
  g.tube([[0, 0, 0], [-0.02, 0.3, 0], [-0.07, 0.62, 0], [-0.13, 0.9, 0]], 0.0045, { c: '#FFFFFF', sway: [0, 0.4] }, 10, 5);
  g.ball(1, { at: [-0.15, 1.08, 0], rot: [0, 0, 0.12], s: [0.152, 0.186, 0.152], c: { y: [shade(c, 0.1), lighten(c, 0.12)] }, sway: 0.5 }, 18);
  g.cone(0.024, 0.032, { at: [-0.132, 0.9, 0], c: shade(c, 0.16), sway: 0.4 }, 8);
  g.ball(1, { at: [-0.215, 1.15, 0.116], rot: [0, 0, 0.45], s: [0.024, 0.042, 0.012], c: '#FFFFFF', sway: 0.55 }, 8);
  return { hand: g, hold: 'low' };
});

// ── feet ──

def('feet', 'sneakers', colors => {
  const shoe = pick(colors, 0, '#F0606A'), sole = pick(colors, 1, '#FFFFFF');
  return {
    leg: () => {
      const g = new Geo();
      g.ball(1, { at: [0, -0.094, 0.034], s: [0.072, 0.044, 0.095], c: { y: [shade(shoe, 0.12), shoe] } }, 14);
      g.ball(1, { at: [0, -0.121, 0.034], s: [0.075, 0.016, 0.098], c: sole }, 14);
      g.ball(1, { at: [0, -0.1, 0.108], s: [0.05, 0.03, 0.028], c: sole }, 10);
      g.ring(0.061, 0.012, { at: [0, -0.06, 0], c: sole }, 14, 6);
      return g;
    },
  };
});

// ───────────────────────── lookup ─────────────────────────

/** Build rig parts for a set of model ids (id → colours). */
export function outfitParts(models: Record<string, string[] | undefined>, sp: SpeciesDef): OutfitParts {
  const out: OutfitParts = {};
  for (const [id, colors] of Object.entries(models)) {
    const o = OUTFITS[id];
    if (o) out[o.slot] = o.make(colors ?? [], sp);
  }
  return out;
}

export const hasOutfit = (id: string): boolean => id in OUTFITS;
