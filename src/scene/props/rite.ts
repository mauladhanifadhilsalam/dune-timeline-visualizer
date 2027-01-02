import * as THREE from 'three';
import { rng } from '../noise';
import { createBanner } from './banner';
import { Crowd, Trail } from './crowd';
import { Kit, batter, box, glow } from './kit';
import { Person } from './person';
import { surface } from './surface';
import { TOP_STEP, Temple } from './temple';

const PILGRIMS = 190;
const COMING = 22;
/** Undyed cloth and road dust: they have come from every world the Jihad took. */
const ROBES = ['#b9a27c', '#a38c68', '#cbb893', '#8d7655', '#c4ad86', '#7f6a4e', '#9aa09a', '#b98f63'];
/** A gallery high on the face of the left-hand pylon, looking down on the plaza. */
const GALLERY = { x: -57, y: 28, z: -27.6 };
/** Seconds from one bow to the next; and how fast it runs back through them. */
const BOW = 11;
const RUNS = 17;

const ss = THREE.MathUtils.smoothstep;

/**
 * The rite at Alia's temple, at the height of her brother's reign: pilgrims packed into the plaza
 * and still coming, the girl they have made a saint on the top step before the lit door with a
 * priest either side, and at each word of hers a bow that runs back through them all like wind
 * through grass. High on the front of it, in a gallery where nobody thinks to look, stands the man
 * they are bowing to. Local frame as the temple's.
 */
export class TempleRite {
  readonly group = new THREE.Group();
  private readonly temple = new Temple();
  private readonly pilgrims = new Crowd(PILGRIMS, { cloak: '#ffffff', cloaks: ROBES });
  private readonly coming = new Crowd(COMING, { cloak: '#ffffff', cloaks: ROBES });
  private readonly priests = new Crowd(4, { cloak: '#b98a2e' });
  private readonly alia: Person;
  private readonly paul: Person;
  private readonly places: { x: number; z: number; r: number; yaw: number; tall: number; beat: number }[] = [];
  /** In from the city, round to the back of the throng. */
  private readonly road = new Trail([new THREE.Vector2(86, 58), new THREE.Vector2(58, 50), new THREE.Vector2(34, 47), new THREE.Vector2(10, 44)]);
  private readonly at = { x: 0, z: 0, yaw: 0 };

