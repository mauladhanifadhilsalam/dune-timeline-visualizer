import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIR_GLSL, air } from '../air';
import { figureGeometry } from './figure';
import { Kit, box, fin, glow, lights, loft } from './kit';
import { hullMetal, shipLamps, shipModel } from './ships';
import { surface } from './surface';

const LENGTH = 560;
/** The hold: where along the ship it runs, and the radius of the ribs round it. */
const HOLD = { from: -165, to: 185, r: 27 };
/** Frigates riding in it: how many along, and the three ranks across. */
const CRADLES = 14;
const RANKS: [number, number][] = [
  [-13.5, -1],
  [0, -7],
  [13.5, -1],
];
const LIGHTERS = 26;

/** A strip of a tube about the X axis, from angle `a0` to `a1` (0 is the side, PI/2 the top). */
function shell(x0: number, x1: number, r: number, a0: number, a1: number, around: number): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= around; i++) {
    const a = a0 + ((a1 - a0) * i) / around;
    pos.push(x0, Math.sin(a) * r, Math.cos(a) * r, x1, Math.sin(a) * r, Math.cos(a) * r);
    if (i) idx.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * A Guild heighliner. Herbert gives its scale (whole frigates ride in its hold, too small in it to be
 * worth remarking) and what drives it, not its shape, so this one is made of those things: a keel
 * a ship could be built on, ribs round a hold standing open below with ranks of frigates cradled in
 * its light, the Navigator's chamber at the prow in its orange fog of spice gas, and the rings of
 * the Holtzman drive astern. Lighters come and go under it, to show the size of the thing. Long
 * axis on local X, prow at +X.
 */
export class Heighliner {
  readonly group = new THREE.Group();
  private readonly ship = new THREE.Group();
  private readonly lighters: THREE.InstancedMesh;
  private readonly wakes: THREE.InstancedMesh;
  private readonly rings: THREE.Mesh[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor() {
    const L = LENGTH;
    const metal = surface({ grain: 'hull', scale: 5, vertexColors: true, metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide });
    const paint = '#7a7280';
    const pale = '#958b90';
    const dark = '#3b3742';
    const kit = new Kit();

    // The keel, along the top: a ship in itself, deepest amidships.
    const keel = [
      { x: -L * 0.42, w: 7, up: 5, down: 6, y: 18, square: 3 },
      { x: -L * 0.34, w: 13, up: 10, down: 9, y: 20, square: 3.4 },
      { x: -L * 0.1, w: 15, up: 13, down: 9, y: 22, square: 3.4 },
      { x: L * 0.2, w: 14, up: 11, down: 9, y: 21, square: 3.2 },
      { x: L * 0.35, w: 11, up: 9, down: 11, y: 17, square: 2.8 },
      { x: L * 0.44, w: 6, up: 5, down: 7, y: 12, square: 2.4 },
      { x: L * 0.5, w: 0.6, up: 0.6, down: 1.4, y: 7 },
    ];
    kit.add(loft(keel, 32), paint, { smooth: true, shade: [0.6, 1.15] });
    // A crest of docking towers and masts along its back.
    for (let i = 0; i < 9; i++) {
      const x = -170 + i * 38;
      const h = 9 + ((i * 7) % 5) * 2.4;
      kit.add(fin([[9, 0], [-9, 0], [-7, h], [3, h]], 5 - (i % 3), 0.5), i % 2 ? pale : paint, { at: [x, 31, 0], shade: [0.7, 1.15] });
      kit.add(new THREE.CylinderGeometry(0.25, 0.4, 14, 6), dark, { at: [x - 3, 31 + h + 6, 0] });
    }

    // Ribs round the hold, heavy and light by turns, and plating between them over the shoulders,
    // cut away in places so the light inside shows through the flank.
    const span = HOLD.to - HOLD.from;
    const N = 15;
    const lit: THREE.BufferGeometry[] = [];
    const low = -0.62; // how far round below the horizontal the ribs come before they stop
    for (let i = 0; i <= N; i++) {
      const x = HOLD.from + (span * i) / N;
      const heavy = i % 3 === 0;
      const rib = new THREE.TorusGeometry(HOLD.r + (heavy ? 2.2 : 1), heavy ? 2.5 : 1.3, heavy ? 6 : 5, 40, Math.PI - low * 2)
        .rotateZ(low)
        .rotateY(Math.PI / 2);
      kit.add(rib, heavy ? pale : paint, { at: [x, 0, 0], smooth: !heavy, shade: [0.6, 1.1] });
      // Claws at the foot of the heavy ribs.
      if (heavy) kit.pair(fin([[3, 2], [-3, 2], [-1, -8], [1, -8]], 2.4, 0.3), pale, { at: [x, Math.sin(low) * (HOLD.r + 2), Math.cos(low) * (HOLD.r + 2)], turn: [0.45, 0, 0] });
      if (i === N) continue;
      const x1 = x + span / N;
      const open = i % 3 === 1;
      for (const s of [1, -1]) {
        const g = shell(x + 0.8, x1 - 0.8, HOLD.r, open ? 0.62 : -0.34 + (i % 2) * 0.16, Math.PI * 0.42, 9);
        kit.add(g, i % 4 === 2 ? pale : paint, { scale: [1, 1, s], smooth: true, shade: [0.7, 1.1] });
      }
      // The lit gallery inside, high under the keel.
      lit.push(shell(x + 1.5, x1 - 1.5, HOLD.r - 1.6, Math.PI * 0.16, Math.PI * 0.3, 3), shell(x + 1.5, x1 - 1.5, HOLD.r - 1.6, Math.PI * 0.7, Math.PI * 0.84, 3));
    }
    // Rails the cradles hang from.
    for (const [z, y] of RANKS) {
      kit.add(box(span, 1.2, 1.2), dark, { at: [(HOLD.from + HOLD.to) / 2, y + 8.5, z] });
      for (let i = 0; i < CRADLES; i++) kit.add(box(0.7, 12, 0.7), dark, { at: [this.cradleX(i), y + 11, z] });
    }

    // Stern: the drive's housing, and three pylons out to its rings.
    const stern = [
      { x: -L * 0.5, w: 7, up: 7, down: 7, y: 2 },
      { x: -L * 0.46, w: 13, up: 13, down: 13, y: 2, square: 2.4 },
      { x: -L * 0.37, w: 20, up: 19, down: 17, y: 2, square: 2.6 },
      { x: HOLD.from + 2, w: 25, up: 25, down: 18, y: 2, square: 2.6 },
    ];
    kit.add(loft(stern, 36), paint, { smooth: true, shade: [0.55, 1.12] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      kit.add(fin([[30, 0], [-26, 0], [-34, 19], [-24, 21]], 2.4, 0.4), pale, { at: [-L * 0.43, 2 + Math.sin(a) * 11, Math.cos(a) * 11], turn: [Math.PI / 2 - a, 0, 0] });
    }
    // Prow: a collar that holds the Navigator's chamber, and the bulkhead that closes the hold.
    kit.add(loft([
      { x: HOLD.to - 2, w: 25, up: 25, down: 18, y: 2, square: 2.6 },
      { x: HOLD.to + 10, w: 22, up: 21, down: 19, y: 0, square: 2.4 },
      { x: HOLD.to + 19, w: 17.5, up: 17.5, down: 17.5, y: -3 },
      { x: HOLD.to + 22, w: 15, up: 15, down: 15, y: -3 },
    ], 36), paint, { smooth: true, shade: [0.55, 1.12] });
    const chamber = new THREE.Vector3(HOLD.to + 26, -3, 0);
    for (let i = 0; i < 6; i++) {
      kit.add(new THREE.TorusGeometry(18.4, 0.65, 6, 26, Math.PI).rotateZ(-Math.PI / 2), pale, { at: [chamber.x, chamber.y, 0], turn: [(i / 6) * Math.PI * 2, 0, 0], smooth: true });
    }
    for (const [dx, r] of [[2, 18.4], [11, 14.7]]) kit.add(new THREE.TorusGeometry(r, 0.7, 6, 36).rotateY(Math.PI / 2), pale, { at: [chamber.x + dx, chamber.y, 0], smooth: true });

    const hull = kit.mesh(metal);
    this.ship.add(hull);
    this.ship.add(new THREE.Mesh(mergeGeometries(lit), glow('#ffb56a', 0.85, false)));

    // The Navigator's chamber: spice gas behind glass, brightest at its heart.
    this.ship.add(gasChamber(chamber, 17.6));

    // The drive: rings of dark metal about a line of blue light.
    for (const [x, r] of [[-L * 0.5 - 6, 27], [-L * 0.5 - 16, 21], [-L * 0.5 - 25, 15]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 1.7, 8, 56).rotateY(Math.PI / 2), metal);
      ring.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(ring.geometry.attributes.position.count * 3).fill(0.32), 3));
      ring.position.set(x, 2, 0);
      const inner = new THREE.Mesh(new THREE.TorusGeometry(r - 1.6, 0.4, 5, 56).rotateY(Math.PI / 2), glow('#8fbcff', 1.5, false));
      ring.add(inner);
      this.rings.push(ring);
      this.ship.add(ring);
    }
    const core = new THREE.Mesh(new THREE.ConeGeometry(5.6, 34, 20, 1, true).rotateZ(Math.PI / 2).translate(-L * 0.5 - 17, 2, 0), glow('#a9ccff', 1.7, false));
    this.ship.add(core);

    // Frigates in their cradles, three houses' worth, and the lamps of the ship itself.
    const riders = new THREE.Group();
    (['lion', 'hawk', 'brute'] as const).forEach((style, rank) => {
      const model = shipModel(style);
      const [z, y] = RANKS[rank];
      const bodies = new THREE.InstancedMesh(model.far, hullMetal, CRADLES);
      const ports = new THREE.InstancedMesh(model.lamps, shipLamps(style), CRADLES);
      for (let i = 0; i < CRADLES; i++) {
        this.m.compose(this.v.set(this.cradleX(i), y, z), this.q.identity(), this.s.setScalar(0.4));
        bodies.setMatrixAt(i, this.m);
        ports.setMatrixAt(i, this.m);
      }
      riders.add(bodies, ports);
    });
    this.ship.add(riders);
    const lamps: THREE.Vector3[] = [];
    for (let i = 0; i <= N; i++) {
      const x = HOLD.from + (span * i) / N;
      for (const s of [1, -1]) {
        lamps.push(new THREE.Vector3(x, Math.sin(low) * (HOLD.r + 3), s * Math.cos(low) * (HOLD.r + 3)));
        lamps.push(new THREE.Vector3(x, 21, s * 17), new THREE.Vector3(x + 11, 21, s * 17));
      }
    }
    for (let x = -250; x < 250; x += 20) lamps.push(new THREE.Vector3(x, 33.5, 5), new THREE.Vector3(x, 33.5, -5));
    this.ship.add(lights(lamps, box(1.3, 1.3, 1.3), glow('#ffd59a', 2.1, false)));

    // Lighters, going to and fro between the hold and the world below.
    // Specks beside it: a blunt hull, two pods and a fin say enough.
    const lighter = new Kit();
    lighter.add(loft([{ x: -14, w: 3.4, up: 3, down: 3, square: 3 }, { x: 4, w: 4.6, up: 4, down: 3.6, square: 3 }, { x: 15, w: 1.6, up: 1, down: 1.6, y: -1 }], 8), '#a89c8a', { shade: [0.6, 1.1] });
    lighter.pair(box(15, 3.6, 3.6), '#6f675c', { at: [-5, -0.6, 6] });
    lighter.add(fin([[-13, 3], [-5, 3], [-12, 9], [-15, 9]], 0.8), '#6f675c');
    this.lighters = new THREE.InstancedMesh(lighter.build(), hullMetal, LIGHTERS);
    this.wakes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.75, 6, 5), glow('#bcd8ff', 2.2, false), LIGHTERS);
    this.lighters.frustumCulled = false;
    this.wakes.frustumCulled = false;
    // Prow to the left of the view from its event, where the card leaves it in sight.
    this.ship.rotation.y = Math.PI;
    this.group.add(this.ship, this.lighters, this.wakes);
    // Up in the sky, it throws no shadow anyone sees.
    this.group.traverse((o) => (o.userData.noShadow = true));
  }

  private cradleX(i: number): number {
    return HOLD.from + ((HOLD.to - HOLD.from) * (i + 0.5)) / CRADLES;
  }

  update(time: number): void {
    // A slow drift and roll: something this large barely seems to move.
    this.ship.position.x = Math.sin(time * 0.025) * 24;
    this.ship.rotation.x = Math.sin(time * 0.05) * 0.012;
    this.rings.forEach((r, i) => (r.rotation.x = time * 0.06 * (i % 2 ? -1 : 1)));

    // Each lighter drops out of the hold, runs out in a long curve, and comes back in.
    for (let i = 0; i < LIGHTERS; i++) {
      const seat = -0.9 + (1.8 * ((i * 7) % LIGHTERS)) / LIGHTERS;
      const at = (k: number, out: THREE.Vector3) => {
        const a = k * Math.PI * 2;
        const away = (1 - Math.cos(a)) / 2;
        return out.set(
          seat * 150 + this.ship.position.x + Math.sin(a) * (50 + (i % 5) * 16),
          -6 - away * (24 + (i % 4) * 11) - Math.sin(away * Math.PI) * 8,
          Math.sin(a * 0.5) * (i % 2 ? 1 : -1) * away * (70 + (i % 3) * 30),
        );
      };
      const k = (time * (0.012 + (i % 4) * 0.002) + i * 0.137) % 1;
      const p = at(k, this.v);
      const n = at((k + 0.004) % 1, this.s);
      this.q.setFromAxisAngle(this.up, Math.atan2(-(n.z - p.z), n.x - p.x));
      this.lighters.setMatrixAt(i, this.m.compose(p, this.q, this.s.setScalar(0.16)));
      this.wakes.setMatrixAt(i, this.m.makeTranslation(p.x, p.y, p.z));
    }
    this.lighters.instanceMatrix.needsUpdate = true;
    this.wakes.instanceMatrix.needsUpdate = true;
  }
}

