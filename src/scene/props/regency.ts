import * as THREE from 'three';
import { rng } from '../noise';
import { createBanner } from './banner';
import { Crowd, Trail } from './crowd';
import { SKIN, figureGeometry } from './figure';
import { Kit, batter, box, dome, glow } from './kit';
import { Person } from './person';
import { surface, type Lamps } from './surface';

const v2 = (x: number, z: number) => new THREE.Vector2(x, z);
const ss = THREE.MathUtils.smoothstep;

/** All of it stands on a terrace of the Keep, this far over the sand. */
export const GATE_RAISE = 9;
const PEOPLE = 7.2;
/** The wall the gate is in: its face, its height, and where the ground before it is. */
const WALL = { z: -22, tall: 32 };
/** Broad steps up to the gate, and what each adds. */
const STEPS = 5;
const RISE = 0.9;
const TOP = STEPS * RISE;
/** The balcony over the gate, where the two of them stand. */
const BALCONY = { y: 25, z: WALL.z + 5 };

/** How long the priests take over each of them, and how far apart they are kept. */
const BEAT = 5;
const GAP = 4;
/** The line they stand in: folded back and forth between ropes, and longer than anyone can see the end of. */
const LINE = new Trail([v2(-1, 2), v2(-1, 8), v2(-30, 10), v2(-32, 16.5), v2(33, 17.5), v2(35, 24.5), v2(-30, 26), v2(-32, 33), v2(62, 35)]);
const WAITING = Math.floor(LINE.length / GAP);
/** What becomes of each: in at the gate, or away the way so many have gone. */
const IN = new Trail([v2(-1, 2), v2(0, -6), v2(0, -26)]);
const AWAY = new Trail([v2(-1, 2), v2(12, 3), v2(38, 5), v2(76, 12)]);
const WALK = 4.6;
/** How many beats somebody walking off is still to be seen for. */
const LEAVING = Math.ceil(AWAY.length / (WALK * BEAT)) + 1;

const CLOAKS = ['#6b5640', '#8f7a5c', '#3a2c22', '#a28a62', '#5c4a3a', '#7d6248', '#b39b74', '#4a4438', '#94704a'];

/** One of three goes in. Which, nobody in the line could say. */
const admitted = (id: number) => ((id * 7919) % 13) % 3 === 0;

/**
 * Alia's regency, at the gate of the Keep: her brother's fortress, and before it the people of the
 * empire standing in line for a word from it. At the head of the line two priests of the religion he
 * would not have had take each in turn, and send most of them away again. Alia, who rules in his
 * children's name, looks down on it from over the gate with Duncan Idaho, her husband, behind her.
 * Local frame as other pieces: the wall to the back (-Z), the line toward the path (+Z).
 */
export class KeepGate {
  readonly group = new THREE.Group();
  /** All of it, in the terrace's own frame. */
  private readonly court = new THREE.Group();
  private readonly line = new Crowd(WAITING + LEAVING + 1, { cloak: '#ffffff', cloaks: CLOAKS });
  private readonly priests = new Crowd(6, { cloak: '#c08f2c' });
  private readonly alia: Person;
  private readonly duncan: Person;
  private readonly at = { x: 0, z: 0, yaw: 0 };

