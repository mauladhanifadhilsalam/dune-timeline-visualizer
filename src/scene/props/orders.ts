import * as THREE from 'three';
import { Blur, type Stance } from './blur';
import { Crowd } from './crowd';
import { MATRE } from './gammu';
import { Kit, batter, box, glow, lights } from './kit';
import { Person, type Look } from './person';
import { SHIP_STANDS, buildShip } from './ships';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;
const PEOPLE = 7.6;

/** Seconds until all of it has happened; it stays as it ends. */
const LAST = 34;
/** Logno goes for her, and is dead; so are the three who come after; */
const RUSH = 3.6;
const DEAD = 5.4;
/** the rest go down on their knees; she goes up the steps; the two orders become one. */
const KNEEL = 7;
const CLIMB = 11.5;
const RISE = 16;
const MIX = 17.5;
const MIXED = 26;
const BOW = 28;
/** Seconds from the camera's arrival until the two orders are one. */
export const ORDERS_SEEN = 28;

const FILES = 6;
const RANKS = 7;
/** Between two in a rank, and between ranks. */
const ABREAST = 4.5;
const DEEP = 6;
const EACH = FILES * RANKS;
const DAIS = { z: -34, tall: 4.2 };
/** Murbella: an Honored Matre taken captive and made a Reverend Mother; in the black of the one, with the red of the other at her shoulders. */
const MURBELLA: Look = { cloak: '#17151b', mantle: '#7a1d17', hair: '#5a2a18', long: true };
const LOGNO: Look = { cloak: '#a8241a', cape: '#141a33', hair: '#8f8a84', long: true };
const COUNCIL = [[13, -15], [19, -9], [9, -21]];

/**
 * Murbella makes one order of two, near the end of Chapterhouse: Dune, at Junction, which the Honored
 * Matres hold. Their red and dark blue on the one side, the black of the Bene Gesserit they have beaten
 * on the other, and between them the old Great Honored Matre and the woman who has been both. Logno
 * attacks and is dead, and those who follow her; the Honored Matres go on their knees to whoever is
 * faster; and rank by rank the red and the black walk in among each other until there are no
 * sides. Local frame as other pieces.
 */
export class OneOrder {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(LAST, true);
  private readonly matres = new Crowd(EACH, { cloak: '#fff', look: MATRE });
  private readonly sisters = new Crowd(EACH, { cloak: '#17151b' });
  private readonly murbella = new Person({ ...MURBELLA, reaches: true }, PEOPLE * 1.08);
  private readonly logno = new Person(LOGNO, PEOPLE * 1.02);
  private readonly council = COUNCIL.map(() => new Person(MATRE, PEOPLE));
  private readonly blur = new Blur(MURBELLA, PEOPLE * 1.08, 16, '#c9a9b4');
  private readonly a = new THREE.Vector3();
  private readonly b = new THREE.Vector3();

