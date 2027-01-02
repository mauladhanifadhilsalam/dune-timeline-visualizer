import * as THREE from 'three';
import { Kit, box, glow, loft } from './kit';
import { surface } from './surface';

/** How long each half of a leg is, and how high the hips stand on them. */
const LEG = 2.1;
const HIP = 4.15;
const FUR = '#d9a765';

/** What a tiger is doing. */
export interface Gait {
  /** Where it is in its stride (radians), and how far it reaches: 0 standing, 1 at a run. */
  stride: number;
  reach: number;
  /** 0 upright, 1 flat to the ground. */
  crouch: number;
  /** 0, or 1 stretched out in the air. */
  leap: number;
  /** 0, or 1 lying on its side. */
  fallen: number;
}

/** One leg, hung from the hip: thigh, shin and paw. */
class Leg {
  readonly group = new THREE.Group();
  readonly shin = new THREE.Group();

  constructor(fur: THREE.Material, stout: number) {
    const upper = new Kit().add(new THREE.CapsuleGeometry(0.62 * stout, LEG * 0.8, 5, 12), FUR, { at: [0, -LEG * 0.44, 0], scale: [1.12, 1, 0.72], smooth: true, shade: [0.85, 1] });
    const lower = new Kit()
      .add(new THREE.CylinderGeometry(0.42 * stout, 0.3, LEG, 12), FUR, { at: [0, -LEG * 0.5, 0], scale: [1, 1, 0.8], smooth: true, shade: [0.95, 0.9] })
      .add(new THREE.SphereGeometry(0.46, 12, 8), FUR, { at: [0.24, -LEG + 0.06, 0], scale: [1.35, 0.6, 1], smooth: true });
    this.shin.position.y = -LEG;
    this.shin.add(lower.mesh(fur));
    this.group.add(upper.mesh(fur), this.shin);
  }
}

/**
 * A Laza tiger: bred by House Corrino on Salusa Secundus and trained for one quarry. Modelled nose
 * along +X; its group faces +Z, as people do, with its feet on the ground at its middle.
 */
export class Tiger {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly jaw = new THREE.Group();
  private readonly tail: THREE.Group[] = [];
  /** Fore left, fore right, hind left, hind right. */
  private readonly legs: Leg[] = [];

  constructor() {
    const fur = surface({ grain: 'pelt', vertexColors: true, roughness: 0.85, flatShading: false });
    const plain = surface({ vertexColors: true, roughness: 0.7 });
    const trunk = new Kit().add(
      loft([
        { x: -5, w: 0.45, up: 0.5, down: 0.6, y: 0.55 },
        { x: -4.5, w: 1.02, up: 1, down: 1.2, y: 0.45 },
        { x: -3, w: 1.28, up: 1.15, down: 1.45, y: 0.4 },
        { x: -0.8, w: 1.16, up: 1, down: 1.15, y: 0.2 },
        { x: 1.4, w: 1.26, up: 1.12, down: 1.5, y: 0.35 },
        { x: 3, w: 1.22, up: 1.35, down: 1.7, y: 0.5 },
        { x: 4.2, w: 0.92, up: 1.05, down: 1.2, y: 0.9 },
        { x: 5.2, w: 0.7, up: 0.75, down: 0.8, y: 1.4 },
      ], 20),
      FUR,
      { smooth: true },
    );
    this.body.add(trunk.mesh(fur));

    // The head: a broad skull, a short muzzle, small round ears.
    const skull = new Kit();
    skull.add(new THREE.SphereGeometry(1, 20, 14), FUR, { scale: [1.12, 0.94, 0.98], smooth: true });
    skull.add(new THREE.SphereGeometry(0.62, 16, 10), '#ead2ab', { at: [1.05, -0.2, 0], scale: [1.1, 0.72, 0.98], smooth: true });
    for (const s of [-1, 1]) {
      skull.add(new THREE.SphereGeometry(0.34, 12, 8), FUR, { at: [-0.28, 0.86, s * 0.66], scale: [0.5, 1, 1], smooth: true });
      skull.add(new THREE.SphereGeometry(0.42, 12, 8), '#ead2ab', { at: [0.3, -0.36, s * 0.7], scale: [0.9, 0.9, 0.6], smooth: true });
    }
    const face = new Kit();
    face.add(new THREE.SphereGeometry(0.19, 10, 8), '#2a1512', { at: [1.68, -0.02, 0], scale: [0.8, 0.7, 1.3], smooth: true });
    for (const s of [-1, 1]) {
      face.add(new THREE.ConeGeometry(0.08, 0.42, 6), '#f3ead6', { at: [1.5, -0.62, s * 0.24], turn: [Math.PI, 0, 0] });
      face.add(box(0.36, 0.09, 0.3), '#1a0f0c', { at: [0.8, 0.44, s * 0.45], turn: [0, 0, -0.4] });
    }
    const jaw = new Kit().add(new THREE.SphereGeometry(0.5, 14, 8), '#e2c79c', { at: [0.62, -0.16, 0], scale: [1.25, 0.42, 0.88], smooth: true });
    jaw.add(new THREE.SphereGeometry(0.36, 10, 6), '#5a1c1a', { at: [0.62, -0.02, 0], scale: [1.3, 0.24, 0.8], smooth: true });
    this.jaw.position.set(0.4, -0.42, 0);
    this.jaw.add(jaw.mesh(plain));
    this.head.add(skull.mesh(fur), face.mesh(plain), this.jaw);
    const eye = new THREE.SphereGeometry(0.13, 10, 8);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(eye, glow('#ffd23a', 1.1));
      e.position.set(0.88, 0.27, s * 0.46);
      this.head.add(e);
    }
    this.head.position.set(5.7, 1.85, 0);
    this.body.add(this.head);

