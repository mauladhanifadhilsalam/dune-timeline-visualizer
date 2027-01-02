import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Crowd, Trail } from './crowd';
import { people } from './figure';
import { Grove } from './grove';
import { Kit, batter, box, glow, lights } from './kit';
import type { Particles } from './particles';
import { Person, type Look } from './person';
import { SHIP_STANDS, buildShip } from './ships';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;
const PEOPLE = 7.6;

/** The robes of the Bene Gesserit. */
export const SISTER: Look = { cloak: '#17151b' };
/** An Honored Matre: a red suit worn close, under a cape of dark blue. */
export const MATRE: Look = { cloak: '#8f2119', cape: '#1b2747', hair: '#2a1c16' };
/** Miles Teg, in his old uniform: tall, thin and grey. */
export const TEG: Look = { cloak: '#2b3140', hair: '#b9b4aa', skin: '#94745c' };

/** Something the Harkonnens built: a slab of dark stone and iron, buttressed, its windows only slots. */
function slab(kit: Kit, windows: THREE.Vector3[], x: number, z: number, w: number, d: number, h: number, seed: number): void {
  const rand = rng(seed);
  const [stone, iron] = ['#474a4b', '#2f3133'];
  kit.add(batter(w, d, h, w * 0.88, d * 0.88), stone, { at: [x, -1, z], shade: [0.6, 1.1] });
  const ribs = Math.round(w / 9);
  for (let i = 0; i <= ribs; i++) kit.add(batter(1.9, 2.8, h * (0.72 + rand() * 0.2), 1.3, 0.9), iron, { at: [x - w * 0.47 + (i / ribs) * w * 0.94, -1, z + d * 0.5], shade: [0.6, 1.15] });
  kit.add(batter(w * 0.9, d * 0.92, 2.4, w * 0.93, d * 0.95), iron, { at: [x, h - 1.4, z] });
  if (h > 34) kit.add(batter(w * 0.4, d * 0.5, h * 0.3, w * 0.3, d * 0.4), stone, { at: [x + w * 0.14, h - 1, z], shade: [0.85, 1.1] });
  for (let i = 0; i < ribs; i++) {
    for (let y = 7; y < h - 5; y += 5.5) {
      if (rand() < 0.62) continue;
      const lean = (y / h) * 0.06 * d;
      windows.push(new THREE.Vector3(x - w * 0.47 + ((i + 0.5) / ribs) * w * 0.94, y, z + d * 0.5 - lean + 0.15));
    }
  }
}

// ------------------------------------------------------------------------------------ the ghola

/** The court inside its walls: how far from the middle they stand, and how high. */
const COURT = { x: 27, z: 19, tall: 12 };
/** One pass between them, in seconds. */
const BOUT = 4.6;

/**
 * The Bene Gesserit Keep on Gammu, once the Harkonnens' Giedi Prime, in Heretics of Dune: a lawn shut
 * in by white walls, bright with what sun there is, in which the twelfth Duncan Idaho ghola the
 * Sisters have had of the Tleilaxu, a boy, is being made into a swordsman again by the old Bashar Miles Teg.
 * Two Reverend Mothers look on from the parapet; there are guards at every corner. Local frame as
 * other pieces; the walls on the viewer's side are cut down to a kerb.
 */
export class GammuKeep {
  readonly group = new THREE.Group();
  private readonly boy = new Person({ cloak: '#8b8678', hair: '#15110f', skin: '#8a6248', reaches: true }, PEOPLE * 0.7);
  private readonly teg = new Person({ ...TEG, reaches: true }, PEOPLE * 1.06);
  private readonly watchers = [new Person(SISTER, PEOPLE * 0.96), new Person({ ...SISTER, hair: '#7a4a2c', long: true }, PEOPLE)];

