import * as THREE from 'three';
import { rng } from '../noise';
import type { Circle } from './catalog';
import { Crowd, Trail } from './crowd';
import { Fires } from './fire';
import { Kit, box, glow } from './kit';
import type { Particles } from './particles';
import { SHIP_STANDS, buildShip, hullMetal, shipModel, type Ship } from './ships';
import { surface } from './surface';
import { Bursts, LasFire } from './warfare';

/** The raid plays on this cycle (seconds), from the top each time the camera arrives. */
const CYCLE = 38;
/** How big the carriers are, against a frigate, and how tall a man is drawn. */
const SIZE = 0.52;
const TALL = 2.9;

/**
 * The Emperor's troop carriers on the sand before the mouth: where each stands, which way its nose
 * points (away from the mouth, its ramp toward it), when it lifts, and how long after that it is
 * brought down, if it is. Only the last gets away; the wreck never left the ground.
 */
const CARRIERS: readonly { x: number; z: number; heading: number; lifts: number; hit: number | null }[] = [
  { x: 36, z: 31, heading: -0.42, lifts: 13, hit: 2.1 },
  { x: 45, z: -21, heading: 0.3, lifts: 18.5, hit: null },
];
/** Its engines gone, how long one takes to come down, and how it lies. */
const DROPS = 1.2;
const LIES = { y: 1.5, bank: -1.05, nose: -0.2 };
const WRECK = { x: 17, z: 60, heading: -1.1 };
/** Seconds from the camera's arrival until the last of them is well up: how long a guided tour stays. */
export const RAID_SEEN = CARRIERS[1].lifts + 4;
/** How long one takes to climb out of sight; and later, to come down for the next run. */
const CLIMB = 9;
const RETURN = { from: CYCLE - 11, down: CYCLE - 1.5 };
/** What was brought down is under the sand before then. */
const BURIED = { from: RETURN.from - 2.5, to: RETURN.from };

/** The levelled sand before the mouth, and the ground the raid uses. The frame's origin is the cave-mouth, +X out from it. */
export const RAID_PAD = 96;
export const RAID_FOOTPRINT: Circle[] = [{ x: 0, z: 0, r: 18 }, ...CARRIERS.map(({ x, z }) => ({ x, z, r: 14 })), { x: WRECK.x, z: WRECK.z, r: 12 }];

const ss = THREE.MathUtils.smoothstep;

/** Where a carrier is, some way into its flight: from where it stood, and how far it has come round and leant over. */
interface Leg {
  x: number;
  y: number;
  z: number;
  heading: number;
  bank: number;
}

/** A tenth of a second at a time: straight up, coming round as it climbs, and off over the rock. */
function wayOut(heading: number): Leg[] {
  const legs: Leg[] = [];
  // Round to the left, as the camera sees it, until it is making for the far side of the sietch.
  const turn = Math.PI - 0.45 - Math.abs(heading);
  let x = 0;
  let z = 0;
  for (let s = 0; s <= CLIMB + 0.05; s += 0.1) {
    const h = heading - turn * ss(s, 0.9, 5);
    const v = 1.5 * Math.max(s - 0.9, 0) ** 1.6;
    x += Math.cos(h) * v * 0.1;
    z -= Math.sin(h) * v * 0.1;
    legs.push({ x, y: 1.5 * s * s, z, heading: h, bank: -0.5 * Math.sin(Math.PI * ss(s, 0.9, 5.4)) });
  }
  return legs;
}

interface Raider {
  trail: Trail;
  start: number;
  speed: number;
  beat: number;
  tall: number;
}

/** One who comes after them: as far as the carrier, and burnt down by its jets, or back in at the end. */
interface Defender extends Raider {
  /** When the jets catch them, or null. */
  falls: number | null;
  home: Trail;
  returns: number;
}

/** Where a carrier's ramp meets the sand. */
function rampAt(c: { x: number; z: number; heading: number }, back = 15.5): THREE.Vector2 {
  return new THREE.Vector2(c.x - Math.cos(c.heading) * back, c.z + Math.sin(c.heading) * back);
}

/**
 * The raid on Sietch Tabr, as it ends: fire in the cave-mouth, and the Emperor's Sardaukar running
 * from it for the troop carriers that brought them, with the people of the sietch, those too old or
 * too young to be away fighting, after them. The carriers turn their jets on whoever is under them,
 * and one gets off with Alia aboard; another is brought down as it climbs, and a third lies burning
 * where it stood. Frame: the cave-mouth at the origin, +X out across the sand.
 */
