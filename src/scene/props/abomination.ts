import * as THREE from 'three';
import { haloTexture } from '../halo';
import { Kit, batter, box } from './kit';
import { Person, dressed, type Look } from './person';
import { surface, type Lamps } from './surface';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** The room stands this far over the sand, on the rock of the Keep. */
export const DARK_RAISE = 5;
const FLOOR = 1.4;
const W = 56;
const D = 32;
const H = 34;
const BACK = -D / 2;
/** The face of the back wall, which her shadow falls on. */
const FACE = BACK + 3.1;
const HERS = 9.2;

const TURN = 38;
/** The voices come round her; she cannot shut them out; one of them is louder; */
const VOICES = 2.5;
const PRESS = 6;
const HE = 9;
/** he is there; and she stands up straight, and lifts her hand as he lifts his. */
const THERE = 15;
const AGREED = 17;
const GOES = 32;
/** Seconds from the camera's arrival until he has her. */
export const ABOMINATION_SEEN = AGREED + 4;

/** The one lamp, on the floor before her, so that what she throws on the wall is bigger than she is. */
const LAMP = new THREE.Vector3(8, FLOOR + 3.4, 10);

/** Half the width of a shadow at heights from its foot (0) to its crown (1). Hers: a robe, shoulders, a neck, a head. */
const SHE = [0.2, 0.185, 0.17, 0.155, 0.143, 0.135, 0.13, 0.13, 0.135, 0.145, 0.158, 0.168, 0.165, 0.13, 0.07, 0.066, 0.086, 0.092, 0.08, 0.035];
/** His: small feet that do not touch the ground, and over them fat past carrying, shoulders sunk in it, jowls, and a small round head. */
const HIM = [0.07, 0.1, 0.15, 0.24, 0.35, 0.43, 0.475, 0.49, 0.48, 0.455, 0.42, 0.38, 0.34, 0.27, 0.19, 0.155, 0.15, 0.145, 0.115, 0.045];

/** A shadow on a wall: a silhouette that can be anything between one shape and another, soft at its edges. */
export class Shadow {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly rows = 48;
  private readonly pos: Float32Array;

  constructor() {
    const n = this.rows + 1;
    this.pos = new Float32Array(n * 4 * 3);
    const col = new Float32Array(n * 4 * 4);
    const idx: number[] = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < 4; c++) col[(r * 4 + c) * 4 + 3] = c === 1 || c === 2 ? 1 : 0;
      if (r) for (let c = 0; c < 3; c++) {
        const a = (r - 1) * 4 + c;
        idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 4));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0b0709', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** From `foot` up to `tall` over it, its middle at `x`, leaning by `lean` at the top; `k` of the way from her shape to his. */
  shape(x: number, foot: number, tall: number, lean: number, k: number, stir: number, soft: number): void {
    const at = (line: number[], u: number) => {
      const f = u * (line.length - 1);
      const i = Math.min(Math.floor(f), line.length - 2);
      return line[i] + (line[i + 1] - line[i]) * (f - i);
    };
    for (let r = 0; r <= this.rows; r++) {
      const u = r / this.rows;
      const half = lerp(at(SHE, u), at(HIM, u), k) * tall;
      const mid = x + lean * u * u * tall + Math.sin(u * 5 + stir) * 0.012 * tall * k;
      const y = foot + u * tall;
      // No softer than it is wide, or its two edges would cross where it comes to a point.
      const s = Math.min(soft, half);
      [mid - half - s, mid - half + s, mid + half - s, mid + half + s].forEach((px, c) => this.pos.set([px, y, 0], (r * 4 + c) * 3));
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
  }
}

/** Those before her, as she hears them: grey, and see-through, and each of them somebody she was. */
class Ancestors {
  readonly mesh: THREE.InstancedMesh;
  private readonly o = new THREE.Object3D();
  private readonly c = new THREE.Color();

