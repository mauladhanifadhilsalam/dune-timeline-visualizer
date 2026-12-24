import * as THREE from 'three';
import { createBannerPole } from './banner';
import { Crowd, Trail } from './crowd';
import { people } from './figure';
import { Fires } from './fire';
import { Kit, batter, box, dome } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';

/** People are drawn far larger than life, as everywhere here. */
const SCALE = 5;
/** Where the scene stands in the river's frame: the near bank, over the bend. */
export const FAMINE_SITE = { x: -45, z: 165 };
/** The storehouse, and its door, which faces up the line. */
const STORE = { x: 58, z: -4, turn: -0.62 };
const PLINTH = 2.6;
/** Seconds between one being turned away and the next. */
const TURN = 4.4;
/** One's place in the line behind another, and how many stand in it. */
const GAP = 3.7;
const WAITING = 42;
/** Those walking away: how fast, and how many are ever in sight at once. */
const PACE = 4.2;
const LEAVING = 9;

const at = (x: number, z: number) => new THREE.Vector2(x, z);
/** The line, from the foot of the steps back over the bank. */
const LINE = [at(48, 10), at(26, 15), at(-6, 12), at(-30, 9), at(-58, 13), at(-78, 6), at(-96, 10), at(-122, -2)];
/** And the way off for whoever has been to the door: on, to look elsewhere. */
const AWAY = [at(48, 10), at(51, 20), at(66, 28), at(92, 33), at(122, 44)];

const RAGS = ['#7d6750', '#93795a', '#665848', '#a18a6c', '#7a5c46', '#5f5354', '#8c7753', '#6f6a58'];

const wave = THREE.MathUtils.smoothstep;

/** An imperial storehouse: three silos on a plinth with a porch before them, stripped to the doors. */
function buildStore(): THREE.Group {
  const kit = new Kit();
  const wall = '#a98a66';
  const dark = '#6d553e';
  kit.add(batter(46, 25, 8 + PLINTH, 43, 23), wall, { at: [0, -8, -5], shade: [0.55, 1] });
  for (const [x, z, r, h] of [[-14, -5, 6.6, 15], [0, -7, 7.6, 19], [14.4, -5, 6.6, 15]] as const) {
    kit.add(new THREE.CylinderGeometry(r * 0.9, r, h, 26).translate(0, h / 2, 0), wall, { at: [x, PLINTH, z], smooth: true, shade: [0.66, 1.05] });
    kit.add(dome(r * 0.92, 26, 8).scale(1, 0.72, 1), '#b99a74', { at: [x, PLINTH + h, z], smooth: true, shade: [0.8, 1.1] });
    for (const y of [0.32, 0.66, 0.97]) kit.add(new THREE.TorusGeometry(r * (1 - y * 0.1) + 0.1, 0.34, 5, 26).rotateX(Math.PI / 2), dark, { at: [x, PLINTH + h * y, z], smooth: true });
    kit.add(new THREE.CylinderGeometry(1.3, 1.6, 1.8, 10), dark, { at: [x, PLINTH + h + r * 0.62 + 0.6, z] });
    // A chute low on each, hanging open: nothing comes out of it.
    kit.add(box(2.2, 2.6, 2.4), dark, { at: [x + (x ? Math.sign(x) * 2.6 : 0), PLINTH + 4.6, z + r * 0.86] });
  }
  // The porch: a thick lintel on battered piers, and the doorway black behind it.
  for (const s of [-1, 1]) kit.add(batter(3.4, 4.6, 10, 2.7, 3.8), wall, { at: [s * 5.4, PLINTH, 2.4], shade: [0.6, 1.04] });
  kit.add(box(15.4, 2.6, 5), wall, { at: [0, PLINTH + 11.1, 2.4], shade: [0.85, 1.05] });
  kit.add(box(16.6, 0.8, 5.8), dark, { at: [0, PLINTH + 12.7, 2.4] });
  // Its doors: one hanging, one down on the steps.
  kit.add(box(0.5, 8.6, 3.8), '#5a4230', { at: [-3.4, PLINTH + 4.2, 5.6], turn: [0.05, 0.5, 0.12] });
  kit.add(box(3.9, 0.5, 8.4), '#5a4230', { at: [8.4, PLINTH + 0.4, 6.8], turn: [0.06, 0.5, 0.05] });
  for (let i = 0; i < 4; i++) kit.add(box(17 + i * 2.6, 0.75, 3), wall, { at: [0, PLINTH - 0.5 - i * 0.7, 8.2 + i * 1.5], shade: [0.8, 1.03] });
  const store = new THREE.Group();
  store.add(kit.mesh(surface({ grain: 'masonry', scale: 0.9, dust: 0.5, vertexColors: true, roughness: 0.94 })));
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 10), new THREE.MeshBasicMaterial({ color: '#0b0706' }));
  inside.position.set(0, PLINTH + 5, 1.2);
  store.add(inside);
  return store;
}