  constructor() {
    const g = GALLERY;
    const kit = new Kit();
    // The gallery: a slab on brackets, a parapet, and a doorway behind it.
    kit.add(box(11, 1.1, 5.4), '#98805f', { at: [g.x, g.y - 0.55, g.z + 2] });
    for (const s of [-1, 1]) kit.add(batter(1.6, 2, 3.4, 1.8, 4.6), '#98805f', { at: [g.x + s * 3.6, g.y - 4.4, g.z + 1.4] });
    kit.add(box(11, 2.1, 0.8), '#c9b28f', { at: [g.x, g.y + 1, g.z + 4.3], shade: [0.7, 1.05] });
    for (const s of [-1, 1]) kit.add(box(0.8, 2.1, 4.6), '#c9b28f', { at: [g.x + s * 5.1, g.y + 1, g.z + 2.2], shade: [0.7, 1.05] });
    for (const s of [-1, 1]) kit.add(box(1.1, 10.4, 1.4), '#c9b28f', { at: [g.x + s * 3.3, g.y + 5.2, g.z + 0.3] });
    kit.add(box(7.7, 1.3, 1.4), '#c9b28f', { at: [g.x, g.y + 11, g.z + 0.3] });
    const door = new THREE.Mesh(box(5.6, 10.3, 0.4), glow('#ff9c50', 0.85));
    door.position.set(g.x, g.y + 5.2, g.z + 0.1);
    this.group.add(this.temple.group, kit.mesh(surface({ grain: 'masonry', scale: 1.1, dust: 0.3, vertexColors: true, roughness: 0.9 })), door);

    // The house's colours between the columns either side of the door, and down the right-hand pylon.
    for (const [x, y, z, w, h] of [[-27, 30, -31.6, 7, 19], [27, 30, -31.6, 7, 19], [57, 44, -25.4, 8, 30]]) {
      const b = createBanner('hanging', w, h, x);
      b.position.set(x, y, z);
      this.group.add(b);
    }

    const lamps = { at: [new THREE.Vector3(-9, TOP_STEP.y + 9, -20), new THREE.Vector3(9, TOP_STEP.y + 9, -20)], color: new THREE.Color('#ffb066').multiplyScalar(1.3), reach: 20 };
    this.alia = new Person({ cloak: '#171310', hair: '#8a5a30', long: true, mantle: '#c79a4e', crown: '#e0b257' }, 7.2, lamps);
    const behind = { at: [new THREE.Vector3(g.x, g.y + 7, g.z + 0.4)], color: new THREE.Color('#ffa65a').multiplyScalar(1.6), reach: 8 };
    this.paul = new Person({ cloak: '#1c1a17' }, 7, behind);
    this.paul.stand(g.x + 0.7, g.y, g.z + 2.7, 0.55, 0.12);
    this.group.add(this.alia.group, this.paul.group, this.priests.group, this.pilgrims.group, this.coming.group);

    const rand = rng(1969);
    let r = 21;
    while (this.places.length < PILGRIMS) {
      const span = 1.32 - r * 0.0035;
      const n = Math.floor((span * 2 * r) / 5.2);
      for (let i = 0; i < n && this.places.length < PILGRIMS; i++) {
        const a = -span + ((i + 0.5) / n) * span * 2 + (rand() - 0.5) * 0.05;
        const far = r + (rand() - 0.5) * 2;
        const x = TOP_STEP.x + Math.sin(a) * far;
        const z = TOP_STEP.z + Math.cos(a) * far;
        if (z < -6) continue; // not up on the steps
        this.places.push({ x, z, r: far, yaw: Math.atan2(TOP_STEP.x - x, TOP_STEP.z - z), tall: 3.6 + rand() * 0.8, beat: rand() * 10 });
      }
      r += 5.7;
    }
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.temple.update(time);
    const word = time % BOW;
    // She draws herself up, and speaks.
    const up = ss(word, 0, 1.2) * (1 - ss(word, 2.6, 4.4));
    this.alia.stand(0, TOP_STEP.y + up * 0.5, TOP_STEP.z, Math.sin(time * 0.3) * 0.45, 0.03 - up * 0.1);
    for (let i = 0; i < 4; i++) {
      const s = i % 2 ? 1 : -1;
      this.priests.put(i, s * (7.5 + Math.floor(i / 2) * 15.5), i < 2 ? TOP_STEP.y : TOP_STEP.y, TOP_STEP.z - 1, s * -0.35, 5.2, up * 0.35);
    }
    this.priests.commit();
    this.places.forEach((p, i) => {
      // Down as it reaches them, held a while, and up again.
      const s = word - 0.9 - (p.r - 21) / RUNS - (p.beat % 1) * 0.35;
      const down = ss(s, 0, 0.9) * (1 - ss(s, 3.4, 5));
      const sway = Math.sin(time * 1.1 + p.beat) * (1 - down);
      this.pilgrims.put(i, p.x, -down * 0.3 * p.tall, p.z, p.yaw + sway * 0.1, p.tall, down * 0.95, sway * 0.03);
    });
    this.pilgrims.commit();
    for (let i = 0; i < COMING; i++) {
      const k = (time * 0.028 + i / COMING) % 1;
      this.road.at(k * this.road.length, this.at);
      const beat = time * 5 + i * 1.7;
      const tall = 3.9 * ss(k, 0, 0.04) * (1 - ss(k, 0.95, 1));
      this.coming.put(i, this.at.x + Math.sin(i * 5.1) * 2, Math.abs(Math.sin(beat)) * 0.1, this.at.z + Math.cos(i * 3.7) * 2.6, this.at.yaw, Math.max(tall, 0.001), 0.06, Math.sin(beat) * 0.03);
    }
    this.coming.commit();
  }
}