/** A sphere of spice gas: orange, thick, brighter toward its middle, drifting. */
function gasChamber(at: THREE.Vector3, r: number): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vP;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal;
        vV = -mv.xyz;
        vP = position;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${AIR_GLSL}
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vP;
      void main() {
        float deep = max(dot(normalize(vN), normalize(vV)), 0.0);
        float swirl = air_n3(vP * 0.13 + vec3(0.0, uAirTime * 0.05, uAirTime * 0.03)) * 0.6 + air_n3(vP * 0.31 - uAirTime * 0.04) * 0.4;
        vec3 col = mix(vec3(0.3, 0.07, 0.01), vec3(1.05, 0.4, 0.08), pow(deep, 1.8) * smoothstep(0.2, 0.8, swirl) * 1.25);
        // The one inside it, a shadow in the gas.
        vec3 b = (vP - vec3(6.0, -1.0, 0.0)) / vec3(3.4, 5.6, 3.4);
        col *= 1.0 - 0.6 * smoothstep(1.3, 0.4, length(b.yz)) * deep;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 24), mat);
  mesh.position.copy(at);
  return mesh;
}

/** The ring the Emperor's frigates stand on, about the camp's centre: semi-axes and count. */
export const CAMP_RING = { x: 62, z: 44, frigates: 7 };
/** The hutment at its centre: its semi-axes on the ground. */
const HUT = { x: 31, z: 24, h: 13 };

