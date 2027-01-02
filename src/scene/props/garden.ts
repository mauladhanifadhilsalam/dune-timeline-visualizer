import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Grove } from './grove';
import { Kit, batter, box, glow } from './kit';
import { Person } from './person';
import { surface } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;

const TURN = 30;
/** The ship comes up to the net, and is through it. */
const NEAR = 5;
const THROUGH = 9;
const AWAY = 15;
/** Seconds from the camera's arrival until it has got away. */
export const GARDEN_SEEN = 16;

/** The net: how wide and high, how far behind, and where in it the ship goes through (0..1 across and up). */
const NET = { w: 660, h: 176, y: 116, z: -250 };
const HOLE = new THREE.Vector2(0.4, 0.52);

const netVertex = /* glsl */ `
  uniform float uTime;
  varying vec2 vAt;
  varying float vSwell;
  void main() {
    vAt = uv;
    vec3 p = position;
    // Hung from nothing, and never still.
    float a = sin(p.x * 0.017 + uTime * 0.31) + sin(p.x * 0.039 - uTime * 0.23 + p.y * 0.02) * 0.6;
    p.z += a * 17.0 - (uv.x - 0.5) * (uv.x - 0.5) * 190.0;
    p.y += sin(p.x * 0.026 + uTime * 0.4) * 7.0 * uv.y;
    vSwell = a;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const netFragment = /* glsl */ `
  ${AIR_GLSL}
  uniform float uTime;
  uniform vec2 uHole;
  uniform float uOpen;
  uniform float uPower;
  varying vec2 vAt;
  varying float vSwell;
  void main() {
    vec2 p = (vAt - 0.5) * vec2(${NET.w.toFixed(1)}, ${NET.h.toFixed(1)});
    vec2 h = p - (uHole - 0.5) * vec2(${NET.w.toFixed(1)}, ${NET.h.toFixed(1)});
    float far = length(h);
    // It ripples as it hangs, so that no cord of it is straight.
    p += vec2(sin(p.y * 0.09 + uTime * 0.5 + vSwell), sin(p.x * 0.05 - uTime * 0.36)) * vec2(2.4, 3.4);
    // The cords are drawn aside from where something has gone through.
    p += normalize(h + 1e-3) * -uOpen * 24.0 * exp(-far * far / 900.0);
    vec2 q = vec2(p.x + p.y * 1.25, p.x - p.y * 1.25) / 6.4;
    vec2 d = abs(fract(q) - 0.5);
    vec2 wide = fwidth(q);
    vec2 cord = 1.0 - smoothstep(vec2(0.025), vec2(0.035) + wide * 1.4, 0.5 - d);
    float line = max(cord.x, cord.y) * min(1.0, 0.09 / max(wide.x, wide.y));
    float knot = smoothstep(0.86, 1.0, d.x + d.y);
    // An aurora: tall curtains of light that wander along it.
    float curtain = air_n2(vec2(vAt.x * 9.0 + uTime * 0.05 + vSwell * 0.16, uTime * 0.07));
    float rays = air_n2(vec2(vAt.x * 60.0 + vSwell * 0.5, vAt.y * 1.4 - uTime * 0.12));
    float sheet = smoothstep(0.32, 0.8, curtain) * (0.45 + 0.75 * rays);
    vec3 col = mix(vec3(0.24, 0.72, 0.56), vec3(0.42, 0.48, 0.95), smoothstep(0.3, 0.95, vAt.y + (curtain - 0.5) * 0.5));
    col = mix(col, vec3(0.95, 0.62, 0.42), smoothstep(0.42, 0.0, vAt.y) * 0.6);
    float torn = 1.0 - uOpen * (1.0 - smoothstep(9.0, 15.0, far));
    float rim = uOpen * exp(-pow((far - 17.0) / 5.0, 2.0));
    float edge = smoothstep(0.0, 0.2, vAt.y) * (1.0 - smoothstep(0.72, 1.0, vAt.y)) * smoothstep(0.0, 0.1, vAt.x) * (1.0 - smoothstep(0.9, 1.0, vAt.x));
    float light = (line * (0.035 + 0.3 * sheet) + knot * (0.05 + 0.5 * sheet) + sheet * 0.2) * torn + rim * (0.2 + 0.7 * line);
    gl_FragColor = vec4(col * light * edge * uPower, 1.0);
  }
