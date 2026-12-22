import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Kit, batter, box } from './kit';
import { Person } from './person';
import { buildOutcrops } from './rocks';
import { surface, type Lamps } from './surface';

/** The room is this far up the rock. */
export const CHAMBER_RAISE = 9;
const FLOOR = 2;
/** The hollow in the rock: its middle, half its width, and its height. */
const HOLLOW = { x: -13, r: 20, h: 23 };
/** The rock's cut face stands this far in front of the hollow. */
const FACE = 5;
const PEOPLE = 7.4;
/** Where she lies, and where the two are laid. */
const COUCH = { x: -19, z: -10 };
const CRADLES = [
  { x: -5.6, z: -11.5 },
  { x: -0.6, z: -9.4 },
] as const;
/** The lamp over her. */
const GLOBE = new THREE.Vector3(COUCH.x + 1, FLOOR + 14, COUCH.z + 1.5);

/** A ledge outside, where the rock comes down to the open desert: Hayt's scene stands on it. */
export const LEDGE = { x: 34, y: 8.6, z: -9 };
const FOOT = -CHAMBER_RAISE - 8;

/** Each scene plays on its own cycle (seconds), from the top each time the camera arrives. */
const CYCLE = 34;
const RESET = 29;
/** Paul comes in to her; her lamp goes down; the first child, whom he had seen; and the second. */
const COMES = 1;
const STANDS = 7;
const DIMS = 7.5;
const FIRST = 11;
const SECOND = 14.5;
/** Seconds from the camera's arrival until it is over: how long a guided tour stays. */
export const BIRTH_SEEN = SECOND + 3.5;

const WAKE_CYCLE = 32;
const WAKE_RESET = 27;
/** The knife goes up; the hand that holds it will not come down; it opens. */
const RAISED = 5;
const FALLS = 9.5;
const TURNS = 11.5;
export const WAKES_SEEN = TURNS + 4;

