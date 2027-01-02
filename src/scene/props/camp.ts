import * as THREE from 'three';
import { Trail } from './crowd';
import { Fires } from './fire';
import { Kit, box, fin, glow, lights } from './kit';
import type { Particles } from './particles';
import { SHIP_STANDS, hullMetal, shipLamps, shipModel } from './ships';
import { surface } from './surface';
import { Bursts, Shrapnel } from './warfare';

/** The ring the Emperor's frigates stand on, about the camp's centre: semi-axes and count. */
export const CAMP_RING = { x: 62, z: 44, frigates: 7 };
/** The levelled ground under it all. */
export const CAMP_PAD = 114;
/** The hutment at its centre: its semi-axes on the ground. */
const HUT = { x: 31, z: 24, h: 13 };
/** The frigates' size, against the ships' own. */
const SIZE = 0.72;

/** Seconds from a frigate's being hit: its legs give, it comes down, and it has stopped sinking. */
const GIVES = 0.7;
export const FRIGATE_DOWN = 2.7;
const SETTLED = 12;

const ss = THREE.MathUtils.smoothstep;

/**
 * How far over a frigate is (0 upright, 1 on its side) and how deep in the sand (0 on it, 1 as deep
 * as it goes), `t` seconds after it was hit: a shudder, the legs on one side go, and it comes over
 * faster and faster, strikes, rocks once, and the sand takes it.
 */
export function fallAt(t: number): { over: number; sunk: number } {
  if (t <= 0) return { over: 0, sunk: 0 };
  const shudder = 0.05 * ss(t, 0, 0.3);
  if (t < FRIGATE_DOWN) return { over: shudder + (1 - shudder) * THREE.MathUtils.clamp((t - GIVES) / (FRIGATE_DOWN - GIVES), 0, 1) ** 2.4, sunk: 0 };
  const s = t - FRIGATE_DOWN;
  return { over: 1 - 0.07 * Math.exp(-3 * s) * Math.abs(Math.sin(6.5 * s)), sunk: 1 - (1 - Math.min(s / (SETTLED - FRIGATE_DOWN), 1)) ** 2.5 };
}

/** How each comes down, going round the ring: which way it rolls and how far, and its nose with it. */
const FALLS: { roll: number; pitch: number }[] = [
  { roll: 1.12, pitch: -0.2 },
  { roll: -1.3, pitch: 0.12 },
  { roll: 1.2, pitch: -0.14 },
  { roll: -1.05, pitch: -0.24 },
  { roll: 1.3, pitch: 0.16 },
  { roll: -1.2, pitch: -0.2 },
  { roll: 1.1, pitch: -0.26 },
];

interface Frigate {
  x: number;
  z: number;
  /** Which way round the ring it stands, and which way its nose points: outward. */
  at: number;
  roll: number;
  pitch: number;
  /** When it was hit, on the battle's clock; null while it stands. */
  hit: number | null;
  /** It has struck the ground. */
  struck: boolean;
}

/** Where the Sardaukar stand in their ranks, and which way each faces: four blocks on the near side of the hutment. */
export const CAMP_RANKS: { at: THREE.Vector2; faces: number }[] = (
  [
    [-24, 38, 0.25],
    [24, 38, -0.25],
    [-45, 10, 1.2],
    [45, 10, -1.2],
  ] as const
).flatMap(([cx, cz, yaw]) =>
  Array.from({ length: 18 }, (_, i) => {
    const x = ((i % 6) - 2.5) * 2.5;
    const z = (Math.floor(i / 6) - 1) * 2.7;
    return { at: new THREE.Vector2(cx + x * Math.cos(yaw) + z * Math.sin(yaw), cz - x * Math.sin(yaw) + z * Math.cos(yaw)), faces: yaw };
  }),
);

/**
 * The Emperor's camp on the plain before Arrakeen: his lighter, and round its foot the great metal
 * hutment Herbert describes, storeys high, a tent of interlocking metal leaves; and his frigates on
 * the ground in a ring about it. The battle says when each frigate is hit: it loses its footing,
 * goes over, and lies burning, half buried. The Sardaukar between them are the battle's too.
 */
export class ImperialCamp {
  readonly group = new THREE.Group();
  readonly frigates: Frigate[];
  private readonly hulls: THREE.InstancedMesh;
  private readonly ports: THREE.InstancedMesh;
  private readonly fires: Fires;
  private readonly bursts = new Bursts(6);
  private readonly shrapnel = new Shrapnel(56, '#6b6772');
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly turn = new THREE.Euler();
  private readonly pos = new THREE.Vector3();
  private readonly tmp = new THREE.Vector3();
  private readonly size = new THREE.Vector3(SIZE, SIZE, SIZE);
  private readonly c = new THREE.Color();

