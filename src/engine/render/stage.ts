/**
 * Stage: renderer, scene, sun + hemisphere light rig, time-of-day moods, sky and sea.
 * Everything visual that is not island-specific lives here.
 */
import { setFurShells } from '../kit/fur';
import * as THREE from 'three';
import { FX, setShade } from '../kit/material';
import { createSky, type Sky } from './sky';
import { createSea, type Sea } from './water';
import { keepPrograms } from './programs';

export type Quality = 'low' | 'medium' | 'high';

interface Mood {
  h: number;
  sun: string; sunI: number;
  hemiSky: string; hemiGround: string; hemiI: number;
  top: string; horizon: string;
  /** Multiplies the island's sea colours. */
  seaTint: string;
  rim: string; rimI: number;
  glow: number; stars: number; spark: number;
  /** Sun (or moon) elevation and azimuth in degrees. Azimuth 0 = from the south (camera side), negative = from the west. */
  el: number; az: number;
}

const MOODS: Mood[] = [
  { h: 0, sun: '#B7C6FF', sunI: 0.68, hemiSky: '#8E9AEA', hemiGround: '#6A76BC', hemiI: 1.55, top: '#252A6E', horizon: '#5466B4', seaTint: '#7C8FD8', rim: '#C7D2FF', rimI: 0.5, glow: 1, stars: 1, spark: 0.7, el: 48, az: 40 },
  { h: 4.6, sun: '#B7C6FF', sunI: 0.68, hemiSky: '#8E9AEA', hemiGround: '#6A76BC', hemiI: 1.55, top: '#252A6E', horizon: '#5466B4', seaTint: '#7C8FD8', rim: '#C7D2FF', rimI: 0.5, glow: 1, stars: 1, spark: 0.7, el: 48, az: 40 },
  { h: 6, sun: '#FFC4A0', sunI: 0.97, hemiSky: '#CFC4F2', hemiGround: '#F2C6B0', hemiI: 1.65, top: '#8FA8EA', horizon: '#FFD2B6', seaTint: '#F0D2DC', rim: '#FFE0CC', rimI: 0.6, glow: 0.55, stars: 0.15, spark: 1.2, el: 16, az: 78 },
  { h: 8.5, sun: '#FFEED0', sunI: 1.44, hemiSky: '#D9EAFF', hemiGround: '#F8E4BC', hemiI: 1.85, top: '#74C2F6', horizon: '#D8F1FB', seaTint: '#FFFFFF', rim: '#FFFFFF', rimI: 0.55, glow: 0, stars: 0, spark: 1, el: 38, az: 55 },
  { h: 12.5, sun: '#FFF5E0', sunI: 1.55, hemiSky: '#DDEBFF', hemiGround: '#FBEAC6', hemiI: 1.90, top: '#62B8F2', horizon: '#CFEFFB', seaTint: '#FFFFFF', rim: '#FFFFFF', rimI: 0.55, glow: 0, stars: 0, spark: 1, el: 56, az: -18 },
  { h: 16.5, sun: '#FFE8BE', sunI: 1.48, hemiSky: '#DCE6FF', hemiGround: '#FAE2B8', hemiI: 1.80, top: '#6BB4F0', horizon: '#DDF0F6', seaTint: '#FFF8EE', rim: '#FFF6E0', rimI: 0.6, glow: 0, stars: 0, spark: 1.1, el: 40, az: -52 },
  { h: 18.4, sun: '#FFB67A', sunI: 1.33, hemiSky: '#E6CBF0', hemiGround: '#F8C89C', hemiI: 1.55, top: '#8C9CE6', horizon: '#FFC79C', seaTint: '#FFD9C4', rim: '#FFD9B0', rimI: 0.8, glow: 0.4, stars: 0, spark: 1.4, el: 19, az: -70 },
  { h: 19.7, sun: '#F596A6', sunI: 0.72, hemiSky: '#B0A6EC', hemiGround: '#C99CB8', hemiI: 1.50, top: '#5A60BC', horizon: '#F2A6B8', seaTint: '#C9B4E6', rim: '#F5C2DA', rimI: 0.7, glow: 0.85, stars: 0.45, spark: 1, el: 8, az: -80 },
  { h: 21, sun: '#B7C6FF', sunI: 0.68, hemiSky: '#8E9AEA', hemiGround: '#6A76BC', hemiI: 1.55, top: '#252A6E', horizon: '#5466B4', seaTint: '#7C8FD8', rim: '#C7D2FF', rimI: 0.5, glow: 1, stars: 1, spark: 0.7, el: 48, az: 40 },
  { h: 24, sun: '#B7C6FF', sunI: 0.68, hemiSky: '#8E9AEA', hemiGround: '#6A76BC', hemiI: 1.55, top: '#252A6E', horizon: '#5466B4', seaTint: '#7C8FD8', rim: '#C7D2FF', rimI: 0.5, glow: 1, stars: 1, spark: 0.7, el: 48, az: 40 },
];

