import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Trail } from './crowd';
import { Kit, batter, box } from './kit';
import { Person } from './person';
import { buildOutcrops } from './rocks';
import { surface, type Lamps } from './surface';
import { Turn } from './turn';

/** The room's floor is this far up the rock: over its event's own label. */
export const CHAMBER_RAISE = 22;
/** It is all told this much larger than life beside the path: six people in one small room. */
const STAGE = 2.2;
const PEOPLE = 7.4;
/** The hollow in the rock: half its width, its height, how deep it goes, and how thick the cut rock is before it. */
const HOLLOW = { r: 16.4, h: 13.4, deep: 12.5, face: 2.6 };
/** Where she lies, and where the two are laid. */
const COUCH = { x: -7.4, z: -7.2 };
const CRADLES = [
  { x: 5.2, z: -7.6 },
  { x: 10, z: -6 },
] as const;
/** The lamp over her. */
const GLOBE = new THREE.Vector3(COUCH.x + 0.6, 10.4, COUCH.z + 2);
/** The way in, at the back, between her and them; and where Paul stops, at her feet. */
const PASSAGE = { x: 1, z: -14.4, r: 2.7, h: 9.6 };
const IN = new Trail(new THREE.SplineCurve([[PASSAGE.x, -17.4], [PASSAGE.x, -12], [0.6, -7.6], [-0.7, -3.6]].map(([x, z]) => new THREE.Vector2(x, z))).getPoints(32));
const OUT = new Trail(new THREE.SplineCurve([[-0.7, -3.6], [0.6, -7.6], [PASSAGE.x, -12], [PASSAGE.x, -17.4]].map(([x, z]) => new THREE.Vector2(x, z))).getPoints(32));
/** Which way he faces to look at her, and at the second child. */
const TO_HER = -1.95;
const TO_THEM = 1.68;
const FOOT = -(CHAMBER_RAISE + 8) / STAGE;

/** How long until it begins again (seconds). */
const CYCLE = 37;
/** Paul comes in to her; her lamp goes down; the first child, whom he had seen; and the second. */
const COMES = 1;
const STANDS = 6.5;
const DIMS = 7.5;
const FIRST = 11;
const SECOND = 14.5;
/** He goes; the lights go down; and it is the hour before again, with her lamp lit. */
const GOES = 27;
const GONE = 32;
const RESET = 31;
/** Seconds from the camera's arrival until it is over: how long a guided tour stays. */
export const BIRTH_SEEN = SECOND + 3.5;

