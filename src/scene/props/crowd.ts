import * as THREE from 'three';
import { SKIN, figureGeometry } from './figure';
import { dressed, type Look } from './person';
import { Reach } from './reach';
import { surface } from './surface';

/** A knife or a sword: a tapered blade along +Y from the hand, one long. */
const BLADE = new THREE.ConeGeometry(0.1, 1, 4, 1).scale(1, 1, 0.35).translate(0, 0.5, 0);
/** The right hand, in the figure's frame. */
const HAND = new THREE.Vector3(-0.2, 0.5, 0.1);

export interface CrowdOptions {
  cloak: THREE.ColorRepresentation;
  /** All dressed as this one person is, rather than robed and hooded in `cloak`. */
  look?: Look;
  /** Each in one of these instead, taken in turn. */
  cloaks?: readonly THREE.ColorRepresentation[];
  skin?: THREE.ColorRepresentation;
  /** What each carries: how long it is, against a figure 1 tall, and its colour. */
  blade?: { long: number; color: THREE.ColorRepresentation };
}

/** Many people drawn as one, each posed on its own every frame. */
export class Crowd {
  readonly group = new THREE.Group();
  /** Their cloaks: something that lights the whole crowd can light these. */
  readonly cloth: THREE.MeshStandardMaterial;
  private readonly parts: THREE.InstancedMesh[];
  private readonly blades: THREE.InstancedMesh | null = null;
  private readonly reach: Reach;
  private tallest = 0;
  private readonly body = new THREE.Object3D();
  private readonly arm = new THREE.Matrix4();
  private readonly long = new THREE.Matrix4();

  constructor(
    readonly count: number,
    { cloak, cloaks, skin = SKIN, blade, look }: CrowdOptions,
  ) {
    const geo = figureGeometry();
    this.cloth = look ? surface({ vertexColors: true, roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: cloaks ? '#ffffff' : cloak, roughness: 0.95 });
    const face = new THREE.MeshStandardMaterial({ color: skin, roughness: 0.8 });
    this.parts = look ? [new THREE.InstancedMesh(dressed(look), this.cloth, count)] : [new THREE.InstancedMesh(geo.robe, this.cloth, count), new THREE.InstancedMesh(geo.head, face, count), new THREE.InstancedMesh(geo.hood, this.cloth, count)];
    if (cloaks && !look) {
      const c = new THREE.Color();
      for (let i = 0; i < count; i++) for (const cloth of [this.parts[0], this.parts[2]]) cloth.setColorAt(i, c.set(cloaks[i % cloaks.length]));
    }
    if (blade) {
      this.blades = new THREE.InstancedMesh(BLADE, new THREE.MeshStandardMaterial({ color: blade.color, emissive: blade.color, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.4 }), count);
      this.long.makeScale(blade.long, blade.long, blade.long);
    }
    const all = [...this.parts, ...(this.blades ? [this.blades] : [])];
    this.group.add(...all);
    this.reach = new Reach(all);
    this.reach.clear();
    for (let i = 0; i < count; i++) this.hide(i);
  }

  /**
   * Stands the `i`th at a point, feet on it, facing `yaw`: leaning forward by `lean` and to the side
   * by `rock` (radians), its blade raised (`swing` 0) or brought down before it (half a turn's half).
   */
  put(i: number, x: number, y: number, z: number, yaw: number, scale: number, lean = 0, rock = 0, swing = 0.9): void {
    this.body.position.set(x, y, z);
    if (scale > 0) {
      this.reach.add(this.body.position);
      this.tallest = Math.max(this.tallest, scale);
    }
    this.body.rotation.set(lean, yaw, rock, 'YXZ');
    this.body.scale.setScalar(scale);
    this.body.updateMatrix();
    for (const p of this.parts) p.setMatrixAt(i, this.body.matrix);
    if (this.blades) this.blades.setMatrixAt(i, this.arm.makeRotationX(swing).setPosition(HAND).multiply(this.long).premultiply(this.body.matrix));
  }

  hide(i: number): void {
    this.put(i, 0, -50, 0, 0, 0);
  }

  /** After posing them all, every one of them, once a frame. */
  commit(): void {
    for (const p of this.parts) p.instanceMatrix.needsUpdate = true;
    if (this.blades) this.blades.instanceMatrix.needsUpdate = true;
    this.reach.settle(this.tallest * 1.6);
    this.reach.clear();
  }
}

/** A way across the ground, corner to corner, measured by the distance along it. */
export class Trail {
  readonly length: number;
  private readonly along: number[] = [0];

  constructor(private readonly points: readonly THREE.Vector2[]) {
    for (let i = 1; i < points.length; i++) this.along.push(this.along[i - 1] + points[i].distanceTo(points[i - 1]));
    this.length = this.along[points.length - 1];
  }

  /** Where one is `d` along it, and which way it goes there (a figure's `yaw`). */
  at(d: number, out: { x: number; z: number; yaw: number }): void {
    const P = this.points;
    if (P.length < 2) {
      out.x = P[0].x;
      out.z = P[0].y;
      return;
    }
    let i = 1;
    while (i < P.length - 1 && this.along[i] < d) i++;
    const a = P[i - 1];
    const b = P[i];
    const k = THREE.MathUtils.clamp((d - this.along[i - 1]) / Math.max(this.along[i] - this.along[i - 1], 1e-6), 0, 1);
    out.x = a.x + (b.x - a.x) * k;
    out.z = a.y + (b.y - a.y) * k;
    out.yaw = Math.atan2(b.x - a.x, b.y - a.y);
  }
}
