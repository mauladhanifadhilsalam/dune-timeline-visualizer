import * as THREE from 'three';
import { valueNoise } from '../noise';
import { Kit, box, dome, fin, glow, loft } from './kit';
import { surface } from './surface';

/** Folds in his body, and the length of each along it. */
const RINGS = 12;
const RING = 2.5;
/** How far apart the folds' centres are: less than a fold, so they overlap. */
const SPACING = 1.7;
/** His girth at its fullest, as a fold's radius. */
const GIRTH = 2.7;

/**
 * Leto II's pre-worm body in God Emperor of Dune, as folds from the face (the first) to the tail:
 * where each lies along the body and how thick it is. One definition for every scene that shows
 * him, so he is the same size riding the Royal Cart over the bridge as falling from it into the
 * river. In world units, in scale with the world he crosses rather than with the screen: about four
 * of the Fish Speakers who walk behind the cart, end to end, on a cart that fits the bridge's deck.
 */
export const LETO_BODY: readonly { along: number; r: number; len: number }[] = Array.from({ length: RINGS }, (_, i) => {
  const k = i / (RINGS - 1);
  // Fullest a third of the way back, a little narrower at the face, tapering to a blunt tail.
  const r = k < 0.3 ? GIRTH * (0.86 + 0.14 * Math.sin((k / 0.3) * (Math.PI / 2))) : GIRTH * (1 - 0.6 * ((k - 0.3) / 0.7) ** 1.7);
  return { along: i * SPACING, r, len: RING };
});

/** His length from the front of the first fold to the tip of the tail. */
export const LETO_LENGTH = (RINGS - 1) * SPACING + RING;
/** His widest, side to side, at his fullest fold. */
export const LETO_WIDTH = 2 * Math.max(...LETO_BODY.map((b) => b.r));
/** Each fold is a little flatter than it is wide, as a body lying down. */
export const LETO_FLATTEN = 0.85;
/** The fold his atrophied legs hang from. */
const LEGS = 8;

/** Sandtrout grown together into a skin: grey, faintly blue, and never quite dry. */
const SKIN = '#9a958c';
const PINK = '#c99483';

