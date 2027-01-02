import * as THREE from 'three';
import { duneHeight, levelled } from '../desert';

/**
 * The sand under a piece, in the piece's own frame: for whoever in it walks further than its level
 * ground goes. Known once the piece has been placed (`fit`).
 */
export class Ground {
  private readonly center = new THREE.Vector3();
  private readonly quat = new THREE.Quaternion();
  private readonly at = new THREE.Vector3();

  constructor(
    /** Radius of the pad the piece levels the sand with, if it does. */
    private readonly pad = 0,
  ) {}

  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    this.center.copy(center);
    this.quat.copy(quat);
  }

  /** How high it lies at (x, z). */
  height(x: number, z: number): number {
    this.at.set(x, 0, z).applyQuaternion(this.quat).add(this.center);
    const sand = duneHeight(this.at.x, this.at.z);
    return (this.pad ? levelled(sand, Math.hypot(x, z), this.pad, this.center.y) : sand) - this.center.y;
  }
}