  constructor() {
    const kit = new Kit();
    const white = '#e9e5da';
    const cap = '#cfc9ba';
    const { x: X, z: Z, tall } = COURT;
    const windows: THREE.Vector3[] = [];
    // The walls, thick enough to walk on, with a parapet; the back one a gallery of arches below.
    kit.add(batter(X * 2 + 8, 7, tall, X * 2 + 7.4, 6.6), white, { at: [0, 0, -Z - 3.5], shade: [0.86, 1.05] });
    kit.add(box(X * 2 + 8, 2.1, 0.9), white, { at: [0, tall + 1, -Z - 0.6] });
    kit.add(box(X * 2 + 9, 0.5, 1.4), cap, { at: [0, tall + 2.2, -Z - 0.6] });
    // The wall on the far hand stands; the near one is cut down to a kerb, stepping down from the corner.
    kit.add(batter(5, Z * 2 + 7, tall, 4.6, Z * 2 + 6.6), white, { at: [X + 2.5, 0, -3.5], shade: [0.84, 1.05] });
    kit.add(box(0.9, 2.1, Z * 2 + 7), white, { at: [X + 0.5, tall + 1, -3.5] });
    kit.add(box(1.4, 0.5, Z * 2 + 8), cap, { at: [X + 0.5, tall + 2.2, -3.5] });
    for (const [z, long, h] of [[-Z + 3, 8, tall * 0.72], [-Z + 10, 6, tall * 0.36], [4, Z * 2 - 13, 1.5]] as const) kit.add(batter(5, long, h, 4.8, long), white, { at: [-X - 2.5, 0, z], shade: [0.84, 1.05] });
    kit.add(batter(X * 2 + 10, 3, 1.5, X * 2 + 9.6, 2.8), white, { at: [0, 0, Z + 1.5], shade: [0.84, 1.05] });
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 7.4;
      if (i === 3) continue;
      kit.add(box(4, 6.4, 0.6), '#8f8b82', { at: [x, 4.4, -Z + 0.05], shade: [0.55, 0.9] });
      kit.add(new THREE.CylinderGeometry(2, 2, 0.6, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), '#8f8b82', { at: [x, 7.6, -Z + 0.05] });
    }
    // The door they came out by, and paving round the grass.
    kit.add(box(6.4, 9.4, 0.8), '#3c3a37', { at: [0, 4.7, -Z + 0.1] });
    kit.add(box(8.2, 1, 1.2), cap, { at: [0, 9.8, -Z + 0.2] });
    for (const s of [-1, 1]) {
      kit.add(box(0.9, 9.6, 1.2), cap, { at: [s * 3.8, 4.8, -Z + 0.2] });
      kit.add(box(4, 0.7, Z * 2), cap, { at: [s * (X - 2), 0.2, 0] });
      kit.add(box(X * 2, 0.7, 4), cap, { at: [0, 0.2, s * (Z - 2)] });
    }
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 2.2, vertexColors: true, roughness: 0.92 })));

    // The Keep itself, and a tower of the old city's beyond it.
    const dark = new Kit();
    slab(dark, windows, 2, -56, 74, 40, 36, 4);
    slab(dark, windows, 52, -76, 40, 36, 54, 9);
    slab(dark, windows, -62, -88, 34, 30, 46, 17);
    this.group.add(dark.mesh(surface({ grain: 'masonry', scale: 3, vertexColors: true, roughness: 0.9 })), lights(windows, new THREE.BoxGeometry(0.5, 2.2, 0.3), glow('#ffcf8e', 1.5)));

    // Gammu's trees, which the Sisterhood's gardeners keep back from the walls.
    const trees: [number, number, number][] = [[-54, -34, 0.8], [-78, -20, 0.95], [-44, -46, 0.9], [48, -4, 0.85], [56, 18, 0.95], [46, -32, 0.9], [-96, -44, 1], [70, -8, 1], [-70, -56, 1.05]];
    for (const form of [0, 1]) {
      const here = trees.filter((_, i) => i % 2 === form);
      const grove = new Grove(form ? 'pine' : 'broad', form, here.length);
      here.forEach(([x, z, k], i) => grove.put(i, x, -0.5, z, x * 0.7, k, 0.1));
      grove.commit();
      this.group.add(grove.group);
    }

    const post = (x: number, z: number, yaw: number, y = 0.5) => ({ x, y, z, yaw, k: PEOPLE });
    this.group.add(...people([post(-23, -15, 0.8), post(23, -15, -0.8), post(-6.5, -16, 0), post(6.5, -16, 0), post(X + 3, 4, -1.4, tall), post(17, -Z - 3.5, 0, tall)], '#39404a'));
    this.watchers.forEach((w) => this.group.add(w.group));
    this.group.add(this.boy.group, this.teg.group);
  }

  update(time: number): void {
    if (!this.group.visible) return;
    // The old man comes at him; the boy is not there, and is behind him; they turn and square up again.
    const bout = Math.floor(time / BOUT);
    const u = (time / BOUT) % 1;
    const rush = ease(u, 0.36, 0.56);
    const about = (bout + ease(u, 0.42, 0.66)) * 2.5;
    const apart = 8.5 - 5.6 * (ease(u, 0.3, 0.48) - ease(u, 0.56, 0.86));
    const wander = [-7 + Math.sin(time * 0.17) * 6, 3 + Math.cos(time * 0.13) * 3];
    const [c, s] = [Math.cos(about), Math.sin(about)];
    const slip = Math.sin(Math.PI * ease(u, 0.38, 0.62));
    const boy = [wander[0] + c * apart * 0.55, wander[1] + s * apart * 0.55];
    const teg = [wander[0] - c * apart * 0.45, wander[1] - s * apart * 0.45];
    const facing = Math.atan2(teg[0] - boy[0], teg[1] - boy[1]);
    const sway = Math.sin(time * 3.1) * 0.05;
    this.boy.stand(boy[0], 0.1, boy[1], facing + slip * 1.6, 0.12 + slip * 0.55, sway + slip * 0.25);
    this.teg.stand(teg[0], 0.1, teg[1], facing + Math.PI + slip * 0.4, 0.05 + slip * 0.3, -sway * 0.6);
    if (this.teg.arm) this.teg.arm.rotation.set(-0.7 - 1.5 * (rush - ease(u, 0.6, 0.9)), 0, 0.25 * slip);
    if (this.boy.arm) this.boy.arm.rotation.set(-0.9 - 0.9 * ease(u, 0.5, 0.64) * (1 - ease(u, 0.72, 0.95)), 0, 0);
    // They do not agree about him.
    this.watchers[0].stand(-10, COURT.tall, -COURT.z - 3, 0.2 + 0.5 * ease(Math.sin(time * 0.3), 0.2, 0.7), 0.08);
    this.watchers[1].stand(-4.6, COURT.tall, -COURT.z - 3, -0.15 - 0.7 * ease(Math.sin(time * 0.3 - 0.8), 0.4, 0.9), 0.1);
  }
}