/** One fold of him, radius 1 and length 1 about +Z: soft and full, creased where the next begins. */
function foldGeometry(): THREE.BufferGeometry {
  const profile: [number, number, number][] = [
    [0.5, 0.8, 0.3],
    [0.44, 0.92, 0.62],
    [0.3, 0.99, 1],
    [0.08, 1.02, 1.1],
    [-0.14, 1, 1],
    [-0.34, 0.95, 0.72],
    [-0.5, 0.86, 0.3],
  ];
  const around = 36;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  profile.forEach(([z, r, shade], row) => {
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const s = Math.sin(a);
      // A row of bosses down either flank, a groove along the back, and flat underneath.
      const boss = Math.exp(-(((Math.abs(Math.cos(a)) - 0.9) / 0.1) ** 2)) * Math.exp(-((z / 0.22) ** 2)) * 0.07;
      const groove = s > 0 ? Math.exp(-((Math.cos(a) / 0.09) ** 2)) * 0.05 : 0;
      const rr = r * (1 + (valueNoise((k % around) * 0.8, row * 0.7) - 0.5) * 0.03) + boss - groove;
      pos.push(Math.cos(a) * rr, s * rr * (s < 0 ? 0.86 : 1), z);
      const c = shade * (1 - groove * 7) * (s < 0 ? 1 + s * 0.35 : 1);
      // Bluer in the creases, where the skin is thin.
      col.push(c * 0.97, c * 0.98, c * (1.04 + (1 - Math.min(shade, 1)) * 0.25));
      if (row && k < around) {
        const v = row * (around + 1) + k;
        const u = v - (around + 1);
        idx.push(u, v, u + 1, u + 1, v, v + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A man's face, about 1 from middle to brow, looking along +Z. */
function faceGeometry(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 48, 36);
  const p = g.attributes.position as THREE.BufferAttribute;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  const lip = new THREE.Color('#9c5247');
  const hollow = new THREE.Color('#7d4a40');
  /** A soft bump at (x, y), of these half-widths. */
  const bump = (x: number, y: number, cx: number, cy: number, w: number, h: number) => Math.exp(-(((x - cx) / w) ** 2) - ((y - cy) / h) ** 2);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const ax = Math.abs(x);
    let out = 0;
    let dark = 0;
    let red = 0;
    if (z > -0.1) {
      out += 0.075 * bump(ax, y, 0.32, 0.3, 0.3, 0.07); // brow
      const socket = bump(ax, y, 0.33, 0.13, 0.17, 0.11);
      out -= 0.15 * socket;
      const nose = bump(x, y, 0, -0.02, 0.085, 0.2) + 0.95 * bump(x, y, 0, -0.17, 0.1, 0.085);
      out += 0.2 * nose;
      out += 0.05 * bump(ax, y, 0.13, -0.2, 0.06, 0.06); // nostrils
      out += 0.07 * bump(ax, y, 0.46, -0.1, 0.17, 0.15); // cheekbones
      out -= 0.06 * bump(ax, y, 0.45, -0.42, 0.16, 0.16);
      const lips = bump(x, y, 0, -0.42, 0.21, 0.035) + bump(x, y, 0, -0.51, 0.18, 0.04);
      out += 0.055 * lips;
      const mouth = bump(x, y, 0, -0.465, 0.23, 0.018);
      out -= 0.06 * mouth;
      out += 0.1 * bump(x, y, 0, -0.74, 0.2, 0.12); // chin
      dark = Math.min(socket * 0.75 + mouth * 1.2 + 0.4 * bump(ax, y, 0.1, -0.235, 0.05, 0.03), 1);
      red = Math.min(lips * 0.75 + 0.25 * bump(ax, y, 0.45, -0.15, 0.2, 0.18), 1);
    }
    const jaw = y < 0 ? 1 - 0.2 * y * y : 1;
    p.setXYZ(i, x * 0.8 * jaw, y * 1.08, z * 0.72 + out);
    c.set(PINK).lerp(lip, red).lerp(hollow, dark).toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** A limb through these points, tapering from `r0` to `r1`. */
function limb(points: [number, number, number][], r0: number, r1: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v)));
  const g = new THREE.TubeGeometry(curve, 14, 1, 9);
  const p = g.attributes.position as THREE.BufferAttribute;
  const at = new THREE.Vector3();
  const v = new THREE.Vector3();
  for (let ring = 0; ring <= 14; ring++) {
    curve.getPointAt(ring / 14, at);
    const k = ring / 14;
    // Fuller at the upper arm and the forearm than at the elbow.
    const r = (r0 + (r1 - r0) * k) * (1 + 0.14 * Math.cos(k * Math.PI * 4));
    for (let j = 0; j <= 9; j++) {
      const i = ring * 10 + j;
      v.fromBufferAttribute(p, i).sub(at).multiplyScalar(r).add(at);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}

interface Parts {
  fold: THREE.BufferGeometry;
  hide: THREE.MeshStandardMaterial;
  cowl: THREE.BufferGeometry;
  flesh: THREE.BufferGeometry;
  skin: THREE.MeshStandardMaterial;
  eyes: THREE.BufferGeometry;
  blue: THREE.MeshStandardMaterial;
  legs: THREE.BufferGeometry;
  tail: THREE.BufferGeometry;
}
let shared: Parts | null = null;

function parts(): Parts {
  if (shared) return shared;
  const hide = surface({ grain: 'skin', vertexColors: true, color: SKIN, roughness: 0.62, emissive: '#17151a', side: THREE.DoubleSide });

  // The cowl: three thick folds of the living skin lapping in round the face, and closing over
  // behind it; with it his shoulders, and his arms down to the wrist.
  const cowl = new Kit();
  for (const [z, r, tube, k] of [
    [0.5, 1.95, 0.62, 0.92],
    [1.15, 1.6, 0.56, 1.06],
    [1.75, 1.24, 0.42, 1.14],
  ]) {
    const fold = new THREE.TorusGeometry(r, tube, 14, 40).scale(0.98, 1.06, 1.25);
    cowl.add(fold, new THREE.Color(k, k, k * 1.03), { at: [0, 0.12, z], smooth: true, shade: [0.62, 1.12] });
  }
  cowl.add(new THREE.SphereGeometry(2.2, 28, 18).scale(1, 0.98, 0.7), '#d8d8de', { at: [0, 0.05, -0.1], smooth: true, shade: [0.5, 1.1] });
  for (const s of [-1, 1]) {
    cowl.add(new THREE.SphereGeometry(0.62, 14, 10), '#ffffff', { at: [s * 1.8, -0.7, 1.15], smooth: true, shade: [0.7, 1.1] });
    cowl.add(
      limb(
        [
          [s * 1.75, -0.7, 1.1],
          [s * 2.5, -1.25, 1.9],
          [s * 2.2, -1.75, 2.9],
          [s * 1.15, -1.5, 3.75],
        ],
        0.44,
        0.27,
      ),
      '#ffffff',
      { smooth: true, shade: [0.65, 1.1] },
    );
  }

  // What is still a man: the face, and the hands, folded before him.
  const flesh = new Kit();
  const paint = (g: THREE.BufferGeometry, at: [number, number, number], turn: [number, number, number] = [0, 0, 0], scale = 1) => flesh.add(g, PINK, { at, turn, scale, smooth: true });
  for (const s of [-1, 1]) {
    paint(new THREE.SphereGeometry(0.33, 12, 8).scale(1, 0.55, 1.2), [s * 0.95, -1.46, 3.95], [0.2, -s * 0.7, 0]);
    for (let f = 0; f < 4; f++) {
      const a = -s * (0.95 + f * 0.13);
      paint(new THREE.CapsuleGeometry(0.075, 0.52, 3, 7).rotateX(Math.PI / 2), [s * (0.66 - f * 0.07), -1.44 - f * 0.06, 4.24 + (1.5 - f) * 0.14], [0.35, a, 0]);
    }
    paint(new THREE.CapsuleGeometry(0.085, 0.32, 3, 7).rotateX(Math.PI / 2), [s * 0.86, -1.22, 4.18], [-0.3, -s * 0.5, 0]);
  }
  const face = faceGeometry().scale(1.12, 1.12, 1.12).translate(0, 0.14, 1.42).toNonIndexed();
  face.deleteAttribute('uv');
  const hands = flesh.build();
  const both = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const a = face.getAttribute(name).array as Float32Array;
    const b = hands.getAttribute(name).array as Float32Array;
    const all = new Float32Array(a.length + b.length);
    all.set(a);
    all.set(b, a.length);
    both.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }

  // The eyes of the spice, blue within blue, wide open.
  const eyes = new Kit();
  for (const s of [-1, 1]) eyes.add(new THREE.SphereGeometry(0.125, 14, 10).scale(1.25, 0.72, 0.8), '#1a2f7c', { at: [s * 0.3, 0.28, 2.1], smooth: true });

  // His legs, shrunk to flippers and carried back along him as the body grew.
  const legs = new Kit();
  legs.pair(fin([[0, 0.2], [0.5, 0.42], [1.5, 0.5], [2.1, 0.16], [2.0, -0.2], [1.2, -0.36], [0.4, -0.26]], 0.26, 0.08).rotateX(Math.PI / 2), '#ffffff', { at: [0, 0, 0], turn: [0, -Math.PI / 2 + 0.5, -0.35], shade: [0.7, 1.1] });

  shared = {
    fold: foldGeometry(),
    hide,
    cowl: cowl.build(),
    flesh: both,
    // As if by the light of the glowglobes that go everywhere with him.
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, emissive: '#5a2a1c', emissiveIntensity: 0.5 }),
    eyes: eyes.build(),
    blue: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, emissive: '#0a1c66', emissiveIntensity: 0.35 }),
    legs: legs.build(),
    tail: new THREE.SphereGeometry(1, 20, 12),
  };
  const white = new Float32Array(shared.tail.attributes.position.count * 3).fill(0.85);
  shared.tail.setAttribute('color', new THREE.BufferAttribute(white, 3));
  return shared;
}

