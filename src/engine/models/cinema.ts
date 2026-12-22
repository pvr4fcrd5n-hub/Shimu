/**
 * The Cine Luciérnaga on the beach of Isla Shimu: the cloth screen with its marquee, the projector and
 * its beam, the blanket with the cushions, the popcorn cart, the log bench, the poster board and the
 * lights strung over it all. The moving parts are few and cheap: one shader on the cloth, two reels, a
 * beam with a little dust.
 */
import * as THREE from 'three';
import { Geo, roundRect, starShape, type Part, type V3 } from '../kit/geo';
import { FX, MAT, flatMaterial } from '../kit/material';
import { TAU, hash01, lerp } from '../kit/math';
import { GOLD, LAMP, ROPE, WOOD, WOOD_D, WOOD_L, bead, colorP, grad, grad2, lbox, lighten, mix, numP, pbox, shade } from './props/common';
import { defineModels, type Model, type Params } from './types';

export const VELVET = '#D8495F';
const CLOTH = '#FFF6E2', DUSK = '#5B4A8C';

/** Our firefly, front to +z, about 1 tall: the sign of the cinema. */
export function firefly(g: Geo, o: { at?: V3; s?: number; glow?: number } = {}): void {
  const f = new Geo(), glow = o.glow ?? 1.2;
  f.ball(1, { at: [0, -0.2, 0], s: [0.24, 0.3, 0.2], c: { y: ['#FFC94F', '#FFF3A8'] }, glow }, 14);
  for (const y of [-0.12, -0.26]) f.hoop(0.232, 0.018, { at: [0, y, 0], rot: [Math.PI / 2, 0, 0], s: [1, 0.86, 1], c: '#F2A63C' }, 16, 4);
  f.ball(1, { at: [0, 0.04, 0.01], s: [0.2, 0.15, 0.17], c: { y: [shade(DUSK, 0.1), DUSK] } }, 12);
  f.ball(1, { at: [0, 0.25, 0.03], s: [0.21, 0.2, 0.19], c: { y: [DUSK, lighten(DUSK, 0.22)] } }, 14);
  for (const s of [-1, 1]) {
    f.ball(1, { at: [s * 0.33, 0.12, -0.05], s: [0.27, 0.15, 0.03], rot: [0, 0, s * 0.55], c: { y: ['#CDE9FF', '#FFFFFF'] }, glow: 0.35 }, 12);
    f.ball(1, { at: [s * 0.24, -0.08, -0.06], s: [0.17, 0.09, 0.025], rot: [0, 0, -s * 0.45], c: { y: ['#BCDDFB', '#F3FAFF'] }, glow: 0.35 }, 10);
    f.ball(1, { at: [s * 0.08, 0.27, 0.2], s: [0.042, 0.058, 0.03], c: '#FFFFFF' }, 8);
    f.ball(1, { at: [s * 0.075, 0.265, 0.222], s: [0.026, 0.038, 0.02], c: '#2E2440' }, 8);
    f.ball(1, { at: [s * 0.145, 0.2, 0.175], s: [0.036, 0.022, 0.015], c: '#FF9CC0' }, 6);
    f.taper([[s * 0.07, 0.42, 0.02], [s * 0.13, 0.55, 0.02], [s * 0.22, 0.6, 0.04]], () => 0.018, { c: DUSK }, 5, 5);
    f.ball(0.042, { at: [s * 0.23, 0.6, 0.04], c: GOLD, glow }, 7);
  }
  g.merge(f, { at: o.at, s: o.s ?? 1 });
}

/** "CINE" in chubby tubes, centred, `h` tall. */
export function cineSign(g: Geo, at: V3, h: number, c: string, glow = 1): void {
  const s = new Geo(), r = 0.1, o = (p: Part): Part => ({ glow, ...p });
  const bar = (x0: number, y0: number, x1: number, y1: number): void => {
    s.capsule(r, Math.hypot(x1 - x0, y1 - y0), o({ at: [(x0 + x1) / 2, (y0 + y1) / 2, 0], rot: [0, 0, -Math.atan2(x1 - x0, y1 - y0)], c }), 7);
  };
  s.hoop(0.38, r, o({ at: [-1.32, 0, 0], rot: [0, 0, 0.85], s: [0.92, 1.05, 1], c }), 16, 6, TAU - 1.7);
  bar(-0.62, -0.4, -0.62, 0.4);
  bar(-0.18, -0.4, -0.18, 0.4); bar(-0.18, 0.4, 0.4, -0.4); bar(0.4, -0.4, 0.4, 0.4);
  bar(0.86, -0.4, 0.86, 0.4); for (const y of [-0.4, 0, 0.4]) bar(0.86, y, y ? 1.36 : 1.24, y);
  g.merge(s, { at, s: h });
}

/** A velvet drape gathered at `tie` (fraction of the height from the top): folds hang from x0 … x1 at the top. */
function drape(g: Geo, x0: number, x1: number, xt: number, top: number, bottom: number, z: number, folds: number, c = VELVET): void {
  const yt = lerp(top, bottom, 0.58), side = Math.sign(xt - x0) || 1;
  for (let i = 0; i < folds; i++) {
    const u = i / (folds - 1), a = lerp(x0, x1, u), m = xt + (u - 0.5) * 0.14, b = xt + (u - 0.35) * 0.34 * -side * -1;
    const col = i % 2 ? c : shade(c, 0.12);
    g.taper([[a, top, z], [lerp(a, m, 0.35), lerp(top, yt, 0.5), z + 0.03], [m, yt, z + 0.04], [lerp(m, b, 0.8), lerp(yt, bottom, 0.45), z + 0.03], [b, bottom, z + 0.02]],
      t => lerp(0.075, 0.09, Math.abs(t - 0.5) * 2) * (Math.abs(t - 0.5) < 0.1 ? 0.62 : 1), { c: { y: [shade(col, 0.18), lighten(col, 0.08)] } }, 9, 6);
  }
  g.hoop(0.1, 0.032, { at: [xt, yt, z + 0.03], rot: [Math.PI / 2, 0, 0], s: [1.15, 1, 1], c: GOLD }, 12, 5);
  bead(g, { at: [xt, yt - 0.1, z + 0.14], s: [0.035, 0.07, 0.035], c: GOLD }, 6, 5);
}

