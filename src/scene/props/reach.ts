import * as THREE from 'three';

/**
 * How far a set of instances that move about reaches now. three works an instanced mesh's bounds out
 * once and keeps them, so ones that move are usually drawn whether or not they are in view. Told
 * each frame where they are, these are left out of the picture when they are behind the camera,
 * and out of the shadows when they cast none that show. With none of them about, nothing is drawn.
 */
export class Reach {
  readonly sphere = new THREE.Sphere();
  private readonly box = new THREE.Box3();

  constructor(private readonly meshes: readonly THREE.InstancedMesh[]) {
    for (const m of meshes) {
      m.boundingSphere = this.sphere;
      m.frustumCulled = true;
    }
  }

  /** Before going through them. */
  clear(): void {
    this.box.makeEmpty();
  }

  /** One of them is here, in the meshes' own frame. */
  add(at: THREE.Vector3): void {
    this.box.expandByPoint(at);
  }

  /** After going through them: none reaches further than `margin` from where it is. */
  settle(margin: number): void {
    this.box.getBoundingSphere(this.sphere);
    const any = !this.box.isEmpty();
    if (any) this.sphere.radius += margin;
    // (three takes empty bounds to be in view.)
    for (const m of this.meshes) m.visible = any;
  }
}
