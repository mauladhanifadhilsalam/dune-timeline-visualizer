import * as THREE from 'three';
import { PLACES, type Place } from '../../data/arrakis';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Kit, batter, dome, glow, lights } from '../props/kit';
import { surface } from '../props/surface';
import { SCALE, type Land } from './ground';

const MUD = ['#b98a62', '#a97a55', '#c49a70', '#9d6f4d'];
const ROCK = ['#8f5d41', '#a56e4d', '#7d4f38'];
type Rand = () => number;

/** What the places are built up from: painted parts, lit windows, and the glow over them. */
interface Yard {
  kit: Kit;
  land: Land;
  windows: THREE.Vector3[];
  glows: { at: THREE.Vector3; size: number }[];
}

/** A block of houses, its foot well in the ground, with a lit window or two on the side that faces the page. */
function house(y: Yard, rand: Rand, x: number, z: number, w: number, h: number, paint = MUD[Math.floor(rand() * MUD.length)]): void {
  const g = y.land.at(x, z);
  const d = w * (0.75 + rand() * 0.5);
  const turn = (rand() - 0.5) * 0.5;
  y.kit.add(batter(w, d, h + 2, w * 0.86, d * 0.86), paint, { at: [x, g - 2, z], turn: [0, turn, 0], shade: [0.6, 1.1] });
  if (rand() < 0.22) y.kit.add(dome(w * 0.36, 12, 5), paint, { at: [x, g + h, z], smooth: true });
  else if (rand() < 0.4) y.kit.add(batter(w * 0.5, d * 0.5, h * 0.4), paint, { at: [x + (rand() - 0.5) * w * 0.3, g + h, z], turn: [0, turn, 0] });
  if (rand() < 0.55) y.windows.push(new THREE.Vector3(x + (rand() - 0.5) * w * 0.5, g + h * (0.35 + rand() * 0.35), z + d * 0.47 + 0.1));
}

/** A city: blocks close round its middle and thinning outward, the tallest at the heart of it. */
function city(y: Yard, rand: Rand, { x, z }: THREE.Vector3, wide: number, tall: number, n: number): void {
  for (let i = 0; i < n; i++) {
    // Evenly over the ground (a sunflower's seeds), jostled a little, with streets left between.
    const k = Math.sqrt((i + 3.5) / (n + 3.5));
    const a = i * 2.39996 + rand() * 0.25;
    if (Math.abs(Math.sin(a * 1.5)) < 0.12) continue;
    const s = 3 + rand() * 2.4;
    house(y, rand, x + Math.cos(a) * k * wide, z + Math.sin(a) * k * wide * 0.84, s, 1.2 + (1 - k) * tall * (0.5 + rand() * 0.8) + rand() * 1.4);
  }
  y.glows.push({ at: new THREE.Vector3(x, y.land.at(x, z) + tall * 0.7, z), size: wide * 2.5 });
}

/** Arrakeen's great house, stepped back as it rises. */
function keep(y: Yard, { x, z }: THREE.Vector3): void {
  const g = y.land.at(x, z);
  const k = 1.6;
  const [wall, pale] = ['#a5714f', '#c08c62'];
  const part = (geo: THREE.BufferGeometry, paint: string, dx: number, h: number, dz: number, shade: [number, number]) => y.kit.add(geo, paint, { at: [x + dx * k, g + h * k, z + dz * k], scale: k, shade });
  part(batter(12, 10, 8, 10.4, 8.6), wall, 0, -2, 0, [0.6, 1]);
  part(batter(7.6, 6.8, 9, 6, 5.4), pale, 0, 5, 0, [0.7, 1.05]);
  part(batter(4.2, 4, 9, 2.8, 2.7), wall, 0, 13.4, 0, [0.7, 1.1]);
  part(new THREE.ConeGeometry(1.7, 5, 8), pale, 0, 24.6, 0, [0.8, 1.2]);
  for (const [dx, dz] of [[-5, 3.8], [5, 3.8], [-5, -3.8], [5, -3.8]]) part(batter(2.3, 2.3, 13, 1.6, 1.6), pale, dx, -1, dz, [0.65, 1.1]);
  for (const [dx, h, dz] of [[-2.6, 3.4, 4.9], [0, 3.2, 4.9], [2.6, 3.4, 4.9], [-1.4, 9.4, 3.2], [1.4, 9.4, 3.2], [0, 11.6, 3], [0, 17, 1.9], [0, 19.6, 1.7]]) y.windows.push(new THREE.Vector3(x + dx * k, g + h * k, z + dz * k));
}

/** Carthag, which the Harkonnens built: tanks, stacks, and a field for their ships. */
function works(y: Yard, rand: Rand, { x, z }: THREE.Vector3): void {
  const iron = ['#5d4a45', '#74594e'];
  for (const [dx, dz, r] of [[-25, 8, 6.6], [-31, -3, 4.8]]) {
    y.kit.add(new THREE.CylinderGeometry(r, r * 1.08, 1.8, 20), iron[0], { at: [x + dx, y.land.at(x + dx, z + dz) + 0.4, z + dz] });
    y.kit.add(new THREE.CylinderGeometry(r * 0.72, r * 0.72, 0.3, 20), iron[1], { at: [x + dx, y.land.at(x + dx, z + dz) + 1.4, z + dz] });
    y.windows.push(new THREE.Vector3(x + dx, y.land.at(x + dx, z + dz) + 1.9, z + dz));
  }
  for (let i = 0; i < 9; i++) {
    const [px, pz] = [x + (i % 3) * 5 - 5, z + Math.floor(i / 3) * 4.8 - 6];
    const h = 9 + rand() * 10;
    y.kit.add(i % 2 ? new THREE.CylinderGeometry(1.2, 1.8, h, 12).translate(0, h / 2, 0) : batter(4.2, 3.8, h * 0.85, 3.2, 2.8), iron[i % 2], { at: [px, y.land.at(px, pz), pz], shade: [0.7, 1.15] });
    if (i % 2 === 0) y.windows.push(new THREE.Vector3(px, y.land.at(px, pz) + h * 0.5, pz + 1.9));
  }
}

