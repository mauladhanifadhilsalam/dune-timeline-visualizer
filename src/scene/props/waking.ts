import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Trail } from './crowd';
import { Kit, batter } from './kit';
import { Person } from './person';
import { buildOutcrops } from './rocks';
import { surface, type Lamps } from './surface';
import { Turn } from './turn';

/** The ledge is this far up the rock. */
export const WAKING_RAISE = 19;
/** What happens on it is told this much larger than the rooms are: two people, out in the open. */
const STAGE = 1.45;
const TALL = 8.1;
/** The way out of the sietch, at the back of the ledge on the left, and the glowglobe left hanging by it. */
const DOOR = { x: -25, z: -7, turn: 0.42, r: 4.9, h: 14.5 };
const GLOBE = new THREE.Vector3(-11.5, 10.5, 1.5);

/** Where they stand, on the stage: Paul; the ghola when the camera comes, and when he has come up behind him. */
const PAUL = new THREE.Vector2(7.4, -0.6);
const NEAR = new THREE.Vector2(-8.5, 0.6);
const BEHIND = new THREE.Vector2(1.1, 0.6);
/** Straight out of the dark of the door and clear of the wall, before they turn along the ledge. */
const DOORWAY = [-6.6, 0, 4.4].map((d) => new THREE.Vector2(DOOR.x + Math.sin(DOOR.turn) * d, DOOR.z + Math.cos(DOOR.turn) * d).divideScalar(STAGE));
/** Which way that is, out and in; and the way Paul's back is turned to him. */
const OUTWARD = DOOR.turn;
const INWARD = DOOR.turn - Math.PI;
const AHEAD = Math.PI / 2 - 0.1;
const way = (...points: THREE.Vector2[]) => new Trail(new THREE.SplineCurve(points).getPoints(48));
const HIS_OUT = way(...DOORWAY, NEAR);
const HIS_IN = way(BEHIND, NEAR, ...[...DOORWAY].reverse());
const PAULS_OUT = way(...DOORWAY, NEAR, PAUL);
const PAULS_IN = way(PAUL, NEAR, ...[...DOORWAY].reverse());

/** How long until it begins again (seconds). */
const CYCLE = 41;
/** The knife goes up; the hand that holds it will not come down; it opens. */
const RAISED = 5;
const FALLS = 9.5;
const TURNS = 11.5;
/** He takes up the knife, and they go in; and Paul comes out alone, and then the ghola. */
const TAKES = 24;
const GO_IN = 27;
const COMES_OUT = 34.6;
const FOLLOWS = 37;
/** Seconds from the camera's arrival until it is over: how long a guided tour stays. */
export const WAKES_SEEN = TURNS + 4;

