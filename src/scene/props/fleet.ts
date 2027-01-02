import * as THREE from 'three';
import { createBannerPole } from './banner';
import { Kit, box, glow } from './kit';
import type { Particles } from './particles';
import { SHIP_STANDS, buildShip, type Ship, type ShipStyle } from './ships';
import { surface } from './surface';

const steel = surface({ grain: 'hull', dust: 0.3, vertexColors: true, metalness: 0.45, roughness: 0.6 });
const LAMP = '#ffd28a';
const padLight = glow(LAMP, 2);

/** One launch cycle, in seconds: spool up on the pad, lift, climb out of sight. */
const CYCLE = 18;
const SPOOL = 3;
const CLIMB_END = 16;
/** Leaving for good: seconds between one ship and the next, and before the first. */
const PARTING = 2.3;
const FIRST_AWAY = 0.6;
/** Landing: seconds from first sight to touchdown, and between one ship and the next. */
const DESCENT = 10;
const STAGGER = 2.6;
/** The banners go up the poles once the first ship is down. */
const HOIST = DESCENT + 0.5;

interface Berth extends Ship {
  slot: THREE.Vector3;
  heading: number;
  /** Launching, its offset into the cycle; landing, seconds after arrival that it appears. */
  phase: number;
}

export interface FleetOptions {
  /** The Atreides colours on poles round the apron and on every ship. */
  banners: boolean;
  /** Whose ships they are, taken in turn; the Atreides' own if not said. */
  styles?: ShipStyle[];
  /** Where the ships stand on the apron, and the banner poles round it, if not the default. */
  slots?: [number, number][];
  poles?: [number, number][];
  /** The two service gantries behind the apron. */
  gantries?: boolean;
  /**
   * Ships coming down onto the apron one after another and staying there, played from the
   * camera's arrival, instead of lifting off on a loop. The banners are run up the poles once the
   * first is down.
   */
  landing?: boolean;
  /**
   * Lifting off one after another from the camera's arrival, once: they stand on the pads until
   * then, and none comes back.
   */
  once?: boolean;
}

/** Two service gantries behind the apron: lattice towers with arms out over the pads. */
function buildGantries(lamp: THREE.Material): THREE.Object3D[] {
  const kit = new Kit();
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.8, 8, 6), lamp, 6);
  const m = new THREE.Matrix4();
  [-60, 60].forEach((x, n) => {
    const paint = '#6a5f55';
    const z = -40;
    for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) kit.add(box(0.9, 62, 0.9), paint, { at: [x + dx, 31, z + dz], shade: [0.6, 1.05] });
    for (let y = 4, i = 0; y < 62; y += 6.5, i++) {
      for (const s of [-3, 3]) {
        kit.add(box(6.6, 0.5, 0.5), paint, { at: [x, y, z + s] });
        kit.add(box(0.5, 0.5, 6.6), paint, { at: [x + s, y, z] });
        kit.add(box(8.8, 0.4, 0.4), paint, { at: [x, y + 3.2, z + s], turn: [0, 0, i % 2 ? 0.82 : -0.82] });
        kit.add(box(0.4, 0.4, 8.8), paint, { at: [x + s, y + 3.2, z], turn: [i % 2 ? 0.82 : -0.82, 0, 0] });
      }
    }
    // Arms, a cab, and a crane at the top.
    for (const y of [22, 38]) kit.add(box(2.6, 2.2, 17), '#4e4740', { at: [x, y, z + 10] });
    kit.add(box(8, 5, 8), '#4e4740', { at: [x, 48, z] });
    kit.add(box(26, 1.6, 1.6), paint, { at: [x - Math.sign(x) * 8, 63, z] });
    kit.add(box(1, 7, 1), paint, { at: [x, 65, z] });
    [[x, 69, z], [x, 22, z + 19], [x, 38, z + 19]].forEach(([a, b, c], i) => lamps.setMatrixAt(n * 3 + i, m.makeTranslation(a, b, c)));
  });
  return [kit.mesh(steel), lamps];
}