const lin = (hex: string): string => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
let clothMat: THREE.ShaderMaterial | null = null;
/** The idle picture on the cloth: hills, a moon, stars that drift and one firefly. Pale by day, bright at night. */
function clothMaterial(): THREE.ShaderMaterial {
  return clothMat ??= new THREE.ShaderMaterial({
    uniforms: { uTime: FX.uTime, uGlow: FX.uGlow, uHole: FX.uHole },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vViewPosition;
      void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4( position, 1.0 ); vViewPosition = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uGlow; uniform vec4 uHole;
      varying vec2 vUv; varying vec3 vViewPosition;
      float hash( vec2 p ) { return fract( sin( dot( p, vec2( 12.98, 78.23 ) ) ) * 43758.54 ); }
      float hill( float x, float a, float k, float s ) { return a + 0.07 * sin( x * k + s ) + 0.03 * sin( x * k * 2.3 + s * 2.0 ); }
      void main() {
        if ( uHole.z > 0.5 && vViewPosition.z < uHole.w - 1.3 && distance( gl_FragCoord.xy, uHole.xy ) < uHole.z * 0.85 ) discard;
        vec2 p = vec2( ( vUv.x - 0.5 ) * 1.72, vUv.y );
        vec3 c = mix( ${lin('#F2A9C4')}, ${lin('#3B4FA8')}, smoothstep( 0.1, 0.62, vUv.y ) );
        c = mix( c, ${lin('#28307E')}, smoothstep( 0.55, 1.0, vUv.y ) );
        // stars gliding to the left, two speeds
        for ( int i = 0; i < 2; i++ ) {
          float k = 6.0 + float( i ) * 3.0;
          vec2 q = vec2( p.x + uTime * ( 0.012 + 0.009 * float( i ) ), p.y ) * k, id = floor( q ), f = fract( q ) - 0.5;
          float h = hash( id + float( i ) * 17.0 );
          vec2 o = vec2( h - 0.5, hash( id + 5.0 ) - 0.5 ) * 0.6;
          float tw = 0.55 + 0.45 * sin( uTime * ( 1.0 + h * 2.0 ) + h * 40.0 );
          vec2 d = abs( f - o );
          float star = smoothstep( 0.09, 0.0, d.x + d.y + 6.0 * d.x * d.y ) * step( 0.55, h );
          c = mix( c, ${lin('#FFF6CF')}, star * tw * smoothstep( 0.35, 0.6, vUv.y ) );
        }
        // the moon
        float m = length( p - vec2( 0.5, 0.74 ) );
        c = mix( c, ${lin('#FFF3CE')}, smoothstep( 0.105, 0.095, m ) );
        c += ${lin('#FFE9B0')} * 0.22 * exp( -m * 7.0 );
        // hills
        c = mix( c, ${lin('#5E63B8')}, smoothstep( 0.006, -0.006, vUv.y - hill( p.x, 0.3, 3.0, 1.0 + uTime * 0.015 ) ) );
        c = mix( c, ${lin('#3D7F8E')}, smoothstep( 0.006, -0.006, vUv.y - hill( p.x, 0.19, 4.0, 3.4 + uTime * 0.03 ) ) );
        c = mix( c, ${lin('#2B5B6E')}, smoothstep( 0.006, -0.006, vUv.y - hill( p.x, 0.08, 5.0, 0.4 + uTime * 0.05 ) ) );
        // the firefly
        vec2 at = vec2( sin( uTime * 0.23 ) * 0.52, 0.47 + 0.12 * sin( uTime * 0.61 ) + 0.03 * sin( uTime * 1.7 ) );
        vec2 r = p - at; float dir = cos( uTime * 0.23 ) > 0.0 ? 1.0 : -1.0; r.x *= dir;
        float beat = 0.75 + 0.25 * sin( uTime * 2.1 );
        c += ${lin('#FFE27A')} * ( 0.55 * beat * exp( -length( r + vec2( 0.05, 0.02 ) ) * 9.0 ) );
        float flap = 0.6 + 0.4 * sin( uTime * 14.0 );
        c = mix( c, ${lin('#EAF6FF')}, 0.85 * smoothstep( 1.0, 0.85, length( ( r - vec2( -0.01, 0.055 ) ) / vec2( 0.035, 0.055 * flap + 0.01 ) ) ) );
        c = mix( c, ${lin('#FFEE8C')}, smoothstep( 1.0, 0.85, length( ( r + vec2( 0.045, 0.012 ) ) / vec2( 0.055, 0.036 ) ) ) );
        c = mix( c, ${lin('#4A3B78')}, smoothstep( 1.0, 0.85, length( ( r - vec2( 0.03, 0.004 ) ) / vec2( 0.04, 0.034 ) ) ) );
        // on the cloth: the weave, a soft edge, and by day the sun washes it out
        vec2 e = min( vUv, 1.0 - vUv ) * vec2( 1.72, 1.0 );
        float edge = smoothstep( 0.0, 0.07, min( e.x, e.y ) );
        vec3 cloth = ${lin(CLOTH)} * mix( 0.93, 0.5, uGlow );
        float fold = 0.985 + 0.015 * sin( vUv.x * 34.0 + sin( vUv.y * 5.0 + uTime * 0.4 ) );
        c = mix( cloth, mix( mix( cloth, c, 0.52 ), c * 1.12, uGlow ), edge ) * fold;
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
}

/** The sign of the cinema: an arched board with CINE and our firefly, 2.5 wide, its foot at the origin. */
export function signBoard(h: Geo, s: Geo, at: V3, k = 1): void {
  const b = new Geo(), f = new Geo();
  const board = new THREE.Shape();
  board.moveTo(-1.12, 0); board.lineTo(-1.12, 0.2); board.bezierCurveTo(-1.1, 0.42, -0.62, 0.36, -0.46, 0.52); board.bezierCurveTo(-0.3, 0.86, 0.3, 0.86, 0.46, 0.52); board.bezierCurveTo(0.62, 0.36, 1.1, 0.42, 1.12, 0.2); board.lineTo(1.12, 0); board.closePath();
  b.extrude(board, 0.09, { at: [0, 0, 0], s: [1.1, 1.0, 1], c: GOLD, glow: 0.2 }, 0.03, 10);
  b.extrude(board, 0.09, { at: [0, 0.03, 0.035], s: [1.02, 0.91, 1], c: { y: ['#4E4390', '#6E5FBE'] }, glow: 0.12 }, 0.02, 10);
  const word = new Geo(); cineSign(word, [0, 0, 0], 1, '#FFF1C2', 1.1);
  // two letters on each side of the firefly
  const letter = (fromX: number, toX: number, dx: number): void => {
    const part = new Geo();
    for (let i = 0; i < word.idx.length; i += 3) { const a = word.idx[i]!; const x = word.pos[a * 3]!; if (x < fromX || x > toX) continue; for (let k = 0; k < 3; k++) { const v = word.idx[i + k]!; part.pos.push(...word.pos.slice(v * 3, v * 3 + 3)); part.nor.push(...word.nor.slice(v * 3, v * 3 + 3)); part.colr.push(...word.colr.slice(v * 3, v * 3 + 3)); part.fx.push(...word.fx.slice(v * 2, v * 2 + 2)); part.idx.push(part.pos.length / 3 - 1); } }
    f.merge(part, { at: [dx, 0.155, 0.1], s: 0.25 });
  };
  letter(-2, -0.45, -0.51); letter(-0.4, 2, 0.6);
  firefly(f, { at: [0, 0.39, 0.14], s: 0.56, glow: 1.3 });
  h.merge(b, { at, s: k }); s.merge(f, { at, s: k });
}

/** The screen: 3.9 wide, 3.1 tall, cloth 3.05 × 1.78 facing +z. */
export const SCREEN = { w: 3.05, h: 1.78, y: 1.5, post: 1.84, top: 2.62 };
function screen(): Model {
  const h = new Geo(), s = new Geo(), { w, h: ch, y, post, top } = SCREEN;
  for (const sd of [-1, 1]) {
    const x = sd * post;
    h.cyl(0.1, 0.13, top, { at: [x, top / 2, 0], c: { y: [WOOD_D, WOOD] } }, 10);
    s.ball(1, { at: [x, 0.06, 0], s: [0.24, 0.12, 0.22], c: { y: ['#E3BF85', '#F6D9A0'] } }, 10);
    h.ball(0.16, { at: [x, top + 0.06, 0], c: { y: [shade(GOLD, 0.16), GOLD] } }, 12);
    // bulbs wound round the post on their cord
    const path: V3[] = [];
    for (let i = 0; i <= 26; i++) { const u = i / 26, a = u * TAU * 3 + (sd > 0 ? 0 : Math.PI); path.push([x + Math.sin(a) * 0.135, 0.28 + u * (top - 0.42), Math.cos(a) * 0.135]); }
    h.tube(path, 0.014, { c: '#5E7F5A' }, 40, 4);
    for (let i = 1; i < 26; i += 2) { const p = path[i]!; bead(s, { at: [x + (p[0] - x) * 1.32, p[1], p[2] * 1.32], s: [0.052, 0.062, 0.052], c: { y: ['#FFCF70', LAMP] }, glow: 1.5 }, 7, 5); }
    // the velvet, tied back
    drape(s, sd * (w / 2 - 0.42), sd * (post - 0.04), sd * (post - 0.24), y + ch / 2 + 0.06, 0.34, 0.12, 6);
  }
  // the cloth's edge, laced to a bar above and one below
  h.box(w + 0.1, ch + 0.1, 0.05, { at: [0, y, -0.02], c: CLOTH, glow: 0.25 }, 0.02);
  for (const yy of [y + ch / 2 + 0.09, y - ch / 2 - 0.1]) h.cyl(0.045, 0.045, post * 2, { at: [0, yy, 0], rot: [0, 0, Math.PI / 2], c: { y: [WOOD_D, WOOD_L] } }, 8);
  for (let i = 0; i < 11; i++) pbox(h, 0.03, 0.1, 0.07, { at: [lerp(-w / 2 + 0.08, w / 2 - 0.08, i / 10), y - ch / 2 - 0.06, 0], c: ROPE });
  // the back, seen from the meadow: a cross brace
  for (const r of [-1, 1]) h.capsule(0.035, 3.3, { at: [0, y, -0.09], rot: [0, 0, r * 1.05], c: WOOD }, 6);
  // the marquee
  const my = top - 0.02, n = 10, sw = (post * 2 + 0.34) / n;
  h.box(post * 2 + 0.4, 0.17, 0.42, { at: [0, my + 0.02, 0.1], c: { y: [shade(VELVET, 0.16), VELVET] } }, 0.05);
  for (let i = 0; i < n; i++) {
    const x = -post - 0.17 + sw * (i + 0.5), c = i % 2 ? '#FFF3DC' : VELVET;
    h.add(new THREE.CylinderGeometry(sw / 2, sw / 2, 0.05, 12, 1, false, -Math.PI / 2, Math.PI), { at: [x, my - 0.05, 0.3], rot: [Math.PI / 2, 0, 0], c: grad(c, 0.08) });
    bead(s, { at: [x, my + 0.03, 0.33], s: 0.042, c: LAMP, glow: 1.4 }, 7, 5);
  }
  signBoard(h, s, [0, my + 0.08, 0.1]);
  return {
    hard: h, soft: s, colliders: [[-post, 0, 0.22], [-1.2, 0, 0.18], [-0.6, 0, 0.18], [0, 0, 0.18], [0.6, 0, 0.18], [1.2, 0, 0.18], [post, 0, 0.22]], thumb: { y: 1.5, zoom: 1.2 },
    dyn: () => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, ch), clothMaterial());
      m.position.set(0, y, 0.022);
      return { obj: new THREE.Group().add(m) };
    },
  };
}

