import * as THREE from 'three';
import { rng } from '../noise';
import { Kit, batter, box, dome, glow, lights } from './kit';
import { buildRidge } from './ridge';
import { surface } from './surface';
import { Thopter } from './thopter';

/**
 * Arrakeen's landing field, on the near edge of the city so the viewer can see what lands on it:
 * its centre and radius in the city's frame. No building stands on it.
 */
export const ARRAKEEN_FIELD = { x: 80, z: 42, r: 58 };

/** The city wall's line, an ellipse about the Residency. It breaks off where the field meets it. */
const WALL = { x: 127, z: 88 };
/** The gate, in the wall's near side, and the avenue from it up to the Residency's own gate. */
const GATE = { x: -38, z: 84 };
const AVENUE = 5.5;
/** Ground kept open round the Residency. */
const PRECINCT = { x: 40, z: 33 };
/** How far everything is sunk, so dune noise round the pad's edge never shows a floating base. */
const SUNK = 12;

/** Sun-baked plaster and mud brick, with a whitewashed house here and there. */
const PLASTER = ['#b58e66', '#a67f5a', '#c29c73', '#987353', '#ae8a69', '#8d6b50', '#cbb18c'];
/** Awnings over the streets. */
const CLOTH = ['#8a3d24', '#a8702c', '#4c4f63', '#70492f'];

/**
 * Arrakeen at dusk: a walled town of thick, leaning houses built against heat and sand, stepped
 * and flat-roofed, domed and vaulted, with windtraps standing over them; the Residency at the
 * centre with its twenty date palms before it; ornithopters overhead, the landing field, and the
 * Shield Wall behind. Local frame: X along the path, -Z away from the viewer. The group sits on a
 * flattened pad.
 */
export class Arrakeen {
  readonly group = new THREE.Group();
  private readonly thopters: Thopter[] = [];

  constructor() {
    const stone = surface({ grain: 'masonry', dust: 0.35, vertexColors: true, roughness: 0.93 });
    const windows: THREE.Vector3[] = [];
    const town = new Kit();
    this.houses(town, windows);
    this.cityWall(town);
    this.residency(town, windows);
    this.field(town);
    this.group.add(town.mesh(stone), palms());

    // Lit windows are slits, as they would be in a wall a metre thick, not picture windows.
    const lit = lights(windows, box(0.62, 1.25, 0.62), glow('#ffb866', 1.55));
    const c = new THREE.Color();
    const rand = rng(77);
    windows.forEach((_, i) => lit.setColorAt(i, c.setHSL(0.07 + rand() * 0.05, 0.7, 0.45 + rand() * 0.4)));
    this.group.add(lit);

    // The Shield Wall behind the city. The sun stands just over it, and its shadow would put out
    // the whole town, so it throws none.
    const wall = buildRidge({ length: 560, depth: 130 });
    wall.position.z = -235;
    wall.userData.noShadow = true;
    this.group.add(wall);

    for (let i = 0; i < 4; i++) {
      const t = new Thopter();
      t.group.userData.orbit = { r: 70 + i * 26, h: 38 + i * 9, speed: 0.12 + i * 0.03, phase: i * 1.7 };
      this.thopters.push(t);
      this.group.add(t.group);
    }
  }

  /** The old town: lots along crooked streets, each with a house of one kind or another. */
  private houses(kit: Kit, windows: THREE.Vector3[]): void {
    const rand = rng(10191);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
    const F = ARRAKEEN_FIELD;
    // Along the avenue, from the gate to the Residency.
    const onAvenue = (x: number, z: number, half: number) => {
      const k = THREE.MathUtils.clamp((z - 18) / (GATE.z - 18), 0, 1);
      return z > 10 && Math.abs(x - GATE.x * k) < AVENUE + half;
    };
    const STEP = { x: 14.5, z: 13 };
    for (let row = -7; row <= 7; row++) {
      for (let col = -10; col <= 10; col++) {
        // The streets wander: every row is slid along and every lot nudged.
        const x = col * STEP.x + Math.sin(row * 1.9) * 5 + (rand() - 0.5) * 3;
        const z = row * STEP.z + Math.sin(col * 1.3) * 3.5 + (rand() - 0.5) * 2.5;
        const w = 7.5 + rand() * 4.6;
        const d = 7 + rand() * 4;
        const half = Math.max(w, d) / 2;
        if ((x / (WALL.x - 8)) ** 2 + (z / (WALL.z - 7)) ** 2 > 1) continue;
        if ((x / (PRECINCT.x + 3)) ** 2 + (z / (PRECINCT.z + 3)) ** 2 < 1) continue;
        if (Math.hypot(x - F.x, z - F.z) < F.r + half + 1.5) continue;
        if (onAvenue(x, z, half)) continue;
        if (rand() < 0.05) continue; // a small square
        const yaw = Math.round(rand() * 3) * 0.06 - 0.09 + Math.sin(col * 0.8 + row) * 0.12;
        // Taller toward the middle, where the money is.
        const near = 1 - Math.hypot(x / WALL.x, z / WALL.z);
        const h = (5 + rand() * 6) * (0.8 + near * 0.9);
        this.house(kit, windows, { x, z, w, d, h, yaw, paint: pick(PLASTER), kind: rand(), rand, pick });
      }
    }
  }