  constructor(private readonly n: number) {
    const geo = dressed({ cloak: '#ffffff' });
    this.mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, this.c.setScalar(0));
  }

  /** Round her, `near` of the way in from the walls, `there` bright, driven back from the middle by `parted`. */
  gather(time: number, x: number, z: number, near: number, there: number, parted: number): void {
    this.mesh.visible = there > 0.01;
    if (!this.mesh.visible) return;
    const { o, c, n } = this;
    for (let i = 0; i < n; i++) {
      // Two ranks of them, behind her and to either side.
      const a = lerp(-1.75, 1.75, (i + 0.5) / n) + Math.PI;
      const r = lerp(24, i % 2 ? 7.6 : 11.5, near) + parted * 9 + Math.sin(time * 0.7 + i * 2.1) * 0.7;
      const px = x + Math.sin(a) * r * 1.25;
      const pz = Math.max(z + Math.cos(a) * r, FACE + 1);
      o.position.set(px, FLOOR + 0.4 + Math.sin(time * 0.9 + i) * 0.3, pz);
      // They bend to her ear.
      o.rotation.set(0.12 + near * 0.16 + Math.sin(time * 1.7 + i * 1.3) * 0.07, Math.atan2(x - px, z - pz), 0, 'YXZ');
      o.scale.setScalar(HERS * (0.94 + ((i * 5) % 7) * 0.03));
      o.updateMatrix();
      this.mesh.setMatrixAt(i, o.matrix);
      const speaks = Math.max(Math.sin(time * 1.1 + i * 2.4), 0) ** 3;
      this.mesh.setColorAt(i, c.set('#5b7f96').multiplyScalar(there * (0.1 + 0.3 * speaks)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    this.mesh.instanceColor!.needsUpdate = true;
  }
}

/** The Baron as she knew him, when she was four: too fat to stand but for the suspensors that carry him. */
function baron(): THREE.BufferGeometry {
  const kit = new Kit();
  const [robe, sash, flesh] = ['#38190f', '#6d4a1c', '#a37a68'];
  const outline = [[0, 0.06], [0.13, 0.07], [0.26, 0.16], [0.38, 0.28], [0.435, 0.4], [0.42, 0.52], [0.36, 0.63], [0.29, 0.71], [0.17, 0.77], [0, 0.79]].map(([r, y]) => new THREE.Vector2(r, y));
  kit.add(new THREE.LatheGeometry(outline, 26), robe, { smooth: true, shade: [0.4, 1.1], scale: [1, 1, 0.86] });
  kit.add(new THREE.TorusGeometry(0.39, 0.024, 6, 32), sash, { at: [0, 0.5, 0], turn: [Math.PI / 2, 0, 0], scale: [1, 0.87, 1], smooth: true });
  for (const s of [-1, 1]) kit.add(new THREE.CapsuleGeometry(0.045, 0.07, 4, 8), '#1d1512', { at: [s * 0.09, 0.06, 0.05], turn: [0.35, 0, 0], smooth: true });
  // Jowls on jowls, and the little face in the middle of them.
  kit.add(new THREE.SphereGeometry(0.16, 20, 12), flesh, { at: [0, 0.79, 0.03], scale: [1.12, 0.62, 1], smooth: true, shade: [0.7, 1] });
  kit.add(new THREE.SphereGeometry(0.118, 20, 14), flesh, { at: [0, 0.885, 0.03], scale: [1, 1.06, 1], smooth: true, shade: [0.8, 1.1] });
  for (const s of [-1, 1]) {
    kit.add(new THREE.SphereGeometry(0.062, 12, 8), flesh, { at: [s * 0.072, 0.845, 0.085], smooth: true });
    kit.add(new THREE.SphereGeometry(0.017, 8, 6), '#160c0a', { at: [s * 0.04, 0.905, 0.136], smooth: true });
    kit.add(box(0.05, 0.012, 0.02), '#6d4436', { at: [s * 0.042, 0.93, 0.138], turn: [0, 0, s * -0.2] });
  }
  kit.add(new THREE.SphereGeometry(0.02, 8, 6), flesh, { at: [0, 0.885, 0.152], smooth: true });
  kit.add(box(0.07, 0.012, 0.03), '#6f2c26', { at: [0, 0.846, 0.138] });
  kit.add(new THREE.SphereGeometry(0.12, 18, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), '#4a2418', { at: [0, 0.895, 0.016], smooth: true });
  return kit.build();
}

/** One of his arms, from the shoulder: fat to the wrist, and rings on the hand. */
function arm(): THREE.BufferGeometry {
  const kit = new Kit();
  const line = [[0, 0.02], [0.1, 0], [0.115, -0.1], [0.095, -0.22], [0.105, -0.32], [0, -0.33]].map(([r, y]) => new THREE.Vector2(r, y));
  kit.add(new THREE.LatheGeometry(line.reverse(), 14), '#38190f', { smooth: true, shade: [0.7, 1.05] });
  kit.add(new THREE.SphereGeometry(0.056, 12, 8), '#a37a68', { at: [0, -0.37, 0], scale: [1, 1.1, 0.75], smooth: true });
  for (let i = 0; i < 4; i++) kit.add(new THREE.CapsuleGeometry(0.0135, 0.055, 3, 6), '#a37a68', { at: [(i - 1.5) * 0.026, -0.445, 0], smooth: true });
  kit.add(new THREE.TorusGeometry(0.016, 0.006, 5, 10), '#e0a83c', { at: [0.013, -0.425, 0], turn: [Math.PI / 2, 0, 0] });
  return kit.build();
}

const ALIA: Look = { cloak: '#1a1513', hair: '#8a5a30', long: true, mantle: '#a3803e', reaches: true, skin: '#b08a70' };

/**
 * Abomination, in Children of Dune: Alia by herself at night in a room of the Keep, with one lamp.
 * All those whose memories she was born with come round her to be heard, and she cannot shut them
 * out; and then her shadow on the wall is not the shape she is. It is her grandfather's, the Baron
 * Harkonnen, whom she killed when she was four, and he comes out of the wall behind her, and the
 * others go, and it is quiet. When he lifts his hand, she lifts hers. Local frame as other pieces.
 */
export class Abomination {
  readonly group = new THREE.Group();
  private readonly room = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly light = new THREE.Color();
  private readonly alia: Person;
  private readonly shadow = new Shadow();
  private readonly voices = new Ancestors(15);
  private readonly baron = new THREE.Group();
  private readonly arms: THREE.Group[] = [];
  private readonly his: THREE.Vector3[] = [new THREE.Vector3()];
  private readonly flame: THREE.Sprite;

  constructor() {
    this.room.position.y = DARK_RAISE;
    this.group.add(this.room);
    const lamps: Lamps = { at: [LAMP], color: this.light, reach: 30 };
    const kit = new Kit();
    const [stone, dark, pale] = ['#8d7768', '#463a35', '#8a7464'];
    kit.add(batter(W + 16, D + 14, DARK_RAISE + 7, W + 5, D + 5), '#7c654f', { at: [0, -DARK_RAISE - 7, 0], shade: [0.5, 1] });
    kit.add(box(W + 4, FLOOR, D + 4), dark, { at: [0, FLOOR / 2, 0] });
    for (let i = 0; i < 9; i++) for (let k = 0; k < 5; k++) kit.add(box(W / 9 - 0.3, 0.12, D / 5 - 0.3), (i + k) % 2 ? '#4c4340' : '#453c3a', { at: [-W / 2 + (i + 0.5) * (W / 9), FLOOR + 0.05, BACK + (k + 0.5) * (D / 5)] });
    // A back wall left bare, for what falls on it; heavy piers at its ends, and a side wall broken down toward the viewer.
    kit.add(box(W, H, 3), stone, { at: [0, FLOOR + H / 2, BACK + 1.5], shade: [1, 0.7] });
    for (const s of [-1, 1]) {
      kit.add(batter(8, 9, H, 6, 6), pale, { at: [s * (W / 2 - 3), FLOOR, BACK + 4], shade: [1, 0.6] });
      kit.add(batter(9.4, 10.4, 2.4, 8.8, 9.6), dark, { at: [s * (W / 2 - 3), FLOOR, BACK + 4] });
    }
    for (const [d, h, z] of [[14, H, 0], [8, 27, 14], [6, 14, 22], [5, 5, 28]]) kit.add(box(3, h, d), stone, { at: [-W / 2 + 0.5, FLOOR + h / 2, BACK + z + d / 2], shade: [1, 0.7] });
    kit.add(box(W + 2, 3, 8), dark, { at: [0, FLOOR + H, BACK + 4] });
    // Her couch, and the lamp on its low stand.
    kit.add(batter(15, 6, 2.6, 14, 5.4), '#4d2a26', { at: [-17.5, FLOOR, 3], turn: [0, 0.25, 0], shade: [0.6, 1.1] });
    kit.add(new THREE.CapsuleGeometry(1.1, 3.6, 4, 10), '#7a4a36', { at: [-22.9, FLOOR + 3.4, 4.4], turn: [Math.PI / 2, 0, 0.25], smooth: true });
    kit.add(new THREE.CylinderGeometry(0.7, 1.6, 2, 10), '#8a6a35', { at: [LAMP.x, FLOOR + 1, LAMP.z] });
    kit.add(new THREE.CylinderGeometry(1.5, 0.8, 0.7, 12), '#8a6a35', { at: [LAMP.x, FLOOR + 2.2, LAMP.z] });
    this.room.add(kit.mesh(surface({ grain: 'masonry', scale: 2.4, vertexColors: true, roughness: 0.94, lamps })));

    this.shadow.mesh.position.z = FACE + 0.06;
    this.alia = new Person(ALIA, HERS, { ...lamps, reach: 17 });
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flame.position.copy(LAMP);

    // He takes the lamplight only from below.
    const flesh = surface({ vertexColors: true, roughness: 0.75, lamps: { at: this.his, color: this.light, reach: 0.62 } });
    this.baron.add(new THREE.Mesh(baron(), flesh));
    for (const s of [-1, 1]) {
      const a = new THREE.Group();
      a.position.set(s * 0.33, 0.66, 0.02);
      a.add(new THREE.Mesh(arm(), flesh));
      this.arms.push(a);
      this.baron.add(a);
    }
    this.room.add(this.shadow.mesh, this.alia.group, this.voices.mesh, this.baron, this.flame);
  }

  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const over = 1 - ss(t, GOES, TURN - 1.5);
    const voices = ss(t, VOICES, PRESS) * (1 - ss(t, HE, HE + 3.5));
    const he = ss(t, HE, THERE) * over;
    const calm = ss(t, THERE + 0.6, AGREED) * over;
    const hand = ss(t, AGREED + 0.4, AGREED + 2.6) * (1 - ss(t, GOES - 3.5, GOES - 1.5));

    // The lamp gutters as they press in, and when he is there burns low and red.
    const flicker = 1 + 0.05 * Math.sin(time * 11) + 0.04 * Math.sin(time * 23) - voices * 0.22 * (0.5 + 0.5 * Math.sin(time * 6.3));
    this.light.set('#ffb067').lerp(new THREE.Color('#ff6a35'), he * 0.75).multiplyScalar((2.9 - he * 0.7) * flicker);
    this.flame.scale.setScalar(6 * flicker);
    this.flame.material.color.copy(this.light).multiplyScalar(0.55);

    // She turns from one voice to the next, bowed, a hand to her head; and then she is still.
    const torn = ss(t, VOICES + 1, PRESS + 1) * (1 - calm) * over;
    const x = 1 + Math.sin(time * 0.9) * 1.1 * torn;
    const z = 1.5;
    this.alia.stand(x, FLOOR, z, lerp(Math.sin(time * 1.35) * 1.15 * torn + 0.1, 0.12, calm), torn * (0.3 + Math.sin(time * 1.9) * 0.09) - calm * 0.05, torn * Math.sin(time * 1.5) * 0.09);
    if (this.alia.arm) this.alia.arm.rotation.set(-2.55 * torn * (1 - calm) - 1.75 * hand, 0, 0.45 * torn - 0.1 * hand);
    this.voices.gather(time, x, z, ss(t, VOICES, HE), voices, ss(t, HE, HE + 3));

    // On the wall: hers, thrown up by the lamp; and then not hers.
    const wide = ss(t, HE - 1.5, THERE - 1) * over;
    const reach = (LAMP.z - (FACE + 0.06)) / (LAMP.z - z);
    this.shadow.shape(LAMP.x + (x - LAMP.x) * reach, FLOOR + 0.1 + wide * 2.2, HERS * lerp(1.95, 3.15, wide), lerp(torn * 0.1 * Math.sin(time * 1.35), 0.02, wide), wide, time * 1.2, 0.35 + wide * 0.5);
    this.shadow.mesh.material.opacity = 0.86 * Math.min(flicker + 0.05, 1);

    // Out of it, and up behind her shoulder. No door has opened.
    this.baron.visible = he > 0.02;
    const size = 20;
    const out = ss(t, HE + 1.8, THERE + 1) * over;
    const bx = lerp(-9, -6, out);
    const bz = lerp(FACE - 8.6, z - 8.4, out);
    this.baron.position.set(bx, FLOOR + 1.6 + Math.sin(time * 0.8) * 0.35, bz);
    this.baron.rotation.set(0.05 + calm * 0.07, 0.42, Math.sin(time * 0.6) * 0.03);
    this.baron.scale.setScalar(size);
    this.baron.updateMatrix();
    this.his[0].copy(LAMP).applyMatrix4(this.baron.matrix.clone().invert());
    // His right hand goes up, and hers with it; the left lies over her shoulder and does not quite touch it.
    this.arms[0].rotation.set(-1.75 * hand, 0, -0.42 + 0.2 * hand);
    this.arms[1].rotation.set(-1.0 * calm - 0.15, 0, 0.42 - 0.75 * calm);
  }
}
