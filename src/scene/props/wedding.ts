import * as THREE from 'three';
import { Procession } from './procession';
import { LETO_LENGTH, RoyalCart } from './leto';

/**
 * The wedding procession of Leto II and Hwi Noree, in God Emperor of Dune: the Royal Cart at its
 * head and a file of Fish Speakers, his women soldiers, behind, on the Royal Road from his Citadel,
 * over the Idaho River's bridge, where it will be ambushed. Stands in the river's frame and walks its
 * road: up the ramp, across the deck and down the other side.
 */
export class WeddingProcession {
  readonly group = new THREE.Group();
  private readonly file: Procession;
  private readonly cart = new RoyalCart();

  constructor(
    /** The road: its route, and the height of its surface at a point on it (river frame). */
    private readonly road: { route: () => [number, number][]; heightAt: (x: number, z: number) => number },
  ) {
    this.file = new Procession({
      count: 18,
      spacing: 8,
      scale: 5.5,
      cloak: '#3f3a48',
      route: [
        [0, 0],
        [1, 0],
      ],
      duration: 50,
      leader: { object: this.cart.group, ahead: LETO_LENGTH / 2 + 8 },
      heightAt: road.heightAt,
    });
    this.group.add(this.file.group);
  }

  /** Once the river is placed: its road is the procession's route. */
  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    this.file.setRoute(this.road.route());
    this.file.fit(center, quat);
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.file.update(time);
    this.cart.update(time);
  }
}