  private house(
    kit: Kit,
    windows: THREE.Vector3[],
    o: { x: number; z: number; w: number; d: number; h: number; yaw: number; paint: string; kind: number; rand: () => number; pick: <T>(l: readonly T[]) => T },
  ): void {
    const { x, z, w, d, h, yaw, paint, kind, rand, pick } = o;
    const turn: [number, number, number] = [0, yaw, 0];
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    /** A point in the house's own frame, in the city's. */
    const at = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * cos + lz * sin, y, z - lx * sin + lz * cos];
    const lean = 0.09;
    const wall = (lx: number, lz: number, bw: number, bd: number, y0: number, top: number, sunk = 0) => {
      const tall = top - y0 + sunk;
      const w1 = bw * (1 - (lean * tall) / 10);
      const d1 = bd * (1 - (lean * tall) / 10);
      kit.add(batter(bw, bd, tall, w1, d1), paint, { at: at(lx, y0 - sunk, lz), turn, shade: [0.42, 1.04] });
      // A parapet: the roof lies a little below the tops of the walls, in shadow.
      const t = 0.55;
      for (const [px, pz, pw, pd] of [
        [0, d1 / 2 - t / 2, w1, t],
        [0, -d1 / 2 + t / 2, w1, t],
        [w1 / 2 - t / 2, 0, t, d1],
        [-w1 / 2 + t / 2, 0, t, d1],
      ])
        kit.add(box(pw, 0.9, pd), paint, { at: at(lx + px, top + 0.45, lz + pz), turn, shade: [0.95, 1.12] });
      return { w1, d1 };
    };
    /** Lit slits in the walls the viewer can see, in ragged rows. */
    const slits = (lx: number, lz: number, bw: number, bd: number, y0: number, top: number) => {
      for (let y = y0 + 2.4; y < top - 1.2; y += 3) {
        const inset = 1 - (lean * (y - y0)) / 10;
        for (let s = -1; s <= 1; s++) {
          if (rand() < 0.62) continue;
          windows.push(new THREE.Vector3(...at(lx + s * bw * 0.27, y, lz + (bd / 2) * inset)));
        }
        if (rand() < 0.4) windows.push(new THREE.Vector3(...at(lx + (rand() < 0.5 ? 1 : -1) * (bw / 2) * inset, y, lz + (rand() - 0.5) * bd * 0.5)));
      }
    };

