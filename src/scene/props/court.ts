import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { createBanner } from './banner';
import { Crowd } from './crowd';
import { SKIN, figureGeometry } from './figure';
import { GuildTank } from './guild';
import { Kit, batter, box, glow } from './kit';
import { Person, SEAT } from './person';
import { surface, type Lamps } from './surface';

/** The hall stands this far over the sand, on the rock-built foot of the Keep. */
export const COURT_RAISE = 14;
const FLOOR = 2;
/** The hall's length along the path, its depth, and its height. */
const W = 94;
const D = 46;
const H = 38;
const BACK = -D / 2;
/** Steps up to the throne: how far each reaches from its foot, and what each adds. */
const STEPS = [14.4, 12.4, 10.4, 8.4, 6.4];
const RISE = 1.35;
/** The throne: at the far left, turned to the length of the hall and a little to the viewer. */
const THRONE = { x: -29, z: -8.2, y: FLOOR + STEPS.length * RISE, yaw: 0.92 };
const PEOPLE = 7.6;
const HIS = 9;
/** High in the back wall, where somebody can see and not be seen. */
const SPYHOLE = { x: 1, y: FLOOR + 24 };

const BRAZIERS = [[3, -14.5], [-41, 9]] as const;

/** The scene plays on this cycle (seconds), from the top each time the camera arrives. */
const CYCLE = 44;
/** The tank comes to rest; the ghola walks out from behind it; stands before the throne; bows. */
const RESTS = 6.5;
const STEPS_OUT = 6;
const STANDS = 11.5;
const BOWS = 12.4;
/** The Guild's party withdraws, and the ghola with it, for the next run. */
const LEAVES = 35;
/** Seconds from the camera's arrival until it has been given: how long a guided tour stays. */
export const COURT_SEEN = BOWS + 4;

const ss = THREE.MathUtils.smoothstep;

/** How high the steps are, at a distance from the throne. */
const stair = (d: number) => FLOOR + STEPS.filter((r) => d < r).length * RISE;

/**
 * The court of the Emperor Paul Muad'Dib, in the great hall of his Keep, on the day the Guild's
 * ambassador is received: a cut-away, near side and roof off, all of it too big for the people in
 * it. He sits at the head of it on the Lion Throne, cut from one piece of blue-green quartz, his
 * people about him and his guards along the wall. Edric comes up the hall in his tank of orange gas
 * with a gift, the ghola of Duncan Idaho, who walks out, stands before the throne and bows. Alia
 * watches from behind a spyhole. Local frame as other pieces: X along the path, -Z away from it.
 */
export class ThroneHall {
  readonly group = new THREE.Group();
  /** Everything in the hall, in the hall's own frame. */
  private readonly hall = new THREE.Group();
  private readonly tank = new GuildTank();
  private readonly lamps: Lamps;
  private readonly flames: THREE.Sprite[] = [];
  private readonly paul: Person;
  private readonly chani: Person;
  private readonly irulan: Person;
  private readonly stilgar: Person;
  private readonly korba: Person;
  private readonly alia: Person;
  private readonly hayt: Person;
  private readonly glint: THREE.Sprite;
  private readonly court = new Crowd(13, { cloak: '#ffffff', cloaks: ['#6b4a35', '#5a4a3a', '#7d6844', '#6a3f33', '#4a4a34', '#84603f'] });
  private readonly party = new Crowd(4, { cloak: '#ffffff', cloaks: ['#b8642a', '#7d7468'] });
  private readonly seats: [number, number, number, number][] = [];
  private clock = 0;
  private playing = false;

