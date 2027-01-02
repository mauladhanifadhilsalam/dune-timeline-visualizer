import * as THREE from 'three';
import { Trail } from './crowd';
import { Ground } from './ground';
import { Kit, batter } from './kit';
import type { Particles } from './particles';
import { Person, type Look } from './person';
import { buildOutcrops } from './rocks';
import { surface, type Lamps } from './surface';
import { Tiger, type Gait } from './tiger';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const v2 = (x: number, z: number) => new THREE.Vector2(x, z);

/** The ground levelled round the rocks. */
export const TIGERS_PAD = 74;
const CHILD = 7.4;

const TURN = 54;
/** The first of them breaks from its stalk, and springs; */
const RUSH = 8;
const SPRING = 9.1;
const MET = 9.8;
/** and the second, from above. */
const POISED = 12.4;
const DROPS = 13.4;
const MET_AGAIN = 14.1;
/** They stand together a moment, and he goes. */
const PARTING = 18;
const LEAVES = 21.5;
const COVERED = 38;
/** Seconds from the camera's arrival until Leto is on his way. */
export const TIGERS_SEEN = LEAVES + 3.5;

/** The shelf in the mouth of the cleft, and the ledge over it on the right. */
const SHELF = { x: 19, y: 2.2, z: -7.5 };
const LEDGE = { x: 41, y: 12.5, z: -13 };
/** How the first comes: out of the open sand on the left, from beyond where anyone is looking. */
const STALK = new Trail([v2(-124, 24), v2(-92, 15), v2(-62, 9), v2(-40, 7), v2(-22, 2)]);
/** Where Leto goes: into the deep desert, alone. */
const AWAY = new Trail([v2(15, -3), v2(2, -1), v2(-22, -14), v2(-48, -42), v2(-70, -84), v2(-84, -132)]);
const PACE = 5.9;

const LETO: Look = { cloak: '#a5835c', hair: '#5a2c18', skin: '#c09273', reaches: true };
const GHANIMA: Look = { cloak: '#bfa078', hair: '#b45a2b', long: true, skin: '#c09273', reaches: true };

/** The last of the light, let into the cleft so that they can be seen in it. */
const LAST_LIGHT: Lamps = { at: [new THREE.Vector3(8, 11, 9)], color: new THREE.Color('#ff9a5c').multiplyScalar(1.7), reach: 17 };

/** A crysknife in the hand of an arm that moves: a worm's tooth, milk-white. */
function knife(): THREE.Mesh {
  const blade = new THREE.Mesh(
    new THREE.ConeGeometry(0.024, 0.27, 5).scale(1, 1, 0.45).rotateX(Math.PI),
    new THREE.MeshStandardMaterial({ color: '#f1ecdc', emissive: '#cfd8d4', emissiveIntensity: 0.7, roughness: 0.4 }),
  );
  blade.position.set(-0.055, -0.5, 0.02);
  return blade;
}

/**
 * The Laza tigers, in Children of Dune: dusk at the rocks outside Sietch Tabr, and two beasts
 * that have been taught to kill nine-year-old twins by the clothes they wear. One comes low across
 * the sand, one along the rock over their heads. The children back into a cleft, where only one can
 * come at them at a time, and each comes, and they have their knives. Then Leto goes off by himself
 * into the desert, to be dead for a while, and his sister stays to say that he is.
 * Local frame as other pieces.
 */
export class LazaTigers {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly ground = new Ground(TIGERS_PAD);
  private readonly tigers = [new Tiger(), new Tiger()];
  private readonly leto = new Person(LETO, CHILD, LAST_LIGHT);
  private readonly ghanima = new Person(GHANIMA, CHILD * 0.97, LAST_LIGHT);
  private readonly at = { x: 0, z: 0, yaw: 0 };
  private readonly tmp = new THREE.Vector3();
  private readonly gait: Gait = { stride: 0, reach: 0, crouch: 0, leap: 0, fallen: 0 };
  private debt = 0;

