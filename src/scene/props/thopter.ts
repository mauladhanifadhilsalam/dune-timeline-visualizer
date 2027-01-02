import * as THREE from 'three';
import { Kit, box, fin, glow, loft } from './kit';
import { surface } from './surface';

const skin = surface({ grain: 'hull', scale: 0.32, dust: 0.15, vertexColors: true, metalness: 0.5, roughness: 0.45 });
const canopy = surface({ color: '#1a2230', metalness: 0.2, roughness: 0.12 });
const wingMat = surface({ vertexColors: true, metalness: 0.25, roughness: 0.5, side: THREE.DoubleSide });
const beacon = glow('#ff5a4a', 2);

let geo: { body: THREE.BufferGeometry; glass: THREE.BufferGeometry; wing: THREE.BufferGeometry; beacon: THREE.BufferGeometry } | null = null;

/** The craft itself: a glazed head, a deep chest where the wings are driven from, a slim tail. */
function craft(): NonNullable<typeof geo> {
  if (geo) return geo;
  const kit = new Kit();
  const paint = '#8a7d6a';
  const dark = '#40392f';
  kit.add(loft([
    { x: -7.4, w: 0.12, up: 0.14, down: 0.12, y: 0.55 },
    { x: -5, w: 0.3, up: 0.34, down: 0.3, y: 0.42 },
    { x: -2.6, w: 0.72, up: 0.75, down: 0.62, y: 0.2 },
    { x: -0.6, w: 1.12, up: 1.05, down: 0.95, y: 0.05, square: 2.4 },
    { x: 1.4, w: 1.12, up: 0.95, down: 1, square: 2.4 },
    { x: 2.6, w: 0.92, up: 0.62, down: 0.9, y: -0.1 },
    { x: 3.9, w: 0.42, up: 0.2, down: 0.5, y: -0.3 },
  ], 16), paint, { smooth: true, shade: [0.55, 1.15] });
  // Shoulders over the wing roots, intakes under them, and skids.
  for (const x of [1.1, -1]) kit.pair(new THREE.SphereGeometry(0.52, 10, 8), dark, { at: [x, 0.72, 0.62], smooth: true, scale: [1.3, 0.9, 1] });
  kit.pair(new THREE.CylinderGeometry(0.3, 0.38, 1.9, 10).rotateZ(Math.PI / 2), dark, { at: [0.3, -0.3, 1.12], smooth: true });
  kit.pair(box(3.4, 0.1, 0.12), dark, { at: [0.2, -1.65, 0.85] });
  for (const x of [1.2, -0.9]) kit.pair(box(0.1, 0.8, 0.1), dark, { at: [x, -1.25, 0.8], turn: [0.12, 0, 0] });
  // Tail: a spread fan of three vanes.
  kit.add(fin([[0, 0], [-1.6, 1.5], [-2.2, 1.4], [-1.3, -0.1]], 0.1, 0.02), paint, { at: [-5.7, 0.5, 0] });
  kit.pair(fin([[0.4, 0], [-1.6, 1.9], [-2.3, 1.8], [-1.5, 0]], 0.08, 0.02).rotateX(Math.PI / 2), paint, { at: [-5.4, 0.45, 0.1], turn: [-0.15, 0, 0] });
  const glass = loft([
    { x: 1.2, w: 0.72, up: 0.72, down: 0.3, y: 0.62 },
    { x: 2.3, w: 0.82, up: 0.55, down: 0.4, y: 0.42 },
    { x: 3.3, w: 0.62, up: 0.32, down: 0.4, y: 0.08 },
    { x: 3.95, w: 0.28, up: 0.1, down: 0.2, y: -0.18 },
  ], 16);
  // A wing: a long blade on a spar, broad near the root, ribbed, dark at the edge that beats the air.
  const wing = new Kit();
  wing.add(fin([[0.35, 0], [0.75, 1.6], [0.62, 5.2], [0.1, 7.6], [-0.35, 7.5], [-0.95, 4.4], [-0.85, 1.4], [-0.3, 0]], 0.05).rotateX(Math.PI / 2), '#b3a283');
  wing.add(new THREE.CylinderGeometry(0.05, 0.13, 7.4, 6).rotateX(Math.PI / 2), dark, { at: [0.32, 0.04, 3.7], turn: [0, -0.02, 0] });
  for (let z = 1.3; z < 7; z += 0.95) wing.add(box(1.5 - z * 0.12, 0.05, 0.06), dark, { at: [-0.1, 0.04, z], turn: [0, 0.18, 0] });
  geo = { body: kit.build(), glass, wing: wing.build(), beacon: new THREE.SphereGeometry(0.2, 6, 4) };
  return geo;
}

/**
 * An ornithopter, as the books have it: a craft that flies by beating its wings. Nose along +X.
 */
export class Thopter {
  readonly group = new THREE.Group();
  private readonly wings: THREE.Group[] = [];
  private readonly phase = Math.random() * 10;

  constructor() {
    const { body, glass, wing, beacon: lamp } = craft();
    // Yaw first, then roll about the craft's own nose axis when banking.
    this.group.rotation.order = 'YXZ';
    const light = new THREE.Mesh(lamp, beacon);
    light.position.set(-7.5, 0.6, 0);
    this.group.add(new THREE.Mesh(body, skin), new THREE.Mesh(glass, canopy), light);
    // Two pairs of wings, hinged on the spine, one pair either side.
    for (const x of [1.1, -1.0]) {
      for (const s of [1, -1]) {
        const pivot = new THREE.Group();
        pivot.position.set(x, 0.9, 0);
        const w = new THREE.Mesh(wing, wingMat);
        w.scale.z = s;
        // The pairs swept a little apart, fore and aft.
        w.rotation.y = s * (x > 0 ? -0.16 : 0.2);
        pivot.add(w);
        pivot.userData.side = s;
        this.wings.push(pivot);
        this.group.add(pivot);
      }
    }
  }

  update(time: number): void {
    this.wings.forEach((w, i) => {
      const s = w.userData.side as number;
      // The after pair beats against the forward one, as a dragonfly's do.
      w.rotation.x = -s * (0.12 + 0.52 * Math.sin(time * 9 + this.phase + (i < 2 ? 0 : 2.2)));
    });
  }
}
