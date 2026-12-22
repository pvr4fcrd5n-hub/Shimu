/**
 * An answer in a soap bubble. Three float over the road, one on each lane; you answer by driving through one.
 */
import * as THREE from 'three';
import { FX } from '../kit/material';

/** Left, middle, right: the same colours as the chips under the question. */
export const LANE_COLORS = ['#4FA8EE', '#F2A93B', '#EC6FA4'] as const;
export const BUBBLE_R = 0.94;

const VERT = /* glsl */ `
uniform float uTime; uniform float uSeed; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  vec3 p = position; float w = sin( uTime * 2.1 + position.y * 3.0 + uSeed ) * 0.022 + sin( uTime * 3.3 + position.x * 4.0 + uSeed * 2.0 ) * 0.016;
  p *= 1.0 + w; vP = position;
  vec4 mv = modelViewMatrix * vec4( p, 1.0 ); vN = normalize( normalMatrix * normal ); vV = normalize( -mv.xyz );
  gl_Position = projectionMatrix * mv;
}`;
const FRAG = /* glsl */ `
uniform vec3 uTint; uniform float uTime; uniform float uSeed; uniform float uFade; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main() {
  float f = 1.0 - abs( dot( normalize( vN ), normalize( vV ) ) ); float rim = pow( f, 2.4 );
  vec3 rain = 0.5 + 0.5 * cos( 6.2831 * ( f * 1.3 + vP.y * 0.35 + uTime * 0.12 + uSeed + vec3( 0.0, 0.33, 0.67 ) ) );
  vec3 c = mix( uTint, rain, 0.42 ); c = mix( c, vec3( 1.0 ), 0.25 + 0.3 * rim );
  // the window it shines with, and its small echo below
  vec3 n = normalize( vN ); float hi = smoothstep( 0.93, 0.965, dot( n, normalize( vec3( -0.48, 0.62, 0.62 ) ) ) ); float lo = smoothstep( 0.975, 0.99, dot( n, normalize( vec3( 0.5, -0.55, 0.67 ) ) ) );
  float a = 0.13 + 0.78 * rim + 0.85 * hi + 0.5 * lo;
  gl_FragColor = vec4( mix( c, vec3( 1.0 ), max( hi, lo ) ), min( 1.0, a ) * uFade );
  #include <colorspace_fragment>
}`;

let ball: THREE.SphereGeometry | null = null, card: THREE.PlaneGeometry | null = null;
const W = 384, H = 240;

/** The answer on a small card, as big as it fits. */
function paint(ctx: CanvasRenderingContext2D, text: string, color: string, font: string): void {
  ctx.clearRect(0, 0, W, H);
  const r = 62;
  ctx.fillStyle = 'rgba(74,59,92,0.16)'; ctx.beginPath(); ctx.roundRect(16, 26, W - 32, H - 40, r); ctx.fill();
  ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.roundRect(16, 14, W - 32, H - 40, r); ctx.fill();
  ctx.lineWidth = 13; ctx.strokeStyle = color; ctx.stroke();
  ctx.fillStyle = '#4A3B5C'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // one line, or two when the words are long
  const words = text.split(' '), lines = words.length > 1 && text.length > 9 ? split(words) : [text];
  let size = lines.length > 1 ? 82 : 132;
  for (; size > 34; size -= 4) { ctx.font = `800 ${size}px ${font}`; if (lines.every(l => ctx.measureText(l).width < W - 92)) break; }
  const step = size * 0.98, y = 14 + (H - 40) / 2 + size * 0.05 - ((lines.length - 1) * step) / 2;
  lines.forEach((l, i) => ctx.fillText(l, W / 2, y + i * step));
}
function split(words: string[]): string[] {
  let best: [number, string[]] = [1e9, [words.join(' ')]];
  for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(' '), b = words.slice(i).join(' '), m = Math.max(a.length, b.length); if (m < best[0]) best = [m, [a, b]]; }
  return best[1];
}

export class Bubble {
  readonly root = new THREE.Group();
  private mat: THREE.ShaderMaterial; private skin: THREE.Mesh; private card: THREE.Mesh; private cardMat: THREE.MeshBasicMaterial;
  private canvas = document.createElement('canvas'); private tex: THREE.CanvasTexture;
  /** 0 = whole … 1 = gone. */
  private pop = 0; private popping = false; text = '';

  constructor(readonly lane: number, private font: string) {
    ball ??= new THREE.SphereGeometry(1, 28, 20); card ??= new THREE.PlaneGeometry(1.5, (1.5 * H) / W);
    this.mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, uniforms: { uTime: FX.uTime, uSeed: { value: lane * 1.7 }, uTint: { value: new THREE.Color(LANE_COLORS[lane]!) }, uFade: { value: 1 } } });
    this.canvas.width = W; this.canvas.height = H;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4;
    this.cardMat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, fog: false });
    this.skin = new THREE.Mesh(ball, this.mat); this.skin.scale.setScalar(BUBBLE_R); this.skin.renderOrder = 6;
    this.card = new THREE.Mesh(card, this.cardMat); this.card.renderOrder = 5;
    this.root.add(this.card, this.skin);
  }

  set(text: string): void {
    this.text = text; this.pop = 0; this.popping = false;
    paint(this.canvas.getContext('2d')!, text, LANE_COLORS[this.lane]!, this.font); this.tex.needsUpdate = true;
  }
  burst(): void { this.popping = true; }
  /** A bubble nobody took drifts away. */
  get gone(): boolean { return this.pop >= 1; }

  update(dt: number, t: number, camera: THREE.Camera, near: number): void {
    if (this.popping) this.pop = Math.min(1, this.pop + dt * 5);
    const k = this.pop, s = BUBBLE_R * (1 + k * 0.55) * near;
    this.root.visible = k < 1 && near > 0.01;
    this.skin.scale.setScalar(s); this.card.scale.setScalar(near * (1 + k * 0.3));
    this.mat.uniforms.uFade!.value = 1 - k; this.cardMat.opacity = 1 - k * k;
    this.card.position.y = Math.sin(t * 1.9 + this.lane) * 0.04;
    // the card always looks at us (the ball it lives on is turning)
    this.root.updateWorldMatrix(true, false);
    this.card.quaternion.setFromRotationMatrix(_m.extractRotation(this.root.matrixWorld)).invert().multiply(camera.quaternion);
  }

  dispose(): void { this.mat.dispose(); this.cardMat.dispose(); this.tex.dispose(); this.root.parent?.remove(this.root); }
}
const _m = new THREE.Matrix4();