/** What was carried here to be filled: jars and baskets, set down, tipped over, broken. */
function buildLitter(spots: [number, number, number][]): THREE.Mesh {
  const kit = new Kit();
  const jar = new THREE.LatheGeometry(
    [[0, 0], [0.55, 0.05], [0.95, 0.75], [0.85, 1.5], [0.42, 1.95], [0.55, 2.25]].map(([r, y]) => new THREE.Vector2(r, y)),
    10,
  );
  const basket = new THREE.CylinderGeometry(1.15, 0.85, 1.3, 10, 1, true).translate(0, 0.65, 0);
  const clay = ['#8f5f3e', '#7a5138', '#a3764e'];
  spots.forEach(([x, y, z], i) => {
    const over = i % 3 !== 0;
    kit.add(i % 4 === 1 ? basket : jar, i % 4 === 1 ? '#8a7349' : clay[i % 3], { at: [x, y + (over ? 0.7 : 0), z], turn: [over ? 1.45 : 0, i * 1.9, 0, ], smooth: true, shade: [0.7, 1.1] });
  });
  return kit.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
}

/** Where people sit about the fires, dig in the riverbed, and stand guard; and where the dead lie. */
const FIRES: [number, number][] = [[-86, 26], [-24, 28], [84, 15]];
const DIGGERS: [number, number, number][] = [
  [-62, -72, 0.6], [-56, -66, 3.6], [-51, -74, -1.4], [-68, -78, 1.5], [-20, -60, 0.2], [-14, -66, -1.1], [-26, -67, 2], [-9, -58, -2.4], [-76, -64, 2.6],
];

/** Someone in the line, or on the way from it: where they stand, how large (0, out of sight), and how they hold themselves. */
export interface Hungry {
  who: number;
  x: number;
  z: number;
  yaw: number;
  k: number;
  /** How far off the ground their step has them. */
  step: number;
  lean: number;
  rock: number;
}

export const IN_LINE = WAITING + LEAVING;
const line = new Trail(LINE);
const away = new Trail(AWAY);

/**
 * Everyone in the line and leaving it, at a moment. Every few seconds the one at its head is turned
 * away, and all behind take a step up; the same person is followed from the end of the line to the
 * door and away.
 */
