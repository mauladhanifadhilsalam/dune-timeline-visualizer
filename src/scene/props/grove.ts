import * as THREE from 'three';
import { sceneTree } from '../forest';
import { surface } from './surface';

/** How high the middle of a crown stands in the trees `sceneTree` makes: leaves draw in towards it as they go. */
const CROWN = 14;

/** Trees of one kind that a scene plants for itself, each of which can turn and lose its leaves. */
export class Grove {
  readonly group = new THREE.Group();
  private readonly leaves: THREE.InstancedMesh;
  private readonly wood: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();

  constructor(
    kind: 'pine' | 'broad' | 'slender',
    form: number,
    readonly count: number,
    tier: 0 | 1 | 2 = 1,
  ) {
    const geo = sceneTree(kind, form, tier);
    const mat = surface({ grain: 'plain', vertexColors: true, roughness: 0.92 });
    this.leaves = new THREE.InstancedMesh(geo.leaves, mat, count);
    this.wood = new THREE.InstancedMesh(geo.wood, mat, count);
    this.group.add(this.leaves, this.wood);
  }

  /** Stands the `i`th with its foot at a point, `size` against one of Leto's; `dry` 0 in leaf, 1 bare. */
  put(i: number, x: number, y: number, z: number, yaw: number, size: number, dry = 0, lean = 0): void {
    const { o, c } = this;
    o.rotation.set(lean, yaw, lean * 0.6);
    o.position.set(x, y, z);
    o.scale.setScalar(size);
    o.updateMatrix();
    this.wood.setMatrixAt(i, o.matrix);
    // Turning first, and only then thinning out.
    const left = 1 - THREE.MathUtils.smoothstep(dry, 0.45, 1);
    o.position.y = y + CROWN * size * (1 - left) * 0.9;
    o.scale.set(size * (0.4 + 0.6 * left), size * left, size * (0.4 + 0.6 * left));
    if (left <= 0) o.scale.setScalar(0);
    o.updateMatrix();
    this.leaves.setMatrixAt(i, o.matrix);
    const turned = THREE.MathUtils.smoothstep(dry, 0, 0.5);
    this.leaves.setColorAt(i, c.setRGB(1 + 0.75 * turned, 1 - 0.1 * turned, 1 - 0.25 * turned));
  }

  /** After planting or changing any of them. */
  commit(): void {
    for (const m of [this.leaves, this.wood]) {
      m.instanceMatrix.needsUpdate = true;
      m.computeBoundingSphere();
    }
    this.leaves.instanceColor!.needsUpdate = true;
  }
}