/** The projector's lens in model space, and how far in front of it (and how high) the picture is. */
const LENS: V3 = [0, 0.9, 0.44];
const dustMat = (): THREE.PointsMaterial => new THREE.PointsMaterial({ color: '#FFF3C4', size: 0.05, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });

/** The chubby projector's body, lens to +z, standing at y = 0, 0.62 tall without its reels. Shared with the casita's little one. */
export function projectorBody(h: Geo, s: Geo, c: string, trim: string): void {
  h.box(0.4, 0.36, 0.56, { at: [0, 0.27, -0.02], c: { y: [shade(c, 0.18), lighten(c, 0.08)] } }, 0.1);
  for (const x of [-0.13, 0.13]) for (const z of [-0.2, 0.16]) h.cyl(0.03, 0.045, 0.1, { at: [x, 0.05, z], c: '#5B4A6A' }, 7);
  h.cyl(0.13, 0.115, 0.16, { at: [0, 0.27, 0.31], rot: [Math.PI / 2, 0, 0], c: trim }, 14);
  h.hoop(0.115, 0.03, { at: [0, 0.27, 0.39], c: lighten(trim, 0.25) }, 16, 6);
  s.ball(1, { at: [0, 0.27, 0.37], s: [0.095, 0.095, 0.05], c: { y: ['#BFE6FF', '#FFFFFF'] }, glow: 1.3 }, 12);
  // a friendly side: vents and a button
  for (const sd of [-1, 1]) {
    for (let i = 0; i < 3; i++) pbox(h, 0.012, 0.03, 0.2, { at: [sd * 0.203, 0.2 + i * 0.06, -0.1], c: shade(c, 0.32) });
    bead(s, { at: [sd * 0.2, 0.33, 0.14], s: [0.02, 0.035, 0.035], c: GOLD, glow: 0.8 }, 8, 6);
  }
  // the arms that hold the reels
  h.capsule(0.03, 0.16, { at: [0, 0.52, 0.15], rot: [0.35, 0, 0], c: trim }, 7);
  h.capsule(0.03, 0.14, { at: [0, 0.5, -0.17], rot: [-0.4, 0, 0], c: trim }, 7);
}

