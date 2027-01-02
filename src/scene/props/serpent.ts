import * as THREE from 'three';
import { Reach } from './reach';
import { WormHead, wormBodyAssets, wormGirth, wormHide, wormRoll } from './sandworm';

/**
 * A sandworm that lies wherever a scene lays it, head first along a line of points, rather than
 * swimming a loop of its own as `Sandworm` does.
 */
export class Serpent {
  readonly group = new THREE.Group();
  /** The middle of its body from the head back, one more than it has rings: move these, then `lay`. */
  readonly spine: THREE.Vector3[];
  private readonly body: THREE.InstancedMesh;
  private readonly head = new WormHead();
  private readonly reach: Reach;
  private readonly o = new THREE.Object3D();
  private readonly ahead = new THREE.Vector3();

  /** `girth`: the radius of its head. */
  constructor(
    private readonly rings: number,
    readonly girth: number,
  ) {
    const { segment, material } = wormBodyAssets();
    this.body = new THREE.InstancedMesh(segment, material, rings);
    const c = new THREE.Color();
    for (let i = 0; i < rings; i++) this.body.setColorAt(i, wormHide(c, i, rings));
    this.spine = Array.from({ length: rings + 1 }, () => new THREE.Vector3());
    this.group.add(this.body, this.head.group);
    this.reach = new Reach([this.body]);
  }

  /** Draws it along its spine, the mouth `gape` open (1 thrown wide, 0 at rest, and below that drawn shut) and pointing on from the first two points, or along `facing`. */
  lay(gape: number, facing?: THREE.Vector3): void {
    const { o, ahead, spine, girth } = this;
    this.reach.clear();
    for (let i = 0; i < this.rings; i++) {
      const [a, b] = [spine[i], spine[i + 1]];
      const r = girth * wormGirth(i / this.rings);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      if (a.distanceToSquared(b) > 1e-6) o.lookAt(a);
      o.rotateZ(wormRoll(i));
      o.scale.set(r, r, a.distanceTo(b) * 1.14);
      o.updateMatrix();
      this.body.setMatrixAt(i, o.matrix);
      this.reach.add(o.position);
    }
    this.body.instanceMatrix.needsUpdate = true;
    this.reach.settle(girth * 1.5);
    if (facing) ahead.copy(facing).normalize();
    else ahead.copy(spine[0]).sub(spine[1]).normalize();
    o.position.copy(spine[0]).addScaledVector(ahead, girth * 0.3);
    o.lookAt(o.position.x + ahead.x, o.position.y + ahead.y, o.position.z + ahead.z);
    this.head.group.position.copy(o.position);
    this.head.group.quaternion.copy(o.quaternion);
    this.head.group.scale.setScalar(girth);
    this.head.gape(gape);
  }
}