// -------------------------------------------------------------------------- the Honored Matres land

const MATRES_TURN = 34;
/** They come down the ramp… */
const OUT = 1.5;
/** …and stop at the one who has not bowed; and he is dead; and they go on. */
const STOP = 10;
const STRUCK = 12.2;
const ON = 14.6;
/** Seconds from the camera's arrival until they have gone by. */
export const MATRES_SEEN = 20;
const STRIDE = 6.4;
const WEDGE = 15;
const CROWD = 78;
const SHIP = { x: 40, z: -34, scale: 2.3, heading: Math.PI + 0.42 };
/** From the ship's side, down the lane between the people, and in at the old city's gate. */
const LANE = new Trail([[29, -16], [19, 2], [2, 15], [-24, 19], [-50, 12], [-70, -2], [-78, -12]].map(([x, z]) => new THREE.Vector2(x, z)));
/** Who stands up straight: how far along the lane, and which side of it. */
const DEFIANT = { d: 56, side: 1 };

/**
 * The Honored Matres, back from the Scattering, on Gammu in Heretics of Dune: down out of a ship that
 * looks like a blade comes a wedge of women in red under dark blue capes, and the people of the place
 * go down before them like grass. One man does not. Nobody sees what kills him; the eyes of the one
 * in front have gone orange. Local frame as other pieces.
 */
export class MatresLand {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(MATRES_TURN);
  private readonly women = new Crowd(WEDGE, { cloak: '#fff', look: MATRE });
  private readonly folk = new Crowd(CROWD, { cloak: '#fff', cloaks: ['#8a8676', '#6d7478', '#94836a', '#76806a', '#857868', '#a09a88'] });
  private readonly stands: { x: number; z: number; d: number; tall: number; yaw: number }[] = [];
  private readonly man = new Person({ cloak: '#8a8272', hair: '#6b5a48' }, PEOPLE * 1.05);
  private readonly manAt = new THREE.Vector3();
  private readonly manTmp = new THREE.Vector3();
  private readonly eyes: THREE.Sprite;
  private readonly p = { x: 0, z: 0, yaw: 0 };