`;

/** The beds they stand among: a long curve of each, near to far; what grows in it, and how high. */
const BEDS: { x: number; z: number; rx: number; rz: number; from: number; to: number; wide: number; tall: number; hues: string[] }[] = [
  { x: -14, z: 4, rx: 34, rz: 21, from: 0.25, to: 1.45, wide: 6, tall: 2, hues: ['#c08a96', '#dcc6b4', '#a85e74'] },
  { x: -14, z: 4, rx: 34, rz: 21, from: 1.75, to: 2.95, wide: 6, tall: 2.3, hues: ['#8782ae', '#b4aecb', '#6c6892'] },
  { x: -14, z: 4, rx: 36, rz: 23, from: 3.3, to: 4.5, wide: 7, tall: 3.8, hues: ['#d8b35c', '#e8d39a', '#c4863c'] },
  { x: -14, z: 4, rx: 36, rz: 23, from: 4.9, to: 6.05, wide: 7, tall: 3.4, hues: ['#b4483c', '#d98a6c', '#8e2f34'] },
];
const FLOWERS = 1500;
/** The rose they are at work on. */
const ROSE = new THREE.Vector3(-24, 0, 12);

/**
 * The last pages Frank Herbert wrote: an old man and an old woman in a flower garden, who are not what
 * they look like, talking over the ones who got away. Over their heads hangs the net that Duncan Idaho
 * saw round his ship, a mesh of light like an aurora; a point of light goes up to it, and through, and
 * is gone; and they look at the place, and at one another, and go back to the roses. Local frame as
 * other pieces.
 */
export class LastGarden {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly net: THREE.ShaderMaterial;
  private readonly ship: THREE.Sprite;
  private readonly wake: THREE.Sprite[];
  private readonly daniel = new Person({ cloak: '#4c5a70', hair: '#d8d4cc', skin: '#a07c64', reaches: true }, 9);
  private readonly marty = new Person({ cloak: '#6f7f5e', hair: '#e6e2da', skin: '#a8846c', mantle: '#c9bda4', reaches: true }, 8.3);

  constructor() {
    this.net = new THREE.ShaderMaterial({
      uniforms: { ...air, uTime: { value: 0 }, uHole: { value: HOLE }, uOpen: { value: 0 }, uPower: { value: 1 } },
      vertexShader: netVertex,
      fragmentShader: netFragment,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(NET.w, NET.h, 90, 10), this.net);
    sheet.position.set(0, NET.y, NET.z);
    sheet.frustumCulled = false;
    const mat = new THREE.SpriteMaterial({ map: haloTexture(), color: new THREE.Color('#fff0d6').multiplyScalar(2.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.ship = new THREE.Sprite(mat);
    this.wake = Array.from({ length: 16 }, () => new THREE.Sprite(mat));
    this.group.add(sheet, this.ship, ...this.wake);

    this.group.add(...flowers(), this.house());
    const trees: [number, number, number][] = [[-62, -30, 0.75], [-78, -8, 0.7], [52, -44, 0.8], [66, -22, 0.72], [-30, -62, 0.85], [20, -68, 0.8], [88, -40, 0.9], [-96, -36, 0.9]];
    for (const form of [0, 1]) {
      const here = trees.filter((_, i) => i % 2 === form);
      const grove = new Grove(form ? 'slender' : 'broad', form ? 0 : 1, here.length, 0);
      here.forEach(([x, z, k], i) => grove.put(i, x, -0.4, z, x, k));
      grove.commit();
      this.group.add(grove.group);
    }
    this.group.add(this.daniel.group, this.marty.group);
  }

  /** Where they live, or seem to: a small house with a light on, a path of flat stones, a low wall, a barrow and a basket. */
  private house(): THREE.Group {
    const out = new THREE.Group();
    const kit = new Kit();
    const [x, z] = [-48, -34];
    kit.add(batter(22, 14, 9.5, 21.6, 13.6), '#cfc6b4', { at: [x, -0.4, z], shade: [0.75, 1.05] });
    kit.add(new THREE.CylinderGeometry(9.6, 9.6, 25, 3, 1).rotateZ(Math.PI / 2).rotateX(-Math.PI / 6).scale(1, 0.62, 1), '#6d5444', { at: [x, 11.9, z], shade: [0.75, 1.1] });
    kit.add(batter(2.6, 2.6, 9, 2.2, 2.2), '#a89c88', { at: [x + 6.5, 10, z - 1] });
    kit.add(box(3.6, 6.6, 0.5), '#53443a', { at: [x + 1, 3.3, z + 7.1] });
    for (const s of [-1, 1]) kit.add(box(4, 0.5, 0.8), '#efe8da', { at: [x + 1 + s * 6.4, 3.4, z + 7.2] });
    // Beams to grow things over, before the door.
    for (const [px, pz] of [[-3.5, 10], [5.5, 10], [-3.5, 15], [5.5, 15]]) kit.add(box(0.6, 8, 0.6), '#7a624c', { at: [x + px, 4, z + pz] });
    for (let i = 0; i < 5; i++) kit.add(box(11, 0.5, 0.5), '#7a624c', { at: [x + 1, 8.2, z + 9.6 + i * 1.4] });
    const rand = rng(5);
    for (let i = 0; i < 26; i++) {
      const u = i / 25;
      const px = THREE.MathUtils.lerp(x + 1, -14, u) + Math.sin(u * 5) * 4;
      const pz = THREE.MathUtils.lerp(z + 9, 28, u);
      kit.add(new THREE.CylinderGeometry(1.5 + rand() * 0.4, 1.6 + rand() * 0.4, 0.35, 7), '#a79f90', { at: [px + (rand() - 0.5), 0.1, pz], turn: [0, rand() * 3, 0] });
    }
    // The wall along the back, of field stone.
    for (let i = 0; i < 64; i++) {
      const a = Math.PI * (1.04 + (i / 63) * 0.92);
      for (let r = 0; r < 2; r++) kit.add(new THREE.DodecahedronGeometry(1.35 + rand() * 0.4, 0), r ? '#a0988a' : '#8b8478', { at: [-14 + Math.cos(a) * 62 + rand(), 0.7 + r * 1.6, Math.sin(a) * 44 - 4 + rand()], turn: [rand() * 3, rand() * 3, 0], scale: [1.1, 0.72, 0.9] });
    }
    // The barrow, and what they have cut.
    kit.add(batter(5, 3.4, 2, 6.2, 4.4), '#5e6d58', { at: [-9, 1.4, 16], turn: [0, 0.5, 0.06] });
    kit.add(new THREE.TorusGeometry(1.1, 0.26, 6, 14), '#3d3a36', { at: [-5.6, 1.1, 14.2], turn: [0, 0.5, 0] });
    for (const s of [-1, 1]) kit.add(new THREE.CylinderGeometry(0.16, 0.16, 6.5, 6).rotateZ(Math.PI / 2), '#8a6a4a', { at: [-12.4 + s * 0.8, 2.6, 17.7 + s * 1.5], turn: [0, 0.5, -0.12] });
    kit.add(new THREE.SphereGeometry(1, 10, 6), '#5b6b3c', { at: [-9, 3.4, 16], scale: [2.6, 1, 1.9], smooth: true });
    kit.add(new THREE.CylinderGeometry(1.5, 1.1, 1.5, 12, 1), '#9a7a50', { at: [-31, 0.8, 18] });
    kit.add(new THREE.SphereGeometry(1.2, 10, 6), '#b7607a', { at: [-31, 1.6, 18], scale: [1, 0.6, 1], smooth: true });
    out.add(kit.mesh(surface({ grain: 'plain', vertexColors: true, roughness: 0.9 })));
    const window = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 3, 0.4), glow('#ffcf8a', 1.5), 2);
    const m = new THREE.Matrix4();
    [-1, 1].forEach((s, i) => window.setMatrixAt(i, m.makeTranslation(x + 1 + s * 6.4, 5.3, z + 7.05)));
    out.add(window);
    return out;
  }

  /** The ship's way: up from behind the trees, slower as the net takes hold, and then out and off. */
  private course(t: number, out: THREE.Vector3): number {
    const hx = (HOLE.x - 0.5) * NET.w;
    const hy = NET.y + (HOLE.y - 0.5) * NET.h;
    if (t < THROUGH) {
      const u = THREE.MathUtils.clamp(t / THROUGH, 0, 1);
      const k = ease(u, 0, 0.62) * 0.86 + ease(u, 0.86, 1) * 0.14;
      out.set(hx + 92 * (1 - k), hy - 128 * (1 - k) ** 0.8, NET.z + 74 * (1 - k));
      return 9 + 6 * ease(t, NEAR, THROUGH);
    }
    const k = (t - THROUGH) / (AWAY - THROUGH);
    out.set(hx - 170 * k * k - 20 * k, hy + 150 * k * k + 26 * k, NET.z - 400 * k);
    return 15 * Math.max(1 - k, 0) ** 0.7;
  }

  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    const u = this.net.uniforms;
    u.uTime.value = time;
    u.uOpen.value = ease(t, THROUGH - 0.7, THROUGH + 0.25) * (1 - ease(t, THROUGH + 5, THROUGH + 13));
    // It brightens as it closes on what is coming, flares, and sinks back.
    u.uPower.value = 1 + 0.5 * ease(t, NEAR - 1, THROUGH) * (1 - ease(t, THROUGH, THROUGH + 3)) + 0.5 * Math.max(0, 1 - Math.abs(t - THROUGH) * 2.4);
    const flying = t > 0.3 && t < AWAY;
    this.ship.visible = flying;
    if (flying) this.ship.scale.setScalar(this.course(t, this.ship.position) * (0.92 + 0.08 * Math.sin(time * 23)));
    this.wake.forEach((w, i) => {
      const at = t - 0.07 * (i + 1);
      w.visible = flying && at > 0.3;
      if (w.visible) w.scale.setScalar(this.course(at, w.position) * 0.5 * (1 - i / 17));
    });

    // At the roses; then he sees it and points; she straightens up; they say what they have to say; and back to work.
    const seen = ease(t, NEAR + 0.6, NEAR + 1.6) * (1 - ease(t, AWAY + 4, AWAY + 5.6));
    const hers = ease(t, NEAR + 1.8, NEAR + 3) * (1 - ease(t, AWAY + 2.6, AWAY + 4.4));
    const talk = ease(t, AWAY - 1, AWAY) * (1 - ease(t, AWAY + 4, AWAY + 5));
    const rake = Math.sin(time * 1.7) * (1 - seen);
    // Up at the hole, with their backs to us.
    const up = Math.PI + 0.12;
    this.daniel.stand(ROSE.x + 9.5, 0.1, ROSE.z - 2, THREE.MathUtils.lerp(-1.35, -up + 0.05, seen) + talk * 1.35, 0.2 * (1 - seen) + rake * 0.06 - 0.16 * seen * (1 - talk), 0);
    if (this.daniel.arm) this.daniel.arm.rotation.set(-0.8 - 0.25 * rake - 1.35 * ease(t, NEAR + 1.4, NEAR + 2.4) * (1 - ease(t, THROUGH + 2.5, THROUGH + 4)) + 0.6 * talk, 0, 0.1);
    const snip = Math.sin(time * 2.3) * (1 - hers);
    this.marty.stand(ROSE.x - 7, 0.1 - 1.3 * (1 - hers), ROSE.z + 1.4, THREE.MathUtils.lerp(1.5, up, hers) - talk * 1.5, 0.42 * (1 - hers) - 0.15 * hers * (1 - talk) + snip * 0.03, talk * Math.sin(time * 3.4) * 0.05);
    if (this.marty.arm) this.marty.arm.rotation.set(-1.15 + snip * 0.18 + 0.75 * hers - 0.3 * talk, 0, 0);
  }
}

/** The flowers: a stem with a few leaves, and a head on it, some thousand and a half, in their beds; and one big rose. */
function flowers(): THREE.Object3D[] {
  const rand = rng(1985);
  const stem = new Kit();
  stem.add(new THREE.CylinderGeometry(0.03, 0.05, 1, 3, 1, true).translate(0, 0.5, 0), '#4d6b36', { smooth: true });
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    stem.add(new THREE.ConeGeometry(0.13, 0.62, 3, 1).translate(0, 0.31, 0), i % 2 ? '#5b7a3e' : '#44602f', { at: [0, 0.08 + i * 0.13, 0], turn: [Math.sin(a) * 1, 0, Math.cos(a) * 1], shade: [0.7, 1.15] });
  }
  const head = new Kit().add(new THREE.IcosahedronGeometry(0.21, 0), '#ffffff', { at: [0, 1, 0], scale: [1, 0.72, 1], shade: [0.62, 1.15] });
  const green = surface({ grain: 'plain', vertexColors: true, roughness: 0.9 });
  const stems = new THREE.InstancedMesh(stem.build(), green, FLOWERS);
  const heads = new THREE.InstancedMesh(head.build(), green, FLOWERS);
  const o = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < FLOWERS; i++) {
    const bed = BEDS[i % BEDS.length];
    const u = rand();
    const a = bed.from + (bed.to - bed.from) * u;
    // Narrower toward each end of the bed, and the tallest along its middle.
    const across = (rand() + rand() - 1) * bed.wide * Math.sin(Math.PI * Math.min(u * 0.9 + 0.05, 1)) ** 0.5;
    const r = 1 + across / bed.rx;
    o.position.set(bed.x + Math.cos(a) * bed.rx * r, 0, bed.z + Math.sin(a) * bed.rz * r);
    o.rotation.set((rand() - 0.5) * 0.3, rand() * 6.3, (rand() - 0.5) * 0.3);
    const tall = bed.tall * (0.62 + rand() * 0.5) * (1 - 0.3 * Math.abs(across / bed.wide));
    o.scale.set(2.2 + rand() * 0.6, tall, 2.2 + rand() * 0.6);
    o.updateMatrix();
    stems.setMatrixAt(i, o.matrix);
    // Its head is as wide as it is, however tall the stem.
    const top = o.position.y + tall * 0.98;
    const wide = 2.1 + rand() * 1.6;
    o.position.y = top - wide;
    o.scale.setScalar(wide);
    o.updateMatrix();
    heads.setMatrixAt(i, o.matrix);
    // They keep to their colours along the bed, a drift of each.
    heads.setColorAt(i, c.set(bed.hues[Math.floor(u * 3 + (rand() - 0.5) * 0.9 + 3) % 3]).offsetHSL(0, 0, (rand() - 0.5) * 0.08));
  }
  const kit = new Kit();
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    const r = Math.sqrt(i / 26) * 3;
    const y = 2 + (1 - r / 3) * 2.8 + rand();
    kit.add(new THREE.IcosahedronGeometry(1.3, 0), i % 3 ? '#3f5a30' : '#55723c', { at: [ROSE.x + Math.cos(a) * r, y * 0.8, ROSE.z + Math.sin(a) * r], turn: [i, i * 2, 0], shade: [0.6, 1.1] });
    if (i % 2) kit.add(new THREE.IcosahedronGeometry(0.62, 1), i % 4 === 1 ? '#c25a70' : '#e3b6b0', { at: [ROSE.x + Math.cos(a) * (r + 1), y * 0.8 + 0.9, ROSE.z + Math.sin(a) * (r + 1)], scale: [1, 0.8, 1], smooth: true });
  }
  return [stems, heads, kit.mesh(green)];
}
