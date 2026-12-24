import * as THREE from 'three';
import { Crowd, Trail } from './crowd';
import { SISTER } from './gammu';
import { Grove } from './grove';
import { Kit, box, glow, lights } from './kit';
import { NoShip } from './noship';
import type { Particles } from './particles';
import { Person } from './person';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;
const PEOPLE = 7.4;

const TURN = 46;
/** The last of them is aboard; she lifts; she goes from sight; and later stands there again. */
const ABOARD = 15;
const LIFT = 17.5;
const VEIL = 21.5;
const GONE = 27;
const BACK = 41;
/** Seconds from the camera's arrival until there is nothing to be seen of her. */
export const ESCAPE_SEEN = 28;

const SHIP = { x: 6, z: -28, scale: 0.86, heading: 0.32 };
/** Her ramp, in her own frame: down the flank from the door to the ground. */
const RAMP = { x: 20, top: 25, foot: 55.5, high: 16.6, low: 2.6 };
const BAND = 16;
const PURSUIT = 11;

/**
 * How Chapterhouse: Dune ends. The no-ship has stood on Chapterhouse's field for years, a prison for
 * Duncan Idaho with the door open. Sheeana has the keys; and now she goes, with him, with the boy who is
 * Miles Teg, with a Tleilaxu Master, a band of refugees, and some of the young worms in a box of sand.
 * She climbs, and her field comes up, and is not there; and those who come running across the grass
 * have nothing to look at but the sky. Local frame as other pieces.
 */
export class NoShipEscape {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly ship = new NoShip();
  private readonly berth = new THREE.Group();
  private readonly band = new Crowd(BAND, { cloak: '#fff', cloaks: ['#9a8a70', '#77767a', '#a8927a', '#80766c', '#868c7e'] });
  private readonly pursuit = new Crowd(PURSUIT, { cloak: '#17151b' });
  private readonly murbella = new Person({ ...SISTER, mantle: '#7a1d17', hair: '#5a2a18', long: true }, PEOPLE * 1.08);
  private readonly duncan = new Person({ cloak: '#33363c', hair: '#15110f' }, PEOPLE * 1.08);
  private readonly sheeana = new Person({ cloak: '#17151b', hair: '#4a3222', long: true, skin: '#7d5a40' }, PEOPLE);
  private readonly sledge: THREE.Mesh;
  private readonly trail: Trail;
  private readonly foot = new THREE.Vector3();
  private readonly p = { x: 0, z: 0, yaw: 0 };
  private readonly v = new THREE.Vector3();