/** One film reel, its axis along x, radius r. */
export function reel(r: number, c: string, film = '#6B5A4E'): Geo {
  const g = new Geo(), turn: Part['rot'] = [0, 0, Math.PI / 2];
  g.cyl(r * 0.72, r * 0.72, 0.07, { rot: turn, c: film }, 18);
  for (const x of [-0.045, 0.045]) {
    g.hoop(r, 0.018, { at: [x, 0, 0], rot: [0, Math.PI / 2, 0], c }, 22, 5);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; g.box(0.02, r * 0.94, r * 0.26, { at: [x, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], rot: [a, 0, 0], c: lighten(c, 0.1) }, 0); }
  }
  g.cyl(0.04, 0.04, 0.15, { rot: turn, c: GOLD }, 10);
  return g;
}

/** On its crate. `len` = how far the cloth is in front of the lens. */
function projector(p: Params): Model {
  const c = colorP(p, 'c0', '#6FB6C8'), len = numP(p, 'len', 3.4), h = new Geo(), s = new Geo(), K = 1.15;
  // the crate
  h.box(0.78, 0.56, 0.66, { at: [0, 0.3, 0], c: { y: [WOOD_D, WOOD] } }, 0.03);
  for (const sd of [-1, 1]) {
    for (const y of [0.13, 0.31, 0.49]) lbox(h, 0.84, 0.13, 0.05, { at: [0, y, sd * 0.34], c: grad2(WOOD_L, 0.1, 0.05) });
    for (const x of [-0.36, 0.36]) lbox(h, 0.09, 0.6, 0.06, { at: [x, 0.31, sd * 0.365], c: WOOD });
    for (const y of [0.13, 0.31, 0.49]) lbox(h, 0.05, 0.13, 0.64, { at: [sd * 0.4, y, 0], c: grad2(WOOD_L, 0.12, 0.02) });
  }
  s.star(0.13, 0.03, { at: [0, 0.31, -0.375], c: GOLD });
  const a = new Geo(), b = new Geo(); projectorBody(a, b, c, '#F2A5B8');
  h.merge(a, { at: [0, 0.59, 0], s: K }); s.merge(b, { at: [0, 0.59, 0], s: K });
  return {
    hard: h, soft: s, radius: 0.48, thumb: { y: 0.8, yaw: 0.7 },
    dyn: () => {
      const g = new THREE.Group(), big = reel(0.25, '#F7B94C').build();
      const mk = (y: number, z: number, k: number): THREE.Mesh => { const m = new THREE.Mesh(big, MAT.soft); m.position.set(0, 0.59 + y * K, z * K); m.scale.setScalar(k * K); m.castShadow = true; g.add(m); return m; };
      const front = mk(0.7, 0.2, 1), back = mk(0.64, -0.24, 0.84);
      // the beam: a pyramid of light, brighter at the lens
      const w = SCREEN.w * 0.47, t = SCREEN.y + SCREEN.h * 0.46, bt = SCREEN.y - SCREEN.h * 0.46, L = LENS, z1 = L[2] + len, r = 0.06;
      const pos: number[] = [], col: number[] = [];
      const near: V3[] = [[-r, L[1] - r, L[2]], [r, L[1] - r, L[2]], [r, L[1] + r, L[2]], [-r, L[1] + r, L[2]]], far: V3[] = [[-w, bt, z1], [w, bt, z1], [w, t, z1], [-w, t, z1]];
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; for (const [q, k] of [[near[i]!, 1], [far[i]!, 0.16], [far[j]!, 0.16], [near[i]!, 1], [far[j]!, 0.16], [near[j]!, 1]] as const) { pos.push(...q); col.push(k, k * 0.9, k * 0.66); } }
      const bg = new THREE.BufferGeometry();
      bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const bm = flatMaterial({ transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const beam = new THREE.Mesh(bg, bm); beam.renderOrder = 3; g.add(beam);
      const N = 34, dp = new Float32Array(N * 3), dg = new THREE.BufferGeometry(), dm = dustMat();
      dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
      const dust = new THREE.Points(dg, dm); dust.renderOrder = 4; dust.frustumCulled = false; g.add(dust);
      return {
        obj: g,
        update(_dt, time) {
          front.rotation.x = time * 1.5; back.rotation.x = time * 1.9;
          const n = FX.uGlow.value;
          beam.visible = dust.visible = n > 0.05;
          if (!beam.visible) return;
          bm.opacity = n * (0.16 + 0.02 * Math.sin(time * 9) + 0.02 * Math.sin(time * 23.7));
          dm.opacity = n * 0.75;
          for (let i = 0; i < N; i++) {
            const u = 0.08 + 0.9 * ((hash01(i * 7 + 1) + time * 0.012 * (1 + hash01(i))) % 1);
            const x = (hash01(i * 3 + 2) - 0.5) * 1.8 + Math.sin(time * 0.3 + i) * 0.08, y = (hash01(i * 5 + 3) - 0.5) * 1.8 + Math.sin(time * 0.23 + i * 2) * 0.1;
            dp[i * 3] = x * lerp(r, w, u); dp[i * 3 + 1] = lerp(L[1], SCREEN.y, u) + y * lerp(r, (t - bt) / 2, u); dp[i * 3 + 2] = lerp(L[2], z1, u);
          }
          dg.getAttribute('position').needsUpdate = true;
        },
      };
    },
  };
}

/** A plump cushion with its button. */
export function cushion(g: Geo, x: number, y: number, z: number, r: number, c: string, yaw = 0): void {
  g.ball(1, { at: [x, y + r * 0.34, z], s: [r, r * 0.36, r], c: { y: [shade(c, 0.24), lighten(c, 0.1)] } }, 14);
  g.hoop(r * 0.97, r * 0.055, { at: [x, y + r * 0.34, z], rot: [Math.PI / 2, 0, 0], c: '#FFF3DC' }, 18, 4);
  bead(g, { at: [x, y + r * 0.68, z], s: [r * 0.13, r * 0.07, r * 0.13], c: '#FFF3DC' }, 7, 4);
  for (let k = 0; k < 4; k++) { const a = yaw + (k / 4) * TAU + 0.4; bead(g, { at: [x + Math.cos(a) * r * 0.4, y + r * 0.67, z + Math.sin(a) * r * 0.4], s: [r * 0.24, r * 0.05, r * 0.05], rot: [0, -a, 0], c: shade(c, 0.12) }, 6, 3); }
}
const CUSHIONS: [number, number, string][] = [[-1.02, -0.42, '#FF9CC0'], [0, -0.62, '#FFE27A'], [1.02, -0.42, '#8FD9C0'], [-1.42, 0.5, '#A8B8F4'], [-0.52, 0.34, '#FFB07A'], [1.42, 0.5, '#C9A4EE']];

/** The patchwork blanket with six cushions in two arcs (screen toward −z). */
function seats(): Model {
  const h = new Geo(), s = new Geo(), W = 3.9, D = 2.3, C = 8, R = 5;
  const tones = ['#FFD9A8', '#F9B8C8', '#BFE3D0', '#FFF0C6', '#C8C6F2', '#A9D8EC'];
  h.extrude(roundRect(W + 0.16, D + 0.16, 0.26), 0.05, { at: [0, 0.03, 0], rot: [-Math.PI / 2, 0, 0], c: '#FFF6E4' }, 0.015, 4);
  for (let i = 0; i < C; i++) for (let j = 0; j < R; j++) {
    if ((i === 0 || i === C - 1) && (j === 0 || j === R - 1)) continue;
    const c = tones[(i * 2 + j * 5 + ((i * j) % 3)) % tones.length]!, w = W / C, d = D / R, x = -W / 2 + w * (i + 0.5), z = -D / 2 + d * (j + 0.5);
    pbox(h, w - 0.03, 0.02, d - 0.03, { at: [x, 0.055, z], c });
    if ((i + j) % 3 === 0) h.add(new THREE.CircleGeometry(d * 0.22, 8).rotateX(-Math.PI / 2), { at: [x, 0.068, z], c: mix(c, '#FFFFFF', 0.6) });
  }
  for (let i = 0; i < 15; i++) for (const e of [-1, 1]) pbox(h, 0.05, 0.02, 0.13, { at: [lerp(-W / 2 + 0.2, W / 2 - 0.2, i / 14), 0.02, e * (D / 2 + 0.12)], c: '#FFF6E4' });
  for (const [x, z, c] of CUSHIONS) cushion(s, x, 0.05, z, 0.33, c, x);
  // somebody left a bucket of popcorn and a cup
  bucket(s, 0.52, 0.06, -0.28, 0.85);
  s.cyl(0.075, 0.055, 0.17, { at: [-0.62, 0.15, -0.28], c: '#6FC6DC' }, 10); s.capsule(0.011, 0.16, { at: [-0.61, 0.28, -0.28], rot: [0.2, 0, -0.25], c: '#FFFFFF' }, 5);
  return { hard: h, soft: s, thumb: { y: 0.1 } };
}

/** A striped bucket heaped with popcorn, 0.3 tall. */
export function bucket(g: Geo, x: number, y: number, z: number, k = 1): void {
  const b = new Geo(), n = 12;
  for (let i = 0; i < n; i++) b.add(new THREE.CylinderGeometry(0.125, 0.09, 0.2, 2, 1, true, (i / n) * TAU, TAU / n), { at: [0, 0.1, 0], c: i % 2 ? '#FFF6E4' : '#E5566A' });
  b.hoop(0.126, 0.011, { at: [0, 0.2, 0], rot: [Math.PI / 2, 0, 0], c: '#FFF6E4' }, 16, 4);
  popcorn(b, 0, 0.2, 0, 0.11);
  g.merge(b, { at: [x, y, z], s: k });
}
/** A heap of popped corn of radius r. */
export function popcorn(g: Geo, x: number, y: number, z: number, r: number, layers = 2): void {
  g.ball(1, { at: [x, y, z], s: [r * 0.95, r * 0.5, r * 0.95], c: '#F7DE9A' }, 10);
  let i = 0;
  for (let l = 0; l <= layers; l++) {
    const n = l === layers ? 1 : 8 - l * 3, a0 = l * 0.6, rr = r * (0.76 - l * 0.38);
    for (let k = 0; k < n; k++, i++) {
      const a = a0 + (k / n) * TAU;
      bead(g, { at: [x + Math.cos(a) * rr * (n > 1 ? 1 : 0), y + r * (0.22 + l * 0.26), z + Math.sin(a) * rr * (n > 1 ? 1 : 0)], s: r * (0.27 + 0.07 * hash01(i)), c: { y: ['#F5D27A', '#FFFBEA'] } }, 6, 4);
    }
  }
}

/** The popcorn cart: a glass box on two big wheels under a striped awning. Front to +z. */
function cart(p: Params): Model {
  const c = colorP(p, 'c0', '#E5566A'), h = new Geo(), s = new Geo(), GLOW = 0.9;
  h.box(1.0, 0.5, 0.6, { at: [0, 0.62, 0], c: { y: [shade(c, 0.16), lighten(c, 0.05)] } }, 0.06);
  h.box(0.8, 0.3, 0.02, { at: [0, 0.62, 0.305], c: '#FFF3DC' }, 0.01);
  s.star(0.11, 0.035, { at: [0, 0.62, 0.33], c: GOLD });
  for (const x of [-0.26, 0.26]) s.star(0.055, 0.03, { at: [x, 0.62, 0.33], c: GOLD });
  h.box(1.1, 0.07, 0.7, { at: [0, 0.9, 0], c: grad2(WOOD_L) }, 0.025);
  // the lit box full of popcorn: corners, back and a heap (its front is open: no glass to sort)
  for (const x of [-0.45, 0.45]) for (const z of [-0.26, 0.26]) h.cyl(0.025, 0.025, 0.72, { at: [x, 1.28, z], c: GOLD }, 7);
  h.box(0.88, 0.62, 0.02, { at: [0, 1.24, -0.27], c: { y: ['#FFE7A8', '#FFF6DA'] }, glow: GLOW }, 0.008);
  s.ball(1, { at: [0, 0.95, 0], s: [0.42, 0.17, 0.24], c: { y: ['#EFC76A', '#FFEDB4'] }, glow: 0.6 }, 14);
  for (let i = 0; i < 26; i++) {
    const a = hash01(i * 3 + 1) * TAU, q = Math.sqrt(hash01(i * 5 + 2)) * 0.93;
    bead(s, { at: [Math.cos(a) * q * 0.38, 0.96 + 0.165 * Math.sqrt(1 - q * q), Math.sin(a) * q * 0.22], s: 0.045 + 0.018 * hash01(i), c: { y: ['#F7D88A', '#FFFCEE'] }, glow: 0.6 }, 6, 4);
  }
  h.cyl(0.1, 0.07, 0.11, { at: [0, 1.5, -0.02], c: '#D7A24A' }, 12); // the kettle
  // awning
  const n = 8, w = 1.24 / n;
  for (let i = 0; i < n; i++) {
    const x = -0.62 + w * (i + 0.5), k = i % 2 ? '#FFF6E4' : c;
    h.box(w + 0.002, 0.045, 0.52, { at: [x, 1.76, 0.19], rot: [0.42, 0, 0], c: k }, 0);
    h.box(w + 0.002, 0.045, 0.4, { at: [x, 1.8, -0.21], rot: [-0.42, 0, 0], c: shade(k, 0.05) }, 0);
    h.add(new THREE.CylinderGeometry(w / 2, w / 2, 0.03, 8, 1, false, -Math.PI / 2, Math.PI), { at: [x, 1.66, 0.42], rot: [Math.PI / 2, 0, 0], c: k });
    if (i < n - 1) bead(s, { at: [x + w / 2, 1.61, 0.44], s: 0.032, c: LAMP, glow: 1.4 }, 6, 4);
  }
  bucket(s, 0, 1.86, 0, 1.5); // the sign on the roof: a big bucket
  // wheels, legs and the handle
  for (const sd of [-1, 1]) {
    h.hoop(0.3, 0.035, { at: [sd * 0.56, 0.33, -0.02], rot: [0, Math.PI / 2, 0], c: '#FFF3DC' }, 22, 6);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; h.capsule(0.016, 0.24, { at: [sd * 0.56, 0.33 + Math.cos(a) * 0.15, -0.02 + Math.sin(a) * 0.15], rot: [a, 0, 0], c: GOLD }, 5); }
    bead(h, { at: [sd * 0.58, 0.33, -0.02], s: [0.05, 0.065, 0.065], c: GOLD }, 8, 6);
    h.capsule(0.03, 0.3, { at: [sd * 0.38, 0.2, 0.2], c: WOOD_D }, 6);
  }
  h.capsule(0.028, 0.6, { at: [0.74, 0.86, -0.02], rot: [Math.PI / 2, 0, 0], c: WOOD_D }, 7);
  for (const z of [-0.24, 0.2]) h.capsule(0.022, 0.24, { at: [0.62, 0.84, z], rot: [0, 0, Math.PI / 2], c: GOLD }, 6);
  for (const x of [-0.3, -0.12]) bucket(s, x, 0.935, 0.42 - 0.13, 0.62);
  return { hard: h, soft: s, radius: 0.42, colliders: [[-0.36, 0, 0.36], [0.4, 0, 0.36]], thumb: { y: 1.05 } };
}