/**
 * The Emperor's camp on the plain before Arrakeen: his lighter, and round its foot the great metal
 * hutment Herbert describes, storeys high, a tent of interlocking metal leaves; his frigates on
 * the ground in a ring about it, and the Sardaukar drawn up in their ranks between.
 */
export function buildImperialCamp(): THREE.Group {
  const g = new THREE.Group();
  const kit = new Kit();
  const silver = '#9a96a0';
  const dark = '#4a4650';
  const gilt = '#c0903f';

  // The tent: leaves of metal in three overlapping courses, rising to the lighter's hull.
  const tent = new THREE.Vector3();
  const LEAVES = 26;
  for (const [course, foot, top, y0, y1] of [
    [0, 1, 0.7, 0, 6.2],
    [1, 0.76, 0.46, 5, 10],
    [2, 0.5, 0.24, 9, HUT.h],
  ]) {
    for (let i = 0; i < LEAVES; i++) {
      const a = ((i + (course % 2) * 0.5) / LEAVES) * Math.PI * 2;
      const lap = 1 + (i % 2) * 0.035;
      const wide = (Math.PI / LEAVES) * 1.12;
      const p = (k: number, da: number, y: number) => tent.set(Math.cos(a + da) * HUT.x * k * lap, y, Math.sin(a + da) * HUT.z * k * lap).toArray();
      const leaf = new THREE.BufferGeometry();
      const A = p(foot, -wide, y0);
      const B = p(foot, wide, y0);
      const C = p(top, wide * 0.94, y1);
      const D = p(top, -wide * 0.94, y1);
      const M = p((foot + top) / 2 + 0.05, 0, (y0 + y1) / 2 + 0.5);
      leaf.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...M, ...B, ...B, ...M, ...C, ...C, ...M, ...D, ...D, ...M, ...A], 3));
      leaf.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(36), 3));
      kit.add(leaf, i % 2 ? silver : '#86828e', { shade: [0.62, 1.12] });
    }
  }
  // The lighter standing over it: a tall silver hull, ribbed, on a gilded collar.
  const spire = (r0: number, r1: number, y0: number, y1: number, paint: string, n = 20) =>
    kit.add(new THREE.CylinderGeometry(r1, r0, y1 - y0, n).translate(0, (y0 + y1) / 2, 0), paint, { smooth: true, shade: [0.8, 1.1] });
  spire(8.6, 8, 11, 14, gilt);
  spire(7, 8.4, 14, 20, silver);
  spire(8.4, 6.4, 20, 29, silver);
  spire(6.4, 2.4, 29, 37, silver);
  spire(2.4, 0.2, 37, 43, gilt, 10);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    kit.add(fin([[0, 0], [2.4, 1], [1.8, 11], [0, 16]], 0.5, 0.1), i % 2 ? gilt : dark, { at: [Math.cos(a) * 6.6, 15, Math.sin(a) * 6.6], turn: [0, -a, 0] });
  }
  // The way in, on the near side: a porch between two standards.
  kit.add(box(8, 7, 7), dark, { at: [0, 3.2, HUT.z + 0.5] });
  kit.add(fin([[-6, 6], [6, 6], [0, 9.6]], 8, 0.2), gilt, { at: [0, 0.8, HUT.z + 0.8] });
  for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.28, 0.4, 24, 8), dark, { at: [s * 8, 12, HUT.z + 4] });
  const metal = surface({ grain: 'hull', scale: 0.7, dust: 0.3, vertexColors: true, metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide });
  g.add(kit.mesh(metal));

  // His colours: gold on scarlet, hung from the standards.
  const pennant = new THREE.PlaneGeometry(3.4, 14, 3, 8);
  const pp = pennant.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.sin(pp.getY(i) * 0.6) * 0.5);
  pennant.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ color: '#8c2417', emissive: '#3a0c06', roughness: 0.9, side: THREE.DoubleSide });
  const band = new THREE.MeshStandardMaterial({ color: '#d2a04a', emissive: '#4a3210', roughness: 0.6, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const flag = new THREE.Mesh(pennant, cloth);
    flag.position.set(s * 8 + 2, 16, HUT.z + 4);
    const crest = new THREE.Mesh(new THREE.CircleGeometry(1.2, 20), band);
    crest.position.set(s * 8 + 2, 18.6, HUT.z + 5);
    g.add(flag, crest);
  }

  // Frigates in a ring, noses out, on their legs.
  const model = shipModel('lion');
  const hulls = new THREE.InstancedMesh(model.far, hullMetal, CAMP_RING.frigates);
  const ports = new THREE.InstancedMesh(model.lamps, shipLamps('lion'), CAMP_RING.frigates);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const S = 0.72;
  const lamps: THREE.Vector3[] = [];
  for (let k = 0; k < CAMP_RING.frigates; k++) {
    const a = (k / CAMP_RING.frigates) * Math.PI * 2;
    const x = Math.cos(a) * CAMP_RING.x;
    const z = Math.sin(a) * CAMP_RING.z;
    m.compose(new THREE.Vector3(x, 8.6 * S - 0.4, z), q.setFromAxisAngle(up, -a), new THREE.Vector3(S, S, S));
    hulls.setMatrixAt(k, m);
    ports.setMatrixAt(k, m);
    for (let i = 0; i < 6; i++) {
      const b = (i / 6) * Math.PI * 2;
      lamps.push(new THREE.Vector3(x + Math.cos(b) * 15, 0.5, z + Math.sin(b) * 9));
    }
  }
  // Lamps round the foot of the hutment too, and a light in its porch.
  for (let i = 0; i < 22; i++) lamps.push(new THREE.Vector3(Math.cos((i / 22) * Math.PI * 2) * HUT.x * 1.07, 0.6, Math.sin((i / 22) * Math.PI * 2) * HUT.z * 1.07));
  const porch = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5), glow('#ffbe72', 1.2));
  porch.position.set(0, 2.8, HUT.z + 4.1);
  const crest = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glow('#ffd36e', 2.4));
  crest.position.y = 43.4;
  g.add(hulls, ports, lights(lamps, box(0.8, 0.8, 0.8), glow('#ffcf8a', 2)), porch, crest);

  g.add(...sardaukar());
  return g;
}

