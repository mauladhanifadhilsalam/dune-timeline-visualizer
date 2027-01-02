import * as THREE from 'three';
import { GuildTank } from './guild';
import { Kit, batter } from './kit';
import { Person, SEAT } from './person';
import { surface, type Lamps } from './surface';

const FLOOR = 1.6;
/** The chamber's inside, across and up, and how thick its wall is. */
const R = 23;
const TALL = 33;
const WALL = 3;
/** It is open to the viewer over this much of the circle either side of straight ahead. */
const OPEN = (66 * Math.PI) / 180;
const PEOPLE = 9;
/** How long he wears a face. */
const FACE = 7;

/** The wall's outline from its foot to its crown: a tall, narrow vault. */
const vault = (r: number, h: number, n = 16): THREE.Vector2[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = (i / n) * (Math.PI / 2);
    return new THREE.Vector2(r * Math.cos(a) ** 0.8, FLOOR + h * Math.sin(a) ** 1.15);
  });

/**
 * Where Dune Messiah begins: four who want an Emperor dead, in a bare vault on Wallach IX, the Bene
 * Gesserit's own world, with one light among them, the orange gas in the tank of the Guild
 * Navigator Edric, whose being there hides them from the man they are talking about. The Reverend
 * Mother Mohiam sits; the Princess Irulan, his wife, will not; and the Face Dancer Scytale tries on
 * one face after another, and at last hers. Local frame as other pieces; open to +Z.
 */
export class Conspiracy {
  readonly group = new THREE.Group();
  private readonly tank = new GuildTank();
  private readonly glow = new THREE.Color();
  private readonly mohiam: Person;
  private readonly irulan: Person;
  private readonly faces: Person[];

  constructor() {
    const lamps: Lamps = { at: [this.tank.lamp], color: this.glow, reach: 27 };
    const kit = new Kit();
    const slate = '#4c4744';
    const dark = '#322f2d';
    kit.add(new THREE.CylinderGeometry(R + WALL + 3, R + WALL + 4, FLOOR * 0.5, 40), dark, { at: [0, FLOOR * 0.25, 0] });
    kit.add(new THREE.CylinderGeometry(R + WALL, R + WALL + 0.4, FLOOR, 40), slate, { at: [0, FLOOR / 2, 0], shade: [0.6, 0.9] });
    // Rings let into the floor.
    for (const r of [7, 13.5, 20]) kit.add(new THREE.RingGeometry(r, r + 0.7, 40).rotateX(-Math.PI / 2), dark, { at: [0, FLOOR + 0.04, 0] });
    // Up the outside, over, and down the inside; and the cut faces, so it is seen to be thick.
    const line = [...vault(R + WALL, TALL + WALL), ...vault(R, TALL).reverse()];
    kit.add(new THREE.LatheGeometry(line, 40, OPEN, Math.PI * 2 - OPEN * 2), slate, { smooth: true, shade: [1, 0.62] });
    const face = new THREE.Shape(line);
    for (const s of [-1, 1]) kit.add(new THREE.ExtrudeGeometry(face, { depth: 0.5, bevelEnabled: false, steps: 1 }).translate(0, 0, -0.25), '#6a635c', { turn: [0, s * OPEN - Math.PI / 2, 0], shade: [0.8, 1] });
    // Ribs up the inside, meeting at the crown.
    const rib = new THREE.Shape([...vault(R + 0.4, TALL + 0.4), ...vault(R - 1.5, TALL - 1.8).reverse()]);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + ((i - 4) / 4) * (Math.PI - OPEN - 0.14);
      kit.add(new THREE.ExtrudeGeometry(rib, { depth: 1.3, bevelEnabled: false, steps: 1 }).translate(0, 0, -0.65), '#5b5550', { turn: [0, a - Math.PI / 2, 0], shade: [1, 0.7] });
      kit.add(batter(2.6, 3.4, 3, 1.9, 2.6), dark, { at: [Math.sin(a) * (R - 1), FLOOR, Math.cos(a) * (R - 1)], turn: [0, a, 0] });
    }
    // Her chair: a straight back, and nothing to lean an arm on.
    const seat = SEAT * PEOPLE;
    kit.add(batter(4.6, 4.4, seat, 4.4, 4.2), dark, { at: [-4.6, FLOOR, -10], turn: [0, 0.3, 0] });
    kit.add(batter(4.6, 0.9, 13, 3.2, 0.6), dark, { at: [-5.2, FLOOR, -12.1], turn: [0, 0.3, 0] });
    this.group.add(kit.mesh(surface({ grain: 'stone', scale: 2.4, vertexColors: true, roughness: 0.82, lamps })), this.tank.group);

    this.mohiam = new Person({ cloak: '#1d1a1c', seated: true, skin: '#9a7c66' }, PEOPLE, lamps);
    this.mohiam.stand(-4.4, FLOOR, -9.6, 0.3);
    const gown = { cloak: '#7f95ad', hair: '#e0b964', long: true, mantle: '#c9a24e' };
    this.irulan = new Person(gown, PEOPLE * 0.98, lamps);
    // A round, plain man; a tall one; an old one; and then the woman he is looking at.
    this.faces = [
      new Person({ cloak: '#6a4d3a', hair: '#3a2a1e' }, PEOPLE * 0.94, lamps),
      new Person({ cloak: '#5b5f47', hair: '#a8491f' }, PEOPLE * 1.1, lamps),
      new Person({ cloak: '#77706a', hair: '#c9c4ba', skin: '#8f735e' }, PEOPLE * 0.88, lamps),
      new Person(gown, PEOPLE * 0.98, lamps),
    ];
    this.group.add(this.mohiam.group, this.irulan.group, ...this.faces.map((f) => f.group));
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.tank.put(11, FLOOR + 1.6, -4.5, time, -0.75);
    this.glow.set('#ff8c3a').multiplyScalar(4.6 + Math.sin(time * 0.7) * 0.18 + Math.sin(time * 1.9) * 0.1);
    this.mohiam.stand(-4.4, FLOOR, -9.6, 0.3 + Math.sin(time * 0.35) * 0.12, 0.05 + Math.sin(time * 0.22) * 0.03);

    // He turns on his heel, and it is somebody else who has turned.
    const turn = time / FACE;
    const now = Math.floor(turn) % this.faces.length;
    const k = THREE.MathUtils.smootherstep(turn % 1, 0.86, 1);
    this.faces.forEach((f, i) => {
      const next = (now + 1) % this.faces.length;
      f.group.visible = i === (k < 0.5 ? now : next);
      // Drawn thin as he goes round, the one shape running into the other.
      f.stand(-13, FLOOR, 0.5, 1.15 + k * Math.PI * 2 + Math.sin(time * 0.6) * 0.08, 0.03);
      const thin = 1 - 0.55 * Math.sin(k * Math.PI);
      f.group.scale.set(f.tall * thin, f.tall * (1 + 0.1 * Math.sin(k * Math.PI)), f.tall * thin);
    });
    // She stands off from them, and when it is her own face she sees, she turns away.
    const hers = now === 3 ? 1 - k : now === 2 ? k : 0;
    this.irulan.stand(1.8 + hers * 1.4, FLOOR, 3.2 - hers * 1.5, -1.5 + hers * 2.3 + Math.sin(time * 0.4) * 0.1, 0.02 + hers * 0.06);
  }
}