  constructor() {
    this.court.position.y = GATE_RAISE;
    this.group.add(this.court);
    const kit = new Kit();
    const [stone, dark, pale] = ['#a3815e', '#7d6149', '#c2a079'];
    const { z, tall } = WALL;
    // The terrace: a wall like a cliff along the front of it, and a ramp up at the right-hand end.
    const up = GATE_RAISE;
    kit.add(batter(136, 76, up + 8, 132, 71), dark, { at: [0, -up - 8, 4], shade: [0.5, 1.05] });
    kit.add(box(133, 1, 72), pale, { at: [0, -0.5, 4] });
    for (let x = -60; x <= 60; x += 15) kit.add(batter(5, 7, up + 6, 3.4, 2.4), stone, { at: [x, -up - 7, 39], shade: [0.45, 1] });
    for (let x = -64; x <= 46; x += 5.5) kit.add(batter(2.4, 1.6, 1.9, 2, 1.4), stone, { at: [x, 0, 39] });
    // The wall, in two leaning courses with a cornice between, cut through by the gate.
    for (const s of [-1, 1]) {
      kit.add(batter(50, 15, tall * 0.62, 49, 11), stone, { at: [s * 33, -2, z - 6], shade: [0.5, 1] });
      kit.add(batter(49, 11, tall * 0.42, 48, 9), stone, { at: [s * 33, tall * 0.6 - 2, z - 6], shade: [0.75, 1.06] });
      kit.add(box(50, 1.3, 12.4), dark, { at: [s * 33, tall * 0.6 - 2, z - 6] });
      // Towers either side of the gate, and at the ends of what can be seen of it.
      kit.add(batter(15, 17, tall + 9, 11.5, 13), pale, { at: [s * 16.5, -2, z - 3], shade: [0.5, 1.05] });
      kit.add(box(13.4, 1.6, 14.8), dark, { at: [s * 16.5, tall + 7, z - 3] });
      kit.add(dome(5.2, 20, 8), pale, { at: [s * 16.5, tall + 7.6, z - 3], smooth: true, shade: [0.7, 1.12] });
      kit.add(batter(17, 19, tall + 1, 13, 15), stone, { at: [s * 58, -2, z - 5], shade: [0.5, 1.04] });
      kit.add(box(15, 1.6, 17), dark, { at: [s * 58, tall - 0.6, z - 5] });
      // Buttresses, and a parapet along the top.
      for (const x of [28, 37, 46]) kit.add(batter(3.6, 5, tall - 5, 2.8, 1.4), dark, { at: [s * x, -2, z + 1.2], shade: [0.5, 1.05] });
      for (let x = 26; x < 51; x += 3.4) kit.add(batter(2, 2, 2.4, 1.7, 1.7), pale, { at: [s * x, tall - 0.8, z - 1.4] });
      // The jambs, deep enough to stand a guard in.
      kit.add(batter(3.4, 9, 20, 2.8, 7), dark, { at: [s * 8.4, TOP - 1, z + 1], shade: [0.55, 1.1] });
    }
    kit.add(box(19, 14, 9), stone, { at: [0, TOP + 26.4, z - 4.5], shade: [0.7, 1.05] });
    kit.add(box(21, 3, 9.6), dark, { at: [0, TOP + 18, z + 0.4], shade: [0.7, 1.1] });
    // The steps; and the balcony, on brackets, with a rail.
    for (let i = 0; i < STEPS; i++) kit.add(box(46 - i * 4, RISE, 19 - i * 2.4), i % 2 ? pale : stone, { at: [0, (i + 0.5) * RISE, z + 11 - i * 1.2], shade: [0.7, 1.05] });
    kit.add(box(26, 1.2, 8), dark, { at: [0, BALCONY.y - 0.6, BALCONY.z] });
    for (const x of [-10, -4, 4, 10]) kit.add(batter(1.5, 1.8, 3.6, 1.7, 5.6), dark, { at: [x, BALCONY.y - 4.7, BALCONY.z - 1.2] });
    for (let x = -12; x <= 12; x += 2) kit.add(batter(0.7, 0.7, 2, 0.6, 0.6), pale, { at: [x, BALCONY.y, BALCONY.z + 3.5] });
    kit.add(box(26, 0.6, 1.1), pale, { at: [0, BALCONY.y + 2.3, BALCONY.z + 3.5] });
    for (const s of [-1, 1]) kit.add(box(1, 0.6, 7.6), pale, { at: [s * 12.6, BALCONY.y + 2.3, BALCONY.z] });
    // Where the priests sit: a table each, heaped with what people have written down for them.
    const rand = rng(10205);
    for (const s of [-1, 1]) {
      kit.add(batter(7, 3, 2.6, 6.8, 2.8), '#5b3f2a', { at: [s * 8.5, 0, 0.6], shade: [0.6, 1.1] });
      for (let i = 0; i < 7; i++) kit.add(box(0.9 + rand() * 0.7, 0.35 + rand() * 1.3, 1 + rand() * 0.6), '#d8c9a4', { at: [s * 8.5 + (i - 3) * 0.95, 2.9, 0.6 + (rand() - 0.5)], turn: [0, rand(), 0] });
    }
    // Posts for the ropes the line is kept in.
    for (const [x0, x1, pz] of [[-27, 28, 13.6], [-26, 30, 21.6], [-27, 32, 29.8]]) {
      for (let x = x0; x <= x1; x += 9.2) kit.add(new THREE.CylinderGeometry(0.2, 0.26, 3, 6), dark, { at: [x, 1.5, pz] });
      kit.add(box(x1 - x0, 0.22, 0.22), '#8a2f22', { at: [(x0 + x1) / 2, 2.6, pz] });
    }

    const lamps: Lamps = {
      at: [new THREE.Vector3(0, TOP + 12, z + 3), new THREE.Vector3(0, BALCONY.y + 9, z + 1)],
      color: [new THREE.Color('#ffae62').multiplyScalar(1.5), new THREE.Color('#ffb974').multiplyScalar(1.9)],
      reach: 17,
    };
    this.court.add(kit.mesh(surface({ grain: 'masonry', scale: 1.7, dust: 0.3, vertexColors: true, roughness: 0.92, lamps })));
    // The way in, lit, and the room behind the balcony.
    const lit = new THREE.Mesh(box(13.6, 17.6, 0.6), glow('#ffa75c', 0.8));
    lit.position.set(0, TOP + 8.4, z - 5);
    const room = new THREE.Mesh(box(11, 10.4, 0.5), glow('#ffb56c', 0.95));
    room.position.set(0, BALCONY.y + 5.2, z + 0.2);
    this.court.add(lit, room, this.guards());
    for (const s of [-1, 1]) {
      const b = createBanner('hanging', 7, 22, s * 4);
      b.position.set(s * 16.5, tall + 3, z + 5.6);
      this.court.add(b);
    }

    const above: Lamps = { at: [new THREE.Vector3(0, BALCONY.y + 8, z + 1.6)], color: new THREE.Color('#ffb974').multiplyScalar(1.6), reach: 10 };
    this.alia = new Person({ cloak: '#171310', hair: '#8a5a30', long: true, mantle: '#c79a4e', reaches: true }, PEOPLE * 1.16, above);
    this.duncan = new Person({ cloak: '#39463d', hair: '#15110f' }, PEOPLE * 1.22, above);
    this.court.add(this.line.group, this.priests.group, this.alia.group, this.duncan.group);
  }