const ss = THREE.MathUtils.smoothstep;
const additive = () => ({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) as const;

/**
 * Inside Sietch Tabr, at the end of Dune Messiah: the rock cut open on one lamplit room. Chani lies
 * where she has borne Paul's children, and the lamp over her goes down and does not come up again.
 * He comes in blind. A light rises over one cradle, as he had always seen it would; and then, where
 * he had seen nothing, over a second. Outside to the right the rock comes down to a ledge, which is
 * where the next event happens (`HaytWakes`). Local frame as other pieces; open to +Z.
 */
export class BirthChamber {
  readonly group = new THREE.Group();
  /** All of it, in the room's own frame. */
  private readonly rock = new THREE.Group();
  private readonly globe: THREE.Sprite;
  private readonly over: THREE.Color;
  private readonly cradle: THREE.Color[];
  private readonly lights: THREE.Sprite[] = [];
  private readonly paul: Person;
  private readonly women: Person[];
  private readonly stilgar: Person;
  private clock = 0;
  private playing = false;

  constructor() {
    this.rock.position.y = CHAMBER_RAISE;
    this.group.add(this.rock);
    this.over = new THREE.Color();
    this.cradle = [new THREE.Color(0), new THREE.Color(0)];
    const lamps: Lamps = {
      at: [GLOBE, ...CRADLES.map((c) => new THREE.Vector3(c.x, FLOOR + 6.5, c.z + 1.5))],
      color: [this.over, ...this.cradle],
      reach: 19,
    };
    // The body of the rock, and before it the face it is cut on.
    this.rock.add(
      buildOutcrops(
        [
          { x: -14, z: -52, r: 40, height: 41 + CHAMBER_RAISE, kind: 'mesa', angle: 0.4, seed: 21.7 },
          { x: 33, z: -34, r: 25, height: 17 + CHAMBER_RAISE, kind: 'mesa', angle: 1.1, seed: 4.2 },
        ],
        () => -3 - CHAMBER_RAISE,
      ),
    );
    const rock = new Kit();
    this.face(rock);
    this.hollow(rock);
    this.ledge(rock);
    this.rock.add(rock.mesh(surface({ grain: 'stone', scale: 2.6, dust: 0.12, vertexColors: true, roughness: 0.95, lamps })));
    const things = new Kit();
    this.furnish(things);
    this.rock.add(things.mesh(surface({ vertexColors: true, roughness: 0.9, lamps })));

    // She lies with her head to the left; a sheet to the breast.
    const chani = new Person({ cloak: '#3f6e5c', hair: '#a34a22', long: true, skin: '#b08a70' }, PEOPLE, lamps);
    chani.stand(COUCH.x + 3.6, FLOOR + 3.4, COUCH.z, Math.PI / 2, -Math.PI / 2 + 0.1);
    this.paul = new Person({ cloak: '#23201c', hair: '#1d1713' }, PEOPLE * 1.08, lamps);
    this.stilgar = new Person({ cloak: '#6b5038', hair: '#2b2019' }, PEOPLE * 1.04, lamps);
    this.women = [new Person({ cloak: '#8f6a48' }, PEOPLE * 0.95, lamps), new Person({ cloak: '#7f6450' }, PEOPLE * 0.93, lamps)];
    this.rock.add(chani.group, this.paul.group, this.stilgar.group, ...this.women.map((w) => w.group));

    this.globe = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
    this.globe.position.copy(GLOBE);
    this.rock.add(this.globe);
    for (const c of CRADLES) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
      s.position.set(c.x, FLOOR + 5.2, c.z + 0.8);
      this.lights.push(s);
      this.rock.add(s);
    }
  }

  /** The cut: a skyline of broken rock that comes down on the right, and an opening in it. */
  private face(kit: Kit): void {
    const rand = rng(10209);
    const top: [number, number][] = [[-50, 3], [-47, 13], [-41, 21], [-36, 28], [-26, 33.5], [-14, 36], [-4, 34], [6, 31.5], [12, 25], [17, 21], [21, 13], [26, 10], [31, 8.4]];
    const line: THREE.Vector2[] = [new THREE.Vector2(-57, FOOT)];
    top.forEach(([x, y], i) => {
      line.push(new THREE.Vector2(x, y));
      const n = top[i + 1];
      if (n) line.push(new THREE.Vector2((x + n[0]) / 2 + (rand() - 0.5) * 2.4, (y + n[1]) / 2 + rand() * 1.8));
    });
    line.push(new THREE.Vector2(31, FOOT));
    const shape = new THREE.Shape(line);
    const hole = new THREE.Path();
    const n = 22;
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      const k = i && i < n ? 1 + (rand() - 0.5) * 0.07 : 1;
      const p = [HOLLOW.x + Math.cos(a) * (HOLLOW.r - 1.4) * k, FLOOR + Math.sin(a) * (HOLLOW.h - 1.4) * k] as const;
      if (i) hole.lineTo(...p);
      else hole.moveTo(...p);
    }
    hole.closePath();
    shape.holes.push(hole);
    kit.add(new THREE.ExtrudeGeometry(shape, { depth: FACE, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1, bevelOffset: -1, bevelSegments: 1, steps: 1 }).translate(0, 0, -FACE), '#a0694a', { shade: [0.7, 1.05] });
    // Fallen rock along the foot of it.
    for (let i = 0; i < 26; i++) {
      const x = -52 + i * 3.4 + rand() * 2;
      const s = 1.2 + rand() ** 2 * 3.4;
      if (Math.abs(x - HOLLOW.x) < 9) continue;
      kit.add(new THREE.DodecahedronGeometry(s, 0), i % 2 ? '#8f5d41' : '#a56e4d', { at: [x, 0.1 - CHAMBER_RAISE, 7 + rand() * 7], turn: [rand() * 3, rand() * 3, 0], scale: [1.2, 0.7, 1] });
    }
  }

  /** The room behind the cut, its walls dressed by hand, and a way out of it on the right. */
  private hollow(kit: Kit): void {
    const { x, r, h } = HOLLOW;
    const wall = Array.from({ length: 13 }, (_, i) => {
      const a = Math.PI / 2 - (i / 12) * (Math.PI / 2);
      return new THREE.Vector2(r * Math.cos(a) ** 0.85 + 0.01, FLOOR + h * Math.sin(a));
    });
    kit.add(new THREE.LatheGeometry(wall, 30, Math.PI / 2, Math.PI), '#a5714f', { at: [x, 0, -FACE + 0.3], smooth: true, shade: [1, 0.7] });
    kit.add(new THREE.CylinderGeometry(r + 1, r + 1, FLOOR, 30, 1, false, Math.PI / 2, Math.PI), '#9a6f4e', { at: [x, FLOOR / 2, -FACE] });
    kit.add(box(r * 2, FLOOR, FACE + 1), '#9a6f4e', { at: [x, FLOOR / 2, -FACE / 2 + 0.4] });
    // A shelf before it, and steps worn in the rock down to the sand.
    kit.add(batter(58, 20, CHAMBER_RAISE + 9.2, 50, 8), '#8b5f43', { at: [x + 3, FOOT, 1.5], shade: [0.6, 1] });
    const n = 7;
    for (let i = 0; i < n; i++) {
      const top = FLOOR - 0.9 - ((i + 1) * (CHAMBER_RAISE + 1)) / n;
      kit.add(batter(15 + i * 0.9, 3.4, top - FOOT, 14 + i * 0.9, 2.6), '#a4714f', { at: [x + 2 + (i % 2) * 0.7, FOOT, 6.2 + i * 1.7], shade: [0.6, 1.05] });
    }
    // The passage: dark, with a jamb either side.
    kit.add(new THREE.CircleGeometry(4.3, 16, 0, Math.PI), '#0d0806', { at: [x + 16.7, FLOOR, -FACE - 9.2], turn: [0, -1.05, 0], scale: [1, 2.5, 1] });
    for (const s of [-1, 1]) kit.add(batter(1.6, 1.8, 11, 1.1, 1.4), '#8a5a3e', { at: [x + 16.4 + s * 2.2, FLOOR, -FACE - 9 + s * 3.8], turn: [0, -1.05, 0] });
  }

  /** Outside, to the right: a shelf of rock at the edge of the open sand. */
  private ledge(kit: Kit): void {
    const rand = rng(33);
    const { x, y, z } = LEDGE;
    kit.add(batter(46, 34, y - FOOT, 33, 21), '#98654a', { at: [x + 2, FOOT, z], shade: [0.6, 1.05] });
    kit.add(batter(24, 18, 3.4, 20, 14), '#8f5d41', { at: [x - 12, y - 0.6, z - 6], shade: [0.8, 1] });
    for (let i = 0; i < 16; i++) {
      const a = rand() * Math.PI * 2;
      kit.add(new THREE.DodecahedronGeometry(1.4 + rand() * 2.6, 0), i % 2 ? '#8f5d41' : '#a56e4d', { at: [x + 2 + Math.cos(a) * 21, FOOT + 6 + rand() * 9, z + Math.sin(a) * 16], turn: [rand() * 3, rand() * 3, 0], scale: [1.2, 0.8, 1] });
    }
  }

  private furnish(kit: Kit): void {
    const { x, z } = COUCH;
    // Rugs, a low bed, a sheet.
    kit.add(box(24, 0.16, 11), '#7a2f22', { at: [x + 6, FLOOR + 0.1, z + 3], turn: [0, 0.05, 0] });
    kit.add(box(21, 0.18, 8), '#a5502f', { at: [x + 6, FLOOR + 0.12, z + 3], turn: [0, 0.05, 0] });
    kit.add(batter(14, 6.4, 2.6, 13.4, 5.8), '#6b4631', { at: [x, FLOOR, z] });
    kit.add(box(13.6, 0.9, 6), '#e2d3b2', { at: [x, FLOOR + 2.7, z] });
    kit.add(new THREE.SphereGeometry(1.5, 12, 8), '#efe3c8', { at: [x - 4.6, FLOOR + 3.3, z], scale: [1, 0.45, 1.5], smooth: true });
    kit.add(new THREE.CylinderGeometry(1.7, 1.9, 8, 14, 1, false, -Math.PI / 2, Math.PI), '#ddccaa', { at: [x + 2, FLOOR + 3, z], turn: [Math.PI / 2, 0, -Math.PI / 2], smooth: true, scale: [1.25, 1, 0.95] });
    // Hangings on the wall behind her.
    for (const [dx, dz, w, h, c, turn] of [[-6.5, -5.4, 7, 10, '#8a3b28', 0.5], [2.4, -9.2, 7.6, 11, '#3f5a4a', 0.16], [11, -10.4, 7, 10, '#a26a34', -0.1]] as const) {
      kit.add(box(w, h, 0.4), c, { at: [x + dx, FLOOR + 9.5, z + dz + 1], turn: [-0.12, turn, 0], shade: [0.8, 1.05] });
      kit.add(box(w * 0.62, h * 0.7, 0.44), '#c99a5a', { at: [x + dx, FLOOR + 9.5, z + dz + 1.1], turn: [-0.12, turn, 0] });
      kit.add(box(w * 0.5, h * 0.6, 0.48), c, { at: [x + dx, FLOOR + 9.5, z + dz + 1.2], turn: [-0.12, turn, 0] });
    }
    // Two baskets on stands: one had been made ready, and one had to be found.
    for (const c of CRADLES) {
      for (const s of [-1, 1]) kit.add(box(0.4, 3.2, 2.6), '#5a3d2a', { at: [c.x + s * 1.4, FLOOR + 1.6, c.z], turn: [0, 0, s * 0.12] });
      kit.add(new THREE.SphereGeometry(2, 14, 7, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#a9824f', { at: [c.x, FLOOR + 4.3, c.z], scale: [1.15, 0.75, 0.85], smooth: true });
      kit.add(new THREE.TorusGeometry(1.95, 0.2, 6, 18), '#8d6a3f', { at: [c.x, FLOOR + 4.3, c.z], turn: [Math.PI / 2, 0, 0], scale: [1.17, 0.87, 1] });
      kit.add(new THREE.SphereGeometry(1.1, 12, 8), '#efe3c8', { at: [c.x + 0.3, FLOOR + 4.2, c.z], scale: [1.4, 0.7, 0.9], smooth: true });
      kit.add(new THREE.SphereGeometry(0.52, 10, 8), '#a07c62', { at: [c.x - 1.15, FLOOR + 4.6, c.z], smooth: true });
    }
    // Water, in a jar by the bed.
    kit.add(new THREE.CylinderGeometry(0.7, 1, 2.6, 12), '#6d7f86', { at: [x + 8.6, FLOOR + 1.3, z + 1.6], smooth: true });
  }

  /**
   * `arrived`: the camera has settled on the birth. `after`: it has gone on to what follows, when
   * she is dead, both children are there, and he is out on the ledge.
   */
  update(time: number, dt: number, arrived: boolean, after: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived && !after;
    } else this.clock = (this.clock + dt) % CYCLE;
    if (after) this.playing = false;
    const t = after ? RESET : this.clock;
    const again = ss(t, RESET, CYCLE - 1);
    const on = (at: number, long: number) => Math.max(ss(t, at, at + long) * (1 - again), after ? 1 : 0);

    const alive = 1 - on(DIMS, 3.2);
    const steady = 1 + Math.sin(time * 2.1) * 0.03 + Math.sin(time * 5.3) * 0.02;
    this.over.set('#ffb566').multiplyScalar((0.16 + 1.75 * alive) * steady);
    this.globe.material.color.set('#ffc98a').multiplyScalar(0.12 + 1.5 * alive);
    this.globe.scale.setScalar(3 + 2.6 * alive);
    [FIRST, SECOND].forEach((at, i) => {
      const k = on(at, 1.8) * (1 + Math.sin(time * 1.7 + i * 2) * 0.06);
      this.cradle[i].set('#ffdca8').multiplyScalar(1.5 * k);
      this.lights[i].material.color.set('#ffe6bf').multiplyScalar(0.75 * k);
      this.lights[i].scale.setScalar(6.5 * k + 0.01);
    });

    // He walks in as if he could see, and stops by her. At the second light he turns: that one he did not know of.
    this.paul.group.visible = !after;
    const come = ss(t, COMES, STANDS) * (1 - again);
    const walking = t > COMES && t < STANDS;
    const step = walking ? Math.sin(time * 4.6) : 0;
    const turned = ss(t, SECOND + 0.5, SECOND + 2.2) * (1 - again);
    this.paul.stand(-1 - 10.2 * come, FLOOR + Math.abs(step) * 0.12, -4.4 - 0.6 * come, -Math.PI / 2 - 0.55 * ss(come, 0.7, 1) + turned * 3.4, 0.05 + 0.2 * ss(t, DIMS, DIMS + 2.5) * (1 - turned) * (1 - again), step * 0.03);
    this.stilgar.stand(3.4, FLOOR, -8.6, -1.25 + Math.sin(time * 0.3) * 0.08, 0.04);
    this.women[0].stand(COUCH.x - 6.6, FLOOR - 1.7, COUCH.z + 5, 0.9 + 0.9 * 1.2, 0.16 + 0.22 * (1 - alive));
    this.women[1].stand(CRADLES[0].x + 2.2, FLOOR, CRADLES[0].z - 3.2, 0.1 + Math.sin(time * 0.4) * 0.2 + 0.5 * turned, 0.16);
  }
}

