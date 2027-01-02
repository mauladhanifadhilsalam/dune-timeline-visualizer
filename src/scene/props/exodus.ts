import * as THREE from 'three';
import { deadTree } from '../forest';
import { Crowd, Trail } from './crowd';
import { people } from './figure';
import { Kit, box, fin, glow, lights, loft } from './kit';
import { NoShip } from './noship';
import type { Particles } from './particles';
import { SHIP_STANDS, buildShip, type Ship, type ShipStyle } from './ships';
import { surface } from './surface';

const SCALE = 5;

/** One ship's turn on the field, in seconds: down, loading, away; and then the next takes its place. */
const TURN = 46;
const DOWN = 8;
const DOORS = 10.5;
const LIFT = 31;
const CLEAR = 45;

interface Berth extends Ship {
  slot: THREE.Vector3;
  heading: number;
  phase: number;
  trail: Trail;
  ramp: THREE.Object3D;
}

/** The ramp let down from a ship's side: where it hangs from, against the ship's middle, and how long it is. */
const SILL = new THREE.Vector3(2, -3.6, 4.5);
const RAMP = 17;
const RAMP_TILT = Math.asin((SHIP_STANDS + SILL.y) / RAMP);

/** Where each stands on the field, how it is turned, and what it is: whatever would fly. */
const BERTHS: { at: [number, number]; heading: number; style: ShipStyle; from: [number, number] }[] = [
  { at: [-92, 4], heading: 0.34, style: 'hauler', from: [-116, 92] },
  { at: [-34, -20], heading: 0.12, style: 'lion', from: [-54, 96] },
  { at: [34, 8], heading: -0.1, style: 'hauler', from: [2, 94] },
  { at: [92, -16], heading: -0.28, style: 'brute', from: [74, 92] },
  { at: [58, -74], heading: 0.2, style: 'hauler', from: [96, 84] },
];
/** How many go aboard each, and how fast they walk. */
const ABOARD = 30;
const PACE = 7;
/** The no-ship's berth, how large it is drawn, and its own longer turn. */
const HIDDEN = { x: -48, z: -92, scale: 0.5, heading: 0.1 };
const HIDDEN_TURN = 52;
const HIDDEN_LIFT = 24;
const HIDDEN_GONE = 33;
const HIDDEN_BACK = 46;
const HIDDEN_ABOARD = 18;

const RAGS = ['#6b5540', '#4a4038', '#7f6a4e', '#574a55', '#5d6257', '#80583c', '#494c58', '#907a5c'];

const ease = THREE.MathUtils.smoothstep;

/** What is being left behind or taken along: crates, bales and bundles in heaps, handcarts, low tents. */
function buildBaggage(): THREE.Mesh {
  const kit = new Kit();
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const paint = ['#8a6b48', '#6b5a47', '#77705a', '#5c4636', '#94805f'];
  const heaps: [number, number][] = [[-128, 78], [-92, 101], [-72, 82], [-30, 104], [-14, 84], [26, 100], [44, 80], [62, 102], [100, 98], [118, 76]];
  for (const [x, z] of heaps) {
    for (let i = 0; i < 11; i++) {
      const s = 1.1 + rand() * 1.2;
      const [px, pz] = [x + (rand() - 0.5) * 10, z + (rand() - 0.5) * 6];
      const up = i > 6 ? 1.6 : 0;
      if (i % 3) kit.add(box(s * 1.4, s, s), paint[i % 5], { at: [px, s / 2 + up, pz], turn: [0, rand() * 3, 0], shade: [0.65, 1.08] });
      else kit.add(new THREE.IcosahedronGeometry(1, 1), paint[(i + 2) % 5], { at: [px, s * 0.5 + up, pz], scale: [s * 0.8, s * 0.6, s * 0.75], smooth: true, shade: [0.6, 1.1] });
    }
  }
  for (const [x, z, a] of [[-106, 88, 0.4], [-40, 88, -0.5], [58, 90, 0.2]]) {
    kit.add(box(8, 0.5, 4.2), '#6f5338', { at: [x, 2.1, z], turn: [0, a, 0.1] });
    for (const s of [-1, 1]) kit.add(new THREE.TorusGeometry(1.7, 0.25, 5, 14), '#4b3a2b', { at: [x + Math.sin(a) * 2.4 * s, 1.8, z + Math.cos(a) * 2.4 * s], turn: [0, a, 0], smooth: true });
    kit.add(box(2.6, 1.8, 2.6), '#7d6a50', { at: [x, 3.2, z], turn: [0, a + 0.3, 0.1] });
  }
  for (const [x, z, r] of [[-140, 60, 7], [-146, 88, 6], [128, 98, 7], [136, 74, 6.4], [-60, 112, 5.6]]) {
    kit.add(new THREE.ConeGeometry(r, r * 0.95, 7, 1).translate(0, r * 0.47, 0), '#8b7658', { at: [x, 0, z], turn: [0, x, 0], shade: [0.6, 1.1] });
  }
  return kit.mesh(surface({ grain: 'plain', dust: 0.35, vertexColors: true, roughness: 0.95 }));
}

