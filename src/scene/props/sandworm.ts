import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { valueNoise } from '../noise';
import { buildFigure } from './figure';
import type { Particles } from './particles';
import { surface } from './surface';

export interface WormOptions {
  /** 1 = a great maker. Everything (length, girth, breach height) scales with it. */
  scale: number;
  /** Semi-axes of the loop the worm swims, along the path and across it. */
  loopAlong: number;
  loopAcross: number;
  /** Units per second along the loop. */
  speed: number;
  phase: number;
  /** Swim the loop clockwise instead. */
  reverse?: boolean;
  /**
   * A Fremen rides it. Maker hooks hold a ring of its body open, so a ridden worm cannot dive:
   * it stays at the surface, with the rider standing behind the head.
   */
  ridden?: boolean;
}

const SEGMENTS = 40;
/** Horn plates round each ring of the body. */
const PLATES = 9;

/** How thick the body is, against the head, `t` of the way back: full, then drawn out to a tail. */
export function wormGirth(t: number): number {
  const tail = THREE.MathUtils.clamp((t - 0.8) / 0.2, 0, 1);
  return (0.98 - 0.4 * Math.pow(t, 1.5)) * Math.sqrt(1 - 0.96 * tail * tail);
}

/** Each ring is turned from the one before, so the plates break joint like courses of brick. */
export const wormRoll = (i: number): number => i * 2.4;

/**
 * One ring of the body, radius 1, axis along +Z so Object3D.lookAt aims it along the body. The
 * front edge of each ring stands proud over the back of the ring before it: the lip a Fremen opens
 * with a maker hook. Round it the ring is broken into plates of horn, with a second ridge behind
 * the lip. Shade is painted in, dark under the lip and in the joints, because the sun is low and
 * mostly behind and the creases would not show without it.
 */
