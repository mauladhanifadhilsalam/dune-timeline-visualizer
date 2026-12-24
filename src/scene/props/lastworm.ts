import * as THREE from 'three';
import { SISTER } from './gammu';
import { Fires, type FireSpot } from './fire';
import { Kit, box, glow } from './kit';
import { NoShip } from './noship';
import type { Particles } from './particles';
import { Person } from './person';
import { Serpent } from './serpent';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;

const TURN = 38;
/** The worm is all aboard; the hold is shut; she lifts; and is gone. */
const IN = 14;
const SHUT = 16;
const LIFT = 17;
const VEIL = 21;
const GONE = 24.5;
const BACK = 34;
/** Seconds from the camera's arrival until the ship is out of sight. */
export const LAST_WORM_SEEN = 25;

/** To the right of the event's light, turned to have her flank to the left: Keen burns on the other side, in full view. */
const SHIP = { x: 88, z: -30, scale: 0.6, heading: -0.8 };
const RINGS = 24;
const GIRTH = 5.2;
const STEP = 3.7;
/** How far along its way its head is when the camera arrives. */
const START = 130;

/** What comes down out of the sky, and when: walking in toward where the ship stood. */
const STRIKES: { t: number; x: number; z: number }[] = [
  { t: 2.2, x: -74, z: -62 },
  { t: 5.4, x: 36, z: -84 },
  { t: 8.8, x: -102, z: -34 },
  { t: 12, x: -58, z: -38 },
  { t: 15.2, x: -34, z: -24 },
  { t: 18.6, x: -22, z: 4 },
  { t: 21.6, x: 30, z: -44 },
  { t: 25.4, x: 84, z: -28 },
  { t: 25.9, x: 108, z: -6 },
  { t: 29.5, x: 50, z: -12 },
];

/**
 * The last of the worms of Arrakis, at the end of Heretics of Dune: with the planet going to glass
 * round them, Odrade and Sheeana bring the one they are riding across the sand and into the hold of a
 * no-ship, which lifts, and is not there; and fire falls on the place where it stood. Local frame as
 * other pieces.
 */
export class LastWorm {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly ship = new NoShip();
  private readonly berth = new THREE.Group();
  private readonly hatch: THREE.Mesh;
  private readonly hold: THREE.MeshBasicMaterial;
  private readonly worm = new Serpent(RINGS, GIRTH);
  private readonly riders = [new Person(SISTER, 6.6), new Person({ cloak: '#a88560', hair: '#4a3222', long: true }, 5.8)];
  private readonly way: THREE.CatmullRomCurve3;
  private readonly far: number;
  private readonly bolts: THREE.InstancedMesh;
  private readonly boltMat: THREE.MeshBasicMaterial;
  private readonly fires: Fires;
  private readonly spots: FireSpot[];
  private readonly o = new THREE.Object3D();
  private readonly v = new THREE.Vector3();
  /** What of the hold goes from sight with the ship. */
  private readonly solid: THREE.Object3D[] = [];
  private debt = 0;

  constructor() {
    const { x, z, scale, heading } = SHIP;
    this.berth.add(this.ship.group);
    this.berth.scale.setScalar(scale);
    this.berth.position.set(x, 0, z);
    this.berth.rotation.y = heading;
    // The great hold, open in her side aft of the ramp: a dark frame, the light in it, and a door let down for a road.
    const kit = new Kit();
    kit.add(box(30, 3, 7), '#23262c', { at: [-26, 31, 27], turn: [-0.1, 0, 0] });
    for (const s of [-1, 1]) kit.add(box(3, 28, 7), '#23262c', { at: [-26 + s * 13.5, 17, 28], turn: [-0.06, 0, 0] });
    const frame = kit.mesh(surface({ grain: 'hull', scale: 2.4, vertexColors: true, metalness: 0.7, roughness: 0.35 }));
    this.hold = glow('#ffcf9a', 1.1);
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(25, 26), this.hold);
    inside.position.set(-26, 17, 29);
    this.hatch = new Kit().add(box(24, 1.4, 30).translate(0, 0, 15), '#2b2e35').mesh(surface({ grain: 'hull', scale: 2, vertexColors: true, metalness: 0.6, roughness: 0.4 }));
    this.hatch.position.set(-26, 5, 31);
    this.berth.add(frame, inside, this.hatch);
    this.solid.push(frame, inside, this.hatch);

    // In from the open sand, round, and up into the hold.
    this.berth.updateMatrixWorld(true);
    const door = (dx: number, dy: number, dz: number) => this.berth.localToWorld(new THREE.Vector3(-26 + dx, dy, 31 + dz));
    this.way = new THREE.CatmullRomCurve3(
      [new THREE.Vector3(-206, -13, -16), new THREE.Vector3(-168, -7, 2), new THREE.Vector3(-130, 2.6, 18), new THREE.Vector3(-86, 3.4, 28), new THREE.Vector3(-40, 3.4, 26), new THREE.Vector3(8, 3.4, 14), door(0, 6, 42), door(0, 11, 12), door(0, 13, -8), door(0, 13, -26)],
      false,
      'centripetal',
    );
    this.far = this.way.getLength();