  constructor() {
    const lamps = this.build();
    const N = CAMP_RING.frigates;
    this.frigates = Array.from({ length: N }, (_, k) => {
      const at = (k / N) * Math.PI * 2;
      return { x: Math.cos(at) * CAMP_RING.x, z: Math.sin(at) * CAMP_RING.z, at, ...FALLS[k % FALLS.length], hit: null, struck: false };
    });
    const model = shipModel('lion');
    this.hulls = new THREE.InstancedMesh(model.hull, hullMetal, N);
    this.ports = new THREE.InstancedMesh(model.lamps, shipLamps('lion'), N);
    // Standing or fallen, each stays within its own length of its place in the ring.
    this.hulls.boundingSphere = this.ports.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Math.max(CAMP_RING.x, CAMP_RING.z) + 50);
    this.fires = new Fires(this.frigates.map((f) => ({ x: f.x, y: 4, z: f.z, size: 5.6 })), 26);
    this.frigates.forEach((f, k) => {
      this.lay(k, 0, 0, 0);
      this.paint(k, 1, 1);
      this.fires.burn(k, 0);
      for (let i = 0; i < 6; i++) {
        const b = (i / 6) * Math.PI * 2;
        lamps.push(new THREE.Vector3(f.x + Math.cos(b) * 15, 0.5, f.z + Math.sin(b) * 9));
      }
    });
    this.group.add(this.hulls, this.ports, lights(lamps, box(0.5, 0.5, 0.5), glow('#ffc27a', 2.4)), this.fires.group, this.bursts.group, this.shrapnel.mesh);
  }

  /** The hutment, the lighter and the standards before its door; returns where its lamps stand. */
  private build(): THREE.Vector3[] {
    const g = this.group;
    const kit = new Kit();
    const silver = '#9a96a0';
    const dark = '#4a4650';
    const gilt = '#c0903f';

    // The tent: leaves of metal in three overlapping courses, rising to the lighter's hull.
    const tent = new THREE.Vector3();
    const LEAVES = 26;
    for (const [course, foot, top, y0, y1] of [
      [0, 1, 0.7, 0, 6.2],
      [1, 0.76, 0.46, 5, 10],
      [2, 0.5, 0.24, 9, HUT.h],
    ]) {
      for (let i = 0; i < LEAVES; i++) {
        const a = ((i + (course % 2) * 0.5) / LEAVES) * Math.PI * 2;
        const lap = 1 + (i % 2) * 0.035;
        const wide = (Math.PI / LEAVES) * 1.12;
        const p = (k: number, da: number, y: number) => tent.set(Math.cos(a + da) * HUT.x * k * lap, y, Math.sin(a + da) * HUT.z * k * lap).toArray();
        const leaf = new THREE.BufferGeometry();
        const A = p(foot, -wide, y0);
        const B = p(foot, wide, y0);
        const C = p(top, wide * 0.94, y1);
        const D = p(top, -wide * 0.94, y1);
        const M = p((foot + top) / 2 + 0.05, 0, (y0 + y1) / 2 + 0.5);
        leaf.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...M, ...B, ...B, ...M, ...C, ...C, ...M, ...D, ...D, ...M, ...A], 3));
        leaf.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(36), 3));
        kit.add(leaf, i % 2 ? silver : '#86828e', { shade: [0.62, 1.12] });
      }
    }
    // The lighter standing over it: a tall silver hull, ribbed, on a gilded collar.
    const spire = (r0: number, r1: number, y0: number, y1: number, paint: string, n = 20) =>
      kit.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(0, (y0 + y1) / 2, 0), paint, { smooth: true, shade: [0.8, 1.1] });
    spire(8.6, 8, 11, 14, gilt);
    spire(7, 8.4, 14, 20, silver);
    spire(8.4, 6.4, 20, 29, silver);
    spire(6.4, 2.4, 29, 37, silver);
    spire(2.4, 0.2, 37, 43, gilt, 10);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      kit.add(fin([[0, 0], [2.4, 1], [1.8, 11], [0, 16]], 0.5, 0.1), i % 2 ? gilt : dark, { at: [Math.cos(a) * 6.6, 15, Math.sin(a) * 6.6], turn: [0, -a, 0] });
    }
    // The way in, on the near side: a porch between two standards.
    kit.add(box(8, 7, 7), dark, { at: [0, 3.2, HUT.z + 0.5] });
    kit.add(fin([[-6, 6], [6, 6], [0, 9.6]], 8, 0.2), gilt, { at: [0, 0.8, HUT.z + 0.8] });
    for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.28, 0.4, 24, 8), dark, { at: [s * 8, 12, HUT.z + 4] });
    const metal = surface({ grain: 'hull', scale: 0.7, dust: 0.3, vertexColors: true, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide });
    g.add(kit.mesh(metal));

    // His colours: gold on scarlet, hung from the standards.
    const pennant = new THREE.PlaneGeometry(3.4, 14, 3, 8);
    const pp = pennant.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getY(i) * 0.6) * 0.5);
    pennant.computeVertexNormals();
    const cloth = new THREE.MeshStandardMaterial({ color: '#8c2417', emissive: '#3a0c06', roughness: 0.9, side: THREE.DoubleSide });
    const band = new THREE.MeshStandardMaterial({ color: '#d2a04a', emissive: '#4a3210', roughness: 0.6, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const flag = new THREE.Mesh(pennant, cloth);
      flag.position.set(s * 8 + 2, 16, HUT.z + 4);
      const crest = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), band);
      crest.position.set(s * 8 + 2, 18.6, HUT.z + 5);
      g.add(flag, crest);
    }

    // Lamps round the foot of the hutment, and a light in its porch.
    const porch = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 5), glow('#ff9a4a', 0.62));
    porch.position.set(0, 2.6, HUT.z + 4.1);
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glow('#ffd36e', 2.4));
    crest.position.y = 43.4;
    g.add(porch, crest);
    return Array.from({ length: 22 }, (_, i) => new THREE.Vector3(Math.cos((i / 22) * Math.PI * 2) * HUT.x * 1.07, 0.6, Math.sin((i / 22) * Math.PI * 2) * HUT.z * 1.07));
  }

  /** Puts a frigate `over` on its side and `sunk` in the sand, and `deep` further under it. */
  private lay(k: number, over: number, sunk: number, deep: number): void {
    const f = this.frigates[k];
    const roll = f.roll * over;
    // It goes over about its feet, so its middle comes down and out to the side it falls.
    const out = Math.sin(roll) * SHIP_STANDS * SIZE * 0.75;
    this.pos.set(f.x - Math.sin(f.at) * out, THREE.MathUtils.lerp(SHIP_STANDS * SIZE - 0.2, 3.7, over) - sunk * 3.7 - deep, f.z + Math.cos(f.at) * out);
    this.m.compose(this.pos, this.q.setFromEuler(this.turn.set(roll, -f.at, f.pitch * over, 'YXZ')), this.size);
    this.hulls.setMatrixAt(k, this.m);
    this.ports.setMatrixAt(k, this.m);
    this.hulls.instanceMatrix.needsUpdate = this.ports.instanceMatrix.needsUpdate = true;
  }

  /** How clean its hull is, and how bright its ports. */
  private paint(k: number, clean: number, lit: number): void {
    this.hulls.setColorAt(k, this.c.setScalar(clean));
    this.ports.setColorAt(k, this.c.setScalar(lit));
    this.hulls.instanceColor!.needsUpdate = this.ports.instanceColor!.needsUpdate = true;
  }

  /** Where on a frigate, as it stands or lies, the shot goes in: the flank that ends uppermost. */
  wound(k: number, out: THREE.Vector3): THREE.Vector3 {
    this.hulls.getMatrixAt(k, this.m);
    return out.set(-4, 1.5, -Math.sign(this.frigates[k].roll) * 5).applyMatrix4(this.m);
  }

  /** The `k`th frigate is hit, at `u` on the battle's clock. */
  hit(k: number, u: number, dust: Particles, sparks: Particles, smoke: Particles): void {
    const f = this.frigates[k];
    if (f.hit !== null) return;
    f.hit = u;
    f.struck = false;
    const at = this.wound(k, new THREE.Vector3());
    this.shrapnel.go(at, 9, 3.4, 20);
    this.bursts.go(at, this.group.localToWorld(this.tmp.copy(at)), 19, sparks, smoke, dust);
  }

  /** Every frigate back on its feet. */
  restore(): void {
    this.frigates.forEach((f, k) => {
      f.hit = null;
      f.struck = false;
      this.lay(k, 0, 0, 0);
      this.paint(k, 1, 1);
      this.fires.burn(k, 0);
    });
    this.bursts.clear();
    this.shrapnel.clear();
  }

  /**
   * `u`: the battle's clock. At its end the wrecks go `under` the sand (0..1), and then others stand
   * up out of it in their places, `again` (0..1).
   */
  update(time: number, dt: number, u: number, under: number, again: number, dust: Particles, sparks: Particles, smoke: Particles): void {
    this.frigates.forEach((f, k) => {
      if (f.hit === null) return;
      if (again > 0) {
        this.lay(k, 0, 0, (1 - again) * 22);
        this.paint(k, 1, 1);
        this.fires.burn(k, 0);
        return;
      }
      const t = u - f.hit;
      const { over, sunk } = fallAt(t);
      this.lay(k, over, sunk, under * 12);
      // Its lamps gutter and go out, and it blackens as it burns.
      this.paint(k, 1 - 0.62 * ss(t, 0.5, 8), t < 1.6 ? Math.max(Math.sin(t * 31) * Math.sin(t * 13), 0) * (1 - t / 1.6) : 0);
      this.fires.burn(k, ss(t, 0.1, 1.4) * (1 - 0.35 * ss(t, 8, 16)) * (1 - under), this.wound(k, this.tmp));
      if (t >= FRIGATE_DOWN && !f.struck) {
        f.struck = true;
        this.strike(f, dust);
        const at = this.wound(k, new THREE.Vector3());
        this.shrapnel.go(at, 5, 2.4, 13);
        this.bursts.go(at, this.group.localToWorld(this.tmp.copy(at)), 9, sparks, smoke, dust);
      } else if (f.struck && sunk < 0.7 && under === 0 && Math.random() < dt * 14) {
        // Sand sliding in round it.
        this.puff(f, (Math.random() - 0.5) * 34, 4, 2.4, 7 + Math.random() * 6, dust);
      }
    });
    this.fires.update(time, dt, smoke, sparks);
    this.bursts.update(dt);
    this.shrapnel.update(dt, () => 0, under);
  }

  /** Sand thrown out from under a frigate, all along it, as it comes down. */
  private strike(f: Frigate, dust: Particles): void {
    for (let i = 0; i < 44; i++) this.puff(f, (i / 43 - 0.5) * 38, 9 + Math.random() * 17, 2.2 + Math.random() * 2, 11 + Math.random() * 12, dust);
  }

  private puff(f: Frigate, along: number, speed: number, life: number, size: number, dust: Particles): void {
    const side = (Math.random() < 0.7 ? 1 : -1) * Math.sign(f.roll);
    const c = Math.cos(f.at);
    const s = Math.sin(f.at);
    const p = this.group.localToWorld(this.tmp.set(f.x + c * along - s * side * 9, 0.8, f.z + s * along + c * side * 9));
    const v = this.pos.set(-s * side * speed + (Math.random() - 0.5) * 6, 2 + Math.random() * speed * 0.5, c * side * speed + (Math.random() - 0.5) * 6).applyQuaternion(this.group.quaternion);
    dust.emit(p.x, p.y, p.z, v.x, v.y, v.z, life, size);
  }
}

