/**
 * The dollhouse corner: a thick toy slab with the floor on top, the two back walls (wall 0 along +x
 * at z = 0, wall 1 along +z at x = 0) with a rounded top and a baseboard, the window on wall 0 (frame,
 * cross, sill, tied-back curtains, panes that show the sky of the hour) and the door on wall 1.
 * Room-local coordinates: cell (x, z) covers [x·c, (x+1)·c] × [z·c, (z+1)·c], c = CONFIG.room.cell.
 */
import * as THREE from 'three';
import type { Hex } from '../../core/types';
import { CONFIG } from '../../core/config';
import { roomFeatures } from '../../core/room';
import { Geo } from '../kit/geo';
import { MAT } from '../kit/material';
import { lighten, mix, shade } from '../kit/palette';
import { DEFAULT_STYLE, patternMaterial, patternQuad, setPattern } from './patterns';

export const CELL = CONFIG.room.cell;
/** Wall height, thickness and the radius of its rounded top. */
export const WALL_H = 2.3, WALL_T = 0.16, WALL_R = 0.07;
/** Slab under the floor. */
export const SLAB_H = 0.34, SLAB_OUT = 0.13;
/** Window (on wall 0) and door (on wall 1) sizes. */
const WIN_W = 0.8, WIN_H = 0.98, WIN_Y = 0.9;
const DOOR_W = 0.78, DOOR_H = 1.52;

const CURTAIN = '#FFC4D6', CURTAIN_D = '#F7A8C2', TIE = '#FFE27A', FRAME = '#FFFAF2', WOOD = '#DDA06E', GOLD = '#FFD25E';

/** What the view needs of a place, the inside of a house or its garden (./garden.ts). */
export interface PlaceShell {
  readonly group: THREE.Group;
  /** Cells per side, and the same in world units. */
  size: number; S: number;
  setSize(size: number): void;
  /** Wallpaper and floor; or, in a garden, fence and ground. */
  setStyles(wall: { pattern: string; colors: Hex[] } | null, floor: { pattern: string; colors: Hex[] } | null): void;
  /** What a finger may touch to go through the door. */
  doorBoxes(): THREE.Box3[];
}

const arch = (w: number, h: number): THREE.Shape => {
  const r = w / 2, sh = new THREE.Shape();
  sh.moveTo(-r, 0); sh.lineTo(r, 0); sh.lineTo(r, h - r); sh.absarc(0, h - r, r, 0, Math.PI, false); sh.lineTo(-r, 0);
  return sh;
};

