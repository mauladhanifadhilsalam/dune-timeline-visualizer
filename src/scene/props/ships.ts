import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createBanner } from './banner';
import { Kit, box, fin, glow, loft, type Rib } from './kit';
import { surface } from './surface';

/**
 * Whose ship it is. Herbert says what the frigates of the Imperium do and next to nothing about how
 * they look, so each house's are drawn from what he says of the house:
 *  - `hawk`: the Atreides, whose badge is a red hawk; swept wings and a hooked prow;
 *  - `brute`: the Harkonnens; slab-sided and heavy, all engine and armour;
 *  - `lion`: the Emperor's own; tall, ribbed and gilded;
 *  - `hauler`: whatever would fly, for the Scattering; tanks and holds slung on a frame;
 *  - `lance`: the Honored Matres' attack ships; narrow, bladed, no thought of cargo.
 */
export type ShipStyle = 'hawk' | 'brute' | 'lion' | 'hauler' | 'lance';

interface ShipModel {
  hull: THREE.BufferGeometry;
  /** The hull without its small parts, for ships seen small and in numbers. */
  far: THREE.BufferGeometry;
  /** Windows and running lights. */
  lamps: THREE.BufferGeometry;
  /** The mouths of the engines, bright when they fire. */
  fire: THREE.BufferGeometry;
  /** Where the lift engines blow from. */
  nozzles: [number, number, number][];
  /** Where its banner's mast stands. */
  mast: [number, number, number];
}

/** How far below a ship's middle its landing feet reach. */
export const SHIP_STANDS = 8.6;

/** Metal, in whatever paint its geometry carries; the sky lies in it. */
export const hullMetal = surface({ grain: 'hull', scale: 0.62, dust: 0.25, vertexColors: true, metalness: 0.55, roughness: 0.46 });

const LAMPS: Record<ShipStyle, THREE.Material> = {
  hawk: glow('#ffd691', 1.7),
  brute: glow('#ff7a3c', 1.7),
  lion: glow('#ffe2a8', 1.8),
  hauler: glow('#cfe3ff', 1.35),
  lance: glow('#ff5a4a', 1.8),
};

/** A point on a lofted hull's skin at `x`: `up` is -1 (its keel) to 1 (its crown). */
function skin(ribs: Rib[], x: number, up: number): { y: number; z: number } {
  let i = 0;
  while (i < ribs.length - 2 && (ribs[i + 1].x - x) * (ribs[1].x - ribs[0].x) < 0) i++;
  const a = ribs[i];
  const b = ribs[i + 1];
  const k = THREE.MathUtils.clamp((x - a.x) / (b.x - a.x), 0, 1);
  const mix = (p: number, q: number) => p + (q - p) * k;
  const n = mix(a.square ?? 2, b.square ?? 2);
  const w = mix(a.w, b.w);
  const tall = up > 0 ? mix(a.up, b.up) : mix(a.down, b.down);
  return { y: mix(a.y ?? 0, b.y ?? 0) + up * tall, z: w * (1 - Math.abs(up) ** n) ** (1 / n) };
}

/** A strut and a foot, on both sides: the ship stands on four or six of them. */
function legs(kit: Kit, at: [number, number][], from: number, paint: string): void {
  for (const [x, z] of at) {
    const tall = from + SHIP_STANDS;
    kit.pair(box(0.7, tall, 0.9), paint, { at: [x, from - tall / 2, z], turn: [0.1, 0, 0.1] });
    kit.pair(box(0.4, tall * 0.8, 0.4), paint, { at: [x - 1.1, from - tall / 2, z - 0.2], turn: [0.1, 0, -0.28] });
    kit.pair(new THREE.CylinderGeometry(1.1, 1.6, 0.6, 10), paint, { at: [x + 0.3, -SHIP_STANDS + 0.3, z + 0.4] });
  }
}

/** An engine bell facing down, and the glow in it. */
function lifts(kit: Kit, fire: THREE.BufferGeometry[], at: [number, number][], y: number, r: number, paint: string): [number, number, number][] {
  return at.flatMap(([x, z]) =>
    [1, -1].map((s): [number, number, number] => {
      kit.add(new THREE.CylinderGeometry(r * 0.72, r, 2.6, 14, 1, true), paint, { at: [x, y, z * s], smooth: true, shade: [1.1, 0.7] });
      kit.add(new THREE.TorusGeometry(r, 0.2, 6, 18).rotateX(Math.PI / 2), paint, { at: [x, y - 1.3, z * s], smooth: true });
      fire.push(new THREE.CircleGeometry(r * 0.86, 14).rotateX(Math.PI / 2).translate(x, y - 1.0, z * s));
      return [x, y - 2, z * s];
    }),
  );
}

