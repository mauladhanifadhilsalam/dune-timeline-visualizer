import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { createBanner } from './banner';
import { SKIN, figureGeometry } from './figure';
import { Kit, batter, box, glow } from './kit';
import { surface, type Lamps } from './surface';

/** The hall stands this far over the sand, on the rock-built foot of the Keep. */
export const COURT_RAISE = 14;
export const FLOOR = 2;
/** The hall's length along the path, its depth, and its height. */
export const W = 94;
export const D = 46;
const H = 38;
export const BACK = -D / 2;
/** Steps up to the throne: how far each reaches from its foot, and what each adds. */
const STEPS = [14.4, 12.4, 10.4, 8.4, 6.4];
const RISE = 1.35;
/** The throne: at the far left, turned to the length of the hall and a little to the viewer. */
export const THRONE = { x: -29, z: -8.2, y: FLOOR + STEPS.length * RISE, yaw: 0.92 };
/** Those who have a place at court are about this tall in it. */
export const PEOPLE = 7.6;
/** High in the back wall, where somebody can see and not be seen. */
export const SPYHOLE = { x: 1, y: FLOOR + 24 };

const BRAZIERS = [[3, -14.5], [-41, 9]] as const;

/** How high the steps are, at a distance from the throne. */
export const stair = (d: number) => FLOOR + STEPS.filter((r) => d < r).length * RISE;

/** The same, for whoever is walking up them: from one step to the next, rather than at once on it. */
export const climb = (d: number) => FLOOR + STEPS.reduce((up, r) => up + RISE * THREE.MathUtils.smoothstep(r - d, -0.7, 0.7), 0);

/** What makes one day in the hall unlike another. */
export interface HallLight {
  /** What is seen of the sky in the slits, and how bright. */
  sky: THREE.ColorRepresentation;
  bright: number;
  /** Somebody is behind the spyhole, with a light. */
  listened: boolean;
  /** Lamps of its own, besides the braziers. */
  lamps: { at: THREE.Vector3; color: THREE.Color }[];
}

/**
 * The great hall of the Keep at Arrakeen: a cut-away, near side and roof off, all of it too big for
 * the people in it. A severe place of bare stone, with one colour in it, the green of the throne.
 * Local frame as other pieces: X along the path, -Z away from it.
 */
export class KeepHall {
  readonly group = new THREE.Group();
  /** Everything in the hall, in the hall's own frame. */
  protected readonly hall = new THREE.Group();
  protected readonly lamps: Lamps;
  private readonly flames: THREE.Sprite[] = [];