/** A bench for tall friends: half a log on two round feet, with a folded blanket. */
function logBench(): Model {
  const h = new Geo(), s = new Geo(), L = 1.7, bark = new THREE.Color();
  h.cyl(0.25, 0.25, L, { at: [0, 0.4, 0], rot: [0, 0, Math.PI / 2], s: [0.72, 1, 1], c: { fn: q => bark.set(Math.abs(q.y) > L / 2 - 0.001 ? WOOD_L : q.x < 0.05 ? WOOD_D : WOOD) } }, 16);
  h.box(L * 0.98, 0.05, 0.4, { at: [0, 0.565, 0], c: { y: [WOOD_L, lighten(WOOD_L, 0.18)] } }, 0.02);
  for (const x of [-L * 0.31, L * 0.31]) h.cyl(0.13, 0.16, 0.3, { at: [x, 0.15, 0], c: { y: [WOOD_D, WOOD] } }, 10);
  for (const z of [-0.1, 0.08]) pbox(h, L * 0.92, 0.006, 0.012, { at: [z, 0.592, z], c: WOOD });
  s.box(0.42, 0.07, 0.36, { at: [0.5, 0.62, 0], c: '#A8DDF5' }, 0.03); s.box(0.38, 0.06, 0.32, { at: [0.5, 0.675, 0], c: '#FFF3DC' }, 0.028);
  cushion(s, -0.45, 0.59, 0, 0.2, '#FF9CC0');
  return { hard: h, soft: s, colliders: [[-0.6, 0, 0.27], [-0.2, 0, 0.27], [0.2, 0, 0.27], [0.6, 0, 0.27]], thumb: { y: 0.3 } };
}

