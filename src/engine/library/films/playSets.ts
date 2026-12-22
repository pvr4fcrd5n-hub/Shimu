/** The places of the film about making games: the workshop at dusk, and the inside of the game, where everything is cut in squares. */
import type { Geo } from '../../kit/geo';
import { clamp01, hash01, lerp, smoothstep } from '../../kit/math';
import { lighten, mix, shade, type ColorLike } from '../../kit/palette';
import { WHITE, backCard, lerpC, noise2, panel, type SetMaker } from '../paperKit';
import { cut, halo } from '../lunaria/kit';
import { button, flat, glow, type P2 } from './lifeKit';
import { CLOUD, SKYINK, SMALL_CLOUD, STAR, mosaic, rabbit, RABBIT, screenshot, type Pixels } from './playKit';

/** The workshop: a desk with two screens, a board of sketches, a shelf of toys, a lamp and the evening in the window. */
const gamelab: SetMaker = (f, _time, seed) => {
  const { hw, back } = f, w = hw * 0.965;
  const plank = (g: Geo, x: number, y: number, W: number, h: number, z: number, c: ColorLike): void => { g.box(W + 0.016, h + 0.016, 0.01, { at: [x, y, z - 0.006], c: WHITE }, 0); g.box(W, h, 0.012, { at: [x, y, z], c: { y: [shade(c, 0.1), lighten(c, 0.12)] } }, 0); };
  return {
    fine: true,
    light: { color: '#FFE3CC', k: 0.98 },
    ground: (x, z) => {
      const X = x * hw, v = (z + 1) * 4.2, i = Math.floor(v), u = X * 1.5 + hash01(i * 3.7) * 3, seam = Math.abs(v - i - 0.5) > 0.45 || Math.abs(u - Math.floor(u) - 0.5) > 0.485 ? 1 : 0;
      const wood = lerpC(lerpC('#C08258', '#E0AC7C', hash01(i * 5.1 + Math.floor(u) * 7.3)), '#8E5640', seam * 0.55);
      const d = Math.hypot(X / 0.86, (z * 0.74 - 0.1) / 0.5); // a round rug
      return d < 1 ? lerpC(d > 0.9 ? '#FFF0D8' : d > 0.72 ? '#2FA8A2' : d > 0.64 ? '#FFF0D8' : '#6E5CC8', '#FFFFFF', noise2(X * 14, z * 14) * 0.1) : wood;
    },
    panels: [
      backCard(f, ['#8878CE', '#7466C0', '#5C52A8'], { arch: 0.1, deco: g => {
        for (let i = 0; i < 13; i++) g.box(0.012, back * 0.96, 0.003, { at: [lerp(-0.94, 0.94, i / 12) * w, back * 0.44, 0.003], c: '#6A5CB4' }, 0);
        // the window, with the last light of the day
        const X = hw * 0.55, Y = back * 0.66, W = Math.min(0.56, hw * 0.5), H = 0.5;
        g.box(W + 0.1, H + 0.1, 0.01, { at: [X, Y, 0.008], c: WHITE }, 0); g.box(W + 0.07, H + 0.07, 0.01, { at: [X, Y, 0.015], c: '#C98A5A' }, 0); g.box(W, H, 0.01, { at: [X, Y, 0.022], c: { y: ['#FFC49A', '#6E78D8'] }, glow: 0.25 }, 0);
        button(g, X - W * 0.18, Y - H * 0.16, 0.026, 0.075, 0.075, 0.004, '#FFE08A', 18); flat(g, [[X - W / 2, Y - H / 2], [X + W / 2, Y - H / 2], [X + W / 2, Y - H * 0.2], [X + W * 0.2, Y - H * 0.12], [X - W * 0.1, Y - H * 0.26], [X - W / 2, Y - H * 0.18]], 0.034, '#5B62B4');
        for (let i = 0; i < 6; i++) g.star(0.012 + hash01(i) * 0.008, 0.003, { at: [X + (hash01(i * 3.1) - 0.5) * W * 0.86, Y + H * lerp(0.08, 0.42, hash01(i * 7.7)), 0.034], c: '#FFF6D0', glow: 0.9 });
        g.box(0.018, H, 0.01, { at: [X, Y, 0.04], c: '#C98A5A' }, 0); g.box(W, 0.018, 0.01, { at: [X, Y, 0.04], c: '#C98A5A' }, 0);
        // the board with the sketches
        const bx = -hw * 0.5, by = back * 0.68, bw = Math.min(0.72, hw * 0.66), bh = 0.46; plank(g, bx, by, bw + 0.06, bh + 0.06, 0.012, '#B8784C'); g.box(bw, bh, 0.01, { at: [bx, by, 0.022], c: { fn: p => lerpC('#D9A066', '#EBBC84', noise2(p.x * 40, p.y * 40)) } }, 0);
        const note = (x: number, y: number, s: number, a: number, c: ColorLike, d: (g: Geo, x: number, y: number) => void): void => { g.box(s, s * 1.12, 0.004, { at: [bx + x, by + y, 0.03], rot: [0, 0, a], c }, 0); d(g, bx + x, by + y); button(g, bx + x, by + y + s * 0.48, 0.034, 0.012, 0.012, 0.012, '#F2607A', 7); };
        note(-bw * 0.32, 0.03, 0.17, 0.07, '#FFFDF4', (q, x, y) => mosaic(q, rabbit('jump'), RABBIT, { c: 0.0068, x, y: y - 0.07, z: 0.036 }));
        note(-bw * 0.02, 0.08, 0.15, -0.06, '#CFF2EA', (q, x, y) => mosaic(q, CLOUD, { w: '#6E8CE0', v: '#4F66BE' }, { c: 0.0066, x, y: y - 0.02, z: 0.036 }));
        note(bw * 0.02, -0.12, 0.14, 0.05, '#FFE6A6', (q, x, y) => { for (const [dx, c] of [[-0.035, '#F2607A'], [0, '#3FB58E'], [0.035, '#5B78E0']] as const) button(q, x + dx, y, 0.036, 0.013, 0.013, 0.004, c, 8); });
        note(bw * 0.32, 0.02, 0.18, -0.05, '#FFFDF4', (q, x, y) => { for (const [i, c] of ['#2FB5A8', '#F2A03C', '#8E6BE0', '#F2607A'].entries()) q.box(0.06 + hash01(i) * 0.05, 0.02, 0.004, { at: [x - 0.03 + (i % 2) * 0.02, y + 0.05 - i * 0.034, 0.036], c }, 0); });
      } }),
      panel(-0.86, g => { // the shelf of toys, high over the desk
        const y = back * 0.4; plank(g, hw * 0.55, y, Math.min(0.72, hw * 0.62), 0.026, 0.02, '#C98A5A');
        const X = (k: number): number => hw * 0.55 + k * Math.min(0.72, hw * 0.62), y0 = y + 0.013;
        mosaic(g, STAR, SKYINK, { c: 0.016, x: X(-0.38), y: y0, z: 0.02, d: 0.012 }); mosaic(g, ['.tt.', 'tttt', 'tktk', 'tttt', 't..t'], { t: '#4FD2C0', k: '#33264F' }, { c: 0.02, x: X(-0.16), y: y0, z: 0.02, d: 0.014 });
        for (const [k, h, c] of [[0.04, 0.12, '#F2607A'], [0.09, 0.14, '#FFC23C'], [0.14, 0.11, '#5B9BE8']] as const) g.box(0.03, h, 0.014, { at: [X(k), y0 + h / 2, 0.02], c }, 0);
        button(g, X(0.32), y0 + 0.045, 0.018, 0.055, 0.045, 0.014, '#FF9A5E', 14); g.extrude([[X(0.32) - 0.05, y0 + 0.06], [X(0.32) - 0.044, y0 + 0.11], [X(0.32) - 0.012, y0 + 0.08]], 0.01, { at: [0, 0, 0.018], c: '#FF9A5E' }, 0); g.extrude([[X(0.32) + 0.05, y0 + 0.06], [X(0.32) + 0.044, y0 + 0.11], [X(0.32) + 0.012, y0 + 0.08]], 0.01, { at: [0, 0, 0.018], c: '#FF9A5E' }, 0); for (const s of [-1, 1]) button(g, X(0.32) + s * 0.018, y0 + 0.052, 0.033, 0.006, 0.009, 0.003, '#33264F', 6);
      }),
      panel(-0.76, g => { // the long desk with two screens
        const H = 0.3; plank(g, 0, H, w * 1.8, 0.05, 0.02, '#D99A64');
        for (const s of [-1, 1]) { plank(g, s * hw * 0.72, H / 2 - 0.02, Math.min(0.3, hw * 0.26), H - 0.03, 0, '#B8784C'); for (const y of [0.07, 0.17]) { g.box(Math.min(0.24, hw * 0.21), 0.075, 0.008, { at: [s * hw * 0.72, y, 0.012], c: '#CC8E5C' }, 0); button(g, s * hw * 0.72, y, 0.018, 0.012, 0.012, 0.008, '#FFE3A8', 8); } }
        const shot = screenshot(true), top = H + 0.03;
        const monitor = (x: number, W: number, hh: number): void => { g.box(0.05, 0.06, 0.01, { at: [x, top + 0.02, 0.01], c: '#4A4270' }, 0); g.box(W * 0.4, 0.014, 0.016, { at: [x, top + 0.004, 0.014], c: '#4A4270' }, 0); g.box(W + 0.06, hh + 0.06, 0.01, { at: [x, top + 0.05 + hh / 2, 0.006], c: WHITE }, 0); g.box(W + 0.04, hh + 0.04, 0.014, { at: [x, top + 0.05 + hh / 2, 0.014], c: '#4A4270' }, 0); };
        const c = 0.0115, x1 = -hw * 0.36, W1 = 40 * c, H1 = 26 * c; monitor(x1, W1, H1); mosaic(g, shot.P, shot.ink, { c, x: x1, y: top + 0.05, z: 0.023, glow: 0.35 });
        const x2 = hw * 0.2, W2 = 0.34, H2 = 0.26; monitor(x2, W2, H2); g.box(W2, H2, 0.002, { at: [x2, top + 0.05 + H2 / 2, 0.022], c: '#2A2550' }, 0);
        for (let i = 0; i < 7; i++) { let x = x2 - W2 * 0.44 + (i % 3) * 0.03; for (let k = 0; k < 2 + (i % 2); k++) { const L = 0.03 + 0.05 * hash01(seed + i * 3.1 + k * 7); if (x + L > x2 + W2 * 0.44) break; g.box(L, 0.015, 0.003, { at: [x + L / 2, top + 0.05 + H2 - 0.03 - i * 0.033, 0.025], c: ['#5FE0C8', '#FFC86A', '#FF8FB4', '#9CB4FF'][(i + k * 2) % 4]!, glow: 0.5 }, 0); x += L + 0.012; } }
        // a mug, pencils and the lamp
        g.box(0.07, 0.075, 0.014, { at: [hw * 0.49, top + 0.036, 0.02], c: '#FF8F6E' }, 0.006); g.hoop(0.022, 0.006, { at: [hw * 0.49 + 0.045, top + 0.036, 0.02], c: '#FF8F6E' }, 12, 5);
        for (const [i, c3] of ['#FFC23C', '#5FC4B0', '#F2607A'].entries()) g.box(0.014, 0.13, 0.008, { at: [-hw * 0.78 + i * 0.024, top + 0.09, 0.014], rot: [0, 0, 0.12 - i * 0.12], c: c3 }, 0); g.box(0.085, 0.08, 0.014, { at: [-hw * 0.78 + 0.024, top + 0.04, 0.022], c: '#6E8CE0' }, 0.004);
        const L = hw * 0.8; g.box(0.12, 0.018, 0.02, { at: [L, top + 0.008, 0.02], c: '#2FA8A2' }, 0); g.taper([[L, top, 0.02], [L + 0.07, top + 0.17, 0.02], [L - 0.03, top + 0.3, 0.02]], () => 0.01, { c: '#2FA8A2' }, 10, 6); cut(g, [[L - 0.13, top + 0.2], [L - 0.01, top + 0.2], [L + 0.01, top + 0.32], [L - 0.07, top + 0.32]] as P2[], ['#2FA8A2', '#6FD8CC'], 0.026, { edge: 0.008 });
      }),
      glow(-0.7, g => halo(g, f, [hw * 0.8 - 0.07, 0.5, 0], 0.5, '#FFC070', 0.3)),
    ],
  };
};