export class SietchRaid {
  readonly group = new THREE.Group();
  private readonly fires = new Fires(
    [
      { x: 0.5, y: 4.5, z: -5, size: 7 },
      { x: 14, y: 1.6, z: 15, size: 4.5 },
      { x: 13, y: 1.6, z: -15, size: 4.5 },
      { x: WRECK.x - 1, y: 5, z: WRECK.z, size: 5 },
      // Aboard the one that is brought down.
      { x: CARRIERS[0].x, y: 5, z: CARRIERS[0].z, size: 5 },
    ],
    40,
  );
  private readonly carriers: { ship: Ship; ramp: THREE.Object3D; spec: (typeof CARRIERS)[number]; away: Leg[] }[];
  /** Two hulls with nobody left in them: the one that never got off, and the one brought down. */
  private readonly wrecks = new THREE.InstancedMesh(shipModel('lion').hull, hullMetal, 2);
  private readonly bursts = new Bursts(3);
  private struck = false;
  private crashed = false;
  private readonly char = new THREE.Color();
  private readonly las = new LasFire(8);
  private readonly raiders: Raider[] = [];
  private readonly guards: Raider[] = [];
  private readonly defenders: Defender[] = [];
  /** The dead on the sand, who lie there throughout: x, z, which way, and whose. */
  private readonly dead: [number, number, number, 'theirs' | 'ours'][] = [
    [9, 7, 0.6, 'theirs'],
    [17, -3, 2.4, 'theirs'],
    [24, 9, 4, 'theirs'],
    [12, -7, 5.2, 'ours'],
    [29, -8, 1.3, 'theirs'],
    [21, 20, 3.1, 'ours'],
    [20, -36, 0.2, 'theirs'],
  ];
  private readonly sardaukar: Crowd;
  private readonly fremen: Crowd;
  /** Alia, a small child, let them take her. */
  private readonly alia: Raider;
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly pose = new THREE.Matrix4();
  private readonly lie = new THREE.Quaternion();
  private readonly turn = new THREE.Euler();
  private readonly at = { x: 0, z: 0, yaw: 0 };
  private clock = 0;
  private playing = false;
  private shotDebt = 0;
  private jetDebt = 0;