/** The poster board: today's film in a frame of bulbs (no words: a sun, a moon, hills). */
function posters(): Model {
  const h = new Geo(), s = new Geo(), W = 0.86, H = 1.12, Y = 1.12;
  for (const x of [-W / 2 - 0.05, W / 2 + 0.05]) { h.cyl(0.05, 0.06, 1.78, { at: [x, 0.89, 0], c: { y: [WOOD_D, WOOD] } }, 8); h.ball(0.075, { at: [x, 1.81, 0], c: GOLD }, 8); }
  h.box(W + 0.1, H + 0.1, 0.07, { at: [0, Y, 0], c: grad2(WOOD) }, 0.02);
  h.box(W - 0.04, H - 0.04, 0.02, { at: [0, Y, 0.04], c: { y: ['#F6A6BC', '#4B57B0'] }, glow: 0.35 }, 0.004);
  const P = (dx: number, dy: number, z = 0.055): V3 => [dx, Y + dy, z];
  s.ball(1, { at: P(0, 0.02), s: [0.19, 0.19, 0.02], c: { y: ['#FFC24F', '#FFF0A0'] }, glow: 0.8 }, 16);
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; h.box(0.028, 0.07, 0.014, { at: P(Math.cos(a) * 0.255, 0.02 + Math.sin(a) * 0.255), rot: [0, 0, a - Math.PI / 2], c: GOLD, glow: 0.6 }, 0); }
  for (const [x, y, r] of [[-0.3, 0.38, 0.045], [0.29, 0.42, 0.035], [0.32, 0.2, 0.03], [-0.33, 0.12, 0.028], [0.02, 0.44, 0.03]] as const) s.star(r, 0.014, { at: P(x, y), c: '#FFF3C4', glow: 0.7 });
  for (const [x, r, c] of [[-0.24, 0.24, '#5E9FA0'], [0.22, 0.28, '#4B8792']] as const) h.add(new THREE.CylinderGeometry(r, r, 0.014, 18, 1, false, -Math.PI / 2, Math.PI), { at: P(x, -0.42 - 0.12, 0.056), rot: [-Math.PI / 2, 0, 0], s: [1, 1, 1.05], c, glow: 0.2 });
  h.box(W - 0.2, 0.05, 0.012, { at: P(0, -0.36, 0.076), c: '#FFF6E4' }, 0); h.box(W - 0.42, 0.035, 0.012, { at: P(0, -0.44, 0.076), c: '#FFF6E4' }, 0);
  const n = 7, m = 9;
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) bead(s, { at: P(lerp(-W / 2, W / 2, i / (n - 1)), e * H / 2, 0.05), s: 0.034, c: LAMP, glow: 1.3 }, 6, 4);
  for (let i = 1; i < m - 1; i++) for (const e of [-1, 1]) bead(s, { at: P(e * W / 2, lerp(-H / 2, H / 2, i / (m - 1)), 0.05), s: 0.034, c: LAMP, glow: 1.3 }, 6, 4);
  h.box(W + 0.3, 0.07, 0.26, { at: [0, 1.79, 0.05], rot: [0.16, 0, 0], c: { y: [shade(VELVET, 0.1), VELVET] } }, 0.025);
  firefly(s, { at: [0, 1.95, 0.1], s: 0.34 });
  return { hard: h, soft: s, colliders: [[-0.42, 0, 0.16], [0, 0, 0.16], [0.42, 0, 0.16]], thumb: { y: 1.0 } };
}