const PANE_VERT = /* glsl */ `
varying vec2 vP;
void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }
`;
const PANE_FRAG = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uBot;
uniform float uNight;
uniform vec2 uSize;
varying vec2 vP;
float fillD( float d ) { float w = max( fwidth( d ), 1e-4 ); return 1.0 - smoothstep( -w, w, d ); }
float hash12( vec2 p ) { vec3 p3 = fract( vec3( p.xyx ) * 0.1031 ); p3 += dot( p3, p3.yzx + 33.33 ); return fract( ( p3.x + p3.y ) * p3.z ); }
void main() {
  vec2 q = vec2( vP.x / uSize.x + 0.5, vP.y / uSize.y );
  vec3 c = mix( uBot, uTop, smoothstep( 0.0, 1.0, q.y ) );
  // a soft sun glow by day, a little crescent moon and stars at night
  vec2 sp = ( q - vec2( 0.72, 0.74 ) ) * vec2( uSize.x / uSize.y, 1.0 );
  float r = length( sp );
  c += vec3( 1.0, 0.92, 0.7 ) * ( 1.0 - uNight ) * ( 0.5 * exp( -r * r * 60.0 ) + 0.12 * exp( -r * 9.0 ) );
  float moon = fillD( r - 0.075 ) * ( 1.0 - fillD( length( sp - vec2( 0.035, 0.025 ) ) - 0.068 ) );
  c = mix( c, vec3( 1.0, 0.95, 0.75 ), moon * uNight );
  vec2 g = floor( q * vec2( 9.0, 11.0 ) );
  float h = hash12( g );
  float st = step( 0.86, h ) * fillD( length( fract( q * vec2( 9.0, 11.0 ) ) - 0.5 ) - 0.09 );
  c += vec3( 1.0, 0.95, 0.8 ) * st * uNight * 0.8;
  // glass sheen
  float s = fract( ( q.x + q.y * 0.6 ) * 1.4 );
  c += vec3( 1.0 ) * fillD( abs( s - 0.3 ) - 0.05 ) * 0.07;
  gl_FragColor = vec4( c, 1.0 );
  #include <colorspace_fragment>
}
`;

export class Shell implements PlaceShell {
  readonly group = new THREE.Group();
  readonly wallMat = patternMaterial('wall');
  readonly floorMat = patternMaterial('floor');
  readonly paneU = { uTop: { value: new THREE.Color('#8FD0F5') }, uBot: { value: new THREE.Color('#E6F6FB') }, uNight: { value: 0 }, uSize: { value: new THREE.Vector2(WIN_W, WIN_H) } };
  private paneMat = new THREE.ShaderMaterial({ uniforms: this.paneU, vertexShader: PANE_VERT, fragmentShader: PANE_FRAG });
  private slab: THREE.Mesh | null = null;
  private owned: THREE.BufferGeometry[] = [];
  private floorKey = '';
  size = 0;
  /** Room side in world units. */
  S = 0;

  /** Rebuild for a room of `size` cells. */
  setSize(size: number): void {
    if (size === this.size) return;
    this.clear();
    this.size = size;
    const S = (this.S = size * CELL);
    const feats = roomFeatures(size);
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, cast = false, receive = true): THREE.Mesh => {
      this.owned.push(geo);
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = cast; m.receiveShadow = receive;
      this.group.add(m);
      return m;
    };

    // floor face (the pattern) — the slab body is built by setFloorStyle (its skirt takes the floor's colour)
    const H = WALL_H - WALL_R;
    add(patternQuad(new THREE.Vector3(0, 0, S), new THREE.Vector3(S, 0, 0), new THREE.Vector3(0, 0, -S), [0, size], [size, 0]), this.floorMat);
    // wall faces
    add(patternQuad(new THREE.Vector3(0, 0, 0.001), new THREE.Vector3(S, 0, 0), new THREE.Vector3(0, H, 0), [0, 0], [size, H / CELL]), this.wallMat);
    add(patternQuad(new THREE.Vector3(0.001, 0, S), new THREE.Vector3(0, 0, -S), new THREE.Vector3(0, H, 0), [size, 0], [0, H / CELL]), this.wallMat);

    // wall bodies: soft cream trim on top and at the cut ends
    const g = new Geo();
    const body = { y: ['#F3E2D2', '#FFF6EA'] as [string, string] };
    g.box(S + WALL_T + WALL_R, WALL_H + 0.06, WALL_T, { at: [(S + WALL_R - WALL_T) / 2, WALL_H / 2 - 0.03, -WALL_T / 2], c: body }, WALL_R);
    g.box(WALL_T, WALL_H + 0.06, S + WALL_T + WALL_R, { at: [-WALL_T / 2, WALL_H / 2 - 0.03, (S + WALL_R - WALL_T) / 2], c: body }, WALL_R);
    // baseboards (split at the door)
    const bb = '#FFFBF3', bh = 0.12, bd = 0.045;
    g.box(S, bh, bd, { at: [S / 2, bh / 2, bd / 2], c: { y: [mix(bb, '#E9DDF0', 0.3), bb] } }, 0.02);
    const d0 = feats.door.from * CELL - 0.06, d1 = feats.door.to * CELL + 0.06;
    g.box(bd, bh, d0, { at: [bd / 2, bh / 2, d0 / 2], c: { y: [mix(bb, '#E9DDF0', 0.3), bb] } }, 0.02);
    g.box(bd, bh, S - d1, { at: [bd / 2, bh / 2, (S + d1) / 2], c: { y: [mix(bb, '#E9DDF0', 0.3), bb] } }, 0.02);
    // a soft round wall-top cap (a bead along both tops) for the toy look
    g.capsule(WALL_T * 0.56, S + WALL_T, { at: [(S - WALL_T) / 2 + WALL_R * 0.5, WALL_H, -WALL_T / 2], rot: [0, 0, Math.PI / 2], c: '#FFF8EE' }, 10);
    g.capsule(WALL_T * 0.56, S + WALL_T, { at: [-WALL_T / 2, WALL_H, (S - WALL_T) / 2 + WALL_R * 0.5], rot: [Math.PI / 2, 0, 0], c: '#FFF8EE' }, 10);
    add(g.build(), MAT.solid, false, true);

    // window on wall 0
    const wx = ((feats.window.from + feats.window.to) / 2) * CELL;
    const w = new Geo();
    const frame = new THREE.Shape(arch(WIN_W + 0.2, WIN_H + 0.1).getPoints(24));
    frame.holes.push(new THREE.Path(arch(WIN_W, WIN_H).getPoints(24).map(p => new THREE.Vector2(p.x, p.y + 0.0))));
    w.extrude(frame, 0.1, { at: [0, -0.05, 0.05], c: { y: [mix(FRAME, '#E6DAF2', 0.35), FRAME] } }, 0.03, 8);
    w.box(0.06, WIN_H - 0.02, 0.07, { at: [0, WIN_H / 2, 0.04], c: FRAME }, 0.025);
    w.box(WIN_W, 0.06, 0.07, { at: [0, WIN_H * 0.47, 0.04], c: FRAME }, 0.025);
    w.box(WIN_W + 0.34, 0.08, 0.2, { at: [0, -0.09, 0.09], c: { y: [mix(FRAME, '#E6DAF2', 0.4), FRAME] } }, 0.035);
    // curtain rod with round finials
    const rodY = WIN_H + 0.17, half = WIN_W / 2 + 0.3;
    w.capsule(0.022, half * 2, { at: [0, rodY, 0.12], rot: [0, 0, Math.PI / 2], c: WOOD }, 8);
    for (const s of [-1, 1]) w.ball(0.05, { at: [s * (half + 0.03), rodY, 0.12], c: GOLD }, 10);
    const win = add(w.build(), MAT.solid, true, true);
    win.position.set(wx, WIN_Y, 0);
    const pane = add(new THREE.ShapeGeometry(arch(WIN_W, WIN_H), 16), this.paneMat, false, false);
    pane.position.set(wx, WIN_Y, 0.012);

    // tied-back curtains with a scalloped valance
    const cg = new Geo();
    for (const s of [-1, 1]) {
      const x0 = s * (WIN_W / 2 + 0.12);
      cg.taper([[x0 - s * 0.05, rodY - 0.02, 0], [x0 + s * 0.05, rodY - 0.42, 0], [x0 + s * 0.11, WIN_H * 0.42, 0], [x0 + s * 0.06, 0.12, 0], [x0 - s * 0.02, -0.12, 0]],
        t => 0.07 + 0.1 * Math.abs(t - 0.6) + 0.03 * Math.sin(t * 9), { at: [0, 0, 0.14], s: [1, 1, 0.42], c: { y: [CURTAIN_D, CURTAIN] } }, 16, 10, false);
      cg.ring(0.06, 0.022, { at: [x0 + s * 0.11, WIN_H * 0.42, 0.14], rot: [0, 0, Math.PI / 2], s: [1, 1, 0.75], c: TIE }, 14, 6);
      cg.ball(0.045, { at: [x0 + s * 0.15, WIN_H * 0.42, 0.18], s: [1.2, 0.8, 0.8], c: TIE }, 8);
    }
    const n = 6;
    for (let i = 0; i < n; i++) {
      const x = -half + 0.05 + ((half * 2 - 0.1) * (i + 0.5)) / n;
      cg.ball((half * 2) / n * 0.62, { at: [x, rodY - 0.07, 0.15], s: [1, 0.72, 0.5], c: { y: [CURTAIN_D, lighten(CURTAIN, 0.2)] } }, 10);
    }
    const curt = add(cg.build(), MAT.soft, true, false);
    curt.position.set(wx, WIN_Y, 0);

    // door on wall 1: chunky wood, round knob, a tiny heart window
    const dz = ((feats.door.from + feats.door.to) / 2) * CELL;
    const dg = new Geo();
    dg.extrude(arch(DOOR_W + 0.2, DOOR_H + 0.1), 0.09, { at: [0, 0, 0.045], c: { y: [mix(FRAME, '#E6DAF2', 0.35), FRAME] } }, 0.03, 8);
    dg.extrude(arch(DOOR_W, DOOR_H), 0.12, { at: [0, 0.0, 0.08], c: { y: [shade(WOOD, 0.18), lighten(WOOD, 0.08)] } }, 0.035, 8);
    for (const x of [-0.2, 0, 0.2]) dg.box(0.022, DOOR_H - 0.5, 0.02, { at: [x, (DOOR_H - 0.45) / 2 + 0.06, 0.145], c: shade(WOOD, 0.22) }, 0.008);
    dg.heart(0.2, 0.05, { at: [0, DOOR_H - 0.36, 0.15], c: '#FFEFB5', glow: 1.2 });
    dg.ball(0.055, { at: [DOOR_W * 0.32, DOOR_H * 0.44, 0.17], c: GOLD }, 10);
    dg.cyl(0.03, 0.03, 0.05, { at: [DOOR_W * 0.32, DOOR_H * 0.44, 0.14], rot: [Math.PI / 2, 0, 0], c: shade(GOLD, 0.2) }, 8);
    // a little step mat of light in front: the threshold
    dg.box(DOOR_W + 0.1, 0.03, 0.12, { at: [0, 0.015, 0.11], c: shade(FRAME, 0.12) }, 0.012);
    const door = add(dg.build(), MAT.solid, true, true);
    door.position.set(0, 0, dz);
    door.rotation.y = Math.PI / 2;

    this.floorKey = '';
  }

  /** Wallpaper and floor (null = the default look). The slab's skirt follows the floor colour. */
  setStyles(wall: { pattern: string; colors: Hex[] } | null, floor: { pattern: string; colors: Hex[] } | null): void {
    setPattern(this.wallMat.userData.u, 'wall', wall);
    setPattern(this.floorMat.userData.u, 'floor', floor);
    const fc = (floor ?? DEFAULT_STYLE.floor).colors[0] ?? DEFAULT_STYLE.floor.colors[0];
    const key = this.size + fc;
    if (key === this.floorKey) return;
    this.floorKey = key;
    if (this.slab) { this.group.remove(this.slab); this.slab.geometry.dispose(); }
    const S = this.S, x0 = -WALL_T - 0.03, x1 = S + SLAB_OUT;
    const g = new Geo();
    const skirt = shade(fc, 0.3);
    // its top sits a hair under the floor face (never coplanar: no z-fighting)
    g.box(x1 - x0, SLAB_H, x1 - x0, { at: [(x0 + x1) / 2, -SLAB_H / 2 - 0.012, (x0 + x1) / 2], c: { y: [shade(skirt, 0.25), mix(fc, skirt, 0.45)], pow: 0.7 } }, 0.11);
    // a thin lighter lip along the two open edges, like a toy's moulded rim
    g.capsule(0.035, S + SLAB_OUT, { at: [(S + SLAB_OUT) / 2 - 0.02, -0.04, x1 - 0.045], rot: [0, 0, Math.PI / 2], c: lighten(fc, 0.25) }, 8);
    g.capsule(0.035, S + SLAB_OUT, { at: [x1 - 0.045, -0.04, (S + SLAB_OUT) / 2 - 0.02], rot: [Math.PI / 2, 0, 0], c: lighten(fc, 0.25) }, 8);
    const m = (this.slab = new THREE.Mesh(g.build(), MAT.solid));
    m.receiveShadow = true;
    this.group.add(m);
  }

  /** Window panes follow the sky of the hour. */
  setSky(top: THREE.Color, bottom: THREE.Color, night: number): void {
    this.paneU.uTop.value.copy(top);
    this.paneU.uBot.value.copy(bottom);
    this.paneU.uNight.value = night;
  }

  /** Window opening on wall 0 (room-local): centre x, bottom y, width, height. */
  windowRect(): { x: number; y: number; w: number; h: number } {
    const f = roomFeatures(this.size).window;
    return { x: ((f.from + f.to) / 2) * CELL, y: WIN_Y, w: WIN_W, h: WIN_H };
  }

  doorBoxes(): THREE.Box3[] {
    const d = roomFeatures(this.size).door;
    return [new THREE.Box3(new THREE.Vector3(-WALL_T, 0, d.from * CELL - 0.1), new THREE.Vector3(0.24, DOOR_H + 0.12, d.to * CELL + 0.1))];
  }

  private clear(): void {
    for (const g of this.owned) g.dispose();
    this.owned = [];
    if (this.slab) { this.slab.geometry.dispose(); this.slab = null; }
    this.group.clear();
  }

  dispose(): void {
    this.clear();
    this.wallMat.dispose(); this.floorMat.dispose(); this.paneMat.dispose();
  }
}