  constructor() {
    const { x, z, scale, heading } = SHIP;
    const ship = buildShip('lance');
    ship.group.scale.setScalar(scale);
    ship.group.position.set(x, SHIP_STANDS * scale, z);
    ship.group.rotation.y = heading;
    this.group.add(ship.group);

    const kit = new Kit();
    const windows: THREE.Vector3[] = [];
    // The gate they go in by, the old city behind it, and the field's edge.
    slab(kit, windows, -84, -34, 46, 34, 32, 21);
    slab(kit, windows, -46, -84, 44, 34, 50, 33);
    slab(kit, windows, 8, -112, 40, 30, 36, 8);
    slab(kit, windows, 62, -118, 54, 30, 58, 12);
    kit.add(box(13, 13, 2), '#17181a', { at: [-80, 6, -16.6] });
    for (const s of [-1, 1]) kit.add(batter(3.4, 5, 15, 2.8, 4), '#3a3c3e', { at: [-80 + s * 8, 0, -15], shade: [0.7, 1.1] });
    kit.add(box(22, 2.6, 5), '#3a3c3e', { at: [-80, 15.6, -15] });
    // The ramp, from her side to the ground.
    const foot = new THREE.Vector3(24, 0.2, -7);
    const sill = new THREE.Vector3(34, 10.5, -26);
    const long = foot.distanceTo(sill);
    const ramp = new THREE.Object3D();
    ramp.position.copy(foot).add(sill).multiplyScalar(0.5);
    ramp.lookAt(sill);
    kit.add(box(7, 0.7, long), '#3b3e44', { at: ramp.position.toArray() as [number, number, number], turn: [ramp.rotation.x, ramp.rotation.y, ramp.rotation.z] });
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 3, vertexColors: true, roughness: 0.9 })), lights(windows, new THREE.BoxGeometry(0.5, 2.2, 0.3), glow('#ffcf8e', 1.4)));
    const door = new THREE.Mesh(new THREE.PlaneGeometry(7, 8), glow('#ff9a5c', 1.5));
    door.position.copy(sill).add(new THREE.Vector3(1.4, 3.6, -2));
    door.lookAt(door.position.x - 11, door.position.y, door.position.z + 19);
    this.group.add(door);

    const rand = rng(77);
    while (this.stands.length < CROWD) {
      const d = 24 + rand() * 78;
      const side = rand() < 0.5 ? 1 : -1;
      LANE.at(d, this.p);
      // Few on the viewer's side, and well back, or there would be nothing to see but them.
      const near = side < 0;
      if (near && rand() < 0.55) continue;
      const out = near ? 15 + rand() * 9 : 7.5 + rand() * 17;
      const sx = this.p.x + Math.cos(this.p.yaw) * side * out;
      const sz = this.p.z - Math.sin(this.p.yaw) * side * out;
      if (sz < -20 || sz > 44 || (Math.abs(d - DEFIANT.d) < 7 && side === DEFIANT.side && out < 12)) continue;
      if (this.stands.some((o) => Math.hypot(o.x - sx, o.z - sz) < 3)) continue;
      this.stands.push({ x: sx, z: sz, d, tall: PEOPLE * (0.86 + rand() * 0.18), yaw: Math.atan2(this.p.x - sx, this.p.z - sz) });
    }
    LANE.at(DEFIANT.d, this.p);
    this.manAt.set(this.p.x + Math.cos(this.p.yaw) * DEFIANT.side * 7.6, 0, this.p.z - Math.sin(this.p.yaw) * DEFIANT.side * 7.6);
    this.eyes = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#ff7a1c').multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.group.add(this.women.group, this.folk.group, this.man.group, this.eyes);
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    // How far the one in front has come: she stops level with him, and then goes on.
    const stop = DEFIANT.d - 1;
    const pace = stop / (STOP - OUT);
    const lead = t < STOP ? Math.max(t - OUT, 0) * pace - 8 * (1 - Math.min(Math.max(t - OUT, 0) / 1.4, 1)) : stop + Math.max(t - ON, 0) * STRIDE * 1.2;
    const walking = (t > OUT && t < STOP) || t > ON;
    for (let i = 0; i < WEDGE; i++) {
      // One, two, three abreast, and then in threes.
      const rank = i === 0 ? 0 : i < 3 ? 1 : 2 + Math.floor((i - 3) / 3);
      const file = i === 0 ? 0 : i < 3 ? (i - 1.5) * 3.4 : (((i - 3) % 3) - 1) * 3.3;
      const d = lead - rank * 4.6 - Math.abs(file) * 0.3;
      if (d < -8 || d > LANE.length - 1) {
        this.women.hide(i);
        continue;
      }
      // Down the ramp first, which runs on back from the lane's end to the door.
      LANE.at(Math.max(d, 0), this.p);
      if (d < 0) {
        this.p.x -= Math.sin(this.p.yaw) * -d;
        this.p.z -= Math.cos(this.p.yaw) * -d;
      }
      const y = Math.max(0, 10 * (1 - (d + 9) / 19));
      const step = walking ? Math.abs(Math.sin(time * 5 + i * 1.3)) * 0.22 : 0;
      const look = i === 0 ? ease(t, STOP - 0.4, STOP + 0.6) * (1 - ease(t, ON - 0.8, ON)) : 0;
      const side = Math.atan2(this.manAt.x - this.p.x, this.manAt.z - this.p.z);
      const kick = i === 0 ? Math.sin(Math.PI * THREE.MathUtils.clamp((t - STRUCK + 0.12) / 0.34, 0, 1)) : 0;
      const yaw = this.p.yaw + Math.atan2(Math.sin(side - this.p.yaw), Math.cos(side - this.p.yaw)) * look;
      const [fx, fz] = [Math.cos(this.p.yaw) * file, -Math.sin(this.p.yaw) * file];
      this.women.put(i, this.p.x + fx + Math.sin(yaw) * kick * 4, y + step, this.p.z + fz + Math.cos(yaw) * kick * 4, yaw + kick * 1.5, PEOPLE * (i ? 1.02 : 1.1), 0.02 - kick * 0.35, walking ? Math.sin(time * 5 + i) * 0.03 : 0);
      if (i === 0) {
        const lit = ease(t, STOP + 0.8, STRUCK - 0.2) * (1 - ease(t, ON - 0.6, ON + 0.6));
        this.eyes.visible = lit > 0.01;
        this.eyes.position.set(this.p.x + Math.sin(yaw) * (0.8 + kick * 4), y + PEOPLE * 1.1 * 0.885, this.p.z + Math.cos(yaw) * (0.8 + kick * 4));
        this.eyes.scale.setScalar(2.4 * lit * (0.85 + 0.15 * Math.sin(time * 9)));
      }
    }
    this.women.commit();

    // Down they go as she comes level, those nearest the lane lowest; and up again when the last has passed.
    const tail = lead - 6 * 4.6;
    this.stands.forEach((o, i) => {
      const down = ease(lead, o.d - 17 + (i % 5), o.d - 6 + (i % 5)) * (1 - ease(tail, o.d + 9 + (i % 7), o.d + 19 + (i % 7)));
      const gasp = Math.sin(Math.PI * THREE.MathUtils.clamp((t - STRUCK - 0.05 * (i % 6)) / 1.1, 0, 1)) * 0.25 * down;
      this.folk.put(i, o.x, -down * 1.3, o.z, o.yaw, o.tall, 0.04 + down * 0.86 + gasp, Math.sin(time * 0.8 + i) * 0.02);
    });
    this.folk.commit();

    // He looks at her; and then he is on his back three strides off.
    const fall = ease(t, STRUCK, STRUCK + 0.55);
    const back = 1 - ease(t, MATRES_TURN - 2.4, MATRES_TURN - 1.4) + ease(t, MATRES_TURN - 1, MATRES_TURN);
    LANE.at(DEFIANT.d, this.p);
    const yaw = Math.atan2(this.p.x - this.manAt.x, this.p.z - this.manAt.z);
    const flung = t > MATRES_TURN - 1 ? 0 : fall;
    this.man.stand(this.manAt.x - Math.sin(yaw) * 7 * flung, 0.5 * flung + Math.sin(Math.PI * flung) * 2.4, this.manAt.z - Math.cos(yaw) * 7 * flung, yaw, -flung * (Math.PI / 2), 0);
    this.man.group.scale.setScalar(Math.max(this.man.tall * back, 0.001));
    if (t > STRUCK + 0.4 && t < STRUCK + 0.75) {
      const p = this.man.group.getWorldPosition(this.manTmp);
      dust.emit(p.x + (Math.random() - 0.5) * 6, p.y, p.z + (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6, 2, (Math.random() - 0.5) * 6, 1.2, 3);
    }
  }
}
