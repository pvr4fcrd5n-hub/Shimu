/**
 * Instanced flat quads with one soft texture: contact shadows, light pools and halos, footprint
 * tiles. One draw call per set; refilled every frame without allocating.
 */
import * as THREE from 'three';

/** How a quad lies: on the floor, on wall 0 (facing +z), on wall 1 (facing +x), or facing the camera. */
export const Lay = { Floor: 0, Wall0: 1, Wall1: 2, Camera: 3 } as const;
export type Lay = (typeof Lay)[keyof typeof Lay];

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

export class Decals {
  readonly mesh: THREE.InstancedMesh;
  readonly mat: THREE.MeshBasicMaterial;
  private n = 0;
  /** Camera orientation for `Lay.Camera` quads (yaw, pitch). */
  camYaw = 0; camPitch = 0.6;

  constructor(tex: THREE.Texture, private cap: number, o: { additive?: boolean; opacity?: number; renderOrder?: number; depthTest?: boolean } = {}) {
    this.mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, depthTest: o.depthTest ?? true, opacity: o.opacity ?? 1,
      blending: o.additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: false, toneMapped: false,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = false;
    this.mesh.renderOrder = o.renderOrder ?? 2;
  }

  begin(): void { this.n = 0; }

  /** A quad centred at (x, y, z), `w` × `h`, turned `yaw` within its plane (floor quads only). */
  push(x: number, y: number, z: number, w: number, h: number, lay: Lay, color: THREE.Color, yaw = 0): void {
    if (this.n >= this.cap) return;
    if (lay === Lay.Floor) _e.set(-Math.PI / 2, yaw, 0, 'YXZ');
    else if (lay === Lay.Wall0) _e.set(0, 0, 0);
    else if (lay === Lay.Wall1) _e.set(0, Math.PI / 2, 0);
    else _e.set(-this.camPitch, this.camYaw, 0, 'YXZ');
    _q.setFromEuler(_e);
    _m.compose(_p.set(x, y, z), _q, _s.set(w, h, 1));
    this.mesh.setMatrixAt(this.n, _m);
    this.mesh.setColorAt(this.n, color);
    this.n++;
  }

  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  dispose(): void { this.mesh.geometry.dispose(); this.mat.dispose(); this.mesh.dispose(); }
}