/** A main engine facing aft, and the glow in it. */
function thruster(kit: Kit, fire: THREE.BufferGeometry[], at: [number, number, number], r: number, len: number, paint: string): void {
  const [x, y, z] = at;
  kit.add(new THREE.CylinderGeometry(r * 0.8, r, len, 16, 1, true).rotateZ(Math.PI / 2), paint, { at: [x, y, z], smooth: true });
  for (const k of [-0.5, -0.1, 0.3]) kit.add(new THREE.TorusGeometry(r * (0.9 - k * 0.2) + 0.12, 0.22, 6, 18).rotateY(Math.PI / 2), paint, { at: [x + len * k, y, z], smooth: true });
  fire.push(new THREE.CircleGeometry(r * 0.84, 16).rotateY(-Math.PI / 2).translate(x - len / 2 + 0.7, y, z));
}

/** Rows of ports along both flanks of a hull. */
function ports(out: THREE.BufferGeometry[], ribs: Rib[], from: number, to: number, step: number, up: number, size: [number, number] = [0.75, 0.34]): void {
  for (let x = from, i = 0; x <= to; x += step, i++) {
    if (i % 5 === 3) continue; // a dark cabin here and there
    const p = skin(ribs, x, up);
    for (const s of [1, -1]) out.push(new THREE.BoxGeometry(size[0], size[1], 0.3).translate(x, p.y, s * p.z));
  }
}

/** Raised strakes along a hull, following its skin: seams between its plates, seen at a distance. */
function strakes(kit: Kit, ribs: Rib[], from: number, to: number, ups: number[], paint: string, thick = 0.45): void {
  const N = 10;
  for (const up of ups) {
    for (let i = 0; i < N; i++) {
      const x0 = from + ((to - from) * i) / N;
      const x1 = from + ((to - from) * (i + 1)) / N;
      const a = skin(ribs, x0, up);
      const b = skin(ribs, x1, up);
      const len = Math.hypot(x1 - x0, b.y - a.y, b.z - a.z);
      kit.pair(box(len * 1.02, thick, thick), paint, {
        at: [(x0 + x1) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2],
        turn: [0, -Math.atan2(b.z - a.z, x1 - x0), Math.atan2(b.y - a.y, x1 - x0)],
      });
    }
  }
}