    if (kind < 0.1) {
      // A windtrap: a tall shaft with louvres at the top to wring the damp out of the night wind.
      const top = 17 + rand() * 11;
      const s = 4.6;
      kit.add(batter(s, s, top + SUNK, s * 0.72, s * 0.72), paint, { at: at(0, -SUNK, 0), turn, shade: [0.4, 1.05] });
      for (let k = 0; k < 4; k++) {
        kit.add(box(s * 0.94, 0.45, s * 0.94), '#6b5038', { at: at(0, top + 0.5 + k * 1.15, 0), turn });
        kit.add(box(s * 0.5, 0.75, s * 0.5), '#1c130d', { at: at(0, top + 1.05 + k * 1.15, 0), turn });
      }
      kit.add(batter(s * 0.98, s * 0.98, 1.6, s * 0.4, s * 0.4), paint, { at: at(0, top + 4.9, 0), turn });
      wall(0, 0, w, d, 0, h * 0.55, SUNK);
      slits(0, 0, w, d, 0, h * 0.55);
      return;
    }
    if (kind < 0.24) {
      // A domed house, or a cistern with its water under seal.
      if (kind < 0.15) {
        const r = Math.min(w, d) * 0.46;
        kit.add(new THREE.CylinderGeometry(r * 0.94, r, h * 0.7 + SUNK, 18).translate(0, (h * 0.7 + SUNK) / 2, 0), paint, { at: at(0, -SUNK, 0), smooth: true, shade: [0.42, 1.02] });
        kit.add(dome(r * 0.92, 18, 6), paint, { at: at(0, h * 0.7, 0), smooth: true, shade: [0.85, 1.12], scale: [1, 0.72, 1] });
        kit.add(new THREE.CylinderGeometry(0.4, 0.5, 1.8, 6), '#6b5038', { at: at(0, h * 0.7 + r * 0.68 + 0.5, 0) });
      } else {
        const { w1, d1 } = wall(0, 0, w, d, 0, h, SUNK);
        const r = Math.min(w1, d1) * 0.36;
        kit.add(new THREE.CylinderGeometry(r, r * 1.05, 1.2, 16), paint, { at: at(0, h + 0.6, 0), smooth: true });
        kit.add(dome(r, 16, 6), '#c8ab83', { at: at(0, h + 1.2, 0), smooth: true, shade: [0.8, 1.1] });
        slits(0, 0, w, d, 0, h);
      }
      return;
    }
    if (kind < 0.36) {
      // A vaulted hall: a long barrel roof on low walls.
      const low = h * 0.62;
      kit.add(batter(w, d, low + SUNK, w * 0.95, d * 0.95), paint, { at: at(0, -SUNK, 0), turn, shade: [0.42, 1] });
      const barrel = new THREE.CylinderGeometry((d * 0.95) / 2, (d * 0.95) / 2, w * 0.95, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI);
      barrel.scale(1, 0.8, 1);
      kit.add(barrel, paint, { at: at(0, low, 0), turn, smooth: true, shade: [0.85, 1.12] });
      for (const s of [-0.3, 0, 0.3]) kit.add(batter(1.1, 1.6, low * 0.95, 0.8, 0.5), paint, { at: at(s * w, 0, d / 2 + 0.3), turn, shade: [0.4, 0.95] });
      slits(0, 0, w, d, 0, low + 2);
      return;
    }
    // A stepped house: a body, a smaller storey set back on its roof, sometimes a third.
    const { w1, d1 } = wall(0, 0, w, d, 0, h, SUNK);
    slits(0, 0, w, d, 0, h);
    if (rand() < 0.72) {
      const uw = w1 * (0.42 + rand() * 0.24);
      const ud = d1 * (0.45 + rand() * 0.25);
      const ux = (rand() < 0.5 ? -1 : 1) * (w1 - uw) * 0.36;
      const uz = -(d1 - ud) * 0.32;
      const top = h + 3 + rand() * 3.4;
      const second = wall(ux, uz, uw, ud, h, top);
      slits(ux, uz, uw, ud, h, top + 1);
      if (rand() < 0.3) kit.add(box(second.w1 * 0.4, 1.7, second.d1 * 0.4), paint, { at: at(ux, top + 0.85, uz), turn, shade: [0.8, 1.05] });
      // An awning on poles over the open part of the roof.
      if (rand() < 0.4) kit.add(box(w1 * 0.4, 0.14, d1 * 0.42), pick(CLOTH), { at: at(-ux * 1.1, h + 2.5, d1 * 0.14), turn: [0.12, yaw, 0] });
    }
    // A stair up the outside, or a buttress against the wind.
    if (rand() < 0.3) kit.add(batter(1.7, d * 0.8, h * 0.62, 1.5, 0.8), paint, { at: at(w / 2 + 0.6, 0, d * 0.06), turn, shade: [0.4, 0.95] });
    // A door with a lamp in it, on the street.
    if (rand() < 0.5) {
      const dx = (rand() - 0.5) * w * 0.5;
      kit.add(box(1.9, 3, 0.5), '#2a1c13', { at: at(dx, 1.5, d / 2), turn });
      windows.push(new THREE.Vector3(...at(dx, 3.5, d / 2 + 0.2)));
    }
  }

  /** The wall round the town, with a tower every so often and a gate on the near side. */
  private cityWall(kit: Kit): void {
    const F = ARRAKEEN_FIELD;
    const N = 72;
    const paint = '#9b7756';
    const on = (a: number): [number, number] => [Math.cos(a) * WALL.x, Math.sin(a) * WALL.z];
    for (let i = 0; i < N; i++) {
      const [x0, z0] = on((i / N) * Math.PI * 2);
      const [x1, z1] = on(((i + 1) / N) * Math.PI * 2);
      const x = (x0 + x1) / 2;
      const z = (z0 + z1) / 2;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const open = Math.hypot(x - F.x, z - F.z) < F.r + 3 || Math.hypot(x - GATE.x, z - GATE.z) < 9;
      if (open) continue;
      const yaw = Math.atan2(-(z1 - z0), x1 - x0);
      kit.add(batter(len + 0.9, 4.4, 8 + SUNK, len + 0.7, 2.6), paint, { at: [x, -SUNK, z], turn: [0, yaw, 0], shade: [0.4, 1.02] });
      // Merlons along the top.
      for (const s of [-0.3, 0.05, 0.4]) kit.add(box(1.5, 1.1, 2.7), paint, { at: [x + Math.cos(yaw) * len * s, 8.5, z - Math.sin(yaw) * len * s], turn: [0, yaw, 0], shade: [0.95, 1.1] });
      if (i % 6 === 0) {
        kit.add(batter(8, 8, 14 + SUNK, 5.8, 5.8), paint, { at: [x0, -SUNK, z0], turn: [0, yaw, 0], shade: [0.4, 1.04] });
        kit.add(box(6.8, 1.6, 6.8), '#8a6749', { at: [x0, 14.6, z0], turn: [0, yaw, 0] });
      }
    }
    // The gate: two leaning pylons and a lintel, the dark way in between them.
    const yaw = 0.26;
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    for (const k of [-1, 1]) {
      kit.add(batter(9, 9, 21 + SUNK, 6, 6), '#aa8562', { at: [GATE.x + k * 8.4 * c, -SUNK, GATE.z - k * 8.4 * s], turn: [0, yaw, 0], shade: [0.42, 1.06] });
      kit.add(box(7, 1.5, 7), '#8a6749', { at: [GATE.x + k * 8.4 * c, 21.6, GATE.z - k * 8.4 * s], turn: [0, yaw, 0] });
    }
    kit.add(box(9, 4.2, 4.5), '#aa8562', { at: [GATE.x, 13.6, GATE.z], turn: [0, yaw, 0] });
  }

  /** The Residency: the old Government House, a town within the town. */
  private residency(kit: Kit, windows: THREE.Vector3[]): void {
    const pale = '#bd9a75';
    const deep = '#94714f';
    const at = (x: number, y: number, z: number): [number, number, number] => [x, y, z];
    kit.add(batter(66, 52, SUNK + 2.4, 62, 48), deep, { at: at(0, -SUNK, 0), shade: [0.5, 0.95] });
    // The body, with a storey stepped back on it, and lower wings either side.
    kit.add(batter(40, 32, 17, 35, 28), pale, { at: at(0, 2.2, -1), shade: [0.5, 1.02] });
    kit.add(batter(28, 23, 9, 25, 20), pale, { at: at(0, 19.2, -1.5), shade: [0.7, 1.06] });
    for (const s of [-1, 1]) {
      kit.add(batter(13, 27, 10.5, 11, 24), pale, { at: at(s * 24, 2.2, 0), shade: [0.5, 1] });
      kit.add(new THREE.CylinderGeometry(5.2, 5.2, 23, 14, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.7, 1), '#c8ab83', { at: at(s * 24, 12.7, 0), smooth: true, shade: [0.8, 1.1] });
    }
    // String courses: a ledge round each storey, dark under it.
    kit.add(box(37, 0.9, 30), deep, { at: at(0, 18.9, -1), shade: [0.6, 1.2] });
    kit.add(box(26.6, 0.8, 21.6), deep, { at: at(0, 28, -1.5), shade: [0.6, 1.2] });
    // The great dome on its drum, ribbed.
    kit.add(new THREE.CylinderGeometry(9.8, 10.4, 4.2, 28), pale, { at: at(0, 30.2, -1.5), smooth: true, shade: [0.6, 1] });
    kit.add(dome(9.8, 32, 12), '#cda67a', { at: at(0, 32.2, -1.5), smooth: true, shade: [0.72, 1.15], scale: [1, 0.96, 1] });
    for (let i = 0; i < 10; i++) {
      const rib = new THREE.TorusGeometry(9.85, 0.32, 5, 14, Math.PI / 2);
      kit.add(rib, '#8d6a48', { at: at(0, 32.2, -1.5), turn: [0, (i / 10) * Math.PI * 2, 0], smooth: true, scale: [1, 0.96, 1] });
    }
    kit.add(new THREE.CylinderGeometry(0.35, 1.3, 5, 8), '#8d6a48', { at: at(0, 43.6, -1.5) });
    // Turrets at the corners of the body, each under a small dome.
    for (const [x, z] of [
      [-19, 14],
      [19, 14],
      [-19, -16],
      [19, -16],
    ]) {
      kit.add(batter(7.4, 7.4, 23, 5.6, 5.6), pale, { at: at(x, 2.2, z), shade: [0.5, 1.04] });
      kit.add(box(6.6, 0.9, 6.6), deep, { at: at(x, 25.4, z), shade: [0.6, 1.2] });
      kit.add(dome(2.7, 14, 6), '#cda67a', { at: at(x, 25.8, z), smooth: true, shade: [0.75, 1.15] });
    }
    // The front: buttresses between tall lit windows, and a gate between two pylons.
    for (const x of [-14.5, -11, -7.6, 7.6, 11, 14.5]) kit.add(batter(1.3, 3, 15, 0.9, 0.9), pale, { at: at(x, 2.2, 15), shade: [0.5, 1.1] });
    for (const s of [-1, 1]) kit.add(batter(5.2, 6, 21, 3.8, 4), pale, { at: at(s * 5, 2.2, 16.4), shade: [0.5, 1.08] });
    kit.add(box(5, 13, 1), '#1d130c', { at: at(0, 8.6, 17.4) });
    kit.add(box(6.6, 3.4, 4.4), pale, { at: at(0, 17, 16.6), shade: [0.8, 1.05] });
    for (let i = 0; i < 5; i++) kit.add(box(13 - i * 0.6, 0.6, 2.4), deep, { at: at(0, 0.5 + i * 0.5, 27 - i * 1.6), shade: [0.6, 1.05] });
    for (const x of [-12.8, -9.3, 9.3, 12.8]) for (const y of [7, 9, 13]) windows.push(new THREE.Vector3(x, y, 15.6 - y * 0.12));
    for (const x of [-8, -4, 0, 4, 8]) windows.push(new THREE.Vector3(x, 23.5, 9.3));
    for (const s of [-1, 1]) for (const z of [-8, -2, 4]) windows.push(new THREE.Vector3(s * 30, 7, z), new THREE.Vector3(s * 18.2, 14, z - 2));
    for (const s of [-1, 1]) for (const x of [21, 27]) windows.push(new THREE.Vector3(s * x, 6.5, 13));
    // Light in the great door, and the beacon on the dome.
    const door = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 9.6), glow('#ffb35e', 1.15));
    door.position.set(0, 7.4, 18);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 8), glow('#ffdca8', 2.3));
    beacon.position.set(0, 46.6, -1.5);
    this.group.add(door, beacon);
  }

  /** The landing field: a paved apron with its marks and lamps, a tower, hangars and fuel tanks. */
  private field(kit: Kit): void {
    const F = ARRAKEEN_FIELD;
    const g = new THREE.Group();
    g.position.set(F.x, 0, F.z);
    const paving = surface({ grain: 'hull', scale: 3.2, color: '#5b5249', roughness: 0.92, metalness: 0 });
    const slab = new THREE.Mesh(new THREE.CylinderGeometry(F.r, F.r + 1.5, 1.6, 72).translate(0, -0.6, 0), paving);
    const paint = new THREE.MeshStandardMaterial({ color: '#a8895c', roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const [r, w] of [
      [F.r - 3, 0.9],
      [F.r * 0.62, 0.6],
      [9, 0.7],
    ])
      g.add(new THREE.Mesh(new THREE.RingGeometry(r - w, r, 72).rotateX(-Math.PI / 2).translate(0, 0.26, 0), paint));
    const dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(5, 0.6).rotateX(-Math.PI / 2), paint, 24);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 24; i++) {
      const a = Math.floor(i / 4) * (Math.PI / 3);
      m.makeRotationY(-a).setPosition(Math.cos(a) * (14 + (i % 4) * 9), 0.27, Math.sin(a) * (14 + (i % 4) * 9));
      dashes.setMatrixAt(i, m);
    }
    g.add(slab, dashes);
    const rim: THREE.Vector3[] = [];
    for (let i = 0; i < 36; i++) rim.push(new THREE.Vector3(Math.cos((i / 36) * Math.PI * 2) * F.r, 0.5, Math.sin((i / 36) * Math.PI * 2) * F.r));
    g.add(lights(rim, box(0.9, 0.5, 0.9), glow('#ffcf8a', 1.8)));
    this.group.add(g);

    // The field's tower, with a lit room at the top, and hangars and tanks along the town's side.
    const tx = F.x - F.r - 5;
    const tz = F.z - 16;
    kit.add(batter(6.5, 6.5, 24 + SUNK, 3.6, 3.6), '#a98663', { at: [tx, -SUNK, tz], shade: [0.45, 1.04] });
    kit.add(new THREE.CylinderGeometry(4.2, 2.6, 2.4, 10), '#7a5d45', { at: [tx, 25, tz] });
    kit.add(new THREE.CylinderGeometry(3.2, 4.6, 1.5, 10), '#a98663', { at: [tx, 28.9, tz] });
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 4, 2, 10), glow('#ffc27a', 1.1));
    cab.position.set(tx, 27.2, tz);
    this.group.add(cab);
    const mouths: THREE.Vector3[] = [];
    for (const a of [-1.95, -1.6, -1.25, -0.9]) {
      const x = F.x + Math.cos(a) * (F.r + 11);
      const z = F.z + Math.sin(a) * (F.r + 11);
      const yaw = -a - Math.PI / 2;
      const shell = new THREE.CylinderGeometry(7.4, 7.4, 13, 16, 1, false, 0, Math.PI).rotateX(-Math.PI / 2).rotateZ(Math.PI / 2).scale(1, 0.95, 1);
      kit.add(shell, '#8a7359', { at: [x, 0, z], turn: [0, yaw, 0], smooth: true, shade: [0.5, 1.05] });
      mouths.push(new THREE.Vector3(x - Math.cos(a) * 6.6, 0, z - Math.sin(a) * 6.6));
    }
    const mouth = new THREE.InstancedMesh(new THREE.CircleGeometry(5.8, 16, 0, Math.PI), glow('#ff9f4a', 0.55), mouths.length);
    [-1.95, -1.6, -1.25, -0.9].forEach((a, i) => mouth.setMatrixAt(i, m.makeRotationY(-a - Math.PI / 2).setPosition(mouths[i])));
    this.group.add(mouth);
  }

  update(time: number): void {
    for (const t of this.thopters) {
      const o = t.group.userData.orbit as { r: number; h: number; speed: number; phase: number };
      const a = time * o.speed + o.phase;
      t.group.position.set(Math.cos(a) * o.r, o.h + Math.sin(time * 0.7 + o.phase) * 3, Math.sin(a) * o.r * 0.6);
      // Nose along the direction of flight (+X local), banked a little into the turn.
      t.group.rotation.set(0.18, -a - Math.PI / 2, 0);
      t.update(time);
    }
  }
}

