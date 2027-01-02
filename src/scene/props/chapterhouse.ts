import * as THREE from 'three';
import { rng } from '../noise';
import { SISTER } from './gammu';
import { Grove } from './grove';
import { Kit, batter, box, glow, lights } from './kit';
import type { Particles } from './particles';
import { Person } from './person';
import { Serpent } from './serpent';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;

/** How long the sand takes to come in over the orchard while one watches. */
const ADVANCE = 24;
/** Seconds from the camera's arrival until most of it has. */
export const CHAPTERHOUSE_SEEN = 20;

/** Where the sand comes from, and how far it lies when one arrives and at the last. */
export const SAND = { x: 40, z: 38 };
const FROM = 44;
const TO = 100;

/** The orchard: rows across the view, their own distance apart. */
const ROWS = 6;
const EACH = 11;
const GAP = 13.5;
const WORMS = 3;

/**
 * Chapterhouse going to desert, in the novel named for it: the Bene Gesserit kill the green of
 * their own world to have worms, and spice, again. Rows of fruit trees in front of Central; and the
 * sand comes in among them, the leaves turn and go, the trees stand dead in it, and where the grass
 * was something small breaks the surface and goes under. The Mother Superior and the girl from
 * Rakis, grown, stand and watch it come, since it was they who ordered it. Local frame as other pieces.
 */
export class NewDesert {
  readonly group = new THREE.Group();
  /** How far the sand has come, in the scene's own frame: from `SAND`. */
  reach = FROM;
  private readonly turn = new Turn(ADVANCE, true);
  private readonly groves = [new Grove('broad', 0, (ROWS * EACH) / 2), new Grove('broad', 1, (ROWS * EACH) / 2)];
  private readonly trees: { x: number; z: number; yaw: number; size: number; from: number }[] = [];
  private readonly worms = Array.from({ length: WORMS }, () => new Serpent(17, 3.1));
  private readonly odrade = new Person(SISTER, 7);
  private readonly sheeana = new Person({ cloak: '#17151b', hair: '#4a3222', long: true, skin: '#7d5a40' }, 6.9);
  private readonly sisters = [new Person(SISTER, 6.8), new Person(SISTER, 7.1), new Person(SISTER, 6.6)];
  private readonly v = new THREE.Vector3();
  private debt = 0;