const { smoothstep: ss, lerp } = THREE.MathUtils;
const additive = () => ({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) as const;

/** The knife: a milk-white tooth of the maker, in the hand. */
function knife(): THREE.Mesh {
  const kit = new Kit();
  kit.add(new THREE.ConeGeometry(0.34, 2.7, 4).scale(1, 1, 0.4).translate(0, 1.5, 0), '#f1ecdc', { shade: [0.9, 1.3] });
  kit.add(new THREE.CylinderGeometry(0.22, 0.22, 1, 8), '#4a3524', {});
  return kit.mesh(surface({ vertexColors: true, roughness: 0.35, emissive: '#6a6a60', emissiveIntensity: 0.4 }));
}

/**
 * Outside the sietch, straight after the birth: the word has been spoken that was buried in the ghola
 * Hayt, and he has come up behind the Emperor with a knife. It goes up, and there it stays, shaking,
 * while one man fights another inside him; and it is the hand that opens. The grey the Tleilaxu dressed
 * him in goes to Atreides green, the metal goes out of his look, and Paul, who has not moved, turns
 * round to Duncan Idaho. A ledge high on the rock, over the open sand. Local frame as other pieces.
 */
export class HaytWakes {
  readonly group = new THREE.Group();
  /** The two of them, and the lamp they stand by. */
  private readonly stage = new THREE.Group();
  private readonly paul: Person;
  private readonly hayt: Person;
  private readonly knife = knife();
  private readonly glint = new THREE.Sprite(new THREE.SpriteMaterial(additive()));
  private readonly at = { x: 0, z: 0, yaw: 0 };
  private readonly hand = new THREE.Vector3();
  private readonly lies = new THREE.Vector3();
  private readonly turn = new Turn(CYCLE);

  constructor() {
    const light = new THREE.Color('#ffb067').multiplyScalar(2.6);
    this.group.add(this.rock({ at: [GLOBE.clone().multiplyScalar(STAGE).setY(GLOBE.y * STAGE + WAKING_RAISE)], color: light, reach: 26 }));
    this.stage.position.y = WAKING_RAISE;
    this.stage.scale.setScalar(STAGE);
    const lamps: Lamps = { at: [GLOBE], color: light, reach: 19 };
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ ...additive(), color: new THREE.Color('#ffc98a').multiplyScalar(1.2) }));
    lamp.position.copy(GLOBE);
    lamp.scale.setScalar(4);
    this.paul = new Person({ cloak: '#23201c', hair: '#1d1713' }, TALL, lamps);
    this.hayt = new Person({ cloak: '#a9adb0', hair: '#15110f', reaches: true }, TALL * 1.02, lamps);
    this.stage.add(lamp, this.paul.group, this.hayt.group, this.knife, this.glint);
    this.group.add(this.stage);
  }

  /** The rock of Sietch Tabr from outside: a ledge over the desert, and a door behind it. */
  private rock(lamps: Lamps): THREE.Group {
    const out = new THREE.Group();
    out.add(
      buildOutcrops(
        [
          { x: -38, z: -40, r: 30, height: 50, kind: 'mesa', angle: 0.5, seed: 8.3 },
          { x: 6, z: -48, r: 24, height: 31, kind: 'mesa', angle: 1.3, seed: 17.1 },
          { x: 47, z: -40, r: 15, height: 17, kind: 'butte', angle: 0.2, seed: 3.6 },
        ],
        () => -2,
      ),
    );
    const kit = new Kit();
    const [red, brown, black] = ['#a0694a', '#8b5f43', '#0d0806'];
    const FOOT = -4;
    const top = WAKING_RAISE - FOOT;
    // The ledge, in beds of rock that do not quite lie on one another.
    kit.add(batter(82, 48, top * 0.45, 76, 42), brown, { at: [-8, FOOT, -7], turn: [0, 0.03, 0], shade: [0.55, 0.95] });
    kit.add(batter(74, 41, top * 0.8, 68, 35), red, { at: [-7, FOOT, -7.5], turn: [0, -0.04, 0], shade: [0.55, 1] });
    kit.add(batter(66, 36, top, 63, 32), '#98654a', { at: [-7, FOOT, -8], turn: [0, 0.02, 0], shade: [0.6, 1.05] });
    this.face(kit, red, black);
    for (const [bx, by, bz, r] of [[-43, -1, 17, 3.4], [-19, -1.5, 19, 2.6], [5, -1, 19, 2], [27, -1.5, 16, 3.6], [36, -1, 4, 3], [21, WAKING_RAISE, -16, 2.4], [15, WAKING_RAISE, -19, 1.5], [-8, WAKING_RAISE, -19, 2.1]]) {
      kit.add(new THREE.DodecahedronGeometry(r, 0), r > 2.5 ? brown : red, { at: [bx, by + r * 0.3, bz], turn: [bx, bz, 0], scale: [1.25, 0.85, 1] });
    }
    out.add(kit.mesh(surface({ grain: 'stone', scale: 2.6, dust: 0.15, vertexColors: true, roughness: 0.95, lamps })));
    return out;
  }

  /** The face of the rock at the back of the ledge, broken off along the top, and the door cut in it: all dark. */
  private face(kit: Kit, red: string, black: string): void {
    const { x, z, turn, r, h } = DOOR;
    const rand = rng(10205);
    const top: [number, number][] = [[-23, 4], [-19, 15], [-14, 21], [-7, 27], [1, 28.5], [8, 25], [12, 19], [17, 14.5], [21, 8], [26, 5.5], [30, 1.5]];
    // Down to the sand on the left, past the end of the ledge.
    const line = [[-33, -25], [-29, -12], [-27, -3]].map(([px, py]) => new THREE.Vector2(px, py));
    top.forEach(([px, py], i) => {
      line.push(new THREE.Vector2(px, py));
      const n = top[i + 1];
      if (n) line.push(new THREE.Vector2((px + n[0]) / 2 + (rand() - 0.5) * 2.2, (py + n[1]) / 2 + rand() * 1.7));
    });
    line.push(new THREE.Vector2(32, -25));
    const shape = new THREE.Shape(line);
    const n = 16;
    const arch = Array.from({ length: n + 1 }, (_, i) => {
      const a = Math.PI - (i / n) * Math.PI;
      const k = i && i < n ? 1 + (rand() - 0.5) * 0.1 : 1;
      return new THREE.Vector2(Math.cos(a) * r * k, 0.2 + Math.sin(a) ** 0.8 * h * k);
    });
    shape.holes.push(new THREE.Path(arch));
    const depth = 5;
    const at: [number, number, number] = [x, WAKING_RAISE, z];
    const rock = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 1.1, bevelSize: 0.9, bevelOffset: -0.9, bevelSegments: 1, steps: 1 });
    kit.add(rock.translate(0, 0, -depth), red, { at, turn: [-0.05, turn, 0], shade: [0.7, 1.05] });
    kit.add(new THREE.PlaneGeometry(r * 2.6, h * 1.2).translate(0, h * 0.55, -depth - 0.4), black, { at, turn: [-0.05, turn, 0] });
  }

  /** `arrived`: the camera has settled on the event. Until then he is some way off, his hands at his sides. */
  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    // On foot, from `a` to `b`: turning to it as they set out from `facing`, and to `then` as they get there.
    const walk = (on: Trail, a: number, b: number, facing: number, then: number) => {
      const k = ss(t, a, b);
      on.at(k * on.length, this.at);
      const yaw = lerp(lerp(facing, this.at.yaw, ss(t, a - 0.4, a + 0.9)), then, ss(t, b - 0.7, b));
      return { ...this.at, yaw, step: k > 0 && k < 1 ? Math.sin(time * 4) : 0 };
    };

    const held = ss(t, RAISED, RAISED + 0.5) * (1 - ss(t, FALLS, FALLS + 0.3));
    const shake = held * (Math.sin(time * 31) * 0.5 + Math.sin(time * 47) * 0.5);
    const stoops = ss(t, TAKES, TAKES + 1) * (1 - ss(t, TAKES + 1.2, TAKES + 2.2));
    const bowed = ss(t, FALLS + 0.6, FALLS + 2.4) * (1 - ss(t, TURNS + 1.4, TURNS + 3)) + stoops * 1.3;
    const his =
      t < GO_IN - 0.4
        ? { x: lerp(NEAR.x, BEHIND.x, ss(t, 0.6, 4.6)), z: NEAR.y, yaw: AHEAD, step: t > 0.6 && t < 4.6 ? Math.sin(time * 4) : 0 }
        : t < FOLLOWS
          ? walk(HIS_IN, GO_IN, GO_IN + 6, AHEAD, INWARD)
          : walk(HIS_OUT, FOLLOWS, CYCLE - 0.2, OUTWARD, AHEAD);
    this.hayt.group.visible = t < GO_IN + 6 || t >= FOLLOWS;
    this.hayt.stand(his.x + shake * 0.05, Math.abs(his.step) * 0.12 - bowed * 0.3, his.z, his.yaw, 0.04 + held * 0.1 + bowed * 0.42, his.step * 0.03 + shake * 0.012);
    const raise = ss(t, 3, RAISED) * (1 - ss(t, FALLS, FALLS + 0.7));
    this.hayt.arm!.rotation.x = -2.5 * raise + shake * 0.05 - stoops * 0.5;
    // From the ghola's grey to the green of the house he served; and it is the ghola who comes out again.
    const wakes = t < FOLLOWS ? ss(t, FALLS, FALLS + 4) : 0;
    this.hayt.material.color.setRGB(1 - 0.72 * wakes, 1 - 0.42 * wakes, 1 - 0.62 * wakes);

    const looks = 1.75 - ss(t, TURNS, TURNS + 2) * 3.35;
    const goes = t < COMES_OUT ? walk(PAULS_IN, GO_IN + 0.8, GO_IN + 7.4, looks, INWARD) : walk(PAULS_OUT, COMES_OUT, CYCLE - 0.8, OUTWARD, 1.75);
    this.paul.group.visible = t < GO_IN + 7.4 || t >= COMES_OUT;
    this.paul.stand(goes.x, Math.abs(goes.step) * 0.12, goes.z, goes.yaw + Math.sin(time * 0.4) * 0.04, 0.03, goes.step * 0.03);

    this.hayt.group.updateMatrix();
    this.hayt.arm!.updateMatrix();
    this.hand.set(-0.055, -0.38, 0).applyMatrix4(this.hayt.arm!.matrix).applyMatrix4(this.hayt.group.matrix);
    const drop = t - FALLS;
    const taken = ss(t, TAKES + 0.9, TAKES + 1.3);
    this.knife.position.copy(this.hand);
    this.knife.rotation.set(0, Math.PI / 2, -(this.hayt.arm!.rotation.x + Math.PI) - 0.5);
    if (drop > 0 && taken < 1) {
      // It falls, and lies where it fell until he takes it up.
      const y = 7.6 - 24 * drop * drop;
      this.knife.position.lerpVectors(this.lies.set(2.8, Math.max(y, 0.25), 1.4), this.hand, taken);
      this.knife.rotation.set(0.2, 0.7, y > 0.25 ? -1 - drop * 7 : -Math.PI / 2);
    }
    this.knife.visible = this.hayt.group.visible;

    const cold = t < FALLS + 0.8 ? ss(t, 1.5, 3.5) * (1 - ss(t, FALLS, FALLS + 0.8)) : 0;
    this.glint.visible = cold > 0.01;
    this.glint.position.set(this.hayt.group.position.x + 0.9, 7.15 + this.hayt.group.position.y, 0.9);
    this.glint.scale.setScalar(0.9 + held * 0.6);
    this.glint.material.color.setRGB(0.8, 0.95, 1.15).multiplyScalar(cold * (0.7 + held * 0.9));
  }
}