  constructor() {
    const kit = new Kit();
    const [stone, dark, pale] = ['#a8a298', '#4a494e', '#c4beb2'];
    const windows: THREE.Vector3[] = [];
    // The floor of the place, the steps, and a chair nobody is in.
    kit.add(batter(104, 84, 1.6, 102, 82), stone, { at: [0, -1.1, -2], shade: [0.7, 1] });
    for (let i = 0; i < 6; i++) kit.add(box(0.5, 0.12, 80), '#7c776f', { at: [(i - 2.5) * 17, 0.52, -2] });
    for (let i = 0; i < 4; i++) kit.add(batter(44 - i * 5, 24 - i * 4, 1.05, 43.6 - i * 5, 23.6 - i * 4), i % 2 ? pale : stone, { at: [0, 0.5 + i * 1.05, DAIS.z - 1 - i] });
    kit.add(batter(6, 4.4, 3.2, 5.6, 4), dark, { at: [0, DAIS.tall + 0.4, DAIS.z - 7] });
    kit.add(batter(6.6, 1.4, 13, 3.6, 0.9), dark, { at: [0, DAIS.tall + 0.4, DAIS.z - 9.4] });
    // Behind it the citadel: a wall of piers, with the light between them.
    for (let i = 0; i < 13; i++) {
      const x = (i - 6) * 10.6;
      const h = 33 - Math.abs(i - 6) * 2.1;
      kit.add(batter(5.4, 9, h, 4, 5), i % 2 ? dark : '#4b4a50', { at: [x, 0, -62], shade: [0.65, 1.15] });
      if (i < 12) {
        kit.add(box(6, h - 6, 2), '#2a2a2e', { at: [x + 5.3, (h - 6) / 2, -65] });
        for (let y = 5; y < h - 9; y += 5) windows.push(new THREE.Vector3(x + 5.3, y, -63.8));
      }
    }
    kit.add(batter(152, 26, 27, 146, 22), dark, { at: [0, -1, -80], shade: [0.6, 1.1] });
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 2.6, vertexColors: true, roughness: 0.88 })), lights(windows, new THREE.BoxGeometry(1.6, 2.4, 0.3), glow('#ffb884', 1.3)));

    // The ships each came in: a blade of the one, and beyond it one of the other's.
    const lance = buildShip('lance');
    lance.group.scale.setScalar(1.8);
    lance.group.position.set(88, SHIP_STANDS * 1.8, -22);
    lance.group.rotation.y = 2.5;
    const hauler = buildShip('hawk');
    hauler.group.scale.setScalar(1.4);
    hauler.group.position.set(-92, SHIP_STANDS * 1.4, -40);
    hauler.group.rotation.y = 0.7;
    this.group.add(lance.group, hauler.group, this.matres.group, this.sisters.group, this.murbella.group, this.logno.group, ...this.council.map((c) => c.group), this.blur.mesh);
  }

  /** Where the `i`th of one side stands: in her own ranks, and then among the others. `side` 1: the Honored Matres, on the right. */
  private place(i: number, side: 1 | -1, mixed: boolean, out: THREE.Vector3): THREE.Vector3 {
    const file = i % FILES;
    const rank = Math.floor(i / FILES);
    if (!mixed) return out.set(side * (12.5 + file * ABREAST), 0.5, -14 + rank * DEEP + (file % 2) * 0.6);
    // All the ground, both sides of the way up to the steps, one of each about.
    const n = i * 2 + ((rank + (side > 0 ? 1 : 0)) % 2);
    const col = n % (FILES * 2);
    const x = (col - FILES + 0.5) * ABREAST;
    return out.set(x + Math.sign(x) * 4, 0.5, -14 + rank * DEEP + (col % 2) * 0.6);
  }

  private readonly along = (t: number, out: Stance): void => {
    // From where she stands, through Logno, round the three, and back.
    const stops = [[-5, -8], [6, -9], [13, -13], [19, -10], [10, -19], [-3, -10]];
    const u = THREE.MathUtils.clamp((t - RUSH - 0.25) / (DEAD - RUSH - 0.25), 0, 1) * (stops.length - 1);
    const i = Math.min(Math.floor(u), stops.length - 2);
    const k = ease(u - i, 0, 1);
    const [p, q] = [stops[i], stops[i + 1]];
    out.x = p[0] + (q[0] - p[0]) * k;
    out.y = 0.5;
    out.z = p[1] + (q[1] - p[1]) * k;
    out.yaw = Math.atan2(q[0] - p[0], q[1] - p[1]);
    out.lean = 0.35;
  };

  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const { a, b } = this;

    // She is not where the blow lands.
    const quick = t > RUSH + 0.2 && t < DEAD + 0.4;
    this.blur.show(t, 0.022, quick ? 0.9 * (1 - ease(t, DEAD, DEAD + 0.4)) : 0, this.along);
    this.murbella.group.visible = t < RUSH + 0.25 || t > DEAD - 0.05;
    const climbing = ease(t, CLIMB, CLIMB + 4);
    const [x0, z0] = t < DEAD ? [-5, -8] : [-3, -10];
    const mz = z0 + (DAIS.z - 3.5 - z0) * climbing;
    const mx = x0 * (1 - climbing);
    const height = 0.5 + DAIS.tall * THREE.MathUtils.clamp((-23 - mz) / 9, 0, 1);
    const round = ease(t, CLIMB + 3.6, CLIMB + 5);
    const yaw = t < DEAD ? Math.PI / 2 : THREE.MathUtils.lerp(Math.PI * 0.62, Math.PI, ease(t, CLIMB - 0.8, CLIMB)) * (1 - round);
    this.murbella.stand(mx, height, mz, yaw, 0.02, climbing > 0 && climbing < 1 ? Math.sin(time * 5) * 0.03 : 0);
    if (this.murbella.arm) this.murbella.arm.rotation.set(-1.5 * ease(t, BOW - 1.5, BOW) * (1 - ease(t, BOW + 3, BOW + 5)), 0, 0.5 * ease(t, BOW - 1.5, BOW));

    // Logno leaps, and lies where she was struck; and so do three of her council.
    const leap = ease(t, RUSH - 0.25, RUSH + 0.35);
    const fell = ease(t, RUSH + 0.42, RUSH + 1.1);
    this.logno.stand(8 - leap * 8 + fell * 6, 0.5 + Math.sin(Math.PI * leap) * 3 * (1 - fell) + 0.5 * fell, -9 - fell * 2, -Math.PI / 2, leap * 0.6 * (1 - fell) - fell * (Math.PI / 2 + 0.02), 0);
    this.council.forEach((c, i) => {
      const hit = RUSH + 0.7 + i * 0.28;
      const down = ease(t, hit, hit + 0.7);
      const start = ease(t, RUSH + 0.2, hit);
      const [x, z] = COUNCIL[i];
      c.stand(x + (1 - start) * 6, 0.5 + 0.5 * down, z - (1 - start) * 3, -1.7, start * 0.3 * (1 - down) - down * (Math.PI / 2 + 0.02), 0);
    });

    for (const [crowd, side] of [[this.matres, 1], [this.sisters, -1]] as const) {
      for (let i = 0; i < EACH; i++) {
        this.place(i, side, false, a);
        this.place(i, side, true, b);
        // Each sets off in her own time, those in front first, and round those standing.
        const late = Math.floor(i / FILES) * 0.8 + ((i * 7) % 5) * 0.35;
        const k = ease(t, MIX + late, MIXED - 4 + late);
        const walk = k > 0.001 && k < 0.999 ? 1 : 0;
        const from = Math.hypot(a.x - 6, a.z + 9);
        // On their knees, from the nearest outward. The Sisters only bend their heads, when she is up there.
        const knee = side > 0 ? ease(t, KNEEL + from * 0.045, KNEEL + 0.9 + from * 0.045) * (1 - ease(t, RISE + late * 0.3, RISE + 1 + late * 0.3)) : 0;
        const nod = Math.sin(Math.PI * THREE.MathUtils.clamp((t - BOW - from * 0.02) / 3.4, 0, 1));
        const x = a.x + (b.x - a.x) * k;
        const z = a.z + (b.z - a.z) * k + Math.sin(Math.PI * k) * (i % 2 ? 2.4 : -2.4);
        const inward = Math.atan2(-3 - x, -10 - z);
        const ahead = Math.atan2(-x * 0.55, DAIS.z - z);
        const going = Math.atan2(b.x - a.x, b.z - a.z + 0.001);
        const face = t < CLIMB + 1 ? inward : ahead;
        const yaw = walk ? mixAngle(face, going, Math.sin(Math.PI * k) ** 0.5) : face;
        const step = walk ? Math.abs(Math.sin(time * 5.5 + i)) * 0.2 : 0;
        crowd.put(i, x, 0.5 - knee * 2.1 + step, z, yaw, PEOPLE * (0.95 + ((i * 13) % 7) * 0.015), 0.02 + knee * 0.35 + nod * 0.4, Math.sin(time * 0.7 + i * 1.7) * 0.015);
      }
      crowd.commit();
    }
  }
}

/** From one heading to another the short way round. */
function mixAngle(a: number, b: number, k: number): number {
  return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
}
