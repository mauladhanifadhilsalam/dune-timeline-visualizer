import * as THREE from 'three';
import { Kit, batter, box, dome, fin, glow, lights, loft } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';

const plate = surface({ grain: 'hull', scale: 1.1, dust: 0.55, vertexColors: true, metalness: 0.4, roughness: 0.62 });
const lamp = glow('#ffc46e', 2.2);
const jet = glow('#9fd0ff', 1.8);

/** The crawler: a factory on tracks, nose along +X, about 60 long. */
function crawlerHull(paint: string): THREE.BufferGeometry {
  const kit = new Kit();
  const dark = '#37302a';
  const mid = new THREE.Color(paint).multiplyScalar(0.72);
  // Track units: a belt of cleats round road wheels, under a skirt.
  for (const x of [-16, 15]) {
    const belt: [number, number][] = [[-9, 1.4], [-7.6, 0], [7.6, 0], [9, 1.4], [9, 4.6], [7.4, 6.2], [-7.4, 6.2], [-9, 4.6]];
    kit.pair(fin(belt, 6.4, 0.3), dark, { at: [x, 0, 12], shade: [0.6, 1] });
    for (let i = 0; i < 12; i++) kit.pair(box(0.5, 0.5, 7), '#54493e', { at: [x - 8 + i * 1.46, 6.4, 12] });
    for (let i = 0; i < 12; i++) kit.pair(box(0.5, 0.4, 7), '#54493e', { at: [x - 8 + i * 1.46, 0.1, 12] });
    for (let i = 0; i < 4; i++) kit.pair(new THREE.CylinderGeometry(1.9, 1.9, 0.5, 14).rotateX(Math.PI / 2), '#5f5346', { at: [x - 6 + i * 4, 2.6, 15.5], smooth: true });
    kit.pair(batter(19, 8, 1.8, 17, 6), mid, { at: [x, 7.2, 12] });
  }
  // The hull, sloped at the bow, and the works on its back.
  kit.add(fin([[-27, 6], [22, 6], [28, 9], [24, 13.4], [-25, 13.4], [-28, 10]], 21, 0.5), paint, { shade: [0.62, 1.08] });
  kit.add(batter(33, 14, 6, 30, 11), paint, { at: [-7, 13.4, 0], shade: [0.8, 1.1] });
  for (let x = -24; x < 22; x += 4.6) kit.pair(box(0.7, 7, 0.8), mid, { at: [x, 9.8, 10.8] });
  kit.pair(new THREE.CylinderGeometry(2.4, 2.4, 20, 14).rotateZ(Math.PI / 2), mid, { at: [-8, 15.4, 8], smooth: true, shade: [0.6, 1.15] });
  for (const x of [-16, -8, 0]) kit.pair(new THREE.TorusGeometry(2.5, 0.25, 5, 16).rotateY(Math.PI / 2), dark, { at: [x, 15.4, 8], smooth: true });
  // Centrifuge domes, where the spice is spun out of the sand.
  for (const x of [-15, -5]) kit.add(dome(4.2, 18, 7), '#8f7c62', { at: [x, 19.4, 0], smooth: true, shade: [0.7, 1.15], scale: [1, 0.7, 1] });
  // The bridge.
  kit.add(fin([[-4.5, 0], [5.4, 0], [4, 5.4], [-4, 6]], 14, 0.3), mid, { at: [17, 13.4, 0], shade: [0.75, 1.15] });
  kit.add(box(1, 0.5, 15), dark, { at: [21.4, 19.2, 0] });
  // Stacks, vents, a mast, a crane.
  for (const [x, z, h] of [[-20, 5, 9], [-22.6, 5, 7.6], [-20, -5, 6]]) kit.add(new THREE.CylinderGeometry(1.2, 1.7, h, 12), dark, { at: [x, 18.4 + h / 2, z], smooth: true, shade: [0.8, 1.2] });
  kit.add(new THREE.CylinderGeometry(0.16, 0.26, 13, 6), dark, { at: [11, 24, -4] });
  kit.add(box(15, 0.7, 0.7), dark, { at: [2, 23.6, -5.6], turn: [0, 0.3, 0.16] });
  kit.add(box(0.9, 5, 0.9), dark, { at: [-4.4, 21, -7.6] });
  // The intake: a drum of blades slung out ahead between two arms.
  kit.pair(box(13, 1.6, 1.4), mid, { at: [27, 6.2, 9.4], turn: [0, 0, -0.32] });
  kit.add(new THREE.CylinderGeometry(2.5, 2.5, 21, 12).rotateX(Math.PI / 2), dark, { at: [32, 3.2, 0] });
  for (let i = 0; i < 22; i++) kit.add(box(0.5, 6.8, 0.7), '#6d5f50', { at: [32, 3.2, -9.8 + i * 0.93], turn: [0, 0, i * 0.7] });
  kit.add(fin([[-6, 0], [2, 0], [-1, 5.5], [-6, 7]], 19, 0.2), mid, { at: [29.6, 6, 0], shade: [0.7, 1.05] });
  return kit.build();
}