/** The lights over the place: from the screen's posts (at the origin's z) to two posts in front. `dz`, `px` = where these stand. */
function lights(p: Params): Model {
  const h = new Geo(), s = new Geo(), dz = numP(p, 'dz', 3.8), px = numP(p, 'px', 2.35), top = 2.15;
  const hues = ['#FFD98A', '#FFF1B8', '#FFB9C9', '#FFF1B8', '#BFE8DA'];
  const line = (a: V3, b: V3, sag: number, n: number, k0: number): void => {
    const at = (u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag, lerp(a[2], b[2], u)];
    h.tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(at), 0.012, { c: '#5E6A4E' }, 14, 4);
    for (let i = 0; i < n; i++) { const q = at((i + 0.5) / n); bead(s, { at: [q[0], q[1] - 0.075, q[2]], s: [0.056, 0.07, 0.056], c: hues[(i + k0) % hues.length]!, glow: 1.5 }, 7, 5); bead(h, { at: [q[0], q[1] - 0.012, q[2]], s: [0.03, 0.028, 0.03], c: '#5E6A4E' }, 5, 3); }
  };
  for (const sd of [-1, 1]) {
    h.cyl(0.055, 0.075, top, { at: [sd * px, top / 2, dz], c: { y: [WOOD_D, WOOD] } }, 8);
    h.ball(0.09, { at: [sd * px, top + 0.03, dz], c: GOLD }, 8);
    s.ball(1, { at: [sd * px, 0.05, dz], s: [0.2, 0.09, 0.18], c: { y: ['#E3BF85', '#F6D9A0'] } }, 8);
    line([sd * SCREEN.post, SCREEN.top - 0.1, 0.1], [sd * px, top - 0.05, dz], 0.42, 11, sd > 0 ? 2 : 0);
  }
  return { hard: h, soft: s, colliders: [[-px, dz, 0.14], [px, dz, 0.14]], thumb: { y: 1.2, zoom: 1.2 } };
}