/** The Emperor's legions, grey and in step, in blocks on the near side of the hutment. */
function sardaukar(): THREE.Object3D[] {
  const parts = figureGeometry();
  const spots: [number, number, number][] = [];
  for (const [cx, cz, yaw] of [
    [-24, 37, 0.25],
    [24, 37, -0.25],
    [-44, 8, 1.2],
    [44, 8, -1.2],
  ]) {
    for (let r = 0; r < 3; r++) {
      for (let f = 0; f < 6; f++) {
        const x = (f - 2.5) * 2.5;
        const z = (r - 1) * 2.7;
        spots.push([cx + x * Math.cos(yaw) + z * Math.sin(yaw), cz - x * Math.sin(yaw) + z * Math.cos(yaw), yaw]);
      }
    }
  }
  const grey = new THREE.MeshStandardMaterial({ color: '#80808c', roughness: 0.75 });
  const skin = new THREE.MeshStandardMaterial({ color: '#9a7a60', roughness: 0.8 });
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const s = new THREE.Vector3(3.4, 3.4, 3.4);
  return ([[parts.robe, grey], [parts.head, skin], [parts.hood, grey]] as const).map(([geo, mat]) => {
    const mesh = new THREE.InstancedMesh(geo, mat, spots.length);
    spots.forEach(([x, z, yaw], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, yaw), s)));
    return mesh;
  });
}