  constructor() {
    this.berth.add(this.ship.group);
    this.berth.scale.setScalar(SHIP.scale);
    this.berth.position.set(SHIP.x, 0, SHIP.z);
    this.berth.rotation.y = SHIP.heading;
    this.berth.updateMatrixWorld(true);
    const at = (x: number, z: number) => this.berth.localToWorld(new THREE.Vector3(x, 0, z));
    const [foot, sill] = [at(RAMP.x, RAMP.foot), at(RAMP.x, RAMP.top)];
    this.foot.copy(foot);
    this.trail = new Trail([[-92, 66], [-52, 60], [-14, 54], [foot.x - 2, foot.z + 9], [foot.x, foot.z], [sill.x, sill.z]].map(([x, z]) => new THREE.Vector2(x, z)));

    // The field: lamps round it, and what is left of the orchards along its far side, in the new sand.
    const kit = new Kit();
    const lamps: THREE.Vector3[] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const [x, z] = [Math.cos(a) * 104, Math.sin(a) * 66 - 8];
      kit.add(box(1.1, 2.2, 1.1), '#5a5a5c', { at: [x, 0.6, z] });
      lamps.push(new THREE.Vector3(x, 2, z));
    }
    this.sledge = this.box();
    const bare = new Grove('broad', 1, 15);
    for (let i = 0; i < 15; i++) bare.put(i, -112 + i * 15.5 + (i % 3) * 3, -1, -98 - (i % 4) * 8, i * 1.3, 0.55 + (i % 5) * 0.05, i % 4 === 1 ? 0.62 : 1, (i % 3) * 0.05);
    bare.commit();
    this.group.add(this.berth, kit.mesh(surface({ vertexColors: true, roughness: 0.8 })), lights(lamps, new THREE.BoxGeometry(1, 0.5, 1), glow('#ffd9a0', 1.6)), bare.group);
    this.group.add(this.band.group, this.pursuit.group, this.murbella.group, this.duncan.group, this.sheeana.group, this.sledge);
  }

  /** A box of sand on runners, and something in the sand. */
  private box(): THREE.Mesh {
    const kit = new Kit();
    for (const s of [-1, 1]) {
      kit.add(box(0.5, 0.7, 13), '#3a3b3e', { at: [s * 2.8, 0.4, 0] });
      kit.add(box(0.5, 3, 11), '#6a6d72', { at: [s * 3, 2.2, 0] });
      kit.add(box(6.4, 3, 0.5), '#6a6d72', { at: [0, 2.2, s * 5.5] });
    }
    kit.add(box(6, 0.4, 11), '#c08a52', { at: [0, 3, 0] });
    kit.add(new THREE.SphereGeometry(1, 12, 6), '#c8935a', { at: [0, 2.9, 1], scale: [2.6, 1, 4], smooth: true });
    // Its back, where it is out of the sand.
    for (let i = 0; i < 7; i++) kit.add(new THREE.TorusGeometry(0.85, 0.42, 6, 12), i % 2 ? '#8a6a4c' : '#7a5b40', { at: [Math.sin(i * 0.9) * 0.6, 3 + Math.sin((i / 6) * Math.PI) * 1.1, -3.4 + i * 1.05], smooth: true });
    return kit.mesh(surface({ vertexColors: true, roughness: 0.85 }));
  }

  /** How high the ground, or the ramp, is that far along the way aboard. */
  private rise(d: number): number {
    const up = this.trail.length - (RAMP.foot - RAMP.top) * SHIP.scale;
    const k = THREE.MathUtils.clamp((d - up) / (this.trail.length - up), 0, 1);
    return d < up ? 0.1 : (RAMP.low + (RAMP.high - RAMP.low) * k) * SHIP.scale;
  }

  update(time: number, dt: number, dust: Particles, exhaust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const { p, v } = this;
    const L = this.trail.length;

    const up = t < BACK ? Math.max(t - LIFT, 0) : 0;
    // Off the ground slowly, hanging a moment, and away.
    const high = 34 * ease(up, 0, 6.5) + Math.max(up - 5.5, 0) ** 2 * 1.6;
    const veil = t < BACK ? ease(t, VEIL, GONE) : 1 - ease(t, BACK, TURN - 1.5);
    this.berth.position.y = t > GONE + 0.2 ? 0 : high;
    this.berth.rotation.z = t < BACK ? 0.1 * ease(up, 3, 7) : 0;
    this.ship.veil(veil);
    this.ship.update(time);
    const lifting = up > 0 && t < GONE - 1;
    if (lifting) {
      for (let i = 0; i < 4; i++) {
        this.berth.localToWorld(v.set((Math.random() - 0.5) * 130, 8, (Math.random() - 0.5) * 42));
        exhaust.emit(v.x, v.y, v.z, (Math.random() - 0.5) * 6, -18, (Math.random() - 0.5) * 6, 0.55, 3 + Math.random() * 2.4);
        if (high < 34) dust.emit(v.x, this.group.position.y + 1, v.z, (Math.random() - 0.5) * 44, 2.5, (Math.random() - 0.5) * 44, 2.2, 8 + Math.random() * 7);
      }
    }

    // Aboard: they come across the grass in a straggle, the box of sand with them, and those two last.
    const pace = 7.4;
    for (let i = 0; i < BAND; i++) {
      const d = 46 - Math.floor(i / 2) * 5.6 + t * pace;
      if (d > L - 0.5 || t > BACK) {
        this.band.hide(i);
        continue;
      }
      this.trail.at(Math.max(d, 0), p);
      const aside = (i % 2 ? 1.7 : -1.7) + Math.sin(i * 5) * 0.5;
      this.band.put(i, p.x + Math.cos(p.yaw) * aside, this.rise(d) + Math.abs(Math.sin(time * 6 + i)) * 0.18, p.z - Math.sin(p.yaw) * aside, p.yaw, PEOPLE * (0.84 + ((i * 5) % 7) * 0.03), 0.09, Math.sin(time * 6 + i) * 0.03);
    }
    this.band.commit();
    const box = 60 + t * pace;
    this.sledge.visible = box < L - 5 && t < BACK;
    if (this.sledge.visible) {
      this.trail.at(box, p);
      this.sledge.position.set(p.x, (this.rise(box) + this.rise(box - 6)) / 2, p.z);
      this.sledge.rotation.set(-Math.atan2(this.rise(box + 3) - this.rise(box - 3), 6), p.yaw, 0, 'YXZ');
    }
    // They wait at the foot of the ramp and see the rest up it.
    const enter = ease(t, ABOARD - 5, ABOARD);
    const waitAt = L - (RAMP.foot - RAMP.top) * SHIP.scale - 1;
    [this.duncan, this.sheeana].forEach((who, i) => {
      who.group.visible = t < ABOARD + 0.6 + i * 0.4;
      const d = waitAt + ease(enter - i * 0.06, 0, 0.94) * (L - waitAt);
      this.trail.at(d, p);
      const aside = (i ? -6 : 6) * (1 - ease(enter, 0, 0.3)) + (i ? -1.6 : 1.6);
      const facing = Math.atan2(-60 - p.x, 60 - p.z);
      const yaw = enter > 0.02 ? p.yaw : facing;
      who.stand(p.x + Math.cos(p.yaw) * aside, this.rise(d), p.z - Math.sin(p.yaw) * aside, yaw, 0.03, 0);
    });

    // She has seen what they are about, too late: running, then walking, then standing.
    const run = ease(t, LIFT - 6.5, LIFT + 3.2);
    const leave = t > BACK ? 1 : 0;
    const stop = new THREE.Vector2(-40, 38);
    const from = new THREE.Vector2(-128, 74);
    for (let i = 0; i <= PURSUIT; i++) {
      const lag = i === 0 ? 0 : 5 + (i % 4) * 4.4;
      const k = THREE.MathUtils.clamp(run - lag * 0.002, 0, 1);
      const x = from.x + (stop.x - from.x) * k - lag * 1.1;
      const z = from.y + (stop.y - from.y) * k + (i ? ((i * 7) % 5) * 3.6 - 6 : 0);
      const running = run > 0.01 && run < 0.985 ? 1 : 0;
      const facing = running ? Math.atan2(stop.x - from.x, stop.y - from.y) : Math.atan2(SHIP.x - x, SHIP.z - z);
      const gaze = -0.22 * ease(t, LIFT + 3, LIFT + 5) * (1 - ease(t, GONE + 6, GONE + 9));
      const step = running * Math.abs(Math.sin(time * 9 + i)) * 0.45;
      const seen = t < LIFT - 6.5 || leave ? 0 : 1;
      if (i === 0) {
        this.murbella.group.visible = seen > 0;
        this.murbella.stand(x, 0.1 + step, z, facing, running * 0.28 + gaze, 0);
      } else if (seen) this.pursuit.put(i - 1, x, 0.1 + step, z, facing, PEOPLE * (0.94 + (i % 3) * 0.04), running * 0.28 + gaze, 0);
      else this.pursuit.hide(i - 1);
    }
    this.pursuit.commit();
  }
}