function segmentGeometry(): THREE.BufferGeometry {
  // z, radius, shade: from under the lip, over it, and back to where the next ring covers it.
  const profile: [number, number, number][] = [
    [0.4, 0.86, 0.12],
    [0.5, 0.98, 0.3],
    [0.55, 1.05, 0.85],
    [0.51, 1.09, 1.2],
    [0.38, 1.075, 1.05],
    [0.16, 1.03, 0.9],
    [0.11, 0.985, 0.42],
    [0.05, 1.035, 1.0],
    [-0.16, 1.0, 0.85],
    [-0.21, 0.96, 0.4],
    [-0.27, 1.0, 0.86],
    [-0.52, 0.94, 0.5],
  ];
  const around = PLATES * 4;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  profile.forEach(([z, r, shade], row) => {
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const joint = k % 4 === 0 ? 1 : 0;
      const plate = Math.floor((k % around) / 4);
      // No two plates stand quite alike, and their edges are chipped.
      const stand = (valueNoise(plate * 7.1, 3) - 0.5) * 0.05;
      const chip = (valueNoise((k % around) * 1.7, row * 0.6) - 0.5) * 0.05;
      const rr = r + stand + chip - joint * 0.045;
      const lip = row < 5 ? (valueNoise(plate * 3.3, 11) - 0.5) * 0.12 - joint * 0.07 : 0;
      pos.push(Math.cos(a) * rr, Math.sin(a) * rr, z + lip);
      const s = shade * (1 - joint * 0.5) * (0.88 + valueNoise(plate * 5.3, 9) * 0.24);
      col.push(s, s, s);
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

/** A surface turned about +Z from an outline of [z, radius, colour]. */
function turned(outline: [number, number, string, number?][], around: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new THREE.Color();
  outline.forEach(([z, r, hex, k = 1], row) => {
    c.set(hex).multiplyScalar(k);
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2;
      const crease = 1 - 0.05 * Math.abs(Math.sin(a * 9 + row));
      pos.push(Math.cos(a) * r * crease, Math.sin(a) * r * crease, z);
      col.push(c.r * crease, c.g * crease, c.b * crease);
      if (row && i < around) {
        const v = row * (around + 1) + i;
        const u = v - (around + 1);
        idx.push(u, u + 1, v, u + 1, v + 1, v);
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

/** A crystal tooth, the length of 1, root at the origin, curving from +Z over toward -Y: a crysknife. */
function toothGeometry(): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(0.16, 1, 5, 5).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i);
    p.setXYZ(i, p.getX(i) * 0.75, p.getY(i) - 0.42 * z * z, z * (1 - 0.12 * z));
  }
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Rings of teeth, from the rim in: how many, how far from the axis, how deep, how long, how far they lean in. */
const TEETH: [number, number, number, number, number][] = [
  [46, 0.99, 0.1, 0.44, 0.75],
  [38, 0.88, -0.16, 0.42, 0.95],
  [30, 0.75, -0.44, 0.36, 1.05],
  [22, 0.6, -0.78, 0.3, 1.1],
];

/** All the teeth, as one geometry about +Z. */
function teethGeometry(): THREE.BufferGeometry {
  const one = toothGeometry();
  const all: THREE.BufferGeometry[] = [];
  const m = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  TEETH.forEach(([n, r, z, len, lean], ring) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (ring % 2) * 0.5) / n) * Math.PI * 2;
      const size = len * (0.8 + 0.4 * valueNoise(i * 3.1, ring * 5 + 1));
      // Built at the top of the ring (+Y), leaning down toward the axis, then swung round to its place.
      m.makeRotationX(lean + (valueNoise(i * 1.9, ring + 40) - 0.5) * 0.25)
        .scale(new THREE.Vector3(size, size, size))
        .setPosition(0, r, z);
      all.push(one.clone().applyMatrix4(spin.makeRotationZ(a - Math.PI / 2).multiply(m)));
    }
  });
  return mergeGeometries(all);
}

/** Petals of horn round the mouth. */
const LIPS = 11;

/** One petal: hinged at the origin along X, lying forward (+Z) and curling in (-Y) at its tip. */
function lipGeometry(): THREE.BufferGeometry {
  const L = 6;
  const W = 6;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const half = (Math.PI / LIPS) * 1.32;
  // Outside, then inside a little below it: a petal with thickness.
  for (const inner of [0, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= L; i++) {
      const t = i / L;
      // Broad at the hinge, blunt at the tip.
      const w = half * Math.sqrt(Math.max(1 - Math.pow(t, 3.2), 0.02));
      for (let k = 0; k <= W; k++) {
        const s = (k / W) * 2 - 1;
        const ridge = (1 - Math.abs(s)) * 0.05 * (1 - t * 0.6);
        const edge = 1 - Math.pow(Math.abs(s), 4);
        const y = -0.24 * t * t + ridge - inner * 0.075 * edge * (1 - t * 0.7) - (1 - Math.cos(s * w)) * 1.05;
        pos.push(Math.sin(s * w) * 1.05, y, t * 0.56);
        const k2 = inner ? 0.34 : (0.75 + 0.55 * t) * (0.7 + 0.3 * edge);
        col.push(k2, k2 * (inner ? 0.74 : 1), k2 * (inner ? 0.62 : 1));
        if (i && k) {
          const v = base + i * (W + 1) + k;
          const u = v - (W + 1);
          if (inner) idx.push(u - 1, u, v, u - 1, v, v - 1);
          else idx.push(u - 1, v, u, u - 1, v - 1, v);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** The fire at the bottom of the gullet: a coal, white-orange at the heart and red at its edge. */
function ember(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(0.46, 24, 0, Math.PI * 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  const c = new THREE.Color();
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(i === 0 ? '#ff8a30' : '#7a1404').multiplyScalar(i === 0 ? 1.9 : 0.6).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

let shared: {
  segment: THREE.BufferGeometry;
  hide: THREE.MeshStandardMaterial;
  collar: THREE.BufferGeometry;
  gullet: THREE.BufferGeometry;
  flesh: THREE.MeshStandardMaterial;
  teeth: THREE.BufferGeometry;
  crystal: THREE.MeshStandardMaterial;
  lip: THREE.BufferGeometry;
  furnace: THREE.BufferGeometry;
  fire: THREE.MeshBasicMaterial;
} | null = null;

function assets() {
  if (shared) return shared;
  shared = {
    segment: segmentGeometry(),
    hide: surface({
      grain: 'hide',
      scale: 1.5,
      dust: 0.55,
      vertexColors: true,
      emissive: '#1d120b',
      roughness: 0.68,
      side: THREE.DoubleSide,
    }),
    // The collar the lips hinge on, swelling out from the first ring of the body.
    collar: turned(
      [
        [-0.62, 0.94, '#ffffff', 0.5],
        [-0.4, 1.05, '#ffffff', 0.95],
        [-0.16, 1.12, '#ffffff', 1.1],
        [0.02, 1.1, '#ffffff', 0.7],
        [0.05, 1.0, '#ffffff', 0.3],
      ],
      44,
    ),
    // The gullet: ribbed flesh going back into the dark.
    gullet: turned(
      [
        [0.06, 1.03, '#7a4a38', 0.9],
        [-0.12, 0.95, '#6a3527', 0.8],
        [-0.2, 0.9, '#4d2018', 0.7],
        [-0.4, 0.84, '#6a2b1c', 0.8],
        [-0.5, 0.76, '#3f1710', 0.7],
        [-0.74, 0.7, '#612313', 0.8],
        [-0.86, 0.6, '#36110a', 0.8],
        [-1.2, 0.5, '#7a2a0f', 0.9],
        [-1.7, 0.36, '#c2480f', 1.1],
      ],
      40,
    ),
    flesh: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, emissive: '#2a0b04', side: THREE.DoubleSide }),
    teeth: teethGeometry(),
    // Crysknives are made from these: milky, and faintly alight.
    crystal: surface({ color: '#f1ebdd', emissive: '#c79a6a', emissiveIntensity: 0.22, roughness: 0.22 }),
    lip: lipGeometry(),
    furnace: ember(),
    // Fremen say there is fire in the maker's throat.
    fire: new THREE.MeshBasicMaterial({ vertexColors: true }),
  };
  return shared;
}

/** The worm body's ring segment and hide, for other pieces that need a worm's body. */
export function wormBodyAssets(): { segment: THREE.BufferGeometry; material: THREE.MeshStandardMaterial } {
  const a = assets();
  return { segment: a.segment, material: a.hide };
}

/** The colour of a worm's hide at its `i`th ring of `n`. */
export function wormHide(c: THREE.Color, i: number, n: number): THREE.Color {
  return c.set('#a98d6e').offsetHSL((valueNoise(i * 0.9, 5) - 0.5) * 0.015, 0, (valueNoise(i * 1.3, 2) - 0.5) * 0.07 - (i / n) * 0.06);
}

/**
 * A worm's head, radius 1, mouth facing +Z: a collar of hide, a ring of horn petals that open and
 * close round the maw, and inside it four rings of crystal teeth going down a ribbed gullet to the
 * fire at the bottom.
 */
export class WormHead {
  readonly group = new THREE.Group();
  private readonly lips: THREE.InstancedMesh;
  private open = -1;
  private readonly m = new THREE.Matrix4();
  private readonly spin = new THREE.Matrix4();

  constructor() {
    const a = assets();
    this.lips = new THREE.InstancedMesh(a.lip, a.hide, LIPS);
    // Wherever its petals stand, and its collar behind them.
    this.lips.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
    const c = new THREE.Color();
    for (let i = 0; i < LIPS; i++) this.lips.setColorAt(i, wormHide(c, i, 60));
    const collar = new THREE.InstancedMesh(a.collar, a.hide, 1);
    collar.setMatrixAt(0, new THREE.Matrix4());
    collar.setColorAt(0, wormHide(c, 0, 60));
    const fire = new THREE.Mesh(a.furnace, a.fire);
    fire.position.z = -1.66;
    this.group.add(collar, this.lips, new THREE.Mesh(a.gullet, a.flesh), new THREE.Mesh(a.teeth, a.crystal), fire);
    this.gape(0.6);
  }

  /** How wide the lips stand: 0 drawn in over the teeth, 1 thrown right back. */
  gape(k: number): void {
    if (Math.abs(k - this.open) < 0.004) return;
    this.open = k;
    for (let i = 0; i < LIPS; i++) {
      const a = (i / LIPS) * Math.PI * 2;
      const tilt = 0.42 - k * 1.05 + (i % 2) * 0.05;
      this.m.makeRotationX(tilt).setPosition(0, 1.07 + (i % 2) * 0.03, -0.06);
      this.lips.setMatrixAt(i, this.spin.makeRotationZ(a - Math.PI / 2).multiply(this.m));
    }
    this.lips.instanceMatrix.needsUpdate = true;
  }
}

/**
 * Shai-Hulud. The body follows the head along one closed curve (a sine wave through the sand
 * surface, swept around an ellipse), so it surfaces in arcs and dives again like a sea creature.
 * Anything below the dunes is hidden by the terrain's own depth, so no clipping logic is needed.
 */
export class Sandworm {
  readonly group = new THREE.Group();
  private readonly body: THREE.InstancedMesh;
  private readonly maw = new WormHead();
  private readonly head = this.maw.group;
  private readonly center = new THREE.Vector3();
  private readonly along = new THREE.Vector3(1, 0, 0);
  private readonly across = new THREE.Vector3(0, 0, 1);
  private s = 0;
  private clock = 0;
  private presence = 1;
  private emitDebt = 0;
  private readonly dummy = new THREE.Object3D();
  private readonly pts: THREE.Vector3[] = Array.from({ length: SEGMENTS + 2 }, () => new THREE.Vector3());
  private readonly ground: number[] = new Array(SEGMENTS + 2).fill(0);
  private readonly rider: THREE.Group | null = null;
  /** Wormsign: the mound of sand that travels over the head while it runs just under the surface. */
  private readonly sign: THREE.Mesh;
  private signDebt = 0;

  constructor(private readonly o: WormOptions) {
    const a = assets();
    this.body = new THREE.InstancedMesh(a.segment, a.hide, SEGMENTS);
    this.body.frustumCulled = false;
    const c = new THREE.Color();
    for (let i = 0; i < SEGMENTS; i++) this.body.setColorAt(i, wormHide(c, i, SEGMENTS));
    this.group.add(this.body, this.head);
    this.s = o.phase;
    // Long and drawn out behind, as a bow wave is.
    const mound = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const p = mound.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i);
      p.setXYZ(i, p.getX(i) * (z < 0 ? 1 + z * 0.35 : 1), p.getY(i) * (z < 0 ? 1 + z * 0.55 : 1) + (valueNoise(i * 0.7, 1) - 0.5) * 0.06, z < 0 ? z * 1.9 : z * 0.8);
    }
    mound.computeVertexNormals();
    this.sign = new THREE.Mesh(mound, surface({ grain: 'stone', scale: 0.4, color: '#b87440', roughness: 1 }));
    this.sign.visible = false;
    this.group.add(this.sign);

    if (o.ridden) {
      // The rider, drawn several times life size so it reads at all against a great maker, with
      // two maker hooks: long staves angled forward into the ring segments.
      const rider = new THREE.Group();
      const figure = buildFigure('#2e241c');
      figure.scale.setScalar(5);
      const hookMat = new THREE.MeshStandardMaterial({ color: '#4a3a2c', roughness: 0.8 });
      const hookGeo = new THREE.CylinderGeometry(0.1, 0.1, 7.5, 6).translate(0, 3.75, 0);
      for (const side of [-1, 1]) {
        const hook = new THREE.Mesh(hookGeo, hookMat);
        hook.position.set(side * 0.8, 2.9, 0.4);
        hook.rotation.set(1.95, 0, side * 0.25);
        rider.add(hook);
      }
      rider.add(figure);
      this.rider = rider;
      this.group.add(rider);
    }
  }

  /** Centre of the loop and the path's local axes there. */
  place(center: THREE.Vector3, tangent: THREE.Vector3, side: THREE.Vector3): void {
    this.center.copy(center);
    this.along.set(tangent.x, 0, tangent.z).normalize();
    this.across.copy(side);
  }

  /** 1 = fully out; 0 = sounded deep under the sand and hidden. */
  setPresence(k: number): void {
    this.presence = k;
    this.group.visible = k > 0.01;
  }

  private point(s: number, out: THREE.Vector3): THREE.Vector3 {
    const o = this.o;
    const R = (o.loopAlong + o.loopAcross) / 2;
    const th = (o.reverse ? -1 : 1) * (s / R);
    return out
      .copy(this.center)
      .addScaledVector(this.along, Math.cos(th) * o.loopAlong)
      .addScaledVector(this.across, Math.sin(th) * o.loopAcross);
  }

  /**
   * Height above the sand at arc-length s. The wavelength is a little longer than the body, so
   * the worm humps out of the dunes in one arc at a time and sounds again, never gliding along
   * the surface like a snake.
   */
  private lift(s: number): number {
    const sc = this.o.scale;
    if (this.o.ridden) {
      // Held at the surface: well over half the body above the sand, rolling as it goes.
      return 6.2 * sc * 0.55 + Math.sin(s / (24 * sc)) * 1.5 * sc - (1 - this.presence) * 70 * sc;
    }
    const wave = Math.sin((s / (270 * sc)) * Math.PI * 2);
    const H = 26 * sc;
    const D = 11 * sc + (1 - this.presence) * 70 * sc;
    return H * wave - D;
  }

  update(dt: number, groundAt: (x: number, z: number) => number, dust: Particles): void {
    if (!this.group.visible) return;
    const sc = this.o.scale;
    this.clock += dt;
    this.s += dt * this.o.speed;
    const spacing = 4.4 * sc;
    const r0 = 6.2 * sc;
    for (let i = 0; i <= SEGMENTS + 1; i++) {
      const s = this.s - i * spacing;
      const p = this.point(s, this.pts[i]);
      const g = groundAt(p.x, p.z);
      this.ground[i] = g;
      p.y = g + this.lift(s);
      // A ridden worm carries its head up off the sand, reared a little.
      if (this.o.ridden) p.y += r0 * 0.75 * Math.pow(Math.max(1 - i / 5, 0), 2) * this.presence;
    }
    for (let i = 0; i < SEGMENTS; i++) {
      const a = this.pts[i];
      const b = this.pts[i + 1];
      // A swell running down the body, ring by ring, as it drives itself along.
      const r = r0 * wormGirth(i / SEGMENTS) * (1 + 0.03 * Math.sin(i * 0.9 - this.clock * 5));
      this.dummy.position.copy(a).add(b).multiplyScalar(0.5);
      this.dummy.lookAt(a);
      this.dummy.rotateZ(wormRoll(i));
      this.dummy.scale.set(r, r, a.distanceTo(b) * 1.14);
      this.dummy.updateMatrix();
      this.body.setMatrixAt(i, this.dummy.matrix);
    }
    this.body.instanceMatrix.needsUpdate = true;

    // Head: at the front of the first segment, mouth along the direction of travel.
    const h0 = this.pts[0];
    const h1 = this.pts[1];
    this.head.position.copy(h0).addScaledVector(h0.clone().sub(h1).normalize(), 0.3 * r0);
    this.head.lookAt(this.head.position.clone().add(h0.clone().sub(h1)));
    this.head.scale.setScalar(r0);
    const depth = h0.y - this.ground[0];
    // It gapes as it breaks out of the sand and closes to go down again.
    const out = this.o.ridden ? 0.55 : THREE.MathUtils.smoothstep(depth, -r0, r0 * 1.5);
    this.maw.gape(out * 0.85 + 0.12 * Math.sin(this.clock * 1.3));

    // Wormsign: while the head runs shallow under the sand, a mound rides over it, sand spilling off.
    const shallow = this.o.ridden ? 0 : THREE.MathUtils.smoothstep(depth, -r0 * 3.4, -r0 * 1.4) * (1 - THREE.MathUtils.smoothstep(depth, -r0 * 0.9, -r0 * 0.3));
    this.sign.visible = shallow > 0.02;
    if (this.sign.visible) {
      this.sign.position.set(h0.x, this.ground[0] - r0 * 0.2, h0.z);
      this.sign.rotation.set(0, Math.atan2(h0.x - h1.x, h0.z - h1.z), 0);
      this.sign.scale.set(r0 * 1.7, r0 * 0.8 * shallow, r0 * 2.6);
      this.signDebt += dt * 22 * shallow;
      while (this.signDebt >= 1) {
        this.signDebt -= 1;
        const a = Math.random() * Math.PI * 2;
        dust.emit(h0.x + Math.cos(a) * r0 * 1.4, this.ground[0] + 0.5, h0.z + Math.sin(a) * r0 * 1.4, Math.cos(a) * 4 * sc, (3 + Math.random() * 5) * sc, Math.sin(a) * 4 * sc, 1.6, (7 + Math.random() * 6) * sc);
      }
    }

    if (this.rider) {
      // Standing on the back a few rings behind the head, facing the way it travels.
      const a = this.pts[5];
      const b = this.pts[6];
      const r = r0 * wormGirth(5 / SEGMENTS);
      this.rider.position.copy(a).add(b).multiplyScalar(0.5);
      this.rider.position.y += r * 1.0;
      this.rider.lookAt(this.rider.position.x + (a.x - b.x), this.rider.position.y, this.rider.position.z + (a.z - b.z));
    }

    // Sand sprays wherever the body breaks the surface.
    this.emitDebt += dt * 70 * sc;
    for (let i = 0; i < SEGMENTS && this.emitDebt >= 1; i += 2) {
      const p = this.pts[i];
      const d = p.y - this.ground[i];
      if (Math.abs(d) > r0 * 0.9) continue;
      const tilt = this.pts[i].y - this.pts[i + 1].y;
      const ang = Math.random() * Math.PI * 2;
      const reach = r0 * (1.1 + Math.random() * 0.4);
      dust.emit(
        p.x + Math.cos(ang) * reach,
        this.ground[i] + 0.5,
        p.z + Math.sin(ang) * reach,
        Math.cos(ang) * (4 + Math.random() * 6) * sc,
        (6 + Math.random() * 10 + Math.max(tilt, 0) * 2) * sc,
        Math.sin(ang) * (4 + Math.random() * 6) * sc,
        2.2 + Math.random() * 1.6,
        (9 + Math.random() * 10) * sc,
      );
      this.emitDebt -= 1;
    }
    this.emitDebt = Math.min(this.emitDebt, 8);
  }
}
