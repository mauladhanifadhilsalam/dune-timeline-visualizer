import * as THREE from 'three';
import { rng } from '../noise';
import { Crowd } from './crowd';
import { Kit, batter, box, dome } from './kit';
import type { Particles } from './particles';
import { Person } from './person';
import { Serpent } from './serpent';
import { surface } from './surface';
import { Thopter } from './thopter';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;

/** Once through: it stands over her, she dances, it lies down before her, and it goes back up. */
const TURN = 30;
const DOWN = 10;
const LOW = 14.5;
const UP = 23;
const HIGH = 28;
/** Seconds from the camera's arrival until the worm has lain down. */
export const SHEEANA_SEEN = 17;

/** Its lips drawn right in over the teeth. */
const SHUT = -0.6;
const GIRTH = 11;
const RINGS = 27;
const STEP = 7;
/** A girl, against people `ADULT` tall. */
const CHILD = 6;
const ADULT = 8.2;

/** How it lies, from its lips back to where it is under the sand: standing over her, and with its head laid down. */
const OVER = [[-28, 37, 2], [-17, 54, -11], [2, 51, -28], [14, 22, -42], [24, -4, -56], [52, -16, -78], [110, -30, -104]].map(([x, y, z]) => new THREE.Vector3(x, y, z));
const LAID = [[-27, 9.5, 0], [-12, 13.5, -10], [2, 11, -25], [14, 8, -41], [28, 1, -57], [56, -13, -78], [110, -30, -104]].map(([x, y, z]) => new THREE.Vector3(x, y, z));

/** Where its head is, about, when it lies down. */
const HEAD = { x: -27, z: 0 };
/** Where she dances, and where she goes up to it. */
const DANCE = new THREE.Vector3(-43, 0, 23);
const BEFORE = new THREE.Vector3(-38, 0, 9.5);

const PRIESTS = 11;

/** What the worm left of her village: walls of baked mud broken off, a dome stove in, beams, and the sand over it. */
function village(): THREE.Mesh {
  const kit = new Kit();
  const rand = rng(29);
  const mud = ['#a87f58', '#98704c', '#b48a60'];
  for (const [x, z, a, big] of [[-62, -22, 0.3, 1.1], [-44, -44, -0.4, 1.25], [-74, 6, 0.9, 1], [-18, -72, 0.1, 1.1], [-76, -50, 0.6, 1.2]] as const) {
    // Three walls of four, none whole, and leaning the way it went by.
    for (const [side, long] of [[0, 13], [1, 10], [2, 13]] as const) {
      const turn = a + (side * Math.PI) / 2;
      const [ox, oz] = [Math.sin(turn) * (side === 1 ? 6.5 : 5), Math.cos(turn) * (side === 1 ? 6.5 : 5)];
      for (let k = 0; k < 4; k++) {
        const h = Math.max(1.4, (7.5 - k * 1.2 - rand() * 4.2) * big);
        const along = ((k - 1.5) * long) / 4;
        kit.add(batter(long / 4 + 0.15, 1.5, h, long / 4 + 0.15, 1.1), mud[side], {
          at: [x + ox + Math.cos(turn) * along, -0.6, z + oz - Math.sin(turn) * along],
          turn: [0.06 + rand() * 0.1, turn, 0.04],
          shade: [0.62, 1.08],
        });
      }
    }
    kit.add(box(0.7, 0.7, 12), '#5d4732', { at: [x + 2, 3.2, z], turn: [0.5, a + 0.7, 0], shade: [0.8, 1] });
    for (let k = 0; k < 7; k++) {
      const s = 0.7 + rand() * 1.5;
      kit.add(new THREE.DodecahedronGeometry(s, 0), mud[k % 3], { at: [x + (rand() - 0.5) * 20, s * 0.2, z + (rand() - 0.5) * 16], turn: [rand() * 3, rand() * 3, 0] });
    }
  }
  kit.add(dome(6.5, 14, 5), '#a27a54', { at: [-90, -2.2, -28], turn: [0.3, 0, 0.25], smooth: true, shade: [0.6, 1.1] });
  return kit.mesh(surface({ grain: 'masonry', scale: 1.6, dust: 0.55, vertexColors: true, roughness: 0.96 }));
}

/**
 * Sheeana, in Heretics of Dune: a worm of Rakis takes her village and will not take her. It stands
 * over a girl not a sixth as high as its mouth is wide; she dances on the sand in front of it, and
 * its head goes where she goes; and then it lies down, its mouth shut, and she walks up to it. The
 * priests of the Divided God, who will take her for holy, see it from well off, beside their
 * ornithopter, and go down on their faces when it does. That she commands the worms is the novel's;
 * how this is played is our own. Local frame as other pieces.
 */