const _a = new THREE.Color(), _b = new THREE.Color();
const lerpHex = (out: THREE.Color, a: string, b: string, t: number): THREE.Color => out.copy(_a.set(a)).lerp(_b.set(b), t);

function sunVector(el: number, az: number, out: THREE.Vector3): THREE.Vector3 {
  const e = (el * Math.PI) / 180, a = (az * Math.PI) / 180;
  return out.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
}

const WHITE = new THREE.Color(0xffffff);

export class Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.5, 900);
  readonly sun = new THREE.DirectionalLight(0xffffff, 2);
  readonly hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.8);
  readonly sky: Sky;
  readonly sea: Sea;
  readonly sunDir = new THREE.Vector3(0, 1, 0);
  /** Island sea colours (before the mood tint). */
  readonly seaShallow = new THREE.Color('#7FE3DC');
  readonly seaDeep = new THREE.Color('#3BA8D9');
  readonly seaGlow = new THREE.Color(0, 0, 0);
  hour = 12;
  quality: Quality = 'high';
  private shadowRange = 24;
  private w = 1; private h = 1;
  private odd = false;
  /** The lights as the hour has them (`portrait` moves them for a photo). */
  private readonly sunAt = new THREE.Vector3(0, 1, 0);
  private readonly sunC = new THREE.Color();
  private readonly hemiC = [new THREE.Color(), new THREE.Color()] as const;
  private sunI = 1;
  private hemiI = 1;
  private posed = false;
  private programs = 0;
  maxDpr = 2;

  constructor(readonly canvas: HTMLCanvasElement, opts: { antialias?: boolean; preserveDrawingBuffer?: boolean } = {}) {
    this.renderer = new THREE.WebGLRenderer({
      canvas, antialias: opts.antialias ?? true, alpha: false, powerPreference: 'high-performance',
      preserveDrawingBuffer: opts.preserveDrawingBuffer ?? false, stencil: false,
    });
    // asking whether each material came out well makes the page wait for the graphics chip: only while building the game
    this.renderer.debug.checkShaderErrors = !!import.meta.env?.DEV;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setClearColor('#CFEFFB');

    this.scene.fog = new THREE.Fog('#CFEFFB', 70, 420);
    this.scene.add(this.hemi);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.035;
    this.scene.add(this.sun, this.sun.target);

    this.sky = createSky();
    this.scene.add(this.sky.group);
    this.sea = createSea();
    this.scene.add(this.sea.mesh);

    this.setShadowRange(24);
    this.setHour(12);
  }

  setShadowRange(r: number): void {
    this.shadowRange = r;
    const c = this.sun.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 1; c.far = 140;
    c.updateProjectionMatrix();
  }

  setQuality(q: Quality): void {
    setFurShells(q === 'high' ? 10 : q === 'medium' ? 6 : 0);
    this.quality = q;
    const size = q === 'high' ? 2048 : q === 'medium' ? 1024 : 512;
    this.renderer.shadowMap.enabled = q !== 'low';
    this.sun.castShadow = q !== 'low';
    setShade(q !== 'low');
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      (this.sun.shadow as unknown as { map: unknown }).map = null;
    }
    this.maxDpr = q === 'high' ? 2 : q === 'medium' ? 1.5 : 1;
    this.resize(this.w, this.h);
  }

  resize(w: number, h: number): void {
    this.w = Math.max(1, w); this.h = Math.max(1, h);
    const dpr = Math.min(this.maxDpr, globalThis.devicePixelRatio || 1);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.w, this.h, false);
    this.camera.aspect = this.w / this.h;
    this.camera.updateProjectionMatrix();
  }

  /** Keep the shadow map centred on the action (snapped to texels so shadows do not swim). */
  focusShadow(p: THREE.Vector3): void {
    const texel = (this.shadowRange * 2) / this.sun.shadow.mapSize.x;
    const x = Math.round(p.x / texel) * texel, z = Math.round(p.z / texel) * texel;
    this.sun.target.position.set(x, 0, z);
    this.sun.position.set(x, 0, z).addScaledVector(this.sunDir, 70);
    this.sun.target.updateMatrixWorld();
  }

  /** Local hour 0–24 → lights, sky, fog, sea, night glow. */
  setHour(hour: number): void {
    this.hour = ((hour % 24) + 24) % 24;
    let i = 0;
    while (i < MOODS.length - 2 && MOODS[i + 1].h <= this.hour) i++;
    const a = MOODS[i], b = MOODS[i + 1];
    const raw = (this.hour - a.h) / Math.max(1e-6, b.h - a.h);
    const t = raw * raw * (3 - 2 * raw);
    const L = (x: number, y: number): number => x + (y - x) * t;
    lerpHex(this.sun.color, a.sun, b.sun, t);
    this.sun.intensity = L(a.sunI, b.sunI);
    lerpHex(this.hemi.color, a.hemiSky, b.hemiSky, t);
    lerpHex(this.hemi.groundColor, a.hemiGround, b.hemiGround, t);
    this.hemi.intensity = L(a.hemiI, b.hemiI);
    lerpHex(this.sky.uniforms.uTop.value, a.top, b.top, t);
    lerpHex(this.sky.uniforms.uHorizon.value, a.horizon, b.horizon, t);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(this.sky.uniforms.uHorizon.value);
    this.renderer.setClearColor(fog.color);
    const va = sunVector(a.el, a.az, new THREE.Vector3()), vb = sunVector(b.el, b.az, new THREE.Vector3());
    this.sunDir.copy(va).lerp(vb, t).normalize();
    this.sunAt.copy(this.sunDir); this.sunI = this.sun.intensity; this.hemiI = this.hemi.intensity;
    this.sunC.copy(this.sun.color); this.hemiC[0].copy(this.hemi.color); this.hemiC[1].copy(this.hemi.groundColor);
    this.sky.uniforms.uSunDir.value.copy(this.sunDir);
    this.sky.uniforms.uSunColor.value.copy(this.sun.color);
    this.sky.uniforms.uStars.value = L(a.stars, b.stars);
    const tint = lerpHex(new THREE.Color(), a.seaTint, b.seaTint, t);
    // a sea of clouds takes the hour's tint softly (half grey), so at night it is a dim lavender
    // blue and never the brightest, most saturated thing on screen
    const clouds = this.sea.uniforms.uCloud.value > 0.5;
    const seaTint = clouds ? tint.clone().lerp(new THREE.Color().setScalar((tint.r + tint.g + tint.b) / 3), 0.5) : tint;
    this.sea.uniforms.uShallow.value.copy(this.seaShallow).multiply(seaTint);
    this.sea.uniforms.uDeep.value.copy(this.seaDeep).multiply(seaTint);
    this.sea.uniforms.uFoam.value.set('#FFFFFF').lerp(seaTint, clouds ? 0.7 : 0.35);
    this.sea.uniforms.uSpark.value = L(a.spark, b.spark);
    lerpHex(FX.uRimColor.value, a.rim, b.rim, t);
    FX.uRim.value = L(a.rimI, b.rimI);
    FX.uGlow.value = L(a.glow, b.glow);
    this.sea.uniforms.uShine.value.copy(this.seaGlow).multiplyScalar(FX.uGlow.value * 0.85);
    this.sky.cloudMat.color.copy(tint).lerp(new THREE.Color('#FFFFFF'), 0.5);
  }

  /**
   * The light of a photo, to be asked for every frame of it: from the afternoon to the morning the sun (or the moon) comes
   * round to stand behind the camera, a little to its left, and both lights are stronger and whiter, so that nobody's face is
   * in the dark and clothes keep their colour. By day nothing changes. `yaw` = where the camera is, seen from whoever poses; null = the hour's own light again.
   */
  portrait(yaw: number | null): void {
    if (yaw === null && !this.posed) return;
    this.posed = yaw !== null;
    const h = this.hour, k = yaw === null ? 0 : Math.max(1 - Math.min(1, Math.max(0, (h - 5.5) / 2.5)), Math.min(1, Math.max(0, (h - 16) / 1.6)));
    const a = (yaw ?? 0) + 0.62, el = 0.66;
    this.sunDir.set(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)).lerp(this.sunAt, 1 - k).normalize();
    this.sun.intensity = this.sunI * (1 + 0.42 * k); this.hemi.intensity = this.hemiI * (1 + 0.2 * k);
    this.sun.color.copy(this.sunC).lerp(WHITE, 0.38 * k); this.hemi.color.copy(this.hemiC[0]).lerp(WHITE, 0.3 * k); this.hemi.groundColor.copy(this.hemiC[1]).lerp(WHITE, 0.3 * k);
  }

  /** `clouds`: the sea is a floor of soft clouds (an island above the clouds). */
  setSeaColors(shallow: string, deep: string, clouds = false, glow: string | null = null): void {
    if (glow) this.seaGlow.set(glow); else this.seaGlow.setRGB(0, 0, 0);
    this.seaShallow.set(shallow); this.seaDeep.set(deep);
    this.sea.uniforms.uCloud.value = clouds ? 1 : 0;
    this.setHour(this.hour);
  }

  /** Advance shared time and draw. */
  frame(dt: number, time: number): void {
    FX.uTime.value = time;
    this.sky.update(dt, this.camera);
    // one step down the shadows are drawn every other frame: half the work, and it is not seen
    const shadows = this.renderer.shadowMap;
    this.odd = !this.odd;
    shadows.autoUpdate = this.quality !== 'medium';
    if (!shadows.autoUpdate && (this.odd || !this.sun.shadow.map)) shadows.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    const n = this.renderer.info.programs?.length ?? 0;
    if (n !== this.programs) { this.programs = n; keepPrograms(this.renderer); }
  }

  dispose(): void {
    this.sky.dispose(); this.sea.dispose();
    this.renderer.dispose();
  }
}