const MODELS: Record<ShipStyle, () => ShipModel> = {
  hawk: () => {
    const kit = new Kit();
    const lamps: THREE.BufferGeometry[] = [];
    const fire: THREE.BufferGeometry[] = [];
    const paint = '#7f7d74';
    const dark = '#3c3b3a';
    const green = '#28503a';
    const ribs: Rib[] = [
      { x: -20, w: 3.6, up: 2.9, down: 2.6, y: 0.9, square: 3 },
      { x: -16, w: 5.6, up: 4, down: 3.6, y: 0.5, square: 2.8 },
      { x: -6, w: 6.5, up: 4.5, down: 4.2, square: 2.5 },
      { x: 5, w: 5.6, up: 4.1, down: 4, square: 2.4 },
      { x: 14, w: 3.9, up: 3.1, down: 3.2, y: -0.3, square: 2.2 },
      { x: 21, w: 2.1, up: 1.9, down: 2, y: -1.1 },
      { x: 25, w: 0.9, up: 1, down: 1.2, y: -2.3 },
      { x: 27, w: 0.15, up: 0.2, down: 0.7, y: -3.7 },
    ];
    kit.add(loft(ribs, 28), paint, { smooth: true, shade: [0.62, 1.12] });
    strakes(kit, ribs, -17, 17, [0.45, -0.3], dark);
    // The hawk's head: a hood swept back from the beak over the bridge.
    const hood: Rib[] = [
      { x: -3, w: 1.6, up: 1.2, down: 1, y: 5.1 },
      { x: 3, w: 2.9, up: 2.2, down: 1.6, y: 4.6, square: 2.6 },
      { x: 9.5, w: 2.5, up: 1.7, down: 1.8, y: 3.6, square: 2.6 },
      { x: 15, w: 1, up: 0.7, down: 0.8, y: 2.5 },
    ];
    kit.add(loft(hood, 16), green, { smooth: true });
    ports(lamps, hood, 7.4, 12.2, 1.15, 0.2, [0.85, 0.42]);
    // Wings, half folded: swept back and down, in three long feathers.
    [
      [0, 1, green],
      [-3.4, 0.86, paint],
      [-6.6, 0.7, paint],
    ].forEach(([x, k, c], i) => {
      const n = k as number;
      const feather = fin([[4.5, 0], [-3.5, 0], [-11.5 * n, 11.5 * n], [-8 * n, 12 * n]], 0.7, 0.12).rotateX(Math.PI / 2);
      kit.pair(feather, c as string, { at: [x as number, 0.8 - i * 0.7, 5.2], turn: [0.38 + i * 0.1, 0, 0] });
    });
    // Tail: two canted fins.
    kit.pair(fin([[3, 0], [-5, 0], [-9, 8.2], [-5.4, 8.6]], 0.7, 0.12), green, { at: [-12.5, 3.6, 2.3], turn: [0.34, 0, 0] });
    thruster(kit, fire, [-20.5, 0.9, 0], 2.5, 5, dark);
    for (const s of [-1, 1]) thruster(kit, fire, [-17.5, -0.4, s * 5.5], 1.7, 8, dark);
    legs(kit, [[10, 3.2], [-9, 4.6]], -2.5, dark);
    const nozzles = lifts(kit, fire, [[7, 3.1], [-10, 3.7]], -4.6, 1.7, dark);
    ports(lamps, ribs, -13, 12, 1.7, 0.12);
    return { far: kit.far(2.4), hull: kit.build(), lamps: mergeGeometries(lamps.map((g) => g.toNonIndexed())), fire: mergeGeometries(fire), nozzles, mast: [-5, 4, 0] };
  },

  brute: () => {
    const kit = new Kit();
    const lamps: THREE.BufferGeometry[] = [];
    const fire: THREE.BufferGeometry[] = [];
    const paint = '#575049';
    const dark = '#2f2b29';
    const rust = '#7c4527';
    const ribs: Rib[] = [
      { x: -21, w: 6.4, up: 5.4, down: 4.6, y: 0.4, square: 6 },
      { x: -14, w: 7.6, up: 6.4, down: 4.8, y: 0.4, square: 6 },
      { x: 2, w: 7.6, up: 6, down: 4.8, y: 0.4, square: 6 },
      { x: 9, w: 6.6, up: 4.4, down: 4.8, square: 5 },
      { x: 17, w: 5.4, up: 2.6, down: 4.6, y: -0.4, square: 5 },
      { x: 21, w: 4.2, up: 1.2, down: 3.2, y: -1.6, square: 4 },
    ];
    kit.add(loft(ribs, 32), paint, { smooth: false, shade: [0.6, 1.08] });
    // Armour in great overlapping bands, and a ram under the bow.
    for (const [x, k] of [[-17, 1.02], [-11, 1.08], [-5, 1.09], [1, 1.07]]) {
      const w = 7.5 * k;
      kit.pair(box(4.6, 7.6, 0.8), rust, { at: [x, 0.6, w], turn: [-0.08, 0.05, 0], shade: [0.65, 1.1] });
      kit.add(box(4.4, 0.8, 12.6), paint, { at: [x, 7, 0], shade: [0.8, 1.15] });
    }
    kit.add(fin([[0, 0], [7.5, -1], [7.5, -2.6], [-3, -4.4], [-6, -1]], 5.6, 0.4), dark, { at: [17, -1.5, 0] });
    // The bridge: a squat block with a slit for eyes, and stacks behind it.
    kit.add(loft([
      { x: -7, w: 4.4, up: 3.2, down: 2, y: 7.6, square: 6 },
      { x: 1, w: 4.2, up: 3, down: 2, y: 7.4, square: 6 },
      { x: 5, w: 3.2, up: 1.2, down: 2, y: 6.4, square: 5 },
    ], 20), dark, { shade: [0.8, 1.2] });
    lamps.push(new THREE.BoxGeometry(0.5, 0.5, 5.4).translate(3.6, 8.5, 0));
    for (const [x, z, h] of [[-10, 2.6, 7], [-13, 2.8, 8.6], [-16, 2.6, 6.4]]) {
      kit.pair(new THREE.CylinderGeometry(0.95, 1.25, h, 10), dark, { at: [x, 6.4 + h / 2, z], smooth: true });
      for (const s of [1, -1]) fire.push(new THREE.CircleGeometry(0.7, 10).rotateX(-Math.PI / 2).translate(x, 6.45 + h, z * s));
    }
    for (const [y, z] of [[2.8, 3.4], [2.8, -3.4], [-1.8, 3.4], [-1.8, -3.4]]) thruster(kit, fire, [-22, y, z], 2.3, 4, dark);
    legs(kit, [[12, 5.4], [-2, 6.4], [-16, 6]], -3, dark);
    const nozzles = lifts(kit, fire, [[8, 3.4], [-11, 3.6]], -5.2, 2.1, dark);
    ports(lamps, ribs, 4, 16, 2.2, -0.1, [0.9, 0.3]);
    return { far: kit.far(2.4), hull: kit.build(), lamps: mergeGeometries(lamps.map((g) => g.toNonIndexed())), fire: mergeGeometries(fire), nozzles, mast: [-4, 10, 0] };
  },

  lion: () => {
    const kit = new Kit();
    const lamps: THREE.BufferGeometry[] = [];
    const fire: THREE.BufferGeometry[] = [];
    const paint = '#8b8791';
    const dark = '#3d3a44';
    const gilt = '#b8873c';
    const ribs: Rib[] = [
      { x: -20, w: 3.4, up: 5, down: 3.2, y: 0.6, square: 2.4 },
      { x: -15, w: 5.4, up: 8.6, down: 4, y: 0.4, square: 2.4 },
      { x: -5, w: 6.2, up: 7.4, down: 4.4, square: 2.3 },
      { x: 6, w: 5.4, up: 5, down: 4.2, square: 2.2 },
      { x: 15, w: 3.6, up: 3.2, down: 3.2, y: -0.2 },
      { x: 23, w: 1.4, up: 1.3, down: 1.3, y: -0.2 },
      { x: 28, w: 0.12, up: 0.12, down: 0.12, y: 0.1 },
    ];
    kit.add(loft(ribs, 32), paint, { smooth: true, shade: [0.62, 1.12] });
    // Gilded ribs standing off the hull, like a mane behind the head.
    for (const x of [-16, -12.5, -9, -5.5, -2, 1.5, 5]) {
      const N = 14;
      for (let k = 0; k < N; k++) {
        const u0 = -0.7 + (1.7 * k) / N;
        const u1 = -0.7 + (1.7 * (k + 1)) / N;
        const a = skin(ribs, x, Math.min(u0, 0.999));
        const b = skin(ribs, x, Math.min(u1, 0.999));
        kit.pair(box(0.55, Math.hypot(b.y - a.y, b.z - a.z) * 1.08, 0.7), gilt, { at: [x, (a.y + b.y) / 2, (a.z + b.z) / 2], turn: [Math.atan2(b.z - a.z, b.y - a.y), 0, 0] });
      }
    }
    // The sail: a tall blade of a tower with lit galleries.
    kit.add(fin([[6, 0], [-7, 0], [-11.5, 11.5], [-7.5, 12.5]], 2.2, 0.4), paint, { at: [-6, 6, 0], shade: [0.7, 1.2] });
    kit.add(fin([[1.4, 0], [-1.4, 0], [-4, 7], [-3, 7.2]], 0.5, 0.1), gilt, { at: [-14.6, 17, 0] });
    for (let i = 0; i < 3; i++) for (const s of [1, -1]) lamps.push(new THREE.BoxGeometry(3.6 - i * 0.7, 0.38, 0.2).translate(-9.5 - i * 1.6, 9.2 + i * 2.5, s * 1.15));
    kit.pair(fin([[5, 0], [-4, 0], [-9, 7], [-7, 7.4]], 0.6, 0.12).rotateX(Math.PI / 2), dark, { at: [-10, -0.4, 4.6], turn: [0.2, 0, 0] });
    thruster(kit, fire, [-20.6, 0.8, 0], 2.7, 4.6, dark);
    for (const s of [-1, 1]) thruster(kit, fire, [-18, 4.8, s * 2.6], 1.4, 5, gilt);
    legs(kit, [[9, 3.6], [-3, 4.8], [-14, 4]], -2.6, dark);
    const nozzles = lifts(kit, fire, [[6, 2.8], [-9, 3.3]], -4.8, 1.7, dark);
    ports(lamps, ribs, -14, 17, 1.5, 0.05);
    ports(lamps, ribs, -11, 6, 2, 0.42);
    return { far: kit.far(2.4), hull: kit.build(), lamps: mergeGeometries(lamps.map((g) => g.toNonIndexed())), fire: mergeGeometries(fire), nozzles, mast: [-4, 6, 0] };
  },

  hauler: () => {
    const kit = new Kit();
    const lamps: THREE.BufferGeometry[] = [];
    const fire: THREE.BufferGeometry[] = [];
    const paint = '#81786a';
    const dark = '#3d3935';
    const patch = ['#6d7f86', '#8d6a45', '#77745f', '#5f6a5c'];
    // A frame, with holds and tanks of all makes slung along it.
    for (const [y, z] of [[2.4, 2.4], [-2.2, 2.4]]) kit.pair(box(34, 0.7, 0.7), dark, { at: [-2, y, z] });
    for (let x = -18; x <= 14; x += 4) {
      kit.add(box(0.6, 5.2, 5.4), dark, { at: [x, 0.1, 0] });
      kit.pair(box(5.8, 0.35, 0.35), dark, { at: [x + 2, 0.1, 2.5], turn: [0, 0, x % 8 ? 0.86 : -0.86] });
    }
    for (const [x, y, z, r, len, c] of [[-10, 1.2, 5.4, 3, 11, 0], [2.4, 1.6, 5, 2.7, 9.5, 1]] as const) {
      kit.pair(new THREE.CapsuleGeometry(r, len - r * 2, 6, 16).rotateZ(Math.PI / 2), patch[c], { at: [x, y, z], smooth: true, shade: [0.65, 1.12] });
      for (const k of [-0.28, 0, 0.28]) kit.pair(new THREE.TorusGeometry(r + 0.08, 0.2, 5, 18).rotateY(Math.PI / 2), dark, { at: [x + len * k, y, z], smooth: true });
    }
    for (const [x, w, h, d, c] of [[-13, 6, 4.4, 6.4, 2], [-6.4, 5.6, 3.6, 7, 3], [-0.4, 5, 4.8, 6, 1]] as const) kit.add(box(w, h, d), patch[c], { at: [x, 2.6 + h / 2, 0], shade: [0.7, 1.1] });
    // The cab, out in front.
    const cab: Rib[] = [
      { x: 13, w: 3.8, up: 4, down: 3.4, square: 4 },
      { x: 18, w: 4, up: 3.8, down: 3.6, square: 4 },
      { x: 23, w: 3, up: 1.8, down: 3, y: -0.3, square: 3.4 },
      { x: 25, w: 1.8, up: 0.6, down: 1.6, y: -0.9, square: 3 },
    ];
    kit.add(loft(cab, 24), paint, { smooth: true, shade: [0.65, 1.12] });
    lamps.push(new THREE.BoxGeometry(0.5, 0.8, 4).translate(22, 2.2, 0));
    ports(lamps, cab, 14, 20, 1.6, 0.25);
    for (let x = -16; x < 2; x += 3.1) for (const s of [1, -1]) lamps.push(new THREE.BoxGeometry(0.5, 0.5, 0.3).translate(x, 4.6, s * 3.4));
    for (const [y, z] of [[2.2, 3.6], [2.2, -3.6], [-1.8, 0]]) thruster(kit, fire, [-21, y, z], 2.4, 5, dark);
    legs(kit, [[11, 3], [-14, 3.4]], -2, dark);
    const nozzles = lifts(kit, fire, [[9, 3], [-12, 3]], -3.8, 2, dark);
    return { far: kit.far(2.4), hull: kit.build(), lamps: mergeGeometries(lamps.map((g) => g.toNonIndexed())), fire: mergeGeometries(fire), nozzles, mast: [-5, 6, 0] };
  },

  lance: () => {
    const kit = new Kit();
    const lamps: THREE.BufferGeometry[] = [];
    const fire: THREE.BufferGeometry[] = [];
    const paint = '#5b4a52';
    const dark = '#2c2529';
    const red = '#8a2a22';
    const ribs: Rib[] = [
      { x: -18, w: 2.6, up: 2.2, down: 2, square: 2.6 },
      { x: -10, w: 4.4, up: 3.2, down: 2.6, square: 2.2 },
      { x: 2, w: 3.4, up: 2.6, down: 2.2, square: 2 },
      { x: 16, w: 1.5, up: 1.2, down: 1.1 },
      { x: 30, w: 0.1, up: 0.1, down: 0.1 },
    ];
    kit.add(loft(ribs, 20), paint, { smooth: true, shade: [0.6, 1.12] });
    // Blades: a long pair forward, a short pair aft, and one on its back.
    kit.pair(fin([[9, 0], [-9, 0], [-17, 12], [-15.4, 12.2], [-4, 5]], 0.6, 0.14).rotateX(Math.PI / 2), red, { at: [-3, 0, 2.6], turn: [0.14, 0, 0] });
    kit.pair(fin([[3, 0], [-4, 0], [-9, 6], [-8, 6.2]], 0.5, 0.12), dark, { at: [-12, 1.2, 1.8], turn: [0.7, 0, 0] });
    kit.add(fin([[8, 0], [-8, 0], [-13, 5], [-11, 5.2]], 0.6, 0.14), red, { at: [-6, 2.2, 0] });
    for (const s of [-1, 1]) thruster(kit, fire, [-17, 0, s * 2.6], 1.9, 6, dark);
    legs(kit, [[8, 1.8], [-10, 3]], -1.4, dark);
    const nozzles = lifts(kit, fire, [[6, 1.6], [-9, 2.4]], -2.6, 1.3, dark);
    ports(lamps, ribs, -8, 13, 1.8, 0.2, [1.1, 0.24]);
    return { far: kit.far(2.4), hull: kit.build(), lamps: mergeGeometries(lamps.map((g) => g.toNonIndexed())), fire: mergeGeometries(fire), nozzles, mast: [-4, 3, 0] };
  },
};