  /** Her Amazons, as the books call them, on the steps; they do not move. */
  private guards(): THREE.Mesh {
    const kit = new Kit();
    const { robe, head, hood } = figureGeometry();
    for (const [x, y, z] of [[-15, 1, -5], [15, 1, -5], [-7.4, 4, -13], [7.4, 4, -13]] as const) {
      const pose = { at: [x, y * RISE, z] as [number, number, number], scale: PEOPLE * 1.08, smooth: true };
      kit.add(robe, '#3b3128', { ...pose, shade: [0.6, 1] }).add(head, SKIN, pose).add(hood, '#3b3128', pose);
      kit.add(new THREE.CylinderGeometry(0.12, 0.12, 11, 6), '#2c2119', { at: [x - 1.7, y * RISE + 5.5, z + 0.4] });
      kit.add(new THREE.ConeGeometry(0.32, 1.7, 4), '#c9ccc4', { at: [x - 1.7, y * RISE + 11.8, z + 0.4] });
    }
    return kit.mesh(surface({ vertexColors: true, roughness: 0.9 }));
  }

  update(time: number): void {
    if (!this.group.visible) return;
    const beat = Math.floor(time / BEAT);
    const t = time - beat * BEAT;
    const { at } = this;
    const total = this.line.count;
    for (let k = -LEAVING; k <= WAITING; k++) {
      const id = beat + k;
      const i = ((id % total) + total) % total;
      const tall = PEOPLE * (0.92 + (((id * 37) % 11) / 11) * 0.16);
      if (k >= 0) {
        // In the line: each shuffles up as the one before does, a moment later, and there is always one more at the end.
        const up = ss(t, 0.4 + k * 0.045, 1.7 + k * 0.045);
        const d = (k + 1 - up) * GAP;
        LINE.at(Math.min(d, LINE.length), at);
        const step = Math.sin(Math.PI * up) * Math.abs(Math.sin(t * 7 + k)) * 0.16;
        const come = k === WAITING ? up : 1;
        // The line runs outward from the tables, and they face along it the other way.
        const idle = Math.sin(time * 0.7 + id * 1.9);
        this.line.put(i, at.x, step, at.z, at.yaw + Math.PI + idle * 0.22, Math.max(tall * come, 0.001), 0.03, idle * 0.02);
        continue;
      }
      // Heard; and then in, or away with their heads down.
      const since = (-k - 1) * BEAT + t;
      const go = Math.max(since - 0.9, 0) * WALK;
      const way = admitted(id) ? IN : AWAY;
      const gone = go / way.length;
      way.at(Math.min(go, way.length), at);
      const up = admitted(id) ? TOP * THREE.MathUtils.clamp((-at.z - 1.5) / 11, 0, 1) : 0;
      const shown = gone >= 1 ? 0 : 1 - ss(gone, 0.93, 1);
      this.line.put(i, at.x, up + (go > 0 ? Math.abs(Math.sin(go * 1.2)) * 0.14 : 0), at.z, go > 0 ? at.yaw : Math.PI, tall * shown, admitted(id) ? 0.05 : go > 0 ? 0.2 : 0.1);
    }
    this.line.commit();

    // The two at the tables look up at each who comes; one points the way they are to go.
    const next = admitted(beat - 1);
    for (let i = 0; i < 6; i++) {
      const s = i % 2 ? 1 : -1;
      if (i < 2) this.priests.put(i, s * 8.5, -0.9, -2, s * -0.5, PEOPLE, 0.12 + Math.sin(time * 1.3 + i * 2) * 0.06 - ss(t, 0.4, 1.4) * 0.1);
      else {
        // The others stand about on the steps, with something else to do.
        const x = s * (11 + i * 1.7);
        this.priests.put(i, x, 2 * RISE, -9 - (i % 3), Math.sin(time * 0.17 + i * 2) * 1.2 - s * 0.6, PEOPLE * 1.02, 0.03, Math.sin(time * 0.5 + i) * 0.02);
      }
    }
    this.priests.commit();

    // Alia goes from one end of the rail to the other, stops, and looks down; he watches her more than them.
    const pace = Math.sin(time * 0.16);
    const x = pace * 6.5;
    const slow = Math.abs(Math.cos(time * 0.16));
    this.alia.stand(x, BALCONY.y, BALCONY.z + 1.6, Math.cos(time * 0.16) * 1.1, 0.1 - slow * 0.05);
    if (this.alia.arm) this.alia.arm.rotation.set(-0.9 * (1 - slow) - (next ? 0 : 0.25), 0, 0.1);
    this.duncan.stand(x * 0.3 + 4.6, BALCONY.y, BALCONY.z - 1.4, Math.atan2(x - (x * 0.3 + 4.6), 7) * 0.8, 0.02);
  }
}