export class SheeanaAndWorm {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly worm = new Serpent(RINGS, GIRTH);
  private readonly girl = new Person({ cloak: '#7a5a3c', hair: '#4a3222', long: true, skin: '#7d5a40', reaches: true }, CHILD);
  private readonly priests = new Crowd(PRIESTS, { cloak: '#cbbfa6' });
  private readonly thopter = new Thopter();
  private readonly pose = OVER.map((p) => p.clone());
  private readonly curve = new THREE.CatmullRomCurve3(this.pose, false, 'centripetal');
  private readonly head = new THREE.Vector3();
  private readonly facing = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private debt = 0;

  constructor() {
    this.thopter.group.position.set(50, 3.2, -14);
    this.thopter.group.rotation.y = 2.7;
    this.thopter.group.scale.setScalar(1.7);
    this.group.add(village(), this.worm.group, this.girl.group, this.priests.group, this.thopter.group);
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const laid = ease(t, DOWN, LOW) * (1 - ease(t, UP, HIGH));
    // She dances until it goes down, stands while it does, goes up to it, and comes away again.
    const dance = 1 - ease(t, DOWN - 0.8, DOWN + 0.8) + ease(t, UP + 1, UP + 3);
    const near = ease(t, LOW, LOW + 3) * (1 - ease(t, UP - 2.5, UP + 0.8));
    const beat = time * 2.6;
    const x = DANCE.x + Math.sin(beat * 0.42) * 7 * dance;
    const z = DANCE.z + Math.sin(beat * 0.84) * 3 * dance;
    const g = this.at.set(x, 0, z).lerp(BEFORE, near);
    const step = Math.abs(Math.sin(beat * 1.5)) * 0.55 * dance;
    const toward = Math.atan2(HEAD.x - g.x, HEAD.z - g.z);
    this.girl.stand(g.x, step, g.z, toward + Math.sin(beat * 0.42 + 0.6) * 1.9 * dance, 0.02, Math.sin(beat * 1.5) * 0.16 * dance);
    // An arm over her head as she dances, and then out to it.
    if (this.girl.arm) this.girl.arm.rotation.set(-2.7 * dance - 1.45 * near + Math.sin(beat * 1.5) * 0.25 * dance, 0, (0.35 + Math.sin(beat * 0.75) * 0.4) * dance);

    // Its head goes where she goes, a little after her.
    const sway = Math.sin(beat * 0.42 - 0.7) * 11 * (1 - laid) * dance;
    this.pose.forEach((p, i) => {
      p.copy(OVER[i]).lerp(LAID[i], laid);
      const free = Math.max(1 - i / 3, 0);
      p.x += sway * free;
      p.y += (Math.sin(time * 0.9 - i * 0.5) * 1.6 * (1 - laid) + Math.sin(time * 0.7 - i * 0.4) * 0.35 * laid) * Math.max(1 - i / 4, 0);
    });
    this.curve.updateArcLengths();
    const long = this.curve.getLength();
    this.worm.spine.forEach((p, i) => this.curve.getPointAt(Math.min((i * STEP) / long, 1), p));
    this.head.copy(this.worm.spine[0]);
    // Looking at her, as far as its neck will turn.
    this.facing.copy(g).setY(2.5).sub(this.head).normalize().multiplyScalar(1.1);
    this.facing.add(this.at.copy(this.head).sub(this.worm.spine[1]).normalize());
    const hunger = 0.72 + 0.2 * Math.sin(time * 1.1);
    this.worm.lay(THREE.MathUtils.lerp(hunger, SHUT, ease(t, DOWN - 4, LOW - 1.5) * (1 - ease(t, UP + 1, HIGH))), this.facing);

    // Sand running off it where it comes up through the ground, and from under its jaw as it settles.
    this.debt += dt * (5 + 26 * (ease(t, DOWN + 2, LOW - 0.4) - ease(t, LOW, LOW + 0.7) + ease(t, UP, UP + 0.6) - ease(t, HIGH - 2, HIGH)));
    while (this.debt >= 1) {
      this.debt -= 1;
      const under = Math.random() < 0.55;
      const [dx, dz] = [(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 14];
      const p = under ? this.at.set(18 + dx, 0.5, -48 + dz) : this.at.set(this.head.x + dx, 0.5, this.head.z + dz + 3);
      this.group.localToWorld(p);
      dust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 8, 2 + Math.random() * 3, (Math.random() - 0.5) * 8, 2 + Math.random() * 1.6, 5 + Math.random() * 5);
    }

    // The priests: on their faces, one after another, once it is lying in front of her.
    for (let i = 0; i < PRIESTS; i++) {
      const row = i % 4;
      const px = 28 + row * 6.2 + (i % 3) * 0.9;
      const pz = 16 + Math.floor(i / 4) * 6 - row * 1.4;
      const late = (i * 0.37) % 1.6;
      const bow = ease(t, LOW - 0.6 + late, LOW + 0.9 + late) * (1 - ease(t, UP + late, UP + 2 + late));
      this.priests.put(i, px, -bow * 1.7, pz, Math.atan2(HEAD.x - px, HEAD.z - pz) + Math.sin(i * 7) * 0.12, ADULT * (0.94 + (i % 3) * 0.05), 0.03 + bow * 0.95);
    }
    this.priests.commit();
  }
}