    // Fore legs from the shoulder, hind from the hip.
    for (const [x, z, stout] of [[2.7, 0.85, 1], [2.7, -0.85, 1], [-3.3, 0.85, 1.12], [-3.3, -0.85, 1.12]]) {
      const leg = new Leg(fur, stout);
      leg.group.position.set(x, 0, z);
      this.legs.push(leg);
      this.body.add(leg.group);
    }
    // The tail, in three lengths, each hung from the last.
    let from: THREE.Object3D = this.body;
    for (let i = 0; i < 3; i++) {
      const part = new THREE.Group();
      part.position.set(i ? -1.7 : -4.8, i ? 0 : 0.85, 0);
      const r = 0.3 - i * 0.05;
      part.add(new Kit().add(new THREE.CapsuleGeometry(r, 1.6, 4, 8).rotateZ(Math.PI / 2), i === 2 ? '#3a241a' : FUR, { at: [-0.85, 0, 0], smooth: true }).mesh(fur));
      from.add(part);
      this.tail.push(part);
      from = part;
    }
    const turned = new THREE.Group();
    turned.rotation.y = -Math.PI / 2;
    turned.add(this.body);
    this.group.add(turned);
  }

  /** Puts it at (x, y, z), its feet (or, in the air, where they would be) at `y`, facing `yaw`, its nose up by `pitch`. */
  put(x: number, y: number, z: number, yaw: number, pitch: number, g: Gait, time: number, open = 0): void {
    this.group.position.set(x, y, z);
    this.group.rotation.set(0, yaw, 0);
    const { stride, reach, crouch, leap, fallen } = g;
    const up = 1 - fallen;
    let lowest = 0;
    this.legs.forEach((leg, i) => {
      const fore = i < 2;
      // At a walk the four go one after another; at a run the fore pair and the hind pair go together.
      const phase = stride + (fore ? 0 : Math.PI * (0.5 + reach * 0.4)) + (i % 2 ? Math.PI * (1 - reach * 0.8) : 0);
      const swing = Math.sin(phase) * (0.32 + reach * 0.62) * Math.min(reach * 4, 1);
      const lift = Math.max(Math.cos(phase), 0) * (0.5 + reach * 0.7) * Math.min(reach * 4, 1);
      const [bend, fold] = fore ? [0.75, -1.5] : [0.95, -1.75];
      const hip = (swing + crouch * bend) * up * (1 - leap) + leap * (fore ? 1.25 : -1.15) + fallen * (fore ? 0.35 : 0.2);
      const knee = (-lift + crouch * fold - (fore ? 0.12 : 0.3)) * up * (1 - leap) + leap * (fore ? -0.35 : -0.3) - fallen * 0.5;
      leg.group.rotation.z = hip + (fore ? 0 : 0.2) * up;
      leg.shin.rotation.z = knee;
      // The leg standing straightest is the one that bears it.
      lowest = Math.max(lowest, LEG * Math.cos(leg.group.rotation.z) + LEG * Math.cos(leg.group.rotation.z + knee));
    });
    const stand = THREE.MathUtils.lerp(Math.max(lowest + 0.12, 1.75), HIP, leap);
    this.body.position.y = THREE.MathUtils.lerp(stand, 1.15, fallen);
    this.body.rotation.set(fallen * 1.45, 0, pitch + Math.sin(stride * 2) * 0.035 * reach);
    // It carries its head low when it stalks, and its eyes do not leave them.
    this.head.rotation.set(0, 0, -crouch * 0.12 - pitch * 0.6 - fallen * 0.35 + Math.sin(stride) * 0.04 * reach);
    this.head.position.y = 1.85 - crouch * 0.75 - fallen * 0.7;
    this.jaw.rotation.z = -open * 0.75;
    this.tail.forEach((part, i) => {
      const lash = Math.sin(time * 2.2 - i * 0.9) * (0.2 + crouch * 0.22) * up;
      part.rotation.set(0, lash, (i ? -0.28 : 0.5) * (1 - leap) * up + (i ? 0.06 : 0) - (i ? 0 : fallen * 0.1));
    });
  }
}