/** A stand of rock with the dark mouth of a cave in it, and a lamp just inside. */
function mouth(y: Yard, rand: Rand, { x, z }: THREE.Vector3, size: number): void {
  const g = y.land.at(x, z + size * 0.5);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.98 + (i / 8) * 1.04);
    const s = size * (0.5 + rand() * 0.34) * (1 + 0.5 * Math.sin((i / 8) * Math.PI));
    y.kit.add(new THREE.DodecahedronGeometry(s, 0), ROCK[i % 3], { at: [x + Math.cos(a) * size * 1.05, g + s * 0.42, z + Math.sin(a) * size * 0.55], turn: [rand() * 3, rand() * 3, rand()], scale: [1, 1.15 + rand() * 0.4, 0.9], shade: [0.7, 1.1] });
  }
  y.kit.add(new THREE.CircleGeometry(size * 0.52, 14, 0, Math.PI), '#0c0605', { at: [x, g - 0.4, z + size * 0.62], scale: [1.1, 1.8, 1], turn: [-0.3, 0, 0] });
  // The lamps along the way in.
  for (const [dx, up] of [[-0.2, 0.2], [0.2, 0.2], [0, 0.46]]) y.windows.push(new THREE.Vector3(x + dx * size, g + up * size, z + size * (0.66 - up * 0.3)));
  y.glows.push({ at: new THREE.Vector3(x, g + size * 0.5, z + size * 0.7), size: size * 3 });
}

/** The pyramid of rock that Leto's skull is kept in, and the flame before it. */
function shrine(y: Yard, { x, z }: THREE.Vector3): void {
  const g = y.land.at(x, z);
  for (let i = 0; i < 4; i++) y.kit.add(batter(11 - i * 2.5, 10 - i * 2.3, 3, 9.6 - i * 2.5, 8.7 - i * 2.3), i % 2 ? '#d8bd97' : '#c3a37b', { at: [x, g - 2 + i * 2.7, z], shade: [0.75, 1.1] });
  y.kit.add(new THREE.ConeGeometry(1.5, 4.4, 4), '#e8d6b6', { at: [x, g + 10.6, z], turn: [0, Math.PI / 4, 0] });
  y.windows.push(new THREE.Vector3(x, g + 2, z + 5.4));
  y.glows.push({ at: new THREE.Vector3(x, g + 3.4, z + 6), size: 15 });
}

/** The places people live, small on the land and lit as evening comes on; and the lights, to be dimmed and raised. */
export function buildSites(land: Land): { group: THREE.Group; glow: THREE.Color } {
  const y: Yard = { kit: new Kit(), land, windows: [], glows: [] };
  const spot = (p: Place) => new THREE.Vector3(p.at[0] * SCALE, 0, -p.at[1] * SCALE);
  for (const p of PLACES) {
    const at = spot(p);
    const rand = rng(8840 + p.id.length * 31 + p.id.charCodeAt(0) * 7);
    if (p.id === 'arrakeen') {
      // The city lies below its house, in the shelter of the wall.
      keep(y, at);
      city(y, rand, at.clone().add(new THREE.Vector3(-9, 0, 10)), 33, 6, 190);
    } else if (p.kind === 'city') {
      works(y, rand, at);
      city(y, rand, at.clone().add(new THREE.Vector3(7, 0, 4)), 31, 4.6, 140);
    } else if (p.kind === 'village') {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        house(y, rand, at.x + Math.cos(a) * (1.2 + i) * 1.15, at.z + Math.sin(a) * (1.2 + i) * 0.95, 2.3 + rand() * 1.2, 1.4 + rand() * 1.4);
      }
      y.glows.push({ at: at.clone().setY(land.at(at.x, at.z) + 2.4), size: 19 });
    } else if (p.kind === 'sietch') mouth(y, rand, at, 7.4);
    else if (p.kind === 'cave') mouth(y, rand, at, 5.4);
    else if (p.kind === 'shrine') shrine(y, at);
  }
  const group = new THREE.Group();
  group.add(y.kit.mesh(surface({ grain: 'masonry', scale: 0.6, dust: 0.3, vertexColors: true, roughness: 0.92 })));
  group.add(lights(y.windows, new THREE.BoxGeometry(0.62, 0.78, 0.5), glow('#ffbf74', 3.2)));
  const color = new THREE.Color('#ff9f4e');
  const halo = haloTexture();
  for (const { at, size } of y.glows) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.material.color = color;
    s.position.copy(at);
    s.scale.setScalar(size);
    group.add(s);
  }
  return { group, glow: color };
}