/** Stairs of squares: the height at x, in whole squares of side `s`. */
function steps(g: Geo, hw: number, s: number, f: (x: number) => number, body: ColorLike, top: ColorLike, seed: number): void {
  const n = Math.ceil((hw * 2) / s), H: number[] = Array.from({ length: n }, (_, i) => Math.max(1, Math.round(f(-hw + (i + 0.5) * s) / s)));
  const line = (e: number): P2[] => { const P: P2[] = [[-hw - e, 0]]; H.forEach((h, i) => { const l = H[i - 1] ?? h, r = H[i + 1] ?? h, x = -hw + i * s; P.push([x + (l < h ? -e : l > h ? e : 0) - (i ? 0 : e), h * s + e], [x + s + (r < h ? e : r > h ? -e : 0) + (i === n - 1 ? e : 0), h * s + e]); }); P.push([-hw + n * s + e, 0]); return P; };
  g.extrude(line(0.016), 0.01, { at: [0, 0, -0.01], c: WHITE }, 0); g.extrude(line(0), 0.012, { c: { y: [shade(body, 0.1), body] } }, 0);
  for (let i = 0; i < n;) { let e = i + 1; while (e < n && H[e] === H[i]) e++; g.box((e - i) * s, s * 0.42, 0.006, { at: [-hw + ((i + e) / 2) * s, H[i]! * s - s * 0.21, 0.012], c: top }, 0); i = e; }
  for (let i = 0; i < n; i++) for (let k = 0; k < H[i]! - 1; k++) if (hash01(seed + i * 3.3 + k * 7.9) > 0.8) g.box(s * 0.5, s * 0.5, 0.003, { at: [-hw + (i + 0.5) * s, (k + 0.5) * s, 0.01], c: hash01(i + k * 3) > 0.5 ? lighten(body, 0.2) : shade(body, 0.08) }, 0);
}
const TREE: Pixels = ['...aaaa...', '..aaaaaa..', '.aabaaaba.', 'aaaaabaaaa', 'aabaaaaaba', '.aaaaaaaa.', '...cc.....', '...ccc....', '...ccc....'];
/** Inside the game: hills in steps, a square sun, a rainbow of blocks. */
const pixeland: SetMaker = (f, _time, seed) => {
  const { hw, back } = f, S = 0.062;
  return {
    fine: true,
    light: { color: '#FFF3EA', k: 1 },
    ground: (x, z) => { const u = Math.floor(x * hw * 5.5 + 40), v = Math.floor((z + 1) * 4.2), c = lerpC((u + v) % 2 ? '#45CFA4' : '#74E6B2', '#FFFFFF', hash01(u * 3.1 + v * 5.7) * 0.12); return Math.abs(u - 40 + 0.5 - Math.round(Math.sin(v * 0.9) * 1.2)) < 1.6 ? lerpC((u + v) % 2 ? '#F7C878' : '#FFDF9E', '#FFFFFF', 0) : c; },
    panels: [
      backCard(f, ['#FFC9EC', '#A6C6FF', '#6A7CF2'], { arch: 0.17, deco: g => {
        for (let i = 0; i < 46; i++) { const x = Math.round((hash01(seed + i * 3.7) * 2 - 1) * hw * 0.9 / S) * S, y = Math.round(back * lerp(0.36, 0.8, hash01(i * 5.9)) / S) * S; g.box(S * (1 + Math.floor(hash01(i) * 3)), S, 0.002, { at: [x, y, 0.003], c: mix(y > back * 0.6 ? '#8EA0FF' : '#D2D4FF', '#FFFFFF', 0.12 * hash01(i * 9)) }, 0); }
        // the rainbow, block by block
        const B = 0.05, R0 = Math.min(0.92, hw * 0.88), cs = ['#FF6F91', '#FFA95E', '#FFE06A', '#6FE0A0', '#6CB6FF', '#A98CFF'];
        for (let j = 0; j < 22; j++) { let from = 0, k0 = -1; const M = Math.ceil(R0 / B); for (let i = -M; i <= M + 1; i++) { const r = Math.hypot((i + 0.5) * B, (j + 0.5) * B * 1.02), k = i > M ? -1 : Math.floor((R0 - r) / B), q = k >= 0 && k < 6 ? k : -1; if (q !== k0) { if (k0 >= 0) g.box((i - from) * B, B, 0.003, { at: [((i + from) / 2) * B, back * 0.2 + (j + 0.5) * B, 0.008], c: cs[k0]! }, 0); from = i; k0 = q; } } }
        const X = -hw * 0.62, Y = back * 0.8, s = 0.052; for (const [dx, dy, w, h] of [[0, 0, 4.6, 4.6]] as const) g.box(w * s, h * s, 0.004, { at: [X + dx, Y + dy, 0.012], c: WHITE }, 0); g.box(4 * s, 4 * s, 0.006, { at: [X, Y, 0.016], c: '#FFD23C' }, 0); g.box(1.4 * s, 1.4 * s, 0.006, { at: [X - s * 0.9, Y + s * 0.9, 0.02], c: '#FFF0A0' }, 0);
        for (const [dx, dy] of [[0, 3.6], [0, -3.6], [3.6, 0], [-3.6, 0], [2.9, 2.9], [-2.9, 2.9], [2.9, -2.9], [-2.9, -2.9]] as const) g.box(s * 0.95, s * 0.95, 0.005, { at: [X + dx * s, Y + dy * s, 0.014], c: '#FFC23C' }, 0);
      } }),
      { ...panel(-0.92, g => { mosaic(g, CLOUD, SKYINK, { c: 0.027, x: hw * 0.55, y: back * 0.72, d: 0.008, edge: 0.01 }); mosaic(g, SMALL_CLOUD, SKYINK, { c: 0.027, x: -hw * 0.12, y: back * 0.82, d: 0.008, edge: 0.01 }); mosaic(g, SMALL_CLOUD, SKYINK, { c: 0.03, x: -hw * 0.68, y: back * 0.52, d: 0.008, edge: 0.01 }); }, 0.5) },
      panel(-0.86, g => steps(g, hw * 0.98, S, x => back * 0.24 + 0.12 * Math.sin(x * 2.6 + 1.1) + 0.05 * Math.sin(x * 6), '#A98CF2', '#D2BEFF', seed)),
      panel(-0.76, g => { steps(g, hw, S, x => 0.12 + 0.14 * smoothstep(0.3 * hw, hw, Math.abs(x)) + 0.03 * Math.sin(x * 7), '#FF8FBE', '#FFC2DC', seed + 5); for (const [x, c] of [[-0.8, 0.03], [0.82, 0.034]] as const) mosaic(g, TREE, { a: '#3FC48E', b: '#8FF0B4', c: '#A8643E' }, { c, x: x * hw, y: 0.24, z: 0.02, d: 0.008, edge: 0.009 }); }),
      panel(-0.63, g => { steps(g, hw * 1.0, S * 0.8, x => 0.03 + 0.16 * clamp01((Math.abs(x) / hw - 0.62) / 0.38), '#2FB99A', '#8FF0B4', seed + 9); for (const [x, y, c] of [[-0.9, 0.2, '#FF6F91'], [0.9, 0.2, '#FFD23C'], [0.74, 0.1, '#FF9AD0'], [-0.72, 0.1, '#FFF0A0']] as const) mosaic(g, ['.a.', 'aya', '.a.', '.g.', '.g.'], { a: c, y: '#FFFFFF', g: '#1F9A7E' }, { c: 0.02, x: x * hw, y, z: 0.016, d: 0.006 }); }),
    ],
  };
};

export const PLAY_SETS = { gamelab, pixeland };