/** What the sand has left of Leto II's forest, at the edge of the field: some standing, some down. */
function buildSnags(): THREE.Mesh {
  const kit = new Kit();
  const trees = [deadTree('pine', 0), deadTree('broad', 0), deadTree('pine', 1)];
  for (const [i, x, z, turn, over, k] of [
    [0, -118, 124, 0.4, 0.09, 1.05], [1, -96, 132, 2.1, 1.38, 0.9], [2, 84, 128, 1.2, 1.4, 1], [1, 122, 122, 0.2, -0.12, 0.95], [0, 6, 136, 2.8, 1.42, 0.7], [2, -160, 100, 2, 0.14, 1], [1, 156, 60, 1, 0.1, 1.1],
  ] as const) {
    const c = new THREE.Color('#7d6a58').offsetHSL(0, 0, (x % 7) * 0.006);
    kit.add(trees[i], c, { at: [x, -1.2, z], turn: [0, turn, over], scale: k, smooth: true, shade: [0.7, 1.1] });
  }
  return kit.mesh(surface({ grain: 'plain', dust: 0.45, vertexColors: true, roughness: 0.95 }));
}

/** Lamps on masts along the lanes, to walk by. */
const MASTS: [number, number][] = [[-122, 44], [-66, 40], [-6, 46], [62, 42], [122, 40], [-118, -50], [12, -58], [118, -58]];

/** What is seen of the rest of it: ships going up all along the horizon, small with distance. */
const FAR = 66;
/** How long one climbs before it is out of the sky. */
const FAR_TURN = 30;

/** Two ships as they look from miles off: a barge and a dart, only their outlines, nose along +X. */
function farShips(): THREE.BufferGeometry[] {
  const rib = (x: number, w: number, up: number, down = up) => ({ x, w, up, down, square: 3 });
  const barge = new Kit().add(loft([rib(-20, 5, 5), rib(12, 5.4, 5.4), rib(23, 2.4, 1.6, 3)], 6), '#fff').add(box(9, 7, 6), '#fff', { at: [-11, 7, 0] }).add(box(12, 2.4, 15), '#fff', { at: [-6, -1, 0] });
  const dart = new Kit().add(loft([rib(-20, 3.6, 4.4), rib(-4, 5.4, 5), rib(26, 0.3, 0.3)], 6), '#fff').add(fin([[5, 0], [-9, 0], [-14, 13], [-10, 13]], 1.6), '#fff', { at: [-5, 3, 0] });
  return [barge.build(), dart.build()];
}