  constructor() {
    const rand = rng(41);
    for (let r = 0; r < ROWS; r++) {
      for (let i = 0; i < EACH; i++) {
        const x = (i - (EACH - 1) / 2) * GAP - 4 + (rand() - 0.5) * 2;
        const z = -r * GAP + 12 + (rand() - 0.5) * 2;
        this.trees.push({ x, z, yaw: rand() * 6, size: 0.42 + rand() * 0.1, from: Math.hypot(x - SAND.x, z - SAND.z) + (rand() - 0.5) * 7 });
      }
    }
    // Central: pale stone, long and low, a tower or two, nothing on it that is not needed.
    const kit = new Kit();
    const windows: THREE.Vector3[] = [];
    const pale = '#b9b5a9';
    const cap = '#8f8c85';
    for (const [x, z, w, d, h] of [[-62, -112, 60, 26, 19], [-12, -122, 54, 30, 26], [44, -114, 62, 24, 17], [-34, -136, 16, 16, 46], [22, -138, 13, 13, 36], [92, -128, 38, 26, 23], [-108, -126, 34, 24, 24]] as const) {
      kit.add(batter(w, d, h, w * 0.95, d * 0.95), pale, { at: [x, -1, z], shade: [0.7, 1.08] });
      kit.add(box(w * 0.99, 1.2, d * 0.99), cap, { at: [x, h - 0.6, z] });
      const n = Math.floor(w / 5);
      for (let i = 0; i < n; i++) {
        for (let y = 4.5; y < h - 3; y += 6) {
          const at = x - w * 0.45 + ((i + 0.5) / n) * w * 0.9;
          kit.add(box(1.5, 3.2, 0.5), '#5a5a5c', { at: [at, y, z + d * 0.487] });
          if (rand() < 0.3) windows.push(new THREE.Vector3(at, y, z + d * 0.487 + 0.3));
        }
      }
    }
    // The terrace they watch from, a step above the grass.
    kit.add(batter(26, 11, 2.6, 25, 10), pale, { at: [-50, -0.6, 32], shade: [0.75, 1.05] });
    kit.add(batter(30, 14, 1.3, 29, 13), cap, { at: [-50, -0.6, 32] });
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 2.4, vertexColors: true, roughness: 0.92 })), lights(windows, new THREE.BoxGeometry(1.2, 2.6, 0.3), glow('#ffd9a0', 1.2)));
    this.group.add(...this.groves.map((g) => g.group), ...this.worms.map((w) => w.group), this.odrade.group, this.sheeana.group, ...this.sisters.map((s) => s.group));
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    this.reach = FROM + (TO - FROM) * ease(t, 1, ADVANCE);
    this.trees.forEach((tree, i) => {
      // They begin to turn before the sand is at their feet, and are bare soon after it is past them.
      const dry = ease(this.reach, tree.from - 14, tree.from + 13);
      const deep = ease(this.reach, tree.from, tree.from + 40);
      this.groves[i % 2].put(i >> 1, tree.x, -0.3 - deep * 1.6, tree.z, tree.yaw, tree.size, dry, deep * 0.1);
    });
    for (const g of this.groves) g.commit();

    // Young worms: round and round in what sand there is for them, up and under and up.
    this.worms.forEach((w, k) => {
      const wide = [16, 24, 21][k];
      const [cx, cz] = [[38, 34], [26, 26], [6, 20]][k];
      // The last of them only once there is room.
      const room = k < 2 ? 1 : ease(this.reach, 66, 82);
      const speed = [0.34, -0.25, 0.3][k];
      w.group.visible = room > 0.02;
      if (!w.group.visible) return;
      w.spine.forEach((p, i) => {
        const a = time * speed + k * 2.1 - Math.sign(speed) * i * (2.1 / wide);
        const dive = Math.sin(a * 2 + k);
        p.set(cx + Math.cos(a) * wide, -2.4 + dive * 4.6 * room - (1 - room) * 4, cz + Math.sin(a) * wide * 0.5);
      });
      w.lay(0.12);
      if (Math.random() < dt * 14) {
        const p = w.spine[Math.floor(Math.random() * 9)];
        if (Math.abs(p.y) < 2) {
          this.group.localToWorld(this.v.copy(p).setY(0.6));
          dust.emit(this.v.x, this.v.y, this.v.z, (Math.random() - 0.5) * 5, 1.5 + Math.random() * 2, (Math.random() - 0.5) * 5, 1.4, 2.4 + Math.random() * 2);
        }
      }
    });

    // Sand smoking along its edge as it comes.
    const moving = arrived && t < ADVANCE ? 1 : 0.15;
    this.debt += dt * 34 * moving;
    while (this.debt >= 1) {
      this.debt -= 1;
      const a = Math.PI * (0.95 + Math.random() * 0.75);
      const r = this.reach * (0.8 + Math.random() * 0.14);
      this.group.localToWorld(this.v.set(SAND.x + Math.cos(a) * r, 0.5, SAND.z + Math.sin(a) * r));
      dust.emit(this.v.x, this.v.y, this.v.z, -3 - Math.random() * 4, 1 + Math.random() * 1.6, -2 - Math.random() * 3, 2, 4 + Math.random() * 4);
    }

    const look = Math.atan2(20 + 47, 14 - 32);
    this.odrade.stand(-47, 2, 32.5, look + Math.sin(time * 0.3) * 0.12, 0.03);
    this.sheeana.stand(-41.6, 2, 33.6, look + 0.1 + Math.sin(time * 0.23 + 1) * 0.15, 0.02);
    this.sisters.forEach((s, i) => s.stand(-54 - i * 4.2, 2, 31 + (i % 2) * 3, look - 0.1 + Math.sin(time * 0.27 + i * 2) * 0.18, 0.04));
  }
}