/**
 * Ships lifting off a launch apron one after another and climbing out of sight. With `banners`,
 * Muad'Dib's Jihad leaving Arrakis: the apron and the ships fly the Atreides green and black.
 * Without, any other ships. With `landing`, the reverse: the Atreides
 * coming down to Arrakeen. Local frame as other pieces: X along the path, -Z into the
 * background; the apron is the piece's flattened pad.
 */
export class Fleet {
  readonly group = new THREE.Group();
  private readonly ships: Berth[] = [];
  private readonly landing: boolean;
  private readonly once: boolean;
  /** The lamps of this field: its own, when they are to go out. */
  private readonly lamp: THREE.MeshBasicMaterial;
  /** Banners on the poles, with how high each flies when fully up. */
  private readonly flags: { flag: THREE.Object3D; top: number }[] = [];
  private readonly tmp = new THREE.Vector3();
  private exhaustDebt = 0;
  /** Seconds since the camera arrived, for a landing. */
  private clock = 0;
  private seen = false;

  constructor({ banners, styles = ['hawk'], landing = false, once = false, slots, poles, gantries = true }: FleetOptions) {
    this.landing = landing;
    this.once = once;
    this.lamp = once ? padLight.clone() : padLight;
    // Banner poles around the apron and two service gantries.
    poles ??= [
      [-120, 40],
      [-40, 52],
      [40, 52],
      [120, 40],
      [-120, -70],
      [120, -70],
    ];
    for (const [x, z] of banners ? poles : []) {
      const pole = createBannerPole(42, 22, 11.5);
      pole.position.set(x, 0, z);
      // Fly downwind, roughly along the path.
      pole.rotation.y = 0.35;
      this.group.add(pole);
      const flag = pole.getObjectByName('flag');
      if (flag) this.flags.push({ flag, top: flag.position.y });
    }
    if (gantries) this.group.add(...buildGantries(this.lamp));

    slots ??= [
      [-90, -10],
      [-30, 10],
      [30, -10],
      [90, 10],
      [0, -55],
    ];
    const ringGeo = new THREE.BoxGeometry(1.2, 0.4, 1.2);
    slots.forEach(([x, z], i) => {
      const s = buildShip(styles[i % styles.length], banners);
      const slot = new THREE.Vector3(x, SHIP_STANDS, z);
      // A ring of landing lights on each pad.
      const ring = new THREE.InstancedMesh(ringGeo, this.lamp, 12);
      const m = new THREE.Matrix4();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ring.setMatrixAt(k, m.makeTranslation(x + Math.cos(a) * 24, 0.3, z + Math.sin(a) * 24));
      }
      this.group.add(ring, s.group);
      const phase = landing ? i * STAGGER : once ? FIRST_AWAY + i * PARTING : (i * CYCLE) / slots.length;
      this.ships.push({ ...s, slot, heading: 0.25 - i * 0.12, phase });
    });
  }

  /** Pose a launching ship at `time`; returns its thrust and whether its engines are firing. */
  private launch(ship: Berth, time: number): { thrust: number; firing: boolean } {
    const u = this.once ? Math.max(this.clock - ship.phase, 0) : (time + ship.phase) % CYCLE;
    const g = ship.group;
    g.visible = u < CYCLE;
    if (!g.visible) return { thrust: 0, firing: false };
    let scale = 1;
    let thrust = 1;
    if (u < SPOOL) {
      g.position.copy(ship.slot);
      g.rotation.set(0, ship.heading, 0);
      thrust = u / SPOOL;
    } else {
      // Constant acceleration up, a gentle drift away from the path, nose lifting as it climbs.
      const s = u - SPOOL;
      g.position.set(ship.slot.x + 0.35 * s * s, ship.slot.y + 3.2 * s * s, ship.slot.z - 0.55 * s * s);
      g.rotation.set(0, ship.heading, Math.min(s / 7, 1) * 0.32);
      // Shrink away into the dusk at the top rather than popping out.
      if (u > CLIMB_END) scale = Math.max(1 - (u - CLIMB_END) / (CYCLE - CLIMB_END), 0.001);
    }
    g.scale.setScalar(scale);
    return { thrust: thrust * scale, firing: u >= 1 && u <= CLIMB_END - 2 };
  }

  /**
   * Pose a landing ship: the climb run backwards, so it comes in high from the far side and
   * brakes all the way down, flaring level as it settles, then spools its engines down.
   */
  private land(ship: Berth): { thrust: number; firing: boolean } {
    const s = this.clock - ship.phase;
    const g = ship.group;
    g.visible = s > 0;
    if (s <= 0) return { thrust: 0, firing: false };
    const k = Math.min(s / DESCENT, 1);
    const rest = (1 - k) ** 2; // of the height still to fall
    g.position.set(ship.slot.x + 60 * rest, ship.slot.y + 240 * rest, ship.slot.z - 110 * rest);
    g.rotation.set(0, ship.heading, 0.22 * rest);
    // Grows out of the haze high up rather than popping in.
    g.scale.setScalar(Math.max(THREE.MathUtils.smoothstep(s, 0, 1.5), 0.001));
    const thrust = s < DESCENT ? 0.7 + 0.3 * k : Math.max(1 - (s - DESCENT) / 3, 0);
    return { thrust, firing: s < DESCENT + 0.5 };
  }

  /**
   * Seconds from the camera's arrival until a landing has played out: the last ship down and its
   * engines spooling down, and any banners all the way up.
   */
  get landingTime(): number {
    const down = (this.ships.length - 1) * STAGGER + DESCENT + 1.5;
    return Math.max(down, this.flags.length ? HOIST + 6 : 0);
  }

  /** Turn the field's own lamps up or down, 0..1. */
  lamps(k: number): void {
    this.lamp.color.set(LAMP).multiplyScalar(2 * k + 0.02);
  }

  /** Back to the start, for a fleet inside another piece that hides it without hiding this group. */
  rewind(): void {
    this.seen = false;
  }

  /**
   * `arrived`: the camera has settled on this fleet's event. A landing waits for it, so it plays
   * from the top in front of the viewer rather than while the camera is still on its way or looking
   * elsewhere, and so does a fleet that leaves only once; a launch on a loop ignores it.
   */
  update(time: number, dt: number, dust: Particles, exhaust: Particles, arrived = true): void {
    if (!this.group.visible) {
      this.seen = false;
      return;
    }
    if (!this.seen) {
      // Nothing has come down yet; the clock starts when the camera arrives.
      this.clock = 0;
      this.seen = !(this.landing || this.once) || arrived;
    } else {
      this.clock += dt;
    }
    if (this.landing) {
      const up = THREE.MathUtils.smoothstep(this.clock, HOIST, HOIST + 6);
      for (const { flag, top } of this.flags) {
        flag.visible = this.clock > HOIST;
        flag.position.y = 13 + (top - 13) * up;
      }
    }
    this.exhaustDebt += dt * 40;
    const emitNow = Math.floor(this.exhaustDebt);
    this.exhaustDebt -= emitNow;
    for (const ship of this.ships) {
      const g = ship.group;
      const { thrust, firing } = this.landing ? this.land(ship) : this.launch(ship, time);
      ship.burn(thrust);

      if (!firing || emitNow === 0) continue;
      const height = g.position.y - ship.slot.y;
      for (let e = 0; e < emitNow; e++) {
        const nozzle = ship.engines[(e + Math.floor(time * 13)) % ship.engines.length];
        nozzle.getWorldPosition(this.tmp);
        exhaust.emit(
          this.tmp.x + (Math.random() - 0.5) * 1.5,
          this.tmp.y,
          this.tmp.z + (Math.random() - 0.5) * 1.5,
          (Math.random() - 0.5) * 6,
          -28 - Math.random() * 18,
          (Math.random() - 0.5) * 6,
          0.45 + Math.random() * 0.35,
          (0.9 + Math.random() * 1.1) * thrust,
        );
        // Sand blasted off the apron while the ship is still low.
        if (height < 40 && e % 2 === 0) {
          this.group.localToWorld(this.tmp.set(ship.slot.x, 1, ship.slot.z));
          const a = Math.random() * Math.PI * 2;
          dust.emit(
            this.tmp.x + Math.cos(a) * 14,
            this.tmp.y,
            this.tmp.z + Math.sin(a) * 14,
            Math.cos(a) * 22,
            3 + Math.random() * 5,
            Math.sin(a) * 22,
            2.2,
            14 + Math.random() * 10,
          );
        }
      }
    }
  }
}
