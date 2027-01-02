import * as THREE from 'three';
import { haloTexture } from '../halo';
import { Kit, batter, box, dome } from './kit';
import { surface } from './surface';

const stone = surface({ grain: 'masonry', scale: 1.1, dust: 0.3, vertexColors: true, roughness: 0.9 });
/** The temple's lamps, seen through its open door. */
const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb36a').multiplyScalar(1.3) });

/** The middle of the top step, before the door. */
export const TOP_STEP = new THREE.Vector3(0, 7.5, -24);

let built: THREE.BufferGeometry | null = null;

/** The building, as one painted geometry: two scenes stand before it, years apart. */
function templeGeometry(): THREE.BufferGeometry {
  const pale = '#c9b28f';
  const dark = '#98805f';
  const gilt = '#c79a4e';
  const kit = new Kit();
  // Three broad steps up to a colonnade, a heavy entablature, a dark doorway and a dome behind.
  for (let k = 0; k < 3; k++) {
    kit.add(box(118 - k * 10, 2.5, 30 - k * 6), pale, { at: [0, 1.25 + k * 2.5, -25 - k * 3], shade: [0.65, 1.04] });
    kit.add(box(118.8 - k * 10, 0.5, 30.8 - k * 6), dark, { at: [0, 2.4 + k * 2.5, -25 - k * 3] });
  }
  // A wider bay in the middle, so the columns frame the door instead of standing in it.
  for (const x of [-45, -33, -21, -11, 11, 21, 33, 45]) {
    const shaft = new THREE.CylinderGeometry(1.8, 2.3, 22, 14);
    kit.add(shaft, pale, { at: [x, TOP_STEP.y + 13, -34], shade: [0.72, 1.06] });
    kit.add(batter(5.6, 5.6, 2, 4.8, 4.8), dark, { at: [x, TOP_STEP.y, -34] });
    kit.add(new THREE.CylinderGeometry(3, 1.8, 2.6, 14), pale, { at: [x, TOP_STEP.y + 25, -34], smooth: true, shade: [0.8, 1.1] });
    kit.add(box(5.8, 0.9, 5.8), dark, { at: [x, TOP_STEP.y + 26.4, -34] });
  }
  kit.add(box(104, 3.4, 12), pale, { at: [0, TOP_STEP.y + 28.4, -34], shade: [0.7, 1.05] });
  kit.add(box(107, 1.2, 14), dark, { at: [0, TOP_STEP.y + 30.6, -34] });
  kit.add(box(102, 2.4, 11), pale, { at: [0, TOP_STEP.y + 32.2, -34], shade: [0.85, 1.08] });
  for (let i = 0; i < 25; i++) kit.add(box(1.6, 2, 0.6), dark, { at: [-48 + i * 4, TOP_STEP.y + 28.6, -27.8] });
  kit.add(box(96, 32, 3), dark, { at: [0, TOP_STEP.y + 16, -41], shade: [0.5, 0.8] });
  // Pylons at either end, and the door's frame.
  for (const s of [-1, 1]) {
    kit.add(batter(15, 20, 48, 11.5, 15), pale, { at: [s * 57, 0, -36], shade: [0.5, 1.05] });
    kit.add(box(13, 1.6, 16.6), dark, { at: [s * 57, 48.6, -36] });
    kit.add(dome(5, 18, 8), gilt, { at: [s * 57, 49.4, -36], smooth: true, shade: [0.7, 1.15] });
    kit.add(batter(4, 3, 24, 3.2, 2.4), pale, { at: [s * 10, TOP_STEP.y, -39], shade: [0.6, 1.1] });
  }
  kit.add(box(26, 3, 3), pale, { at: [0, TOP_STEP.y + 22, -39], shade: [0.7, 1.1] });
  // The dome on its drum, ribbed and gilded: a god's house, raised by the priests of a living man.
  kit.add(new THREE.CylinderGeometry(27, 28.5, 12, 36), pale, { at: [0, TOP_STEP.y + 34, -62], smooth: true, shade: [0.6, 1] });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    kit.add(batter(2, 1.6, 10, 1.6, 1.2), dark, { at: [Math.cos(a) * 28, TOP_STEP.y + 29, -62 + Math.sin(a) * 28], turn: [0, -a + Math.PI / 2, 0] });
  }
  kit.add(dome(26.4, 40, 14), gilt, { at: [0, TOP_STEP.y + 40, -62], smooth: true, shade: [0.62, 1.12] });
  for (let i = 0; i < 14; i++) kit.add(new THREE.TorusGeometry(26.6, 0.6, 5, 16, Math.PI / 2), pale, { at: [0, TOP_STEP.y + 40, -62], turn: [0, (i / 14) * Math.PI * 2, 0], smooth: true });
  kit.add(new THREE.CylinderGeometry(2.6, 3.4, 6, 12), pale, { at: [0, TOP_STEP.y + 68, -62], smooth: true });
  kit.add(new THREE.ConeGeometry(1.4, 13, 8), gilt, { at: [0, TOP_STEP.y + 77, -62], smooth: true });
  for (const x of [-14, 14]) kit.add(new THREE.CylinderGeometry(1.8, 0.8, 4.5, 12), dark, { at: [x, TOP_STEP.y + 2.25, TOP_STEP.z + 1] });
  return kit.build();
}

/**
 * Alia's temple in Arrakeen, at the head of its plaza: broad steps, a colonnade, an open door lit
 * within, a gilded dome. Stands to the back (-Z) of its frame and faces out over the plaza (+Z).
 */
export class Temple {
  readonly group = new THREE.Group();
  private readonly flames: THREE.Sprite[] = [];

  constructor() {
    this.group.add(new THREE.Mesh((built ??= templeGeometry()), stone));
    // The open door, lit within: whoever speaks stands against it, so the eye finds them even with the sun behind.
    const door = new THREE.Mesh(new THREE.BoxGeometry(16, 20, 1), lit);
    door.position.set(0, TOP_STEP.y + 10, -39.2);
    this.group.add(door);
    // A brazier either side of them on the top step.
    const flameMat = new THREE.SpriteMaterial({
      map: haloTexture(),
      color: new THREE.Color('#ff9a3c').multiplyScalar(1.6),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const x of [-14, 14]) {
      const flame = new THREE.Sprite(flameMat);
      flame.position.set(x, TOP_STEP.y + 6, TOP_STEP.z + 1);
      flame.scale.setScalar(7);
      this.flames.push(flame);
      this.group.add(flame);
    }
  }

  update(time: number): void {
    this.flames.forEach((f, i) => f.scale.setScalar(6.5 + Math.sin(time * 9 + i * 2) * 0.6 + Math.sin(time * 23 + i) * 0.4));
  }
}