const { smoothstep: ss, lerp } = THREE.MathUtils;
const additive = () => ({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) as const;
/** The hollow's outline, `a` from one side of its floor (0) over to the other (PI): low and broad, with headroom at the sides. */
const vault = (a: number) => [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.62, Math.sin(a) ** 0.62] as const;

/**
 * Inside Sietch Tabr, at the end of Dune Messiah: the rock cut open on one lamplit room. Chani lies
 * where she has borne Paul's children, and the lamp over her goes down and does not come up again.
 * He comes in blind. A light rises over one cradle, as he had always seen it would; and then, where
 * he had seen nothing, over a second. What comes next happens outside (`HaytWakes`).
 * Local frame as other pieces; open to +Z.
 */
export class BirthChamber {
  readonly group = new THREE.Group();
  /** The room, on its own floor. */
  private readonly room = new THREE.Group();
  private readonly globe: THREE.Sprite;
  private readonly over = new THREE.Color();
  private readonly cradle = [new THREE.Color(0), new THREE.Color(0)];
  private readonly lights: THREE.Sprite[] = [];
  private readonly paul: Person;
  private readonly women: Person[];
  private readonly stilgar: Person;
  private readonly at = { x: 0, z: 0, yaw: 0 };
  private readonly turn = new Turn(CYCLE);

  constructor() {
    this.group.add(
      buildOutcrops(
        [
          { x: -16, z: -72, r: 42, height: 58, kind: 'mesa', angle: 0.4, seed: 21.7 },
          { x: 40, z: -62, r: 25, height: 36, kind: 'mesa', angle: 1.1, seed: 4.2 },
        ],
        () => -2,
      ),
    );
    this.room.position.y = CHAMBER_RAISE;
    this.room.scale.setScalar(STAGE);
    this.group.add(this.room);
    const lamps: Lamps = {
      at: [GLOBE, ...CRADLES.map((c) => new THREE.Vector3(c.x, 6.4, c.z + 2.4))],
      color: [this.over, ...this.cradle],
      reach: 19,
    };
    const rock = new Kit();
    this.face(rock);
    this.hollow(rock);
    this.room.add(rock.mesh(surface({ grain: 'stone', scale: 1.7, dust: 0.12, vertexColors: true, roughness: 0.95, lamps })));
    const things = new Kit();
    this.furnish(things);
    this.room.add(things.mesh(surface({ vertexColors: true, roughness: 0.9, lamps })));

    // She lies with her head to the left, raised a little; a sheet to the breast.
    const chani = new Person({ cloak: '#3f6e5c', hair: '#a34a22', long: true, skin: '#b08a70' }, PEOPLE, lamps);
    chani.stand(COUCH.x + 3.6, 3.3, COUCH.z + 0.3, Math.PI / 2, -Math.PI / 2 + 0.16);
    this.paul = new Person({ cloak: '#23201c', hair: '#1d1713' }, PEOPLE * 1.08, lamps);
    this.stilgar = new Person({ cloak: '#6b5038', hair: '#2b2019' }, PEOPLE * 1.04, lamps);
    this.women = [new Person({ cloak: '#8f6a48' }, PEOPLE * 0.95, lamps), new Person({ cloak: '#7f6450' }, PEOPLE * 0.93, lamps)];
    this.room.add(chani.group, this.paul.group, this.stilgar.group, ...this.women.map((w) => w.group));

    this.globe = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
    this.globe.position.copy(GLOBE);
    this.room.add(this.globe);
    for (const c of CRADLES) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
      s.position.set(c.x, 5.2, c.z + 0.8);
      this.lights.push(s);
      this.room.add(s);
    }
  }

  /** The cut: a skyline of broken rock close round the opening in it, and down to the sand. */
  private face(kit: Kit): void {
    const rand = rng(10209);
    const top: [number, number][] = [[-22.4, -1], [-21, 5], [-18.6, 10.5], [-14, 14.3], [-8, 16.2], [-1, 17.3], [6, 16.7], [12, 14.7], [16.6, 12], [19.4, 7], [21.6, 1.5], [24, -3]];
    const line: THREE.Vector2[] = [new THREE.Vector2(-26, FOOT)];
    top.forEach(([x, y], i) => {
      line.push(new THREE.Vector2(x, y));
      const n = top[i + 1];
      if (n) line.push(new THREE.Vector2((x + n[0]) / 2 + (rand() - 0.5) * 1.5, (y + n[1]) / 2 + rand() * 1.1));
    });
    line.push(new THREE.Vector2(28, FOOT));
    const shape = new THREE.Shape(line);
    const n = 26;
    shape.holes.push(
      new THREE.Path(
        Array.from({ length: n + 1 }, (_, i) => {
          const [x, y] = vault(Math.PI - (i / n) * Math.PI);
          const k = i && i < n ? 0.93 + (rand() - 0.5) * 0.05 : 0.94;
          return new THREE.Vector2(x * HOLLOW.r * k, y * HOLLOW.h * k);
        }),
      ),
    );
    const depth = HOLLOW.face;
    kit.add(new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.7, bevelSize: 0.6, bevelOffset: -0.6, bevelSegments: 1, steps: 1 }).translate(0, 0, -depth), '#a0694a', { shade: [0.7, 1.05] });
    // Fallen rock along the foot of it.
    for (let i = 0; i < 20; i++) {
      const s = 0.8 + rand() ** 2 * 2.2;
      const x = -26 + i * 2.8 + rand() * 1.4;
      if (x > -21 && x < -7) continue;
      kit.add(new THREE.DodecahedronGeometry(s, 0), i % 2 ? '#8f5d41' : '#a56e4d', { at: [x, -CHAMBER_RAISE / STAGE + 0.1, 4.5 + rand() * 5], turn: [rand() * 3, rand() * 3, 0], scale: [1.2, 0.7, 1] });
    }
  }

  /** The room behind the cut, its walls dressed by hand, the way into it, and the rock it is reached by. */
  private hollow(kit: Kit): void {
    const { r, h, deep, face } = HOLLOW;
    const wall = Array.from({ length: 15 }, (_, i) => {
      const [x, y] = vault((i / 14) * (Math.PI / 2));
      return new THREE.Vector2(x * r + 0.01, y * h);
    }).reverse();
    kit.add(new THREE.LatheGeometry(wall, 36, Math.PI / 2, Math.PI), '#a5714f', { at: [0, 0, -face + 0.2], scale: [1, 1, deep / r], smooth: true, shade: [1, 0.7] });
    kit.add(new THREE.CylinderGeometry(r + 0.6, r + 0.6, 1.4, 36, 1, false, Math.PI / 2, Math.PI), '#9a6f4e', { at: [0, -0.7, -face], scale: [1, 1, deep / r] });
    kit.add(box(r * 2, 1.4, face + 1), '#9a6f4e', { at: [0, -0.7, -face / 2 + 0.3] });
    // A shelf before it, and steps worn in the rock down to the sand on the left.
    kit.add(batter(48, 9, -FOOT - 0.5, 37, 3.4), '#8b5f43', { at: [0, FOOT, 0.6], shade: [0.6, 1] });
    const n = 9;
    for (let i = 0; i < n; i++) {
      const y = -0.5 - ((i + 1) * (CHAMBER_RAISE / STAGE)) / n;
      kit.add(batter(7.4 + i * 0.5, 2.2, y - FOOT, 6.8 + i * 0.5, 1.7), '#a4714f', { at: [-13.4 - (i % 2) * 0.4, FOOT, 2.9 + i * 0.85], shade: [0.6, 1.05] });
    }
    // The passage: dark, and framed in dressed stone.
    const arch = (w: number, top: number) => Array.from({ length: 17 }, (_, i) => new THREE.Vector2(Math.cos(Math.PI - (i / 16) * Math.PI) * w, Math.sin((i / 16) * Math.PI) ** 0.7 * top));
    const frame = new THREE.Shape([new THREE.Vector2(-PASSAGE.r - 1, 0), ...arch(PASSAGE.r + 1, PASSAGE.h + 1), new THREE.Vector2(PASSAGE.r + 1, 0)]);
    frame.holes.push(new THREE.Path(arch(PASSAGE.r, PASSAGE.h)));
    kit.add(new THREE.ExtrudeGeometry(frame, { depth: 0.9, bevelEnabled: false }), '#8a5a3e', { at: [PASSAGE.x, 0, PASSAGE.z - 0.2], shade: [0.8, 1.05] });
    kit.add(new THREE.ShapeGeometry(new THREE.Shape(arch(PASSAGE.r + 0.3, PASSAGE.h + 0.3))), '#7a4327', { at: [PASSAGE.x, 0, PASSAGE.z - 0.1], shade: [0.1, 0.8] });
  }

  private furnish(kit: Kit): void {
    const { x, z } = COUCH;
    // Rugs, a low bed, a sheet.
    kit.add(box(23, 0.14, 8), '#7a2f22', { at: [0.4, 0.08, -4.8], turn: [0, 0.03, 0] });
    kit.add(box(20.6, 0.16, 5.6), '#a5502f', { at: [0.4, 0.1, -4.8], turn: [0, 0.03, 0] });
    kit.add(batter(11.6, 6, 2.5, 11, 5.4), '#6b4631', { at: [x, 0, z] });
    kit.add(box(11.3, 0.8, 5.6), '#e2d3b2', { at: [x, 2.6, z] });
    kit.add(new THREE.SphereGeometry(1.5, 14, 10), '#efe3c8', { at: [x - 4.3, 3.3, z], scale: [0.9, 0.55, 1.5], smooth: true });
    kit.add(new THREE.CylinderGeometry(1.6, 1.85, 6.4, 18, 1, false, -Math.PI / 2, Math.PI), '#ddccaa', { at: [x + 1.7, 2.9, z + 0.2], turn: [Math.PI / 2, 0, -Math.PI / 2], smooth: true, scale: [1.2, 1, 0.9] });
    // Hangings on the wall, behind her and behind them.
    for (const [hx, hz, w, c, turn] of [[-11.6, -11.2, 4.6, '#8a3b28', 0.62], [-5.4, -13.2, 5.4, '#3f5a4a', 0.2], [8.6, -12.4, 5.4, '#a26a34', -0.32]] as const) {
      const h = 6.6;
      kit.add(box(w, h, 0.3), c, { at: [hx, 6.4, hz], turn: [-0.05, turn, 0], shade: [0.8, 1.05] });
      kit.add(box(w * 0.64, h * 0.72, 0.36), '#c99a5a', { at: [hx, 6.4, hz + 0.05], turn: [-0.05, turn, 0] });
      kit.add(box(w * 0.52, h * 0.62, 0.42), c, { at: [hx, 6.4, hz + 0.1], turn: [-0.05, turn, 0] });
    }
    // Two baskets on stands: one had been made ready, and one had to be found.
    for (const c of CRADLES) {
      for (const s of [-1, 1]) kit.add(box(0.36, 3, 2.4), '#5a3d2a', { at: [c.x + s * 1.3, 1.5, c.z], turn: [0, 0, s * 0.12] });
      kit.add(new THREE.SphereGeometry(2, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#a9824f', { at: [c.x, 4, c.z], scale: [1.1, 0.75, 0.85], smooth: true });
      kit.add(new THREE.TorusGeometry(1.95, 0.2, 8, 24), '#8d6a3f', { at: [c.x, 4, c.z], turn: [Math.PI / 2, 0, 0], scale: [1.12, 0.87, 1] });
      kit.add(new THREE.SphereGeometry(1.1, 14, 10), '#efe3c8', { at: [c.x + 0.35, 4.05, c.z], scale: [1.35, 0.75, 0.9], smooth: true });
      kit.add(new THREE.SphereGeometry(0.58, 14, 10), '#a07c62', { at: [c.x - 1.05, 4.5, c.z + 0.1], smooth: true });
    }
    // Water, in a jar by the bed.
    kit.add(new THREE.CylinderGeometry(0.6, 0.9, 2.2, 14), '#6d7f86', { at: [x + 1.2, 1.1, z + 4], smooth: true });
    kit.add(new THREE.CylinderGeometry(0.75, 0.6, 0.35, 14), '#8b9ba0', { at: [x + 1.2, 2.35, z + 4], smooth: true });
  }

  /** `arrived`: the camera has settled on the birth. */
  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;

    const alive = 1 - ss(t, DIMS, DIMS + 3.2) + ss(t, GONE + 0.6, CYCLE - 0.4);
    const steady = 1 + Math.sin(time * 2.1) * 0.03 + Math.sin(time * 5.3) * 0.02;
    this.over.set('#ffb566').multiplyScalar((0.5 + 1.6 * alive) * steady);
    this.globe.material.color.set('#ffc98a').multiplyScalar(0.12 + 1.5 * alive);
    this.globe.scale.setScalar(2.2 + 2 * alive);
    [FIRST, SECOND].forEach((at, i) => {
      const k = ss(t, at, at + 1.8) * (1 - ss(t, RESET, RESET + 3)) * (1 + Math.sin(time * 1.7 + i * 2) * 0.06);
      this.cradle[i].set('#ffdca8').multiplyScalar(1.5 * k);
      this.lights[i].material.color.set('#ffe6bf').multiplyScalar(0.6 * k);
      this.lights[i].scale.setScalar(6 * k + 0.01);
    });

    // He walks in as if he could see, and stops by her. At the second light he turns: that one he did not know of.
    const going = t > STANDS + 1;
    const [a, b] = going ? [GOES, GONE] : [COMES, STANDS];
    const k = ss(t, a, b);
    const trail = going ? OUT : IN;
    trail.at(k * trail.length, this.at);
    const turned = ss(t, SECOND + 0.5, SECOND + 2.2);
    const looks = lerp(TO_HER, TO_THEM, turned);
    // (The way out is behind him: he turns to it from the cradles as they turn from him.)
    const yaw = going ? lerp(looks, this.at.yaw < 0 ? this.at.yaw + Math.PI * 2 : this.at.yaw, ss(t, GOES - 1.4, GOES + 0.5)) : lerp(this.at.yaw, TO_HER, ss(t, STANDS - 0.6, STANDS + 0.8));
    const step = k > 0 && k < 1 ? Math.sin(time * 4.4) : 0;
    const bowed = ss(t, DIMS, DIMS + 2.5) * (1 - turned);
    this.paul.group.visible = going ? k < 1 : k > 0;
    this.paul.stand(this.at.x, Math.abs(step) * 0.12, this.at.z, yaw, 0.04 + 0.2 * bowed, step * 0.03);
    this.stilgar.stand(13.6, 0, -4.4, -1.3 + Math.sin(time * 0.3) * 0.08, 0.04 + 0.1 * bowed);
    this.women[0].stand(COUCH.x - 6.1, -1.6, COUCH.z + 2.6, 1.9, 0.14 + 0.2 * (1 - alive));
    this.women[1].stand(CRADLES[0].x + 2.5, 0, CRADLES[0].z - 2.8, 0.1 + Math.sin(time * 0.4) * 0.2 + 0.5 * turned, 0.14);
  }
}