export function breadLine(time: number, place: (h: Hungry) => void): void {
  const p = { x: 0, z: 0, yaw: 0 };
  const n = Math.floor(time / TURN);
  const since = time - n * TURN;
  const tall = (who: number) => SCALE * (0.88 + 0.17 * (((who * 5) % 9) / 9));
  // No two stand quite in file.
  const aside = (who: number) => ((who * 37) % 7) / 7 - 0.5;
  for (let i = 0; i < WAITING; i++) {
    const who = (n + i) % IN_LINE;
    // The step runs back down the line.
    const step = wave(since, 0.9 + i * 0.055, 2.2 + i * 0.055);
    const back = i + 1 - step;
    // They stand close to some and off from others: families, and strangers. At the door, one at a time.
    const loose = Math.min(back, 1);
    line.at(back * GAP + 1.9 * Math.sin(who * 2.4) * loose, p);
    const off = aside(who) * loose;
    const sway = Math.sin(time * 0.8 + who * 2.7) * 0.03;
    const bob = step > 0 && step < 1 ? Math.abs(Math.sin(step * Math.PI * 2)) * 0.25 : 0;
    const come = i === WAITING - 1 ? wave(since, 0, 1.6) : 1;
    place({ who, x: p.x + off * 1.5, z: p.z + off * 4.2, yaw: p.yaw + Math.PI + off * 0.7, k: tall(who) * come, step: bob, lean: 0.1 + sway, rock: sway });
  }
  for (let j = 0; j < LEAVING; j++) {
    const who = (((n - 1 - j) % IN_LINE) + IN_LINE) % IN_LINE;
    const gone = since + j * TURN;
    // A moment at the door before turning from it.
    const d = Math.max(gone - 0.6, 0) * PACE;
    away.at(d, p);
    const facing = STORE.turn + Math.PI;
    const out = 1 - wave(d, away.length - 22, away.length - 4);
    place({ who, x: p.x, z: p.z, yaw: facing + (p.yaw - facing) * wave(gone, 0, 1), k: tall(who) * out, step: d > 0 ? Math.abs(Math.sin(gone * 2.6)) * 0.28 : 0, lean: 0.16, rock: 0 });
  }
}

/**
 * The Famine Times. The books only look back on them, as hunger and collapse after the God Emperor's
 * death, and describe nothing; this is our own picture of them. His storehouse on the bank of the
 * Idaho River has been emptied. Fish Speakers still keep its steps, a line still comes to its door,
 * and each in turn is sent away with nothing; others dig in the bed of the river for the last of
 * the water. Stands in the river's frame, on whatever ground the river has left there.
 */
export class FamineTimes {
  readonly group = new THREE.Group();
  private readonly crowd = new Crowd(IN_LINE, { cloak: '#ffffff', cloaks: RAGS });
  private readonly diggers = new Crowd(DIGGERS.length, { cloak: '#ffffff', cloaks: RAGS.slice(2) });
  private readonly fires: Fires;
  /** Everything that stands on the ground, set out once the ground is known. */
  private readonly laid = new THREE.Group();
  private placed: THREE.Vector3 | null = null;

  /** `groundAt`: the height of the ground at a point of the river's frame. */
  constructor(private readonly groundAt: (x: number, z: number) => number) {
    this.fires = new Fires(FIRES.map(([x, z]) => ({ x, y: 0, z, size: 2 })), 5);
    this.group.add(this.crowd.group, this.diggers.group, this.laid, this.fires.group);
  }

  private y(x: number, z: number): number {
    return this.groundAt(x + FAMINE_SITE.x, z + FAMINE_SITE.z);
  }

