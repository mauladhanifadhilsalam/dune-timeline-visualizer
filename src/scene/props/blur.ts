import * as THREE from 'three';
import { dressed, type Look } from './person';

/** Where somebody is, and which way they face. */
export interface Stance {
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
}

/**
 * Somebody moving faster than the eye can follow: not a body but the images it leaves, one behind
 * another along the way it has just come, each fainter than the last.
 */
export class Blur {
  readonly mesh: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();
  private readonly s: Stance = { x: 0, y: 0, z: 0, yaw: 0, lean: 0 };
  private readonly last = new THREE.Vector2();
  private readonly at = new THREE.Vector2();

  constructor(
    look: Look,
    private readonly tall: number,
    private readonly images: number,
    tint: THREE.ColorRepresentation = '#7d93b8',
  ) {
    const mat = new THREE.MeshBasicMaterial({ color: tint, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const geo = dressed(look);
    geo.deleteAttribute('color');
    this.mesh = new THREE.InstancedMesh(geo, mat, images);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    for (let i = 0; i < images; i++) this.mesh.setColorAt(i, this.c.setScalar(0));
  }

  /** `at` gives where they are at a moment: shown as at `t` and at each `gap` seconds before it, `strength` bright (0: not at all). */
  show(t: number, gap: number, strength: number, at: (t: number, out: Stance) => void): void {
    this.mesh.visible = strength > 0.01;
    if (!this.mesh.visible) return;
    const { o, s, c } = this;
    for (let i = 0; i < this.images; i++) {
      at(t - i * gap, s);
      // Where they slow down the images fall on one another: each is the fainter for it.
      const apart = i ? Math.min(this.last.distanceTo(this.at.set(s.x, s.z)) / (this.tall * 0.14), 1) : 1;
      this.last.set(s.x, s.z);
      o.position.set(s.x, s.y, s.z);
      o.rotation.set(s.lean, s.yaw, 0, 'YXZ');
      o.scale.setScalar(this.tall);
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      this.mesh.setColorAt(i, c.setScalar(strength * (1 - i / this.images) ** 1.6 * apart * (i ? 0.42 : 0.7)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}
