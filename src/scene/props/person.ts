import * as THREE from 'three';
import { SHOULDER, SKIN, figureGeometry } from './figure';
import { Kit, batter, box } from './kit';
import { surface, type Lamps } from './surface';

export interface Look {
  cloak: THREE.ColorRepresentation;
  skin?: THREE.ColorRepresentation;
  /** Bareheaded, with hair of this colour, rather than hooded. */
  hair?: THREE.ColorRepresentation;
  /** Hair down to the shoulders. */
  long?: boolean;
  /** A mantle over the shoulders, of this colour. */
  mantle?: THREE.ColorRepresentation;
  /** A circlet of this metal. */
  crown?: THREE.ColorRepresentation;
  /** Sitting, on a seat `SEAT` high against a figure 1 tall; the seat must be solid under them. */
  seated?: boolean;
  /** Its right arm moves on its own (`arm`), from the shoulder. */
  reaches?: boolean;
}

/** How high somebody seated sits, against a figure 1 tall. */
export const SEAT = 0.42;

/**
 * One of the people of the books, rather than one of a crowd: dressed to be told from the others,
 * and lit by the lamps of the room they are in, which are far cheaper than lights for the whole
 * scene. Feet at their place, facing +Z, as `buildFigure`.
 */
export class Person {
  readonly group = new THREE.Group();
  readonly material: THREE.MeshStandardMaterial;
  /** The right arm, hanging; turned about X it is raised before them. */
  readonly arm: THREE.Group | null = null;
  /** The room's lamps, as they stand in this person's own frame. */
  private readonly near: THREE.Vector3[];
  private readonly back = new THREE.Quaternion();

  /** `lamps`: the room's own, in the frame the person is placed in. */
  constructor(
    look: Look,
    readonly tall: number,
    private readonly lamps?: Lamps,
  ) {
    const { cloak, skin = SKIN, hair, mantle, crown } = look;
    const parts = figureGeometry();
    const kit = new Kit();
    const cloth = { smooth: true, shade: [0.62, 1.06] as [number, number] };
    kit.add(parts.body, cloak, cloth).add(parts.left, cloak, cloth);
    if (!look.reaches) kit.add(parts.right, cloak, cloth);
    kit.add(parts.head, skin, { smooth: true });
    if (hair) {
      kit.add(new THREE.SphereGeometry(0.09, 14, 8, Math.PI * 0.2, Math.PI * 1.6, 0, Math.PI * 0.56), hair, { at: [0, 0.882, -0.006], smooth: true });
      if (look.long) kit.add(new THREE.CylinderGeometry(0.076, 0.105, 0.2, 12, 1), hair, { at: [0, 0.79, -0.05], smooth: true, scale: [1, 1, 0.7] });
    } else kit.add(parts.hood, cloak, { smooth: true });
    if (mantle) {
      const shoulders = [[0.2, 0.56], [0.212, 0.6], [0.2, 0.7], [0.15, 0.755], [0.075, 0.79]].map(([r, y]) => new THREE.Vector2(r, y));
      kit.add(new THREE.LatheGeometry(shoulders, 14), mantle, { smooth: true, shade: [0.8, 1.1] });
    }
    if (crown) {
      kit.add(new THREE.CylinderGeometry(0.09, 0.086, 0.028, 16, 1), crown, { at: [0, 0.928, -0.004] });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        kit.add(new THREE.ConeGeometry(0.014, 0.05, 4), crown, { at: [Math.sin(a) * 0.084, 0.965, Math.cos(a) * 0.084 - 0.004] });
      }
    }
    if (look.seated) {
      kit.add(box(0.27, 0.12, 0.32), cloak, { at: [0, SEAT + 0.05, 0.17], shade: [0.75, 1.05] });
      kit.add(batter(0.34, 0.17, SEAT + 0.09, 0.27, 0.12), cloak, { at: [0, 0, 0.32], shade: [0.6, 1] });
    }
    this.near = lamps?.at.map(() => new THREE.Vector3()) ?? [];
    this.material = surface({
      vertexColors: true,
      roughness: 0.88,
      ...(lamps && { lamps: { at: this.near, color: lamps.color, reach: lamps.reach / tall } }),
    });
    this.group.add(kit.mesh(this.material));
    if (look.reaches) {
      this.arm = new THREE.Group();
      this.arm.position.copy(SHOULDER);
      const sleeve = new Kit().add(parts.right, cloak, { at: [-SHOULDER.x, -SHOULDER.y, -SHOULDER.z], smooth: true });
      sleeve.add(new THREE.SphereGeometry(0.03, 8, 6), skin, { at: [-0.055, -0.37, 0], smooth: true });
      this.arm.add(sleeve.mesh(this.material));
      this.group.add(this.arm);
    }
    this.group.scale.setScalar(tall);
  }

  /** Stands them at a point, facing `yaw`, leaning forward by `lean` and to the side by `rock` (radians). */
  stand(x: number, y: number, z: number, yaw: number, lean = 0, rock = 0): void {
    this.group.position.set(x, y, z);
    this.group.rotation.set(lean, yaw, rock, 'YXZ');
    if (!this.lamps) return;
    this.back.copy(this.group.quaternion).invert();
    this.lamps.at.forEach((l, i) => this.near[i].copy(l).sub(this.group.position).applyQuaternion(this.back).divideScalar(this.tall));
  }
}