  constructor() {
    const rand = rng(1965_10);
    const v = (x: number, z: number) => new THREE.Vector2(x, z);
    // Out of the mouth and up a ramp.
    const flee = (to: THREE.Vector2, wide: number): Trail => new Trail([v(-3, (rand() - 0.5) * 7), v(7, (rand() - 0.5) * wide), to]);
    CARRIERS.forEach((c, n) => {
      const N = 13;
      for (let i = 0; i < N; i++) {
        const trail = flee(rampAt(c, 12.5).add(v((rand() - 0.5) * 1.5, (rand() - 0.5) * 2)), 14);
        const speed = 8.5 + rand() * 2;
        // The last of them is up the ramp a second before it lifts.
        const latest = c.lifts - 1.4 - trail.length / speed;
        this.raiders.push({ trail, speed, start: 0.2 + n * 1.2 + (latest - 0.2 - n * 1.2) * ((i + rand() * 0.6) / N), beat: rand() * 6, tall: TALL });
      }
      // Two at the foot of the ramp, firing on the mouth to cover the rest; last aboard.
      for (const s of [-1, 1]) {
        const post = rampAt(c, 18).add(v(Math.sin(c.heading) * s * 4.5, Math.cos(c.heading) * s * 4.5));
        this.guards.push({ trail: new Trail([post, rampAt(c, 12.5)]), start: c.lifts - 1.9 + rand() * 0.4, speed: 9, beat: rand() * 6, tall: TALL });
      }
    });
    // Alia, between two of the last to go.
    const led = this.raiders[this.raiders.length - 3];
    this.alia = { ...led, start: led.start + 0.5, tall: TALL * 0.55 };

    // After them, out of the smoke: at the first carrier's jets, and then the second's.
    for (let i = 0; i < 16; i++) {
      const c = CARRIERS[i % 2];
      const near = i % 5 < 2;
      const goal = rampAt(c, near ? 17 + rand() * 4 : 25 + rand() * 7).add(v((rand() - 0.5) * 12, (rand() - 0.5) * 14));
      const trail = flee(goal, 16);
      const speed = 7.5 + rand() * 3;
      const arrive = c.lifts - 1.5 + rand() * 2.5;
      this.defenders.push({
        trail,
        speed,
        start: arrive - trail.length / speed,
        beat: rand() * 6,
        // Some no bigger than children, some bent with age.
        tall: TALL * (0.68 + rand() * 0.32),
        falls: near ? c.lifts + 0.4 + rand() * 0.7 : null,
        home: new Trail([goal, v(7, (rand() - 0.5) * 8), v(-3, (rand() - 0.5) * 6)]),
        returns: 24 + rand() * 2.5,
      });
    }
    this.sardaukar = new Crowd(this.raiders.length + this.guards.length + this.dead.length, { cloak: '#80808c', skin: '#9a7a60', blade: { long: 0.62, color: '#c4cddd' } });
    this.fremen = new Crowd(this.defenders.length + this.dead.length + 1, { cloak: '#4a3524', blade: { long: 0.36, color: '#f2e6c8' } });

    const kit = new Kit().add(box(11, 0.35, 4.2), '#4a443f', { turn: [0, 0, 0.36] });
    for (let i = -4; i <= 4; i += 2) kit.add(box(0.3, 0.3, 4.2), '#2f2b29', { at: [i, 0.3 + i * 0.376, 0], turn: [0, 0, 0.36] });
    const ramp = kit.build();
    const metal = surface({ grain: 'hull', dust: 0.35, vertexColors: true, metalness: 0.5, roughness: 0.6 });
    this.carriers = CARRIERS.map((spec) => {
      const ship = buildShip('lion');
      ship.group.scale.setScalar(SIZE);
      const tail = new THREE.Group();
      // Let down out of its belly, under the engines, with the light of the hold behind it.
      const hatch = new THREE.Mesh(box(3, 1.1, 3), glow('#ffbe72', 1.2));
      hatch.position.set(-18.4, -2.7, 0);
      const plank = new THREE.Mesh(ramp, metal);
      plank.position.set(-24.4, -5.6, 0);
      plank.scale.setScalar(1.12);
      tail.add(hatch, plank);
      ship.group.add(tail);
      this.group.add(ship.group);
      return { ship, ramp: tail, spec, away: wayOut(spec.heading) };
    });
    // The one that did not get off: on its side, its nose in the sand, burnt black.
    this.wrecks.boundingSphere = new THREE.Sphere(new THREE.Vector3(26, 0, 40), 75);
    this.wrecks.setMatrixAt(
      0,
      new THREE.Matrix4().compose(
        new THREE.Vector3(WRECK.x, 1.2, WRECK.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.85, WRECK.heading, -0.24, 'YXZ')),
        new THREE.Vector3(SIZE, SIZE, SIZE),
      ),
    );
    this.wrecks.setColorAt(0, this.char.setScalar(0.42));
    this.wrecks.setColorAt(1, this.char);
    this.group.add(this.fires.group, this.wrecks, this.bursts.group, this.las.mesh, this.sardaukar.group, this.fremen.group);
  }

  /**
   * `arrived`: the camera has settled on the raid. Until then the carriers stand waiting and nobody
   * has come out yet, so the flight is seen from its start.
   */
  update(time: number, dt: number, smoke: Particles, embers: Particles, dust: Particles, exhaust: Particles, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived;
    } else this.clock = (this.clock + dt) % CYCLE;
    const t = this.clock;
    this.fires.update(time, dt, smoke, embers);
    this.las.update(dt);
    this.bursts.update(dt);
    this.fly(t, dt, dust, exhaust);
    this.bringDown(t, dt, smoke, embers, dust);
    this.people(t, time);
    this.cover(t, dt);
  }

  /** The carriers: waiting with their engines turning over, away, and back for the next run. */
  private fly(t: number, dt: number, dust: Particles, exhaust: Particles): void {
    this.jetDebt += dt * 60;
    const puffs = Math.floor(this.jetDebt);
    this.jetDebt -= puffs;
    this.carriers.forEach(({ ship, ramp, spec, away }) => {
      const g = ship.group;
      const s = t - spec.lifts;
      const back = t >= RETURN.from;
      const up = SHIP_STANDS * SIZE;
      let run = Math.max(s, 0);
      if (back) {
        // In over the rock and down, nose up, with the brakes on.
        run = (1 - ss(t, RETURN.from, RETURN.down)) * CLIMB * 0.8;
        const forth = Math.max(run - 1.2, 0) ** 2 * 2.1;
        g.position.set(spec.x - Math.cos(spec.heading) * forth, up + 1.7 * run * run, spec.z + Math.sin(spec.heading) * forth);
        g.rotation.set(0, spec.heading, 0.2 * Math.min(run / 4, 1), 'YXZ');
      } else {
        const n = Math.floor(run * 10);
        const leg = away[Math.min(n, away.length - 1)];
        const next = away[Math.min(n + 1, away.length - 1)];
        const k = run * 10 - n;
        g.position.set(spec.x + leg.x + (next.x - leg.x) * k, up + 1.5 * run * run, spec.z + leg.z + (next.z - leg.z) * k);
        g.rotation.set(leg.bank, leg.heading, 0.24 * Math.min(run / 4, 1), 'YXZ');
      }
      // Brought down: what is left of it is among the wrecks.
      const gone = !back && s > (spec.hit ?? CLIMB);
      g.visible = !gone;
      if (gone) return;
      g.scale.setScalar(SIZE * Math.max(back ? ss(t, RETURN.from, RETURN.from + 1.5) : 1 - ss(s, CLIMB - 1.5, CLIMB), 0.001));
      ramp.visible = run === 0 && (back || s < -0.5);
      const landing = back && t < RETURN.down + 0.6;
      const thrust = back ? (landing ? 0.9 : 0.2) : 0.2 + 0.8 * ss(s, -1.3, -0.2);
      ship.burn(thrust);
      if (thrust < 0.5 || run > 6) return;
      for (let i = 0; i < puffs; i++) {
        ship.engines[i % ship.engines.length].getWorldPosition(this.from);
        exhaust.emit(this.from.x, this.from.y, this.from.z, (Math.random() - 0.5) * 7, -20 - Math.random() * 14, (Math.random() - 0.5) * 7, 0.35 + Math.random() * 0.3, 0.8 + Math.random());
        if (g.position.y > 24) continue;
        const a = Math.random() * Math.PI * 2;
        const p = this.group.localToWorld(this.to.set(g.position.x + Math.cos(a) * 6, 0.5, g.position.z + Math.sin(a) * 6));
        // The jets flattened on the sand, and running out over it: fire, for whoever is standing there.
        if (i % 2 === 0) exhaust.emit(p.x, p.y + 0.6, p.z, Math.cos(a) * 34, 1 + Math.random() * 3, Math.sin(a) * 34, 0.3 + Math.random() * 0.3, 1.3 + Math.random() * 1.2);
        if (i % 3 === 0) dust.emit(p.x, p.y, p.z, Math.cos(a) * 19, 2 + Math.random() * 4, Math.sin(a) * 19, 1.8 + Math.random(), 8 + Math.random() * 7);
      }
    });
  }

  /** The carrier that is caught as it climbs: its engines go, it drops, rolls and burns where it falls. */
  private bringDown(t: number, dt: number, smoke: Particles, embers: Particles, dust: Particles): void {
    const { spec, away } = this.carriers[0];
    const s = t - spec.lifts - spec.hit!;
    const down = s >= 0 && t < BURIED.to;
    if (!down) {
      this.struck = this.crashed = false;
      this.wrecks.setMatrixAt(1, this.pose.makeScale(0, 0, 0));
      this.wrecks.instanceMatrix.needsUpdate = true;
      this.fires.burn(4, 0);
      return;
    }
    const k = Math.min(s / DROPS, 1);
    const hit = spec.hit!;
    const leg = away[Math.round(hit * 10)];
    const from = SHIP_STANDS * SIZE + 1.5 * hit * hit;
    // Carried on up by its own way, and then down, faster and faster.
    const rise = 3 * hit * DROPS;
    const y = from + rise * k - (from + rise - LIES.y) * k * k;
    const under = ss(t, BURIED.from, BURIED.to);
    const over = k * k;
    this.turn.set(leg.bank + (LIES.bank - leg.bank) * over, leg.heading, 0.24 * Math.min(hit / 4, 1) * (1 - over) + LIES.nose * over, 'YXZ');
    this.from.set(spec.x + leg.x + 2 * k, y - 13 * under, spec.z + leg.z);
    this.pose.compose(this.from, this.lie.setFromEuler(this.turn), this.to.setScalar(SIZE));
    this.wrecks.setMatrixAt(1, this.pose);
    this.wrecks.setColorAt(1, this.char.setScalar(1 - 0.58 * ss(s, 0.3, 6)));
    this.wrecks.instanceMatrix.needsUpdate = true;
    this.wrecks.instanceColor!.needsUpdate = true;
    // Its engines, aft, are what is burning.
    const fire = this.to.set(-9, 3, 0).applyMatrix4(this.pose);
    this.fires.burn(4, ss(s, 0, 0.5) * (1 - under), fire);
    if (!this.struck) {
      this.struck = true;
      this.bursts.go(fire, this.group.localToWorld(fire.clone()), 7, embers, smoke, dust);
    }
    if (k === 1 && !this.crashed) {
      this.crashed = true;
      this.bursts.go(fire, this.group.localToWorld(fire.clone()), 9, embers, smoke, dust);
      this.throwSand(this.from, 70, 24, dust);
    } else if (under > 0 && Math.random() < dt * 30) this.throwSand(this.from, 2, 7, dust);
  }

  /** Sand thrown out all round a place. */
  private throwSand(at: THREE.Vector3, n: number, speed: number, dust: Particles): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random() * 0.8);
      const p = this.group.localToWorld(this.to.set(at.x + Math.cos(a) * 9, 0.6, at.z + Math.sin(a) * 6));
      dust.emit(p.x, p.y, p.z, Math.cos(a) * v, 3 + Math.random() * 7, Math.sin(a) * v, 2 + Math.random() * 1.5, 8 + Math.random() * 8);
    }
  }

  private people(t: number, time: number): void {
    const { sardaukar, fremen, at } = this;
    let i = 0;
    /** Running along his way; gone, up the ramp or into the cave, once at the end of it. */
    const runs = (crowd: Crowd, k: number, r: Raider, trail: Trail, start: number): boolean => {
      const d = (t - start) * r.speed;
      if (d < 0 || d > trail.length) return false;
      trail.at(d, at);
      const step = t * 9 + r.beat;
      crowd.put(k, at.x, Math.abs(Math.sin(step)) * 0.14 * r.tall, at.z, at.yaw, r.tall, 0.3, Math.sin(step) * 0.1, 1.2 + Math.sin(step) * 0.3);
      return true;
    };
    for (const r of this.raiders) {
      if (!runs(sardaukar, i, r, r.trail, r.start)) sardaukar.hide(i);
      i++;
    }
    for (const g of this.guards) {
      if (!runs(sardaukar, i, g, g.trail, g.start)) {
        // At his post, down on one knee, facing the mouth; away with the ship; back with the next.
        const there = t < g.start || t > RETURN.down + 0.8;
        g.trail.at(0, at);
        if (there) sardaukar.put(i, at.x, -0.2 * g.tall, at.z, Math.atan2(-at.x, -at.z), g.tall, 0.12, 0, Math.PI / 2);
        else sardaukar.hide(i);
      }
      i++;
    }
    let j = 0;
    for (const f of this.defenders) {
      const there = f.start + f.trail.length / f.speed;
      if (t < f.start) fremen.hide(j);
      else if (f.falls !== null && t > f.falls) {
        // Thrown back by the blast, and under the sand by the next run.
        f.trail.at((Math.min(f.falls, there) - f.start) * f.speed, at);
        const k = Math.min((t - f.falls) / 0.5, 1) ** 2;
        const under = ss(t, CYCLE - 5, CYCLE - 2) * f.tall;
        fremen.put(j, at.x - Math.sin(at.yaw) * 2.5 * k, 0.13 * f.tall * k - under, at.z - Math.cos(at.yaw) * 2.5 * k, at.yaw, f.tall, 0.2 - 1.8 * k, 0.2 * k, 0);
      } else if (t < there) runs(fremen, j, f, f.trail, f.start);
      else if (t < f.returns) {
        // Too late: knives up, watching them go.
        f.trail.at(Infinity, at);
        fremen.put(j, at.x, 0, at.z, at.yaw + Math.sin(time * 0.9 + f.beat) * 0.3, f.tall, -0.1, 0, 0.35 + 0.35 * Math.sin(time * 4 + f.beat));
      } else if (!runs(fremen, j, { ...f, speed: 5 }, f.home, f.returns)) fremen.hide(j);
      j++;
    }
    for (const [x, z, yaw, whose] of this.dead) {
      (whose === 'theirs' ? sardaukar : fremen).put(whose === 'theirs' ? i++ : j++, x, 0.13 * TALL, z, yaw, TALL, -1.6, 0.2, 0);
    }
    while (i < sardaukar.count) sardaukar.hide(i++);
    if (!runs(fremen, j, this.alia, this.alia.trail, this.alia.start)) fremen.hide(j);
    j++;
    while (j < fremen.count) fremen.hide(j++);
    sardaukar.commit();
    fremen.commit();
  }

  /** The men at the ramps, firing on the mouth and at whoever comes out of it. */
  private cover(t: number, dt: number): void {
    this.shotDebt += dt * 2.6;
    while (this.shotDebt >= 1) {
      this.shotDebt -= 1;
      const g = this.guards[Math.floor(Math.random() * this.guards.length)];
      if (t > g.start && t < RETURN.down + 1) continue;
      g.trail.at(0, this.at);
      this.from.set(this.at.x, TALL * 0.55, this.at.z);
      this.to.set(-1 + Math.random() * 3, 1 + Math.random() * 9, (Math.random() - 0.5) * 18);
      this.las.fire(this.from, this.to);
    }
  }
}