/** The carryall: a great lifting wing on four turbines, with the claws that take the crawler up. */
function carryallHull(): THREE.BufferGeometry {
  const kit = new Kit();
  const paint = '#7a6c5a';
  const dark = '#3a332c';
  kit.add(loft([
    { x: -19, w: 2.4, up: 1.6, down: 1.4, y: 0.6, square: 3 },
    { x: -8, w: 5, up: 3.2, down: 2.6, square: 3 },
    { x: 8, w: 5.2, up: 3.2, down: 2.8, square: 3 },
    { x: 17, w: 3.4, up: 1.9, down: 2.2, y: -0.4, square: 2.6 },
    { x: 21, w: 1.2, up: 0.6, down: 0.9, y: -0.9 },
  ], 20), paint, { smooth: true, shade: [0.6, 1.12] });
  kit.pair(fin([[9, 0], [-9, 0], [-7, 20], [-1, 22], [5, 20]], 1.5, 0.35).rotateX(Math.PI / 2), paint, { at: [0, 1, 3], turn: [-0.07, 0, 0] });
  kit.pair(fin([[3, 0], [-3, 0], [-6, 6], [-3.4, 6.4]], 0.6, 0.12), dark, { at: [-15, 1.6, 1.6], turn: [0.5, 0, 0] });
  for (const [x, z] of [[13, 12], [-13, 12]]) {
    kit.pair(new THREE.CylinderGeometry(3.3, 2.8, 4.8, 18, 1, true), dark, { at: [x, 0, z], smooth: true });
    kit.pair(new THREE.TorusGeometry(3.3, 0.35, 6, 20).rotateX(Math.PI / 2), paint, { at: [x, 2.4, z], smooth: true });
    kit.pair(box(6, 0.4, 0.7), dark, { at: [x, 1.6, z], turn: [0, 0.5, 0] });
    kit.pair(box(0.9, 0.9, 7), dark, { at: [x * 0.82, 0.4, 7.6], turn: [0, x > 0 ? 0.35 : -0.35, 0] });
  }
  for (const x of [-9, 0, 9]) {
    kit.pair(box(0.8, 7, 0.8), dark, { at: [x, -4.6, 4.8], turn: [-0.35, 0, 0] });
    kit.pair(box(0.7, 3.6, 0.7), dark, { at: [x, -9, 5], turn: [0.5, 0, 0] });
  }
  return kit.build();
}
let carryallGeo: THREE.BufferGeometry | null = null;

export interface HarvesterOptions {
  /** The carryall standing by overhead to lift it clear when a worm comes. */
  carryall?: boolean;
  /** Hull colour, for a crawler that is not the Harkonnens'. */
  paint?: string;
}

/**
 * A spice harvester (crawler) working a spice field, with the carryall that will lift it clear
 * when a worm comes. Local frame: the crawler circles the origin; the field is the flattened pad.
 */