  constructor() {
    this.hall.position.y = COURT_RAISE;
    this.group.add(this.hall, this.foot());
    const fire = new THREE.Color('#ffab5c').multiplyScalar(1.5);
    this.lamps = {
      at: [new THREE.Vector3(-13, FLOOR + 15, 15), new THREE.Vector3(3, FLOOR + 14, -13), this.tank.lamp],
      color: [fire, fire.clone().multiplyScalar(0.7), new THREE.Color('#ff8a35').multiplyScalar(2.2)],
      reach: 22,
    };
    const stone = surface({ grain: 'masonry', scale: 2.2, vertexColors: true, roughness: 0.86, lamps: this.lamps });
    const kit = new Kit();
    this.walls(kit);
    this.floor(kit);
    this.hall.add(kit.mesh(stone));
    this.throne();
    this.windows();

    const soft = haloTexture();
    const additive = { map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false } as const;
    const flame = new THREE.SpriteMaterial({ ...additive, color: new THREE.Color('#ffa347').multiplyScalar(1.6) });
    for (const [x, z] of BRAZIERS) {
      const f = new THREE.Sprite(flame);
      f.position.set(x, FLOOR + 10.4, z);
      this.flames.push(f);
      this.hall.add(f);
    }

    const { lamps } = this;
    this.paul = new Person({ cloak: '#1b211d', hair: '#1d1713', mantle: '#2f7a4d', crown: '#e0b257', seated: true }, HIS, lamps);
    this.paul.stand(...this.onThrone(0, SEAT * -HIS + 4, 0.6), THRONE.yaw);
    this.chani = new Person({ cloak: '#7a5a3c', hair: '#8d3f1f', long: true }, PEOPLE, lamps);
    this.irulan = new Person({ cloak: '#8fa3b8', hair: '#d9b25f', long: true, mantle: '#c9a24e' }, PEOPLE, lamps);
    this.stilgar = new Person({ cloak: '#4a3828', hair: '#2b2019' }, PEOPLE * 1.04, lamps);
    this.korba = new Person({ cloak: '#a07a34' }, PEOPLE, lamps);
    this.alia = new Person({ cloak: '#0f0d0c', hair: '#5a3a22', long: true }, PEOPLE * 0.92);
    this.hayt = new Person({ cloak: '#8b9096', hair: '#15110f' }, PEOPLE * 1.06, lamps);
    // Metal, where his eyes were.
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ ...additive, color: '#ffffff' }));
    this.hall.add(this.tank.group, this.guards(), this.court.group, this.party.group, this.glint);
    for (const p of [this.paul, this.chani, this.irulan, this.stilgar, this.korba, this.alia, this.hayt]) this.hall.add(p.group);

    // Whoever has a place at court, down the back of the hall; the farther from the throne, the more of them.
    const rand = rng(10205);
    for (let i = 0; i < this.court.count; i++) {
      const x = -8 + (i % 7) * 6.6 + (rand() - 0.5) * 2;
      const z = BACK + 7.6 + Math.floor(i / 7) * 4 + (rand() - 0.5) * 1.4;
      this.seats.push([x, z, rand() * 6, PEOPLE * (0.94 + rand() * 0.1)]);
    }
  }

  /** Fedaykin with long staves, along the wall and at the doors. They do not move. */
  private guards(): THREE.Mesh {
    const kit = new Kit();
    const { robe, head, hood } = figureGeometry();
    const tall = PEOPLE * 1.06;
    const at: [number, number, number][] = [[36.5, BACK + 8.6, 0], [19, BACK + 6, 0], [-17, BACK + 6, 0], [-43, 14.5, 1.2], [41, 14.5, -1.2], [41, -7.5, -1.2]];
    for (const [x, z, yaw] of at) {
      const pose = { at: [x, FLOOR, z] as [number, number, number], turn: [0, yaw, 0] as [number, number, number], scale: tall, smooth: true };
      kit.add(robe, '#4a3a2b', { ...pose, shade: [0.6, 1] }).add(head, SKIN, pose).add(hood, '#4a3a2b', pose);
      const side = [Math.cos(yaw) * -2, Math.sin(yaw) * 2];
      kit.add(new THREE.CylinderGeometry(0.13, 0.13, 13, 6), '#2c2119', { at: [x + side[0], FLOOR + 6.5, z + side[1]] });
      kit.add(new THREE.ConeGeometry(0.36, 1.9, 4), '#c9ccc4', { at: [x + side[0], FLOOR + 13.9, z + side[1]] });
    }
    return kit.mesh(surface({ vertexColors: true, roughness: 0.9, lamps: this.lamps }));
  }

  /** A point on the throne's own ground: `side` to its left, `up` from its foot, `out` before it. */
  private onThrone(side: number, up: number, out: number): [number, number, number] {
    const s = Math.sin(THRONE.yaw);
    const c = Math.cos(THRONE.yaw);
    return [THRONE.x + side * c + out * s, THRONE.y + up, THRONE.z - side * s + out * c];
  }

  /** What it stands on: walls like a cliff, buttresses, and one long stair up the middle of them. */
  private foot(): THREE.Mesh {
    const kit = new Kit();
    const up = COURT_RAISE;
    const pale = '#94795b';
    const dark = '#5d4936';
    kit.add(batter(W + 26, D + 22, up + 8, W + 7, D + 7), pale, { at: [0, -8, 0], shade: [0.45, 1] });
    kit.add(box(W + 9, 1.4, D + 9), dark, { at: [0, up - 0.5, 0] });
    for (const x of [-46, -31, 31, 46]) kit.add(batter(8, 11, up + 6, 5, 4), pale, { at: [x, -8, D / 2 + 5.6], shade: [0.42, 1.04] });
    for (const x of [-38.5, 38.5]) {
      kit.add(batter(5.4, 1.6, 8, 4.6, 1.4), dark, { at: [x, 1.4, D / 2 + 7], turn: [-0.36, 0, 0] });
      kit.add(box(2, 5, 0.6), '#1d140e', { at: [x, 4.4, D / 2 + 7.2], turn: [-0.36, 0, 0] });
    }
    const n = 11;
    for (let i = 0; i < n; i++) kit.add(box(34, up + 1.6 - (i * up) / n, 2.1), i % 2 ? '#a58868' : '#b09372', { at: [0, (up + 1.6 - (i * up) / n) / 2, D / 2 + 3.4 + i * 2], shade: [0.55, 1.05] });
    for (const s of [-1, 1]) kit.add(batter(5, 24, up + 2, 3.6, 3), dark, { at: [s * 19.4, 0, D / 2 + 12], shade: [0.5, 1] });
    return kit.mesh(surface({ grain: 'masonry', scale: 2, dust: 0.35, vertexColors: true, roughness: 0.94 }));
  }

  /** Walls that lean, with pillars like the feet of cliffs, and the stubs of a roof. */
  private walls(kit: Kit): void {
    const pale = '#9a7f61';
    const mid = '#7d6549';
    const dark = '#584534';
    kit.add(batter(W + 6, D + 6, FLOOR * 0.6, W + 4.6, D + 4.6), dark, { shade: [0.6, 1] });
    kit.add(box(W, H, 3), mid, { at: [0, FLOOR + H / 2, BACK + 1.5], shade: [1, 0.55] });
    // Pillars, and beams that ran out from them across the hall, broken off where the page is torn.
    const bays = [-45, -26, -8, 10, 28, 45];
    bays.forEach((x, i) => {
      kit.add(batter(9, 7, H - 4, 6.2, 4.6), pale, { at: [x, FLOOR, BACK + 4], shade: [1, 0.6] });
      kit.add(batter(10.6, 8.6, 2.2, 9.6, 7.6), dark, { at: [x, FLOOR, BACK + 4] });
      kit.add(batter(6.4, 5, 3, 9.6, 8.6), mid, { at: [x, FLOOR + H - 5, BACK + 4.6], shade: [0.7, 0.9] });
      if (i && i < bays.length - 1) kit.add(box(4, 3, 17 - (i % 2) * 4), dark, { at: [x, FLOOR + H - 1.2, BACK + 9.5 - (i % 2) * 2], shade: [0.7, 1] });
    });
    kit.add(box(W + 2, 3.4, 9), mid, { at: [0, FLOOR + H - 0.4, BACK + 4.5], shade: [0.6, 1] });
    kit.add(box(W + 4, 1.4, 11), dark, { at: [0, FLOOR + H + 2, BACK + 5] });
    for (let i = 0; i < 24; i++) kit.add(box(2, 1.6, 0.8), dark, { at: [-W / 2 + 2 + i * 3.92, FLOOR + H - 3, BACK + 9.2] });
    // The end wall behind the throne: it stands to its full height, and the hall lies in its shadow.
    for (const [d, h, z] of [[24, H, 0], [9, 29, 24], [7, 17, 33], [6, 6, 40]]) kit.add(box(3, h, d), mid, { at: [-W / 2 + 1.5, FLOOR + h / 2, BACK + z + d / 2], shade: [1, 0.6] });
    // At the other end, the doors: tall, open, and nobody comes in at them unannounced.
    for (const [z, d, h] of [[BACK + 6, 12, H], [15.5, 5, 26]]) kit.add(batter(5, d, h, 3.8, d * 0.86), mid, { at: [W / 2 - 2, FLOOR, z], shade: [1, 0.62] });
    kit.add(box(5, 5, 24), pale, { at: [W / 2 - 2, FLOOR + 25, 4], shade: [0.6, 1] });
    // Round the spyhole, a deep frame.
    for (const s of [-1, 1]) kit.add(box(1.2, 8.4, 2), pale, { at: [SPYHOLE.x + s * 4.6, SPYHOLE.y, BACK + 3.8] });
    for (const s of [-1, 1]) kit.add(box(10.4, 1.2, 2), pale, { at: [SPYHOLE.x, SPYHOLE.y + s * 4.4, BACK + 3.8] });
    for (const s of [-1, 0, 1]) kit.add(box(0.5, 8, 0.5), dark, { at: [SPYHOLE.x + s * 2.1, SPYHOLE.y, BACK + 4.4] });
    for (const s of [-1, 1]) kit.add(box(9, 0.5, 0.5), dark, { at: [SPYHOLE.x, SPYHOLE.y + s * 1.8, BACK + 4.4] });
    // Braziers.
    for (const [x, z] of BRAZIERS) {
      kit.add(batter(2.4, 2.4, 7.4, 1, 1), dark, { at: [x, FLOOR, z] });
      kit.add(new THREE.CylinderGeometry(2.1, 0.8, 1.8, 14), '#8c6a38', { at: [x, FLOOR + 8.2, z] });
    }
  }

  /** Tiles the colours of a sea, in a hall where nobody has seen one; and the steps to the throne. */
  private floor(kit: Kit): void {
    const rand = rng(7);
    const tiles = ['#2f6a70', '#3a7c7f', '#285a63', '#4b8f8a', '#316f6a'];
    kit.add(box(W, FLOOR, D), '#5f4c39', { at: [0, FLOOR / 2, 0], shade: [0.7, 1] });
    const nx = 22;
    const nz = 10;
    for (let i = 0; i < nx; i++)
      for (let k = 0; k < nz; k++)
        kit.add(box(W / nx - 0.25, 0.12, D / nz - 0.25), tiles[Math.floor(rand() * tiles.length)], { at: [-W / 2 + (i + 0.5) * (W / nx), FLOOR + 0.05, BACK + (k + 0.5) * (D / nz)] });
    STEPS.forEach((r, i) => {
      kit.add(new THREE.CylinderGeometry(r, r + 0.3, RISE, 8, 1).rotateY(Math.PI / 8), i % 2 ? '#8a7154' : '#9d8262', { at: [THRONE.x, FLOOR + (i + 0.5) * RISE, THRONE.z], shade: [0.6, 1.05] });
    });
  }

  /** The Lion Throne: one block of blue-green quartz shot with yellow fire, and the beast itself over his head. */
  private throne(): void {
    const kit = new Kit();
    const sea = '#2f8a8c';
    const deep = '#1c5560';
    const flame = '#d9ab45';
    kit.add(batter(6.6, 5.6, 4, 6.2, 5.2), deep, { at: [0, 0, 0.4], shade: [0.7, 1.2] });
    kit.add(batter(7.4, 2, 15, 6, 1.5), sea, { at: [0, 0, -2.6], shade: [0.6, 1.1] });
    for (const x of [-2.2, 0.4, 2.5]) kit.add(batter(0.5, 0.5, 9, 0.2, 0.3), flame, { at: [x, 4.4, -1.6], turn: [0, 0, x * 0.05] });
    for (const s of [-1, 1]) {
      kit.add(batter(1.5, 5.8, 6.4, 1.3, 5.2), sea, { at: [s * 3.5, 0, 0.5], shade: [0.7, 1.15] });
      // Its paws, under his hands.
      kit.add(new THREE.SphereGeometry(1.1, 8, 6), sea, { at: [s * 3.5, 6.4, 3], scale: [0.85, 0.7, 1.3] });
      for (const k of [-1, 0, 1]) kit.add(new THREE.ConeGeometry(0.2, 0.9, 4), flame, { at: [s * 3.5 + k * 0.5, 6, 4.4], turn: [1.9, 0, 0] });
      kit.add(box(1.7, 0.9, 2), deep, { at: [s * 3.5, 0.45, 4] });
    }
    // The mane: two rings of broad locks, lying close on one another.
    const y = 15.4;
    for (const [n, r, long, wide, z, paint] of [[17, 4.7, 3.1, 1.35, -2.9, deep], [13, 3.3, 2.5, 1.2, -2.3, sea]] as const) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        // Longest at the sides and below, as it hangs.
        const l = long * (1 - 0.2 * Math.cos(a));
        kit.add(new THREE.SphereGeometry(1, 7, 6), i % 5 === 2 ? flame : paint, { at: [Math.sin(a) * r, y + Math.cos(a) * r, z], turn: [0, 0, -a + 0.16], scale: [wide, l * 0.72, 0.6], shade: [0.75, 1.2] });
      }
    }
    // The face: brow, cheeks, muzzle and jaw.
    kit.add(new THREE.SphereGeometry(2.5, 10, 8), sea, { at: [0, y + 0.2, -1.9], scale: [1, 1.08, 0.62], shade: [0.85, 1.25] });
    kit.add(batter(1.9, 1.5, 3, 1.1, 1), sea, { at: [0, y - 1, -0.7], shade: [0.9, 1.3] });
    kit.add(box(2, 1.1, 1.7), sea, { at: [0, y - 0.9, -0.1] });
    kit.add(box(1.5, 0.5, 1.3), deep, { at: [0, y - 1.75, -0.1] });
    kit.add(box(0.9, 0.5, 0.4), flame, { at: [0, y - 0.35, 0.8] });
    for (const s of [-1, 1]) {
      kit.add(box(1.3, 0.45, 0.8), deep, { at: [s * 1.15, y + 1.05, -0.5], turn: [0, 0, s * 0.35] });
      kit.add(box(0.6, 0.34, 0.4), flame, { at: [s * 1.1, y + 0.62, -0.42], shade: [1.6, 1.6] });
      kit.add(new THREE.SphereGeometry(0.75, 7, 5), sea, { at: [s * 1.9, y + 2.3, -1.6], scale: [1, 1, 0.5] });
    }
    const c = Math.cos(-THRONE.yaw);
    const s = Math.sin(-THRONE.yaw);
    const at = this.lamps.at.slice(0, 2).map((l) => {
      const [x, z] = [l.x - THRONE.x, l.z - THRONE.z];
      return new THREE.Vector3(x * c + z * s, l.y - THRONE.y, z * c - x * s);
    });
    const quartz = surface({
      vertexColors: true,
      roughness: 0.16,
      emissive: '#0a3338',
      emissiveIntensity: 0.55,
      flatShading: true,
      lamps: { at, color: (this.lamps.color as THREE.Color[]).slice(0, 2), reach: this.lamps.reach },
    });
    const mesh = kit.mesh(quartz);
    mesh.position.set(THRONE.x, THRONE.y, THRONE.z);
    mesh.rotation.y = THRONE.yaw;
    this.hall.add(mesh);
  }

  /** The house's colours, the last of the day in the slits, and the light behind whoever is listening. */
  private windows(): void {
    for (const [x, w, h, z] of [[-35.5, 9.5, 27, 5.6], [-8, 5, 15, 9], [28, 5, 15, 9]]) {
      const b = createBanner('hanging', w, h, x);
      b.position.set(x, FLOOR + H - 5.6, BACK + z);
      this.hall.add(b);
    }
    const dusk = glow('#d98b58', 0.75);
    for (const x of [-17, 19, 36.5]) {
      const slit = new THREE.Mesh(box(1.5, 19, 0.4), dusk);
      slit.position.set(x, FLOOR + 19, BACK + 3.05);
      this.hall.add(slit);
    }
    const lit = new THREE.Mesh(box(8.4, 7.8, 0.3), glow('#ffb765', 0.85));
    lit.position.set(SPYHOLE.x, SPYHOLE.y, BACK + 3.1);
    this.hall.add(lit);
  }

  /** `arrived`: the camera has settled on the event. Until then they are at the doors, waiting to be called. */
  update(time: number, dt: number, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived;
    } else this.clock = (this.clock + dt) % CYCLE;
    const t = this.clock;
    this.flames.forEach((f, i) => f.scale.setScalar(5.4 + Math.sin(time * 9 + i * 2) * 0.5 + Math.sin(time * 23 + i) * 0.35));

    const inside = ss(t, 0.3, RESTS) * (1 - ss(t, LEAVES, LEAVES + 6.5));
    const x = 40 - 25 * inside;
    this.tank.put(x, FLOOR + 1.8, 3.5, time, -Math.PI / 2 + 0.7);
    const moving = Math.min(Math.abs(t - RESTS / 2) < RESTS / 2 || t > LEAVES ? 1 : 0, 1);
    [[-6.6, -4.2], [-6.6, 5.4], [6.4, -4.6], [6.8, 5.2]].forEach(([dx, dz], i) => {
      this.party.put(i, x + dx, FLOOR + moving * Math.abs(Math.sin(time * 5 + i)) * 0.12, 3.5 + dz, -Math.PI / 2, PEOPLE * 0.98);
    });
    this.party.commit();
    this.present(t, time, x);
    this.attend(t, time);
  }

  /** The ghola: out from behind the tank, up the hall, and down on one knee. */
  private present(t: number, time: number, tank: number): void {
    const out = ss(t, STEPS_OUT, STANDS) * (1 - ss(t, LEAVES - 3.5, LEAVES + 1));
    const from = { x: tank + 7.4, z: 11.5 };
    const to = { x: -9.5, z: 3.4 };
    const walking = (t > STEPS_OUT && t < STANDS) || t > LEAVES - 3.5;
    const step = walking ? Math.sin(time * 5.4) : 0;
    const bow = ss(t, BOWS, BOWS + 1) * (1 - ss(t, BOWS + 2.6, BOWS + 3.8));
    const x = THREE.MathUtils.lerp(from.x, to.x, out);
    const z = from.z + (to.z - from.z) * ss(out, 0.15, 1);
    const yaw = -Math.PI / 2 - 0.25;
    this.hayt.stand(x, FLOOR + Math.abs(step) * 0.14 - bow * 1.4, z, yaw, bow * 0.5, step * 0.03);
    const flash = ss(t, STANDS, STANDS + 0.6) * (1 - ss(t, BOWS, BOWS + 0.7)) + 0.35 * ss(t, BOWS + 3, BOWS + 4) * (1 - ss(t, LEAVES - 4, LEAVES - 3));
    this.glint.visible = flash > 0.01;
    this.glint.position.set(x + Math.sin(yaw) * 0.9, FLOOR + 7.15, z + Math.cos(yaw) * 0.9);
    this.glint.scale.setScalar(1.8);
    this.glint.material.color.setRGB(0.8, 0.95, 1.15).multiplyScalar(1.8 * flash);
  }

  /** The Emperor and those about him, who all know that face. */
  private attend(t: number, time: number): void {
    const knows = ss(t, STANDS - 0.6, STANDS + 1.6) * (1 - ss(t, LEAVES - 2, LEAVES + 2));
    const [px, py, pz] = this.onThrone(0, SEAT * -HIS + 4, 0.6);
    this.paul.stand(px, py, pz, THRONE.yaw + Math.sin(time * 0.3) * 0.05, 0.02 + knows * 0.13);
    const near = (p: Person, angle: number, d: number, yaw: number, lean = 0) => {
      const x = THRONE.x + Math.sin(angle) * d;
      const z = THRONE.z + Math.cos(angle) * d;
      p.stand(x, stair(d), z, yaw, lean, Math.sin(time * 0.5 + d) * 0.012);
    };
    // Chani on the steps at his side; his wife in name below them, by the wall, where he put her.
    near(this.chani, -0.42, 7.6, 1.05 + knows * 0.2, knows * 0.06);
    near(this.irulan, 2.12, 11.5, 1.2 + Math.sin(time * 0.21) * 0.25);
    near(this.stilgar, 0.62, 13.2, 1.45 + Math.sin(time * 0.27) * 0.12, knows * 0.05);
    this.korba.stand(-13.5, FLOOR, -9.6, 1.35 + Math.sin(time * 0.33 + 1) * 0.15);
    // Alia comes to the spyhole when the tank is well inside, and moves from one side of it to the other.
    this.alia.stand(SPYHOLE.x + Math.sin(time * 0.24) * 1.7, SPYHOLE.y - 6.4 + ss(t, 4, 6) * 1.9, BACK + 3.9, 0.35 - Math.sin(time * 0.24) * 0.2);
    this.seats.forEach(([x, z, beat, tall], i) => {
      // Every head follows the gift up the hall.
      const to = Math.atan2(this.hayt.group.position.x - x, this.hayt.group.position.z - z);
      this.court.put(i, x, FLOOR, z, to * 0.8 + Math.sin(time * 0.6 + beat) * 0.12, tall, 0, Math.sin(time * 0.7 + beat) * 0.015);
    });
    this.court.commit();
  }
}