  constructor(light: HallLight) {
    this.hall.position.y = COURT_RAISE;
    this.group.add(this.hall, this.foot());
    const fire = new THREE.Color('#ffab5c').multiplyScalar(1.5);
    this.lamps = {
      at: [new THREE.Vector3(-13, FLOOR + 15, 15), new THREE.Vector3(3, FLOOR + 14, -13), ...light.lamps.map((l) => l.at)],
      color: [fire, fire.clone().multiplyScalar(0.7), ...light.lamps.map((l) => l.color)],
      reach: 22,
    };
    const kit = new Kit();
    this.walls(kit);
    this.floor(kit);
    this.hall.add(kit.mesh(surface({ grain: 'masonry', scale: 2.2, vertexColors: true, roughness: 0.86, lamps: this.lamps })));
    this.throne();
    this.windows(light);
    const flame = new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: new THREE.Color('#ffa347').multiplyScalar(1.6) });
    for (const [x, z] of BRAZIERS) {
      const f = new THREE.Sprite(flame);
      f.position.set(x, FLOOR + 10.4, z);
      this.flames.push(f);
      this.hall.add(f);
    }
  }

  protected burn(time: number): void {
    this.flames.forEach((f, i) => f.scale.setScalar(5.4 + Math.sin(time * 9 + i * 2) * 0.5 + Math.sin(time * 23 + i) * 0.35));
  }

  /** Fedaykin with long staves, along the wall and at the doors. They do not move. */
  protected guards(): THREE.Mesh {
    const kit = new Kit();
    const { robe, head, hood } = figureGeometry();
    const tall = PEOPLE * 1.06;
    const at: [number, number, number][] = [[36.5, BACK + 8.6, 0], [19, BACK + 6, 0], [-17, BACK + 6, 0], [-43, 14.5, 1.2], [41, 14.5, -1.2], [41, -7.5, -1.2]];
    for (const [x, z, yaw] of at) {
      const pose = { at: [x, FLOOR, z] as [number, number, number], turn: [0, yaw, 0] as [number, number, number], scale: tall, smooth: true };
      kit.add(robe, '#4a3a2b', { ...pose, shade: [0.6, 1] }).add(head, SKIN, pose).add(hood, '#4a3a2b', pose);
      const side = [Math.cos(yaw) * -2, Math.sin(yaw) * 2];
      kit.add(new THREE.CylinderGeometry(0.13, 0.13, 13, 6), '#2c2119', { at: [x + side[0], FLOOR + 6.5, z + side[1]] });
      kit.add(new THREE.ConeGeometry(0.36, 1.9, 4), '#c9ccc4', { at: [x + side[0], FLOOR + 13.9, z + side[1]] });
    }
    return kit.mesh(surface({ vertexColors: true, roughness: 0.9, lamps: this.lamps }));
  }

  /** A point on the throne's own ground: `side` to its left, `up` from its foot, `out` before it. */
  protected onThrone(side: number, up: number, out: number): [number, number, number] {
    const s = Math.sin(THRONE.yaw);
    const c = Math.cos(THRONE.yaw);
    return [THRONE.x + side * c + out * s, THRONE.y + up, THRONE.z - side * s + out * c];
  }

  /** What it stands on: walls like a cliff, buttresses, and one long stair up the middle of them. */
  private foot(): THREE.Mesh {
    const kit = new Kit();
    const up = COURT_RAISE;
    const pale = '#94795b';
    const dark = '#5d4936';
    kit.add(batter(W + 26, D + 22, up + 8, W + 7, D + 7), pale, { at: [0, -8, 0], shade: [0.45, 1] });
    kit.add(box(W + 9, 1.4, D + 9), dark, { at: [0, up - 0.5, 0] });
    for (const x of [-46, -31, 31, 46]) kit.add(batter(8, 11, up + 6, 5, 4), pale, { at: [x, -8, D / 2 + 5.6], shade: [0.42, 1.04] });
    for (const x of [-38.5, 38.5]) {
      kit.add(batter(5.4, 1.6, 8, 4.6, 1.4), dark, { at: [x, 1.4, D / 2 + 7], turn: [-0.36, 0, 0] });
      kit.add(box(2, 5, 0.6), '#1d140e', { at: [x, 4.4, D / 2 + 7.2], turn: [-0.36, 0, 0] });
    }
    const n = 11;
    for (let i = 0; i < n; i++) kit.add(box(34, up + 1.6 - (i * up) / n, 2.1), i % 2 ? '#a58868' : '#b09372', { at: [0, (up + 1.6 - (i * up) / n) / 2, D / 2 + 3.4 + i * 2], shade: [0.55, 1.05] });
    for (const s of [-1, 1]) kit.add(batter(5, 24, up + 2, 3.6, 3), dark, { at: [s * 19.4, 0, D / 2 + 12], shade: [0.5, 1] });
    return kit.mesh(surface({ grain: 'masonry', scale: 2, dust: 0.35, vertexColors: true, roughness: 0.94 }));
  }

  /** Walls that lean, with pillars like the feet of cliffs, and the stubs of a roof. */
  private walls(kit: Kit): void {
    const pale = '#9a7f61';
    const mid = '#7d6549';
    const dark = '#584534';
    kit.add(batter(W + 6, D + 6, FLOOR * 0.6, W + 4.6, D + 4.6), dark, { shade: [0.6, 1] });
    kit.add(box(W, H, 3), mid, { at: [0, FLOOR + H / 2, BACK + 1.5], shade: [1, 0.55] });
    // Pillars, and beams that ran out from them across the hall, broken off where the page is torn.
    const bays = [-45, -26, -8, 10, 28, 45];
    bays.forEach((x, i) => {
      kit.add(batter(9, 7, H - 4, 6.2, 4.6), pale, { at: [x, FLOOR, BACK + 4], shade: [1, 0.6] });
      kit.add(batter(10.6, 8.6, 2.2, 9.6, 7.6), dark, { at: [x, FLOOR, BACK + 4] });
      kit.add(batter(6.4, 5, 3, 9.6, 8.6), mid, { at: [x, FLOOR + H - 5, BACK + 4.6], shade: [0.7, 0.9] });
      if (i && i < bays.length - 1) kit.add(box(4, 3, 17 - (i % 2) * 4), dark, { at: [x, FLOOR + H - 1.2, BACK + 9.5 - (i % 2) * 2], shade: [0.7, 1] });
    });
    kit.add(box(W + 2, 3.4, 9), mid, { at: [0, FLOOR + H - 0.4, BACK + 4.5], shade: [0.6, 1] });
    kit.add(box(W + 4, 1.4, 11), dark, { at: [0, FLOOR + H + 2, BACK + 5] });
    for (let i = 0; i < 24; i++) kit.add(box(2, 1.6, 0.8), dark, { at: [-W / 2 + 2 + i * 3.92, FLOOR + H - 3, BACK + 9.2] });
    // The end wall behind the throne: it stands to its full height, and the hall lies in its shadow.
    for (const [d, h, z] of [[24, H, 0], [9, 29, 24], [7, 17, 33], [6, 6, 40]]) kit.add(box(3, h, d), mid, { at: [-W / 2 + 1.5, FLOOR + h / 2, BACK + z + d / 2], shade: [1, 0.6] });
    // At the other end, the doors: tall, open, and nobody comes in at them unannounced.
    for (const [z, d, h] of [[BACK + 6, 12, H], [15.5, 5, 26]]) kit.add(batter(5, d, h, 3.8, d * 0.86), mid, { at: [W / 2 - 2, FLOOR, z], shade: [1, 0.62] });
    kit.add(box(5, 5, 24), pale, { at: [W / 2 - 2, FLOOR + 25, 4], shade: [0.6, 1] });
    // Round the spyhole, a deep frame.
    for (const s of [-1, 1]) kit.add(box(1.2, 8.4, 2), pale, { at: [SPYHOLE.x + s * 4.6, SPYHOLE.y, BACK + 3.8] });
    for (const s of [-1, 1]) kit.add(box(10.4, 1.2, 2), pale, { at: [SPYHOLE.x, SPYHOLE.y + s * 4.4, BACK + 3.8] });
    for (const s of [-1, 0, 1]) kit.add(box(0.5, 8, 0.5), dark, { at: [SPYHOLE.x + s * 2.1, SPYHOLE.y, BACK + 4.4] });
    for (const s of [-1, 1]) kit.add(box(9, 0.5, 0.5), dark, { at: [SPYHOLE.x, SPYHOLE.y + s * 1.8, BACK + 4.4] });
    // Braziers.
    for (const [x, z] of BRAZIERS) {
      kit.add(batter(2.4, 2.4, 7.4, 1, 1), dark, { at: [x, FLOOR, z] });
      kit.add(new THREE.CylinderGeometry(2.1, 0.8, 1.8, 14), '#8c6a38', { at: [x, FLOOR + 8.2, z] });
    }
  }

  /** Dark tiles with a hint of deep water in them, in a hall where nobody has seen any; and the steps to the throne. */
  private floor(kit: Kit): void {
    const rand = rng(7);
    const tiles = ['#33504a', '#3b5850', '#2c4643', '#446056', '#36534a'];
    kit.add(box(W, FLOOR, D), '#5f4c39', { at: [0, FLOOR / 2, 0], shade: [0.7, 1] });
    const nx = 22;
    const nz = 10;
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++)
        kit.add(box(W / nx - 0.25, 0.12, D / nz - 0.25), tiles[Math.floor(rand() * tiles.length)], { at: [-W / 2 + (i + 0.5) * (W / nx), FLOOR + 0.05, BACK + (k + 0.5) * (D / nz)] });
    STEPS.forEach((r, i) => {
      kit.add(new THREE.CylinderGeometry(r, r + 0.3, RISE, 8, 1).rotateY(Math.PI / 8), i % 2 ? '#8a7154' : '#9d8262', { at: [THRONE.x, FLOOR + (i + 0.5) * RISE, THRONE.z], shade: [0.6, 1.05] });
    });
  }

  /** The throne: emerald green, plain, and far too big for a man. What marks it is its size, not any carving. */
  private throne(): void {
    const kit = new Kit();
    const green = '#24734f';
    const deep = '#195239';
    kit.add(batter(9.4, 8.2, 1.2, 9, 7.8), deep, { at: [0, 0, 0.2], shade: [0.7, 1] });
    kit.add(batter(6.6, 5.6, 4, 6.2, 5.2), deep, { at: [0, 0, 0.4], shade: [0.7, 1.2] });
    // The back: one slab, leaning away, and a narrower one let into the face of it.
    kit.add(batter(8.6, 2.6, 20, 6.6, 1.6), green, { at: [0, 0, -3], shade: [0.55, 1.15] });
    kit.add(batter(5, 1, 17, 3.6, 0.7), deep, { at: [0, 0, -1.7], shade: [0.6, 1.2] });
    for (const s of [-1, 1]) kit.add(batter(1.9, 6.6, 6.6, 1.7, 6), green, { at: [s * 3.8, 0, 0.6], shade: [0.65, 1.15] });
    const c = Math.cos(-THRONE.yaw);
    const s = Math.sin(-THRONE.yaw);
    const at = this.lamps.at.slice(0, 2).map((l) => {
      const [x, z] = [l.x - THRONE.x, l.z - THRONE.z];
      return new THREE.Vector3(x * c + z * s, l.y - THRONE.y, z * c - x * s);
    });
    const stone = surface({
      vertexColors: true,
      roughness: 0.55,
      emissive: '#06261a',
      emissiveIntensity: 0.5,
      flatShading: true,
      lamps: { at, color: (this.lamps.color as THREE.Color[]).slice(0, 2), reach: this.lamps.reach },
    });
    const mesh = kit.mesh(stone);
    mesh.position.set(THRONE.x, THRONE.y, THRONE.z);
    mesh.rotation.y = THRONE.yaw;
    this.hall.add(mesh);
  }

  /**
   * The house's colours, once, and away from the throne, which is green too and stands against bare
   * stone; the sky in the slits, and the light behind whoever is listening.
   */
  private windows(light: HallLight): void {
    const b = createBanner('hanging', 5, 15, -8);
    b.position.set(-8, FLOOR + H - 5.6, BACK + 9);
    this.hall.add(b);
    const sky = glow(light.sky, light.bright);
    for (const x of [-17, 19, 36.5]) {
      const slit = new THREE.Mesh(box(1.5, 19, 0.4), sky);
      slit.position.set(x, FLOOR + 19, BACK + 3.05);
      this.hall.add(slit);
    }
    if (!light.listened) return;
    const lit = new THREE.Mesh(box(8.4, 7.8, 0.3), glow('#ffb765', 0.85));
    lit.position.set(SPYHOLE.x, SPYHOLE.y, BACK + 3.1);
    this.hall.add(lit);
  }
}