/** The twenty date palms before the Residency, each of which drinks what five men would in a day. */
function palms(): THREE.InstancedMesh {
  const kit = new Kit();
  const trunk = new THREE.CylinderGeometry(0.2, 0.36, 7, 6, 4).translate(0, 3.5, 0);
  const p = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) / 7) ** 2 * 0.7);
  kit.add(trunk, '#6a4b32', { shade: [0.5, 1] });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.3;
    const frond = new THREE.PlaneGeometry(4.4, 0.95, 5, 2).rotateX(-Math.PI / 2).translate(2.2, 0, 0);
    const f = frond.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < f.count; k++) {
      const t = f.getX(k) / 4.4;
      // Arching up and over, folded along the middle, narrowing to the tip.
      f.setXYZ(k, f.getX(k) * 0.95, 1.5 * t - 3.1 * t * t - Math.abs(f.getZ(k)) * 0.5 - (i % 2) * t * 0.8, f.getZ(k) * (1 - t * 0.75));
    }
    kit.add(frond, i % 2 ? '#5d6b34' : '#6f7a3e', { at: [0.7, 6.95, 0], turn: [0, a, 0] });
  }
  const N = 20;
  const grove = new THREE.InstancedMesh(kit.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), N);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  for (let i = 0; i < N; i++) {
    const side = i % 2 ? 1 : -1;
    const k = Math.floor(i / 2);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.1);
    const s = 0.85 + ((i * 37) % 10) * 0.035;
    m.compose(new THREE.Vector3(side * (8.5 + (k % 5) * 4.6), 1.2, 23.5 + Math.floor(k / 5) * 6.5), q, new THREE.Vector3(s, s, s));
    grove.setMatrixAt(i, m);
  }
  return grove;
}