export class Harvester {
  readonly group = new THREE.Group();
  private readonly crawler = new THREE.Group();
  private readonly carryall = new THREE.Group();
  private readonly stack = new THREE.Object3D();
  private readonly scoop = new THREE.Object3D();
  private readonly tmp = new THREE.Vector3();
  private dustDebt = 0;
  /** Radius of the crawler's circuit; the catalog's pad is sized to hold it. */
  static readonly ORBIT = 40;

  constructor({ carryall = true, paint }: HarvesterOptions = {}) {
    this.crawler.add(new THREE.Mesh(crawlerHull(paint ?? '#7f6b55'), plate));
    this.stack.position.set(-20, 28, 5);
    this.scoop.position.set(32, 1, 0);
    this.crawler.add(this.stack, this.scoop);
    // Its lights: the bridge's long window, working lamps along the flanks, one on the mast.
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.3, 11.5), glow('#ffd08a', 1.35));
    window.position.set(22, 17, 0);
    window.rotation.z = 0.26;
    const lamps: THREE.Vector3[] = [new THREE.Vector3(11, 30.8, -4)];
    for (let x = -22; x <= 22; x += 11) for (const z of [11.4, -11.4]) lamps.push(new THREE.Vector3(x, 12.4, z));
    for (const z of [-8, 8]) lamps.push(new THREE.Vector3(27, 12, z), new THREE.Vector3(24.5, 13.8, z * 0.5));
    this.crawler.add(window, lights(lamps, new THREE.SphereGeometry(0.5, 8, 6), lamp));
    this.group.add(this.crawler);
    if (!carryall) return;

    this.carryall.add(new THREE.Mesh((carryallGeo ??= carryallHull()), plate));
    const mouths = [[13, 12], [13, -12], [-13, 12], [-13, -12]].map(([x, z]) => new THREE.Vector3(x, -2.3, z));
    this.carryall.add(lights(mouths, new THREE.CircleGeometry(2.6, 14).rotateX(Math.PI / 2), jet));
    this.carryall.add(lights([new THREE.Vector3(-3, 2.4, 24.6), new THREE.Vector3(-3, 2.4, -24.6), new THREE.Vector3(19, 0, 0)], new THREE.SphereGeometry(0.45, 8, 6), lamp));
    this.group.add(this.carryall);
  }

  update(time: number, dt: number, dust: Particles, spice: Particles): void {
    const R = Harvester.ORBIT;
    const a = time * 0.06;
    this.crawler.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
    // Heading along the circle (velocity direction), nose = +X.
    this.crawler.rotation.y = -a - Math.PI / 2;
    this.carryall.position.set(this.crawler.position.x * 0.6, 62 + Math.sin(time * 0.6) * 2, this.crawler.position.z * 0.6);
    this.carryall.rotation.y = this.crawler.rotation.y * 0.5;
    if (!this.group.visible) return;

    this.dustDebt += dt * 24;
    let n = 0;
    while (this.dustDebt >= 1) {
      this.dustDebt -= 1;
      n++;
      // Exhaust plume from the stack, and a low cloud of sand where the scoop bites.
      this.stack.getWorldPosition(this.tmp);
      dust.emit(this.tmp.x, this.tmp.y, this.tmp.z, (Math.random() - 0.5) * 3, 6 + Math.random() * 4, (Math.random() - 0.5) * 3, 4, 12 + Math.random() * 8);
      this.scoop.getWorldPosition(this.tmp);
      dust.emit(
        this.tmp.x + (Math.random() - 0.5) * 16,
        this.tmp.y + 1,
        this.tmp.z + (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 5,
        1.5 + Math.random() * 3,
        (Math.random() - 0.5) * 5,
        3,
        16 + Math.random() * 10,
      );
      // Now and then a glint of melange in the churned sand.
      if (n % 3 === 0) {
        spice.emit(
          this.tmp.x + (Math.random() - 0.5) * 14,
          this.tmp.y + 1,
          this.tmp.z + (Math.random() - 0.5) * 14,
          (Math.random() - 0.5) * 3,
          2 + Math.random() * 3,
          (Math.random() - 0.5) * 3,
          2.2,
          2 + Math.random() * 2,
        );
      }
    }
  }
}