  constructor() {
    // Two great rocks leaning together, and the dark between them.
    this.group.add(
      buildOutcrops(
        [
          { x: -5, z: -38, r: 24, height: 34, kind: 'mesa', angle: 0.7, seed: 11.3 },
          { x: 46, z: -42, r: 27, height: 43, kind: 'mesa', angle: 2.1, seed: 5.9 },
          { x: 88, z: -52, r: 19, height: 24, kind: 'butte', angle: 0.2, seed: 31 },
          { x: -34, z: -56, r: 13, height: 15, kind: 'butte', angle: 0.4, seed: 14 },
        ],
        () => -2,
      ),
    );
    const kit = new Kit();
    const [red, brown, black] = ['#a06a45', '#7a4a32', '#241510'];
    kit.add(batter(22, 17, SHELF.y + 3, 17, 13), red, { at: [SHELF.x, -3, SHELF.z - 1], turn: [0, 0.12, 0], shade: [0.6, 1.05] });
    // The walls of the cleft, leaning in until they all but meet over it.
    for (const [x, z, w, d, h, lean, turn] of [[5.5, -17, 13, 17, 26, -0.13, 0.24], [32.5, -19, 13, 18, 28, 0.15, -0.2], [-3, -20, 11, 15, 17, 0.05, 0.5]]) kit.add(batter(w, d, h, w * 0.62, d * 0.72), brown, { at: [x, -3, z], turn: [0, turn, lean], shade: [0.55, 1.15] });
    kit.add(batter(26, 6, 24, 20, 5), black, { at: [SHELF.x, -2, -23] });
    // The ledge on the right, and stones fallen from it.
    kit.add(batter(26, 17, LEDGE.y + 3, 22, 13), red, { at: [LEDGE.x + 3, -3, LEDGE.z - 3], turn: [0, -0.1, 0], shade: [0.5, 1.05] });
    kit.add(batter(19, 14, 9, 14, 10), brown, { at: [LEDGE.x + 9, -3, LEDGE.z + 4], turn: [0, 0.3, 0], shade: [0.5, 1.05] });
    for (const [x, z, s] of [[-9, -6, 2.4], [30, 3, 2], [2, -2, 1.3], [36, 6, 1.4], [-16, -13, 1.9], [8, 5, 0.8], [58, 2, 2.6]]) kit.add(new THREE.DodecahedronGeometry(s, 0), brown, { at: [x, s * 0.25, z], turn: [x, z, 0], scale: [1.3, 0.8, 1] });
    this.group.add(kit.mesh(surface({ grain: 'stone', scale: 2, dust: 0.45, vertexColors: true, roughness: 1, lamps: { ...LAST_LIGHT, reach: 9 } })));
    for (const twin of [this.leto, this.ghanima]) twin.arm!.add(knife());
    this.group.add(this.leto.group, this.ghanima.group, ...this.tigers.map((t) => t.group));
  }

  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    this.ground.fit(center, quat);
  }

  private puff(dust: Particles, x: number, y: number, z: number, n: number, hard: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.group.localToWorld(this.tmp.set(x + Math.cos(a) * 2, y + 0.4, z + Math.sin(a) * 1.4));
      dust.emit(this.tmp.x, this.tmp.y, this.tmp.z, Math.cos(a) * hard, 1.5 + Math.random() * hard * 0.6, Math.sin(a) * hard, 1.6 + Math.random() * 1.2, 4 + Math.random() * 5);
    }
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const passed = (at: number) => dt > 0 && t >= at && t - dt < at;
    this.first(t, time, dt, dust);
    this.second(t, time);
    if (passed(MET + 0.75)) this.puff(dust, 9, 0, -1, 22, 6);
    if (passed(MET_AGAIN + 0.75)) this.puff(dust, 27, 0, 0, 22, 6);
    this.twins(t, time);
  }

  /** Out of the open, belly to the sand, stopping when they look; then a run, and a spring. */
  private first(t: number, time: number, dt: number, dust: Particles): void {
    const [tiger] = this.tigers;
    const { at, gait } = this;
    // It goes in short advances, and lies still between them.
    const steps = 4;
    const u = THREE.MathUtils.clamp(t / RUSH, 0, 1) * steps;
    const d = ((Math.floor(u) + ss(u % 1, 0.1, 0.82)) / steps) * STALK.length;
    const moving = t < RUSH ? 4 * (u % 1) * (1 - (u % 1)) : 0;
    STALK.at(Math.min(d, STALK.length), at);
    const run = THREE.MathUtils.clamp((t - RUSH) / (SPRING - RUSH), 0, 1) ** 1.5;
    const air = THREE.MathUtils.clamp((t - SPRING) / (MET - SPRING), 0, 1);
    const fall = ss(t, MET, MET + 0.8);
    let [x, z, yaw] = [at.x, at.z, at.yaw];
    if (run > 0) {
      x = lerp(at.x, 1, run);
      z = lerp(at.z, -4, run);
      yaw = Math.PI / 2 + 0.2;
    }
    x += air * 11.5 - fall * 4;
    z += air * -1.6 + fall * 6.4;
    const y = this.ground.height(x, z) + SHELF.y * air * (1 - fall) + Math.sin(Math.PI * Math.min(air * 0.72, 1)) * 5.6 * (1 - fall);
    gait.stride = d * 0.55 + run * 14;
    gait.reach = Math.max(run * (1 - air), 0.3 * moving);
    gait.crouch = (1 - run * 0.8) * (0.72 + 0.14 * (1 - moving)) * (1 - air);
    gait.leap = air * (1 - fall);
    gait.fallen = fall;
    // In time the sand has it.
    const under = ss(t, COVERED, COVERED + 6) * 4.6;
    tiger.put(x, y - under, z, yaw - fall * 0.7, Math.sin(air * Math.PI) * 0.4 * (1 - fall) - air * 0.12 * (1 - fall), gait, time, run * (1 - fall));
    tiger.group.visible = t < COVERED + 6;
    if (run > 0.05 && air < 0.3) {
      this.debt += dt * 34;
      for (; this.debt >= 1; this.debt--) this.puff(dust, x - 4, y, z, 1, 3);
    }
  }

  /** Along the ledge over their heads, looking down, and then down. */
  private second(t: number, time: number): void {
    const tiger = this.tigers[1];
    const { gait } = this;
    const come = ss(t, 2.5, 8.5);
    const [x0, z0] = [lerp(76, 36, come), lerp(-34, -10.5, come)];
    const air = THREE.MathUtils.clamp((t - DROPS) / (MET_AGAIN - DROPS), 0, 1);
    const fall = ss(t, MET_AGAIN, MET_AGAIN + 0.8);
    const x = x0 - air * 12.5 + fall * 5;
    const z = z0 + air * 4.4 + fall * 7;
    const y = LEDGE.y * (1 - air ** 1.7) + SHELF.y * air * (1 - fall) + Math.sin(Math.PI * air) * 2.6;
    const walking = come > 0 && come < 1 ? 1 : 0;
    gait.stride = come * 46;
    gait.reach = 0.3 * walking;
    gait.crouch = lerp(0.45, 0.95, ss(t, POISED - 1, POISED + 0.4)) * (1 - air);
    gait.leap = air * (1 - fall);
    gait.fallen = fall;
    const under = ss(t, COVERED + 1.5, COVERED + 7.5) * 4.6;
    const yaw = lerp(Math.atan2(-40, 23), -Math.PI / 2 + 0.25, ss(t, 7, 9));
    tiger.group.visible = come > 0.12 && t < COVERED + 7.5;
    tiger.put(x, y - under, z, yaw + fall * 0.9, (-0.18 - air * 0.55) * (1 - fall) * ss(t, POISED - 1.5, POISED), gait, time, ss(t, DROPS - 0.6, DROPS) * (1 - fall));
  }

  private twins(t: number, time: number): void {
    const { leto, ghanima, at } = this;
    // Out into the last of the light, and back again when they see what is on the sand.
    const out = ss(t, 0.2, 2.6) * (1 - ss(t, 6.2, 7.8));
    const after = ss(t, PARTING - 2.2, PARTING);
    const fear = ss(t, 5.4, 6.2) * (1 - ss(t, MET_AGAIN + 1, MET_AGAIN + 2.6));
    const z = SHELF.z - 3 + out * 5.5 + after * 4.5;
    const strike = (met: number) => ss(t, met - 0.22, met) * (1 - ss(t, met + 0.1, met + 0.5));
    const [one, two] = [strike(MET), strike(MET_AGAIN)];
    const armed = ss(t, 6, 6.8) * (1 - ss(t, PARTING - 2.4, PARTING - 1.4));

    const walk = Math.max(t - LEAVES, 0) * PACE;
    const beat = time * 6;
    leto.group.visible = walk < AWAY.length;
    if (walk > 0) {
      AWAY.at(Math.min(walk, AWAY.length), at);
      const k = ss(walk, 0, 5);
      const x = lerp(16, at.x, k);
      const zz = lerp(z + 1, at.z, k);
      const y = lerp(SHELF.y, this.ground.height(x, zz), ss(walk, 0, 9));
      leto.stand(x, y + Math.abs(Math.sin(beat)) * 0.12, zz, at.yaw, 0.06, Math.sin(beat) * 0.03);
      leto.group.scale.setScalar(CHILD * Math.max(1 - ss(walk, AWAY.length - 12, AWAY.length), 0.001));
    } else {
      const face = lerp(lerp(-0.5, -1.35, fear), 1.45, after);
      leto.stand(15.6 + fear * 1.4 + one * -1.6, SHELF.y, z + one * 1.8 + fear * 0.6, face, armed * 0.12 + one * 0.4, 0);
      leto.group.scale.setScalar(CHILD);
    }
    leto.arm!.rotation.set(-2.5 * armed * (1 - one) - 1.0 * one, 0, 0.15 * armed);

    // Hurt, but not badly; she goes on looking after him when there is nothing left to see.
    const turnTo = lerp(lerp(0.4, -0.9, fear), 1.0, ss(t, 10.6, 11.6) * (1 - ss(t, MET_AGAIN + 1.4, MET_AGAIN + 2.4)));
    const watch = Math.atan2(leto.group.position.x - 21.6, leto.group.position.z - z);
    const back = ss(t, TURN - 9, TURN - 5);
    ghanima.stand(21.6 + two * 1.4 - fear * 0.6, SHELF.y, z - 0.8 + two * 1.8 - back * 9, lerp(turnTo, back > 0.02 ? Math.PI : watch, after), armed * 0.1 + two * 0.4 + ss(t, PARTING, PARTING + 2) * 0.09, ss(t, MET_AGAIN + 0.4, MET_AGAIN + 1.4) * 0.09);
    ghanima.arm!.rotation.set(-2.5 * armed * (1 - two) - 1.0 * two, 0, 0.15 * armed);
    for (const twin of [leto, ghanima]) twin.arm!.children.at(-1)!.visible = armed > 0.05;
  }
}