/**
 * Him: the worm he is becoming, and at its front, in a cowl of the living skin, the pink human face
 * and the arms and hands that are all that is left of the boy who put it on. A scene lays him, fold
 * by fold, where he is; his face looks the way the first fold does.
 */
export class LetoBody {
  readonly group = new THREE.Group();
  readonly folds: THREE.InstancedMesh;
  private readonly front = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly legs: THREE.Mesh;
  private readonly tail: THREE.Mesh;
  private readonly m = new THREE.Matrix4();
  private readonly s = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private readonly way = new THREE.Quaternion();

  constructor() {
    const p = parts();
    this.group.name = 'leto';
    this.folds = new THREE.InstancedMesh(p.fold, p.hide, RINGS);
    this.folds.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < RINGS; i++) this.folds.setColorAt(i, c.setScalar(0.94 + valueNoise(i * 1.7, 4) * 0.14));
    this.head.add(new THREE.Mesh(p.flesh, p.skin), new THREE.Mesh(p.eyes, p.blue));
    this.front.add(new THREE.Mesh(p.cowl, p.hide), this.head);
    this.legs = new THREE.Mesh(p.legs, p.hide);
    this.tail = new THREE.Mesh(p.tail, p.hide);
    this.group.add(this.folds, this.front, this.legs, this.tail);
  }

  /** Lay him out: for each fold, where its middle is and which way (+Z) it faces. */
  lay(where: (fold: { along: number; r: number; len: number }, i: number, at: THREE.Vector3, way: THREE.Quaternion) => void): void {
    LETO_BODY.forEach((b, i) => {
      this.way.identity();
      where(b, i, this.at, this.way);
      this.m.compose(this.at, this.way, this.s.set(b.r, b.r * LETO_FLATTEN, b.len));
      this.folds.setMatrixAt(i, this.m);
      if (i === 0) {
        this.front.position.copy(this.at);
        this.front.quaternion.copy(this.way);
      }
      if (i === LEGS) {
        this.legs.position.copy(this.at).add(this.s.set(0, -b.r * 0.3, 0));
        this.legs.quaternion.copy(this.way);
      }
      if (i === RINGS - 1) {
        this.tail.position.copy(this.at).add(this.s.set(0, 0, -b.len * 0.36).applyQuaternion(this.way));
        this.tail.quaternion.copy(this.way);
        this.tail.scale.set(b.r * 0.9, b.r * 0.9 * LETO_FLATTEN, b.len * 0.34);
      }
    });
    this.folds.instanceMatrix.needsUpdate = true;
  }

  /** Alive: his head turns a little to one side and the other, as if listening. */
  live(time: number): void {
    this.front.children[0].rotation.y = 0;
    this.head.rotation.set(Math.sin(time * 0.31) * 0.03, Math.sin(time * 0.23) * 0.09 + Math.sin(time * 0.61) * 0.03, 0);
  }
}