/** Whether a man can stand and fight there: outside the hutment, and clear of every frigate, up or down. */
export function campGroundClear(x: number, z: number): boolean {
  if ((x / (HUT.x * 1.22)) ** 2 + (z / (HUT.z * 1.3)) ** 2 < 1) return false;
  for (let k = 0; k < CAMP_RING.frigates; k++) {
    const a = (k / CAMP_RING.frigates) * Math.PI * 2;
    const dx = x - Math.cos(a) * CAMP_RING.x;
    const dz = z - Math.sin(a) * CAMP_RING.z;
    const along = dx * Math.cos(a) + dz * Math.sin(a);
    const across = (-dx * Math.sin(a) + dz * Math.cos(a)) * Math.sign(FALLS[k % FALLS.length].roll);
    if (along > -18 && along < 24 && across > -7 && across < 19) return false;
  }
  return true;
}

/**
 * The way from one place in the camp to another on foot, round the hutment if it stands between
 * them; `place` takes each corner of it from the camp's frame into another.
 */
export function campTrail(from: THREE.Vector2, to: THREE.Vector2, place: (p: THREE.Vector2) => THREE.Vector2): Trail {
  const points = [from];
  const inside = (x: number, z: number) => (x / (HUT.x * 1.12)) ** 2 + (z / (HUT.z * 1.15)) ** 2 < 1;
  let through = false;
  for (let i = 1; i < 24; i++) through ||= inside(from.x + ((to.x - from.x) * i) / 24, from.y + ((to.y - from.y) * i) / 24);
  if (through) {
    const bearing = (p: THREE.Vector2) => Math.atan2(p.y / HUT.z, p.x / HUT.x);
    const a = bearing(from);
    let turn = bearing(to) - a;
    turn -= Math.PI * 2 * Math.round(turn / (Math.PI * 2));
    const steps = Math.max(Math.ceil(Math.abs(turn) / 0.4), 1);
    for (let i = 1; i < steps; i++) points.push(new THREE.Vector2(Math.cos(a + (turn * i) / steps) * HUT.x * 1.3, Math.sin(a + (turn * i) / steps) * HUT.z * 1.36));
  }
  points.push(to);
  return new Trail(points.map(place));
}

/** A place at the hutment's wall on the same side of it as `from`, where a man who has got that far stops. */
export function campDoorstep(from: THREE.Vector2): THREE.Vector2 {
  const a = Math.atan2(from.y / HUT.z, from.x / HUT.x);
  return new THREE.Vector2(Math.cos(a) * HUT.x * 1.2, Math.sin(a) * HUT.z * 1.24);
}