/** The ticket's prize for the casita, 1 × 1 cells, 0.86 tall: a little projector on its stool that throws stars and a firefly on the floor. c0 body, c1 light. */
function toyProjector(p: Params): Model {
  const c = colorP(p, 'c0', '#8E7FD2'), light = colorP(p, 'c1', '#FFE8A3'), h = new Geo(), s = new Geo(), K = 0.68, Y = 0.21;
  h.cyl(0.21, 0.2, 0.05, { at: [0, Y - 0.025, 0], c: grad2(WOOD_L) }, 20);
  h.hoop(0.205, 0.014, { at: [0, Y - 0.025, 0], rot: [Math.PI / 2, 0, 0], c: GOLD }, 22, 5);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; h.taper([[Math.sin(a) * 0.12, Y - 0.04, Math.cos(a) * 0.12], [Math.sin(a) * 0.19, 0, Math.cos(a) * 0.19]], () => 0.022, { c: WOOD_D }, 4, 6); }
  const a = new Geo(), b = new Geo(); projectorBody(a, b, c, '#FF9CB8');
  h.merge(a, { at: [0, Y, -0.04], s: K }); s.merge(b, { at: [0, Y, -0.04], s: K });
  s.star(0.05, 0.02, { at: [0, Y + 0.37 * K + 0.03, 0.27 * K - 0.02], c: GOLD, glow: 0.7 });
  return {
    hard: h, soft: s, thumb: { y: 0.42, yaw: 0.6, zoom: 0.28 },
    dyn: () => {
      const g = new THREE.Group(), rg = reel(0.21, GOLD).build();
      const mk = (y: number, z: number, k: number): THREE.Mesh => { const m = new THREE.Mesh(rg, MAT.soft); m.position.set(0, Y + y * K, z * K - 0.04); m.scale.setScalar(K * k); m.castShadow = true; g.add(m); return m; };
      const front = mk(0.66, 0.19, 1), back = mk(0.62, -0.22, 0.86);
      // the light: stars that turn on the floor, and a firefly that flies among them
      const sky = new Geo(), fly = new Geo(), flat: Part['rot'] = [-Math.PI / 2, 0, 0];
      for (let i = 0; i < 22; i++) { const q = i * 2.4, r = 0.34 + 0.145 * Math.sqrt(i); sky.add(new THREE.ShapeGeometry(starOf(0.045 + 0.042 * hash01(i * 3.7))), { at: [Math.sin(q) * r, 0, Math.cos(q) * r], rot: [-Math.PI / 2, 0, q], c: i % 3 ? mix(light, '#FFC23A', 0.6) : i % 2 ? '#FF8FB4' : '#7FC4FF' }); }
      fly.add(new THREE.CircleGeometry(0.11, 16), { rot: flat, s: [0.8, 1.15, 1], c: mix(light, '#FFD23A', 0.6) });
      fly.add(new THREE.CircleGeometry(0.066, 12), { at: [0, 0, -0.15], rot: flat, c: mix(light, '#C9B4F4', 0.7) });
      for (const sd of [-1, 1]) fly.add(new THREE.CircleGeometry(0.09, 12), { at: [sd * 0.125, 0, -0.075], rot: [-Math.PI / 2, 0, sd * 0.7], s: [1.35, 0.62, 1], c: '#A9C8E8' });
      const mat = flatMaterial({ transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide, fog: false });
      const stars = new THREE.Mesh(sky.build(), mat), bug = new THREE.Mesh(fly.build(), mat);
      stars.position.y = 0.022; bug.position.y = 0.026; stars.renderOrder = bug.renderOrder = 2;
      // a short beam
      const bm = flatMaterial({ transparent: true, opacity: 0.1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }), cone = new Geo(), dark = new THREE.Color('#000000'), warm = new THREE.Color(light), out = new THREE.Color();
      cone.cyl(0.05, 0.22, 0.5, { c: { fn: (_q, _n, t) => out.copy(dark).lerp(warm, t * t) } }, 18, true);
      const beam = new THREE.Mesh(cone.build(), bm);
      beam.position.set(0, Y + 0.27 * K - 0.09, 0.42); beam.rotation.x = -Math.PI / 2 + 0.36;
      g.add(stars, bug, beam);
      const update = (_dt: number, t: number): void => {
        const n = FX.uGlow.value;
        front.rotation.x = t * 1.4; back.rotation.x = t * 1.8;
        mat.opacity = 0.66 + 0.3 * n; bm.opacity = (0.16 + 0.34 * n) * (1 + 0.05 * Math.sin(t * 17));
        stars.rotation.y = t * 0.16;
        const a0 = t * 0.45, r = 0.66 + 0.1 * Math.sin(t * 0.8);
        bug.position.x = Math.sin(a0) * r; bug.position.z = Math.cos(a0) * r; bug.rotation.y = a0 - Math.PI / 2 + Math.sin(t * 0.8) * 0.2;
        bug.scale.setScalar(1 + 0.06 * Math.sin(t * 9));
      };
      update(0, 1.1); bm.opacity = 0; // (no beam in its little picture)
      return { obj: g, update };
    },
  };
}
const starOf = (r: number): THREE.Shape => starShape(r, 5, 0.5, 0.1);

defineModels({
  fu_projector: toyProjector,
  cinema_screen: screen, cinema_projector: projector, cinema_seats: seats, cinema_popcorn: cart,
  cinema_bench: logBench, cinema_posters: posters, cinema_lights: lights,
});