const built = new Map<ShipStyle, ShipModel>();
/** A ship's geometry, built once however many of them fly. */
export function shipModel(style: ShipStyle): ShipModel {
  let m = built.get(style);
  if (!m) built.set(style, (m = MODELS[style]()));
  return m;
}
export const shipLamps = (style: ShipStyle): THREE.Material => LAMPS[style];

export interface Ship {
  group: THREE.Group;
  /** Where its lift engines blow from. */
  engines: THREE.Object3D[];
  /** The glow in its engines. */
  engineMat: THREE.MeshBasicMaterial;
  /** How hard its engines burn: 0 cold, 1 full. */
  burn(k: number): void;
}

/** A tongue of flame, one long, hanging from the origin down -Y: bright at the root, gone at the tip. */
const FLAME = (() => {
  const g = new THREE.CylinderGeometry(1, 0.35, 1, 14, 5, true).translate(0, -0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const k = (1 + p.getY(i)) ** 1.8;
    col.set([k * 0.55, k * 0.78, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
})();

/** A ship about 45 long, nose along +X, its feet `SHIP_STANDS` below its middle. */
export function buildShip(style: ShipStyle, banner = false): Ship {
  const model = shipModel(style);
  const group = new THREE.Group();
  const engineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#a9d4ff') });
  group.add(new THREE.Mesh(model.hull, hullMetal), new THREE.Mesh(model.lamps, LAMPS[style]), new THREE.Mesh(model.fire, engineMat));
  const engines = model.nozzles.map((at) => {
    const o = new THREE.Object3D();
    o.position.set(...at);
    group.add(o);
    return o;
  });
  // The lift engines' flames.
  const flame = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const flames = new THREE.InstancedMesh(FLAME, flame, model.nozzles.length);
  flames.frustumCulled = false;
  group.add(flames);
  const m = new THREE.Matrix4();
  const burn = (k: number) => {
    engineMat.color.setRGB(0.66, 0.83, 1).multiplyScalar(0.35 + 2 * k);
    flame.color.setScalar(1.5 * k);
    flames.visible = k > 0.02;
    if (!flames.visible) return;
    model.nozzles.forEach(([x, y, z], i) => {
      const flicker = 0.85 + Math.random() * 0.3;
      flames.setMatrixAt(i, m.makeScale(1.35, (2 + 11 * k) * flicker, 1.35).setPosition(x, y + 1.2, z));
    });
    flames.instanceMatrix.needsUpdate = true;
  };
  burn(0);
  if (banner) {
    // A mast on its back, the banner streaming aft along the hull.
    const [x, y, z] = model.mast;
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.32, 15, 6).translate(0, 7.5, 0), new THREE.MeshStandardMaterial({ color: '#3c3b3a', metalness: 0.5, roughness: 0.5 }));
    mast.position.set(x, y, z);
    const flag = createBanner('flag', 13, 6.8);
    flag.position.set(x, y + 11.2, z);
    flag.rotation.y = Math.PI;
    group.add(mast, flag);
  }
  return { group, engines, engineMat, burn };
}