/** The streak under a climbing ship: a long thin flame, bright at its head, gone at its foot. */
function streakGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.5, 0.12, 1, 5, 6, true).translate(0, -0.5, 0);
  const pos = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const k = (1 + pos.getY(i)) ** 3;
    col.set([k * 0.62, k * 0.8, k], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/**
 * The Scattering: a people leaving. On a field of packed sand, whatever would fly comes down, fills
 * and goes, one after another, and columns of people walk out to it past the heaps of what they
 * cannot take. One of the ships is an Ixian no-ship: as it climbs its field comes up, and it is
 * not there. Behind, all along the horizon, more go up than can be counted. The books tell of it
 * only from long afterwards; the field and the ships are our own. Local frame as other pieces: X
 * along the path, -Z into the background.
 */
export class Exodus {
  readonly group = new THREE.Group();
  private readonly berths: Berth[];
  private readonly crowd = new Crowd(BERTHS.length * ABOARD + HIDDEN_ABOARD, { cloak: '#ffffff', cloaks: RAGS });
  private readonly hidden = new NoShip();
  private readonly hiddenTrail = new Trail([[-128, 86], [-132, 20], [-84, -40], [HIDDEN.x + 10, -52], [HIDDEN.x + 11, HIDDEN.z + 16]].map(([x, z]) => new THREE.Vector2(x, z)));
  private readonly far: { from: THREE.Vector3; drift: THREE.Vector3; phase: number; big: number }[] = [];
  /** Two kinds of hull, turn about. */
  private readonly farHulls: THREE.InstancedMesh[];
  private readonly farStreaks: THREE.InstancedMesh;
  private readonly p = { x: 0, z: 0, yaw: 0 };
  private readonly tmp = new THREE.Vector3();
  private readonly way = new THREE.Vector3();
  private readonly o = new THREE.Object3D();
  private debt = 0;

  constructor() {
    const ringGeo = new THREE.BoxGeometry(1.2, 0.4, 1.2);
    const lamp = glow('#ffd28a', 1.8);
    const rings: THREE.Vector3[] = [];
    const rampGeo = new THREE.BoxGeometry(5.4, 0.5, RAMP).translate(0, 0, RAMP / 2);
    const plate = surface({ grain: 'hull', dust: 0.3, color: '#5c554c', metalness: 0.4, roughness: 0.6 });
    this.berths = BERTHS.map(({ at: [x, z], heading, style, from }, i) => {
      const ship = buildShip(style);
      this.group.add(ship.group);
      for (let k = 0; k < 10; k++) rings.push(new THREE.Vector3(x + Math.cos((k / 10) * Math.PI * 2) * 25, 0.3, z + Math.sin((k / 10) * Math.PI * 2) * 25));
      // Down the lanes between the berths, and to the ship's side, where its ramp is.
      const off = (dx: number, dz: number) => new THREE.Vector2(x + dx * Math.cos(heading) + dz * Math.sin(heading), z - dx * Math.sin(heading) + dz * Math.cos(heading));
      const trail = new Trail([new THREE.Vector2(...from), off(SILL.x, 58).lerp(new THREE.Vector2(...from), 0.35), off(SILL.x, SILL.z + RAMP + 6), off(SILL.x, SILL.z)]);
      const ramp = new THREE.Mesh(rampGeo, plate);
      ramp.position.copy(SILL);
      ship.group.add(ramp);
      return { ...ship, slot: new THREE.Vector3(x, SHIP_STANDS, z), heading, phase: (i * 2 * TURN) / BERTHS.length, trail, ramp };
    });
    this.group.add(lights(rings, ringGeo, lamp), this.crowd.group);

    this.hidden.group.scale.setScalar(HIDDEN.scale);
    this.hidden.group.rotation.y = HIDDEN.heading;
    this.group.add(this.hidden.group);

    const kit = new Kit();
    for (const [x, z] of MASTS) {
      kit.add(new THREE.CylinderGeometry(0.28, 0.45, 19, 6).translate(0, 9.5, 0), '#5b5048', { at: [x, 0, z], shade: [0.6, 1.1] });
      kit.add(box(3.4, 0.4, 0.4), '#5b5048', { at: [x, 18.6, z] });
    }
    this.group.add(kit.mesh(surface({ grain: 'plain', vertexColors: true, metalness: 0.4, roughness: 0.6 })), buildBaggage(), buildSnags());
    this.group.add(lights(MASTS.flatMap(([x, z]) => [-1.6, 1.6].map((d) => new THREE.Vector3(x + d, 18.1, z))), new THREE.SphereGeometry(0.62, 8, 6), glow('#ffe0a6', 2)));

    // Those still waiting for a place, in knots among their baggage; some sitting.
    let seed = 41;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const stand: { x: number; y: number; z: number; yaw: number; k: number }[] = [];
    const sit: typeof stand = [];
    for (const [x, z, n] of [[-104, 97, 13], [-58, 101, 12], [-4, 98, 14], [50, 97, 13], [86, 95, 11], [-134, 74, 7]]) {
      for (let i = 0; i < n; i++) {
        const [px, pz] = [x + (rand() + rand() - 1) * 21, z + (rand() - 0.5) * 15];
        const yaw = Math.PI + (rand() - 0.5) * 1.5;
        if (rand() < 0.3) sit.push({ x: px, y: -1.8, z: pz, yaw, k: SCALE });
        else stand.push({ x: px, y: 0, z: pz, yaw, k: SCALE * (0.72 + rand() * 0.34) });
      }
    }
    const half = Math.ceil(stand.length / 2);
    this.group.add(...people(stand.slice(0, half), '#6a553f'), ...people(stand.slice(half), '#4b434a'), ...people(sit, '#54483b', 0.28));

    // Far off: only the hulls and the light of their engines.
    const dim = new THREE.MeshBasicMaterial({ color: '#54323a', fog: false });
    this.farHulls = farShips().map((ship) => new THREE.InstancedMesh(ship, dim, FAR / 2));
    this.farStreaks = new THREE.InstancedMesh(
      streakGeometry(),
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }),
      FAR,
    );
    for (const mesh of [...this.farHulls, this.farStreaks]) {
      mesh.frustumCulled = false;
      mesh.userData.noShadow = true;
      this.group.add(mesh);
    }
    for (let i = 0; i < FAR; i++) {
      // From a few great fields along the horizon, each fanning out its own way: they do not go together.
      const port = i % 6;
      const x = -760 + port * 300 + (rand() - 0.5) * 190;
      const z = -420 - ((port * 37) % 5) * 120 - rand() * 170;
      this.far.push({ from: new THREE.Vector3(x, -6, z), drift: new THREE.Vector3(x * 0.42 + (rand() - 0.5) * 340, 330 + rand() * 130, -60 - rand() * 220), phase: rand() * FAR_TURN, big: 0.42 + rand() * 0.4 });
    }
  }

  /** Pose one of the field's ships, `u` seconds into its turn; returns its thrust. */
  private pose(b: Berth, u: number): number {
    const g = b.group;
    b.ramp.rotation.x = -1.45 + (RAMP_TILT + 1.45) * ease(u, DOWN, DOORS) * (1 - ease(u, LIFT - 2.2, LIFT - 0.4));
    if (u < DOWN) {
      const rest = (1 - u / DOWN) ** 2;
      g.position.set(b.slot.x - 70 * rest, b.slot.y + 210 * rest, b.slot.z - 120 * rest);
      g.rotation.set(0, b.heading, 0.2 * rest);
      g.scale.setScalar(Math.max(ease(u, 0, 1.6), 0.001));
      return 0.7 + 0.3 * (u / DOWN);
    }
    if (u < LIFT) {
      g.position.copy(b.slot);
      g.rotation.set(0, b.heading, 0);
      g.scale.setScalar(1);
      return Math.max(1 - (u - DOWN) / 1.6, ease(u, LIFT - 1.6, LIFT));
    }
    const s = u - LIFT;
    g.position.set(b.slot.x + 0.42 * s * s, b.slot.y + 2.5 * s * s, b.slot.z - 0.75 * s * s);
    g.rotation.set(0, b.heading, Math.min(s / 7, 1) * 0.32);
    g.scale.setScalar(Math.max(1 - ease(u, CLEAR - 3, CLEAR), 0.001));
    return u < CLEAR ? 1 : 0;
  }

  /** Someone on the way aboard, `left` seconds from the ship's side: across the field and up the ramp. */
  private walk(i: number, trail: Trail, left: number, sill: number): void {
    const d = trail.length - left * PACE;
    if (left < 0 || d < 0) return this.crowd.hide(i);
    trail.at(d, this.p);
    const off = ((i * 29) % 11) / 11 - 0.5;
    // Up the ramp over the last few steps, drawing together to do it.
    const up = THREE.MathUtils.clamp(1 - (left * PACE) / RAMP, 0, 1);
    const spread = 7 * off * (1 - ease(d, trail.length - 26, trail.length - 10));
    const step = Math.abs(Math.sin(left * 5 + i));
    const k = SCALE * (0.8 + 0.24 * (((i * 7) % 10) / 10)) * ease(d, 0, 5);
    this.crowd.put(i, this.p.x + Math.cos(this.p.yaw) * spread, sill * up + step * 0.3, this.p.z - Math.sin(this.p.yaw) * spread, this.p.yaw, k, 0.1);
  }

  update(time: number, dt: number, dust: Particles, exhaust: Particles): void {
    if (!this.group.visible) return;
    this.debt += dt * 40;
    const emit = Math.floor(this.debt);
    this.debt -= emit;
    this.berths.forEach((b, n) => {
      const u = (time + b.phase) % TURN;
      const thrust = this.pose(b, u);
      b.burn(thrust);
      for (let i = 0; i < ABOARD; i++) {
        const board = DOORS + ((i + ((i * 7) % 5) * 0.16) / ABOARD) * (LIFT - 2.8 - DOORS);
        this.walk(n * ABOARD + i, b.trail, (board - u + TURN) % TURN, SHIP_STANDS + SILL.y);
      }
      if (thrust > 0.25 && u < CLEAR - 3) this.blow(b, u, thrust, emit, time, dust, exhaust);
    });
    this.hide(time);
    this.crowd.commit();
    this.horizon(time);
  }

  /** Its lift engines blowing, and the sand they lift off the field while it is low. */
  private blow(b: Berth, u: number, thrust: number, emit: number, time: number, dust: Particles, exhaust: Particles): void {
    const height = b.group.position.y - b.slot.y;
    const r = Math.random;
    for (let e = 0; e < emit; e++) {
      b.engines[(e + Math.floor(time * 13)) % b.engines.length].getWorldPosition(this.tmp);
      exhaust.emit(this.tmp.x + (r() - 0.5) * 1.5, this.tmp.y, this.tmp.z + (r() - 0.5) * 1.5, (r() - 0.5) * 6, -28 - r() * 18, (r() - 0.5) * 6, 0.45 + r() * 0.35, (0.9 + r() * 1.1) * thrust);
      if (height > 40 || e % 2 || u > LIFT + 5) continue;
      this.group.localToWorld(this.tmp.set(b.slot.x, 1, b.slot.z));
      const a = r() * Math.PI * 2;
      dust.emit(this.tmp.x + Math.cos(a) * 14, this.tmp.y, this.tmp.z + Math.sin(a) * 14, Math.cos(a) * 22, 3 + r() * 5, Math.sin(a) * 22, 2.2, 14 + r() * 10);
    }
  }

  /** The no-ship: fills, lifts without a sound or a flame, and is gone; and is there again, on the ground. */
  private hide(time: number): void {
    const u = time % HIDDEN_TURN;
    const s = Math.max(u - HIDDEN_LIFT, 0);
    const home = u > HIDDEN_GONE + 3;
    const g = this.hidden.group;
    g.position.set(HIDDEN.x + (home ? 0 : 0.4 * s * s), home ? 0 : 0.68 * s * s, HIDDEN.z - (home ? 0 : 0.3 * s * s));
    this.hidden.veil(home ? 1 - ease(u, HIDDEN_BACK, HIDDEN_BACK + 3) : ease(u, HIDDEN_GONE - 3.2, HIDDEN_GONE));
    this.hidden.update(time);
    for (let i = 0; i < HIDDEN_ABOARD; i++) {
      const board = (i / HIDDEN_ABOARD) * (HIDDEN_LIFT - 3) + 1;
      this.walk(BERTHS.length * ABOARD + i, this.hiddenTrail, (board - u + HIDDEN_TURN) % HIDDEN_TURN, 4);
    }
  }

  /** The rest of them, along the horizon. */
  private horizon(time: number): void {
    const { o, way } = this;
    this.far.forEach((f, i) => {
      const u = (time + f.phase) % FAR_TURN;
      const k = u / FAR_TURN;
      // Slow off the ground, then away.
      const rise = k * k;
      o.position.copy(f.from).addScaledVector(f.drift, rise);
      const lit = ease(u, 0, 1.5) * (1 - ease(k, 0.8, 1));
      const size = f.big * (0.3 + 0.7 * lit);
      o.rotation.set(0, f.drift.x < 0 ? Math.PI - 0.3 : 0.3, 0.3 * k);
      o.scale.setScalar(Math.max(size * lit, 0.001));
      o.updateMatrix();
      this.farHulls[i % 2].setMatrixAt(Math.floor(i / 2), o.matrix);
      way.set(f.drift.x * 2 * k, f.drift.y * 2 * k + 30, f.drift.z * 2 * k).normalize();
      o.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP, way);
      o.scale.set(5.5 * size * lit + 0.001, (14 + 130 * k) * lit + 0.001, 5.5 * size * lit + 0.001);
      o.updateMatrix();
      this.farStreaks.setMatrixAt(i, o.matrix);
    });
    for (const hulls of this.farHulls) hulls.instanceMatrix.needsUpdate = true;
    this.farStreaks.instanceMatrix.needsUpdate = true;
  }
}