  /** Once the river is placed: sets everything down on its bank. */
  fit(center: THREE.Vector3): void {
    if (this.placed && center.distanceTo(this.placed) < 0.5) return;
    this.placed = center.clone();
    this.laid.clear();
    const store = buildStore();
    store.position.set(STORE.x, this.y(STORE.x, STORE.z), STORE.z);
    store.rotation.y = STORE.turn;
    this.laid.add(store);
    // His banner still flies over it, on a pole nobody has set straight.
    const pole = createBannerPole(25, 9, 5);
    pole.position.set(STORE.x - 42, this.y(STORE.x - 42, STORE.z - 9) - 0.5, STORE.z - 9);
    pole.rotation.set(0.1, 0.35, 0.2);
    this.laid.add(pole);

    // The guard on the steps, lances grounded, across the way in.
    const c = Math.cos(STORE.turn);
    const s = Math.sin(STORE.turn);
    const onStore = (x: number, z: number): [number, number] => [STORE.x + x * c + z * s, STORE.z - x * s + z * c];
    const guards = [-8.5, -4.6, 0.6, 4.8, 9].map((x, i) => {
      const [gx, gz] = onStore(x, i % 4 ? 8.6 : 10.6);
      return { x: gx, y: store.position.y + (i % 4 ? 2.1 : 0.9), z: gz, yaw: STORE.turn + (i - 2) * -0.08, k: SCALE * 1.06 };
    });
    this.laid.add(...people(guards, '#4a4558'));
    const lance = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.09, 8.4, 5).translate(0, 4.2, 0), new THREE.MeshStandardMaterial({ color: '#8d8578', metalness: 0.7, roughness: 0.35 }), guards.length);
    const m = new THREE.Matrix4();
    guards.forEach((g, i) => lance.setMatrixAt(i, m.makeTranslation(g.x + Math.cos(g.yaw) * 1.3, g.y, g.z - Math.sin(g.yaw) * 1.3)));
    this.laid.add(lance);

    // Round the fires, sitting, bent to them; and those who no longer get up to join the line.
    const sat: { x: number; y: number; z: number; yaw: number; k: number }[] = [];
    FIRES.forEach(([x, z], f) => {
      const n = 5 + (f % 2) * 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + f;
        const r = 5.4 + (i % 2) * 1.6;
        const [px, pz] = [x + Math.cos(a) * r, z + Math.sin(a) * r];
        sat.push({ x: px, y: this.y(px, pz) - 1.7, z: pz, yaw: Math.atan2(x - px, z - pz), k: SCALE });
      }
    });
    this.laid.add(...people(sat, '#4d4034', 0.34));
    const sunk = [[-46, 20], [4, 21], [20, 24], [-70, 20], [31, 1]].map(([x, z], i) => ({ x, y: this.y(x, z) - 1.9, z, yaw: i * 2.1, k: SCALE * 0.95 }));
    this.laid.add(...people(sunk, '#5c4b3b', 0.55));

    // Graves on the bank: heaped stones, a stick at the head of each.
    const cairns = new Kit();
    for (let i = 0; i < 11; i++) {
      const x = -118 + (i % 6) * 8.6 + (i > 5 ? 4 : 0);
      const z = i > 5 ? -21 : -13;
      const y = this.y(x, z);
      cairns.add(new THREE.IcosahedronGeometry(1, 1), i % 2 ? '#8a7460' : '#7b6654', { at: [x, y + 0.2, z], turn: [0, i * 1.7, 0], scale: [1.5, 1.05, 2.9], shade: [0.6, 1.1] });
      cairns.add(box(0.26, 4.4, 0.26), '#5a4636', { at: [x, y + 2, z - 2.9], turn: [0.08, 0, (i % 3) * 0.1 - 0.1] });
    }
    this.laid.add(cairns.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })));

    const litter: [number, number][] = [[38, 4], [35, 6.5], [46, 2], [31, 9], [51, 17], [54, 20], [26, 18], [-30, 14], [-51, 18], [63, 21], [44, 23], [-4, 9], [73, 22]];
    this.laid.add(buildLitter(litter.map(([x, z]) => [x, this.y(x, z), z])));
    this.laid.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) o.castShadow = o.receiveShadow = true;
    });
    FIRES.forEach(([x, z], i) => this.fires.burn(i, 0.8, new THREE.Vector3(x, this.y(x, z) + 1.2, z)));
  }

  update(time: number, dt: number, smoke: Particles, embers: Particles): void {
    if (!this.group.visible) return;
    breadLine(time, (w) => this.crowd.put(w.who, w.x, this.y(w.x, w.z) + w.step, w.z, w.yaw, w.k, w.lean, w.rock));
    this.crowd.commit();
    DIGGERS.forEach(([x, z, yaw], i) => {
      const dig = Math.sin(time * 1.7 + i * 1.3);
      this.diggers.put(i, x, this.y(x, z) - 1.4, z, yaw, SCALE * 0.95, 0.5 + 0.2 * dig);
    });
    this.diggers.commit();
    this.fires.update(time, dt, smoke, embers);
  }
}