    const bolt = new THREE.CylinderGeometry(0.5, 1, 1, 10, 1, true).translate(0, 0.5, 0);
    this.boltMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb060').multiplyScalar(0.85), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
    this.bolts = new THREE.InstancedMesh(bolt, this.boltMat, 2);
    this.bolts.frustumCulled = false;
    this.spots = STRIKES.map((s) => ({ x: s.x, y: 3, z: s.z, size: 11 }));
    this.fires = new Fires(this.spots, 26);
    this.group.add(this.berth, this.worm.group, this.bolts, this.fires.group, ...this.riders.map((r) => r.group));
  }

  update(time: number, dt: number, dust: Particles, smoke: Particles, embers: Particles, exhaust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const { o, v } = this;

    // The ship: down, and then up and not there; and, once the fire is out, back where she was.
    const up = t < BACK ? Math.max(t - LIFT, 0) : 0;
    const rise = up < 3 ? up * up * 1.1 : 9.9 + (up - 3) * 9;
    const veil = t < BACK ? ease(t, VEIL, GONE) : 1 - ease(t, BACK, TURN - 1);
    this.berth.position.y = t > GONE + 0.2 && t < BACK ? 0 : rise;
    this.ship.veil(veil);
    this.ship.update(time);
    for (const s of this.solid) s.visible = veil < 0.35;
    const shut = ease(t, IN + 0.3, SHUT) * (t < BACK ? 1 : 0);
    this.hatch.rotation.x = 0.17 - 1.65 * shut;
    this.hold.color.set('#ffcf9a').multiplyScalar(1.15 * (1 - shut) + 0.02);

    // The worm: its whole length in after its head. What is past the end of the way is packed in behind the door.
    const there = t < SHUT;
    this.worm.group.visible = there;
    if (there) {
      const s = THREE.MathUtils.lerp(START, this.far + RINGS * STEP + 8, Math.min(t / IN, 1));
      this.worm.spine.forEach((p, i) => {
        this.way.getPointAt(THREE.MathUtils.clamp((s - i * STEP) / this.far, 0, 1), p);
        p.y += Math.sin(time * 2 - i * 0.55) * 0.35;
      });
      this.worm.lay(0.06);
    }
    // They stand behind its head until it is under the lintel, and so are they.
    this.riders.forEach((r, i) => {
      const a = this.worm.spine[3 + i * 2];
      const b = this.worm.spine[4 + i * 2];
      const inside = this.berth.worldToLocal(this.group.localToWorld(v.copy(a))).z < 34;
      r.group.visible = there && !inside;
      if (!r.group.visible) return;
      r.stand(a.x, (a.y + b.y) / 2 + GIRTH * 0.98, a.z, Math.atan2(a.x - b.x, a.z - b.z), 0.12, Math.sin(time * 2.2 + i) * 0.06);
    });
    if (there && t > 0 && t < IN) {
      this.debt += dt * 30;
      while (this.debt >= 1) {
        this.debt -= 1;
        const p = this.group.localToWorld(v.copy(this.worm.spine[Math.floor(Math.random() * 14)]));
        if (this.worm.spine[0].y > 4.5 && Math.random() < 0.5) continue;
        dust.emit(p.x + (Math.random() - 0.5) * 10, p.y - 2, p.z + (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 6, 3 + Math.random() * 3, (Math.random() - 0.5) * 6, 1.8, 5 + Math.random() * 4);
      }
    }
    if (up > 0 && t < VEIL + 1.5) {
      for (let i = 0; i < 3; i++) {
        const p = this.berth.localToWorld(v.set((Math.random() - 0.5) * 130, 8, (Math.random() - 0.5) * 40));
        exhaust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 6, -16, (Math.random() - 0.5) * 6, 0.5, 3 + Math.random() * 2);
        if (rise < 26) dust.emit(p.x, this.group.position.y + 1, p.z, (Math.random() - 0.5) * 34, 3, (Math.random() - 0.5) * 34, 2, 9 + Math.random() * 6);
      }
    }

    // Fire out of the sky: a shaft of it, and what it leaves burning.
    let b = 0;
    STRIKES.forEach((k, i) => {
      const u = t - k.t;
      const heat = u < 0 ? 0 : ease(u, 0.05, 0.4) * (1 - 0.55 * ease(u, 1, 7)) * (1 - ease(t, BACK - 2, TURN - 0.5));
      this.fires.burn(i, heat);
      if (u < -0.12 || u > 0.85 || b >= 2) return;
      const w = 3.4 * Math.sin(Math.PI * THREE.MathUtils.clamp((u + 0.12) / 0.97, 0, 1)) ** 0.6 * (0.85 + 0.15 * Math.sin(time * 61));
      this.bolts.setMatrixAt(b++, o.matrix.makeScale(w, 420, w).setPosition(k.x, 0, k.z));
      if (u > 0 && u < 0.4) {
        for (let n = 0; n < 4; n++) {
          const a = Math.random() * Math.PI * 2;
          const p = this.group.localToWorld(v.set(k.x, 1, k.z));
          embers.emit(p.x, p.y, p.z, Math.cos(a) * 9, 12 + Math.random() * 22, Math.sin(a) * 9, 1.1 + Math.random() * 0.7, 1.2 + Math.random());
          smoke.emit(p.x, p.y, p.z, Math.cos(a) * 14, 5 + Math.random() * 9, Math.sin(a) * 14, 4, 11 + Math.random() * 8);
        }
      }
    });
    this.bolts.count = b;
    this.bolts.visible = b > 0;
    this.bolts.instanceMatrix.needsUpdate = true;
    this.fires.update(time, dt, smoke, embers);
  }
}