/** The Royal Cart's width: his body and a margin either side, narrower than the bridge it crosses. */
export const ROYAL_CART_WIDTH = LETO_WIDTH + 3;
/** Height of the cart's bed over the ground. */
const BED = 4;

/**
 * Leto II's Royal Cart, with him on it: an Ixian cart borne on suspensors a little above the road,
 * its bubble cover drawn back behind his head so that he can be seen. Built round his body, at its
 * size, so the cart fits whatever size he is drawn. He faces +Z, the way it goes.
 */
export class RoyalCart {
  readonly group = new THREE.Group();
  private readonly body = new LetoBody();
  private readonly floats: THREE.MeshBasicMaterial;

  constructor() {
    const half = LETO_LENGTH / 2 + 2;
    const W = ROYAL_CART_WIDTH / 2;
    const kit = new Kit();
    const bronze = '#a68a63';
    const dark = '#40372c';
    const gold = '#d9ac58';
    // Built nose along +X and turned at the end. A shallow barge, its prow drawn up before him.
    kit.add(loft([
      { x: -half, w: W * 0.7, up: 0.9, down: 0.8, y: BED - 1, square: 5 },
      { x: -half + 2.4, w: W, up: 1, down: 1.5, y: BED - 1, square: 5 },
      { x: half - 4, w: W, up: 1, down: 1.5, y: BED - 1, square: 5 },
      { x: half - 0.6, w: W * 0.72, up: 1.2, down: 1.1, y: BED - 0.9, square: 4 },
      { x: half + 1.6, w: W * 0.3, up: 1, down: 0.5, y: BED - 0.4, square: 3 },
    ], 28), bronze, { smooth: true, shade: [0.5, 1.12] });
    // Its gunwale and ribs, and a worked band down either side.
    kit.pair(box(half * 2 - 5.4, 0.5, 0.45), gold, { at: [-0.5, BED + 0.1, W - 0.12] });
    for (let x = -half + 3; x < half - 3.5; x += 2.3) kit.pair(box(0.42, 2.1, 0.4), gold, { at: [x, BED - 1.15, W + 0.02], shade: [0.7, 1.1] });
    kit.add(box(half * 2 - 5, 0.3, W * 1.75), dark, { at: [-0.5, BED + 0.06, 0] });
    // The hoops the bubble cover runs back on.
    for (const [x, k] of [[-half + 2.6, 0.82], [-half + 6.6, 1], [-half + 10.8, 1]]) kit.add(new THREE.TorusGeometry((W - 0.2) * k, 0.17, 6, 28, Math.PI).rotateY(Math.PI / 2), gold, { at: [x, BED + 0.2, 0], smooth: true });
    // Suspensors under it.
    const pads: [number, number][] = [[-half + 4, 2.4], [0, 2.7], [half - 5, 2.4]];
    for (const [x, z] of pads) kit.pair(new THREE.CylinderGeometry(1.5, 1.15, 0.7, 16), dark, { at: [x, BED - 2.7, z], smooth: true });
    const metal = surface({ grain: 'plain', dust: 0.15, vertexColors: true, metalness: 0.65, roughness: 0.4 });
    const cart = new THREE.Group();
    cart.rotation.y = -Math.PI / 2;
    cart.add(kit.mesh(metal));
    const fire = new Kit();
    for (const [x, z] of pads) fire.pair(new THREE.CircleGeometry(1, 16).rotateX(Math.PI / 2), '#ffffff', { at: [x, BED - 3.07, z] });
    this.floats = glow('#ffc98a', 1.4);
    cart.add(new THREE.Mesh(fire.build(), this.floats));
    // The cover, over his back half.
    const glass = surface({ color: '#cfd8e6', transparent: true, opacity: 0.17, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const cover = new THREE.Mesh(dome(1, 28, 14), glass);
    cover.scale.set(9.2, W - 0.2, W - 0.2);
    cover.position.set(-half + 10.8, BED + 0.2, 0);
    // Only the half of it behind the front hoop.
    const g = cover.geometry.toNonIndexed();
    const v = g.attributes.position.array as Float32Array;
    const n = g.attributes.normal.array as Float32Array;
    const keep: number[] = [];
    for (let i = 0; i < v.length; i += 9) if ((v[i] + v[i + 3] + v[i + 6]) / 3 < 0) keep.push(i);
    const cut = new THREE.BufferGeometry();
    cut.setAttribute('position', new THREE.Float32BufferAttribute(keep.flatMap((i) => [...v.slice(i, i + 9)]), 3));
    cut.setAttribute('normal', new THREE.Float32BufferAttribute(keep.flatMap((i) => [...n.slice(i, i + 9)]), 3));
    cover.geometry = cut;
    cart.add(cover);
    this.group.add(cart, this.body.group);

    // Along the bed, the front of him raised, as a man props himself up to see.
    this.body.lay(({ along, r }, i, at, way) => {
      const rear = Math.max(1 - i / 3.4, 0) ** 1.6;
      at.set(0, BED + 0.1 + r * LETO_FLATTEN * 0.88 + rear * 1.35, LETO_LENGTH / 2 - RING / 2 - along - rear * 0.25);
      way.setFromAxisAngle(new THREE.Vector3(1, 0, 0), -rear * 0.2);
    });
  }

  update(time: number): void {
    this.body.live(time);
    this.floats.color.set('#ffc98a').multiplyScalar(1.2 + 0.25 * Math.sin(time * 2.1));
  }
}