/** The knife: a milk-white tooth of the maker, in the hand. */
function knife(): THREE.Mesh {
  const kit = new Kit();
  kit.add(new THREE.ConeGeometry(0.34, 2.7, 4).scale(1, 1, 0.4).translate(0, 1.5, 0), '#f1ecdc', { shade: [0.9, 1.3] });
  kit.add(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), '#4a3524', {});
  return kit.mesh(surface({ vertexColors: true, roughness: 0.35, emissive: '#6a6a60', emissiveIntensity: 0.4 }));
}

/**
 * On the ledge, straight after: the word has been spoken that was buried in the ghola Hayt, and he
 * has come up behind the Emperor with a knife. It goes up, and there it stays, shaking, while one
 * man fights another inside him; and it is the hand that opens. The grey the Tleilaxu dressed him in
 * goes to Atreides green, the metal goes out of his look, and Paul, who has not moved, turns round
 * to Duncan Idaho. Local frame: the chamber's, about the ledge.
 */
export class HaytWakes {
  readonly group = new THREE.Group();
  private readonly paul: Person;
  private readonly hayt: Person;
  private readonly knife = knife();
  private readonly glint = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
  private readonly hand = new THREE.Vector3();
  private clock = 0;
  private playing = false;

  constructor() {
    // A glowglobe left hanging at the way out of the rock.
    const globe = new THREE.Vector3(-12.5, 11, 5.5);
    const lamps: Lamps = { at: [globe], color: new THREE.Color('#ffb067').multiplyScalar(2.6), reach: 19 };
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ ...additive(), color: new THREE.Color('#ffc98a').multiplyScalar(1.2) }));
    lamp.position.copy(globe);
    lamp.scale.setScalar(4);
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(34, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ ...additive(), color: new THREE.Color('#ff9a4a').multiplyScalar(0.32) }));
    lit.position.set(-6, 0.25, 1);
    this.group.add(lamp, lit);
    this.paul = new Person({ cloak: '#23201c', hair: '#1d1713' }, PEOPLE * 1.1, lamps);
    this.hayt = new Person({ cloak: '#a9adb0', hair: '#15110f', reaches: true }, PEOPLE * 1.12, lamps);
    this.group.add(this.paul.group, this.hayt.group, this.knife, this.glint);
  }

  /** `arrived`: the camera has settled on the event. Until then he is some way off, his hands at his sides. */
  update(time: number, dt: number, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived;
    } else this.clock = (this.clock + dt) % WAKE_CYCLE;
    const t = this.clock;
    const again = ss(t, WAKE_RESET, WAKE_CYCLE - 1);
    const on = (a: number, b: number) => ss(t, a, b) * (1 - again);

    const come = on(0.6, 4.6);
    const walking = t > 0.6 && t < 4.6;
    const step = walking ? Math.sin(time * 4) : 0;
    const held = ss(t, RAISED, RAISED + 0.5) * (1 - ss(t, FALLS, FALLS + 0.3));
    const shake = held * (Math.sin(time * 31) * 0.5 + Math.sin(time * 47) * 0.5);
    const bowed = on(FALLS + 0.6, FALLS + 2.4) * (1 - ss(t, TURNS + 1.4, TURNS + 3));
    const x = -8.5 + 9.6 * come;
    this.hayt.stand(x + shake * 0.05, Math.abs(step) * 0.12 - bowed * 0.9, 0.6, Math.PI / 2 - 0.1, 0.04 + held * 0.1 + bowed * 0.42, step * 0.03 + shake * 0.012);
    const raise = on(3, RAISED) * (1 - ss(t, FALLS, FALLS + 0.7));
    this.hayt.arm!.rotation.x = -2.5 * raise + shake * 0.05;
    // From the ghola's grey to the green of the house he served.
    const wakes = on(FALLS, FALLS + 4);
    this.hayt.material.color.setRGB(1 - 0.72 * wakes, 1 - 0.42 * wakes, 1 - 0.62 * wakes);

    this.paul.stand(7.4, 0, -0.6, 1.75 - on(TURNS, TURNS + 2) * 3.35 + Math.sin(time * 0.4) * 0.04, 0.03);

    this.hayt.group.updateMatrix();
    this.hayt.arm!.updateMatrix();
    this.hand.set(-0.055, -0.38, 0).applyMatrix4(this.hayt.arm!.matrix).applyMatrix4(this.hayt.group.matrix);
    const drop = t - FALLS;
    const gone = drop > 0 && again < 1;
    if (!gone) {
      this.knife.position.copy(this.hand);
      this.knife.rotation.set(0, Math.PI / 2, -(this.hayt.arm!.rotation.x + Math.PI) - 0.5);
    } else {
      // It falls, and lies where it fell.
      const y = 7.6 - 24 * drop * drop;
      const lies = Math.max(y, 0.25);
      this.knife.position.set(2.8, lies, 1.4);
      this.knife.rotation.set(0.2, 0.7, y > 0.25 ? -1 - drop * 7 : -Math.PI / 2);
    }
    this.knife.visible = again < 0.5;

    const cold = Math.max(on(1.5, 3.5) * (1 - wakes), 0);
    this.glint.visible = cold > 0.01;
    this.glint.position.set(this.hayt.group.position.x + 0.9, 7.15 + this.hayt.group.position.y, 0.9);
    this.glint.scale.setScalar(0.9 + held * 0.6);
    this.glint.material.color.setRGB(0.8, 0.95, 1.15).multiplyScalar(cold * (0.7 + held * 0.9));
  }
}
