import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AIR_GLSL, breathe } from './air';
import { ECO_COMMON, MAX_PADS, eco, polylineDistance, type RiverCourse } from './ecology';
import { fbm, rng, valueNoise } from './noise';
import { PATH_HALF_X, landX, pathZ } from './path';

/**
 * Leto II's green Arrakis: woods with clearings in them, a forest along the far bank of the Idaho
 * River and round the Sareer, open meadow between the path and the water, and scrub, rough grass and
 * reeds under it all. `plan` decides what grows where, and is only sums; `createForest` draws it.
 */

export type Species = 'pine' | 'broad' | 'slender' | 'palm' | 'scrub' | 'grass' | 'reed';

export interface Plant {
  kind: Species;
  x: number;
  y: number;
  z: number;
  /** How far the river's plain lowers the ground here, while the river is there. */
  drop: number;
  size: number;
  yaw: number;
  lean: number;
  seed: number;
  /** How closely it is ever looked at: 0 beside the path, 2 on the horizon. */
  tier: 0 | 1 | 2;
}

/** A strip of ground kept clear of trees: from a point on the path out to a scene, widening to it. */
export interface Sightline {
  from: THREE.Vector2;
  to: THREE.Vector2;
  /** Half-width where it leaves the path, and where it reaches the scene. */
  near: number;
  far: number;
}

export interface Circle {
  x: number;
  z: number;
  r: number;
}

/** What the forest is planted round. */
export interface ForestSite {
  /** The bare ground, and the ground with the river's plain levelled. */
  ground: (x: number, z: number) => number;
  levelled: (x: number, z: number) => number;
  /** Where along x the reign is told, which is where the forest is seen from. */
  reign: [number, number];
  river: Omit<RiverCourse, 'amount'> | null;
  road: [THREE.Vector2, THREE.Vector2] | null;
  /** The walled desert, by its wall. */
  sareer: Circle | null;
  /** Ground something stands on. */
  clearings: Circle[];
  sightlines: Sightline[];
}

const ss = THREE.MathUtils.smoothstep;

/** How far to either side of the reign, and how deep behind the path, the forest is planted in full. */
const ASIDE = 560;
const DEEP = 860;
/** Between the river and the path: this far from its banks there is only meadow and scrub. */
const MEADOW = 88;

function inSightline(x: number, z: number, lines: readonly Sightline[]): boolean {
  return lines.some((l) => {
    const dx = l.to.x - l.from.x;
    const dz = l.to.y - l.from.y;
    const len2 = dx * dx + dz * dz;
    if (len2 < 1) return false;
    const k = ((x - l.from.x) * dx + (z - l.from.y) * dz) / len2;
    if (k < 0 || k > 1) return false;
    const off = Math.abs((x - l.from.x) * dz - (z - l.from.y) * dx) / Math.sqrt(len2);
    return off < l.near + (l.far - l.near) * k;
  });
}

/** Whether the river lies between here and the path. */
function acrossWater(x: number, z: number, pts: readonly THREE.Vector2[]): boolean {
  const home = pathZ(x);
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]];
    if (x < Math.min(a.x, b.x) || x > Math.max(a.x, b.x) || Math.abs(b.x - a.x) < 1e-6) continue;
    const at = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
    if (at > z && at < home) return true;
  }
  return false;
}

/** What grows where. The same for the same site, every time. */
export function plan(site: ForestSite): Plant[] {
  const out: Plant[] = [];
  const rand = rng(13725);
  const [x0, x1] = site.reign;
  const banks = site.river ? site.river.halfWidth + site.river.bank : 0;
  /** Metres beyond the river's banks; below nothing, in the water. */
  const dry = (x: number, z: number) => (site.river ? polylineDistance(x, z, site.river.points) - banks : Infinity);
  const road = (x: number, z: number) => (site.road ? polylineDistance(x, z, site.road) : Infinity);
  const taken = (x: number, z: number, room: number) =>
    road(x, z) < 17 + room ||
    site.clearings.some((c) => Math.hypot(x - c.x, z - c.z) < c.r + room) ||
    (site.sareer !== null && Math.hypot(x - site.sareer.x, z - site.sareer.z) < site.sareer.r + room);

  const put = (kind: Species, x: number, z: number, size: number, tier: Plant['tier'], lean = 0.05) => {
    const y = site.ground(x, z);
    out.push({ kind, x, y, z, drop: y - site.levelled(x, z), size, yaw: rand() * Math.PI * 2, lean: (rand() - 0.5) * 2 * lean, seed: rand(), tier });
  };

  /** How much of the ground trees cover, 0 to 1: groves and clearings, thick by the water and the wall. */
  const cover = (x: number, z: number): number => {
    const d = pathZ(x) - z;
    if (d < 40 && d > -150) return 0;
    const w = dry(x, z);
    if (w < 6) return 0;
    const stand = fbm(landX(x) * 0.0085 + 3.1, z * 0.0085 - 7.7, 3);
    let c = ss(stand, 0.43, 0.53);
    if (d < 0) return c * 0.45;
    const far = site.river !== null && acrossWater(x, z, site.river.points);
    // The near bank is left open, but for a grove here and there: the river is seen over it.
    if (!far && w < MEADOW) return 0;
    if (!far && w < MEADOW + 90) c = ss(stand, 0.52, 0.57);
    if (far && w < 260) c = Math.max(c, ss(stand, 0.28, 0.4));
    if (site.sareer) c = Math.max(c, ss(stand, 0.32, 0.44) * (1 - ss(Math.hypot(x - site.sareer.x, z - site.sareer.z) - site.sareer.r, 120, 230)));
    return c;
  };

  // Trees, on a loose grid so that no two stand in one another: closer together near the path, and
  // bigger and wider apart toward the horizon, where only the tops of them show.
  for (const [step, from, to] of [[12.5, -330, 430], [20, 430, DEEP]] as const) {
    for (let x = x0 - ASIDE; x < x1 + ASIDE; x += step) {
      for (let d = from; d < to; d += step) {
        const px = x + (rand() - 0.5) * step * 0.95;
        const pz = pathZ(px) - d + (rand() - 0.5) * step * 0.95;
        const pick = rand();
        const grown = rand();
        const c = cover(px, pz);
        if (pick > c || taken(px, pz, 8) || inSightline(px, pz, site.sightlines)) continue;
        const deep = pathZ(px) - pz;
        const w = dry(px, pz);
        // At the edge of a wood the trees are younger, and there is scrub under them.
        const edge = 1 - ss(c, 0.25, 0.9);
        const kin = fbm(landX(px) * 0.006 + 51, pz * 0.006 - 23, 2) + (rand() - 0.5) * 0.3;
        let kind: Species = kin < 0.47 ? 'pine' : kin < 0.6 ? 'broad' : 'slender';
        if (w < 40 && rand() < 0.5) kind = rand() < 0.45 ? 'palm' : 'slender';
        const tier = deep > 430 ? 2 : deep < 0 || deep > 125 ? 1 : 0;
        if (edge > 0.5 && grown < 0.4) kind = 'scrub';
        const size = (0.72 + grown * 0.55) * (1 - edge * 0.25) * (tier === 2 ? 1.25 : 1);
        put(kind, px, pz, size, kind === 'scrub' && tier === 2 ? 1 : tier);
      }
    }
  }

  // The rest of the stretch any time scale could give his reign: a plain wood along the path.
  for (let x = -PATH_HALF_X * 0.1; x < PATH_HALF_X; x += 24) {
    if (x > x0 - ASIDE && x < x1 + ASIDE) continue;
    for (let d = -330; d < 330; d += 24) {
      const px = x + (rand() - 0.5) * 22;
      const pz = pathZ(px) - d + (rand() - 0.5) * 22;
      if (d < 46 && d > -150) continue;
      if (rand() < ss(fbm(landX(px) * 0.0085, pz * 0.0085, 3), 0.4, 0.55)) put(rand() < 0.6 ? 'pine' : 'broad', px, pz, 0.75 + rand() * 0.55, d > 0 && d < 200 ? 1 : 2);
    }
  }

  // Open ground, along the part of the path the reign is seen from: scrub in drifts, palms near the
  // water, and rough grass right up to the path and under the camera.
  for (let x = x0 - 130; x < x1 + 150; x += 6.5) {
    for (let d = -58; d < 260; d += 6.5) {
      const px = x + (rand() - 0.5) * 6;
      const pz = pathZ(px) - d + (rand() - 0.5) * 6;
      const roll = rand();
      const w = dry(px, pz);
      if (w < 2 || taken(px, pz, 1) || Math.abs(pz - pathZ(px)) < 3) continue;
      const drift = fbm(landX(px) * 0.021 + 9, pz * 0.021 + 4, 3);
      const watched = inSightline(px, pz, site.sightlines);
      if (d > 22 && !watched && roll < 0.2 * ss(drift, 0.5, 0.64)) put('scrub', px, pz, 0.5 + rand() * 0.55, d < 90 ? 0 : 1, 0.1);
      else if (d > 60 && !watched && w > 8 && w < 46 && roll > 0.972) put('palm', px, pz, 0.75 + rand() * 0.4, 0, 0.12);
      else if (d < 150 && roll < 0.24 + 0.5 * ss(1 - drift, 0.42, 0.62)) put('grass', px, pz, 0.6 + rand() * 0.9, 0, 0.1);
    }
  }

  // Scrub along the front of the forest over the water, so the eye does not run in under the trees.
  for (let x = x0 - 60; x < x1 + 200; x += 9) {
    for (let d = 150; d < 520; d += 9) {
      const px = x + (rand() - 0.5) * 8;
      const pz = pathZ(px) - d + (rand() - 0.5) * 8;
      const w = dry(px, pz);
      if (w < 6 || w > 120 || !site.river || !acrossWater(px, pz, site.river.points) || taken(px, pz, 3)) continue;
      if (rand() < 0.34 * ss(fbm(landX(px) * 0.021 + 9, pz * 0.021 + 4, 3), 0.42, 0.58)) put('scrub', px, pz, 0.6 + rand() * 0.6, 1, 0.1);
    }
  }

  // Reeds with their feet in the river.
  if (site.river) {
    const pts = site.river.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      const len = a.distanceTo(b);
      const [nx, nz] = [-(b.y - a.y) / len, (b.x - a.x) / len];
      for (let s = 0; s < len; s += 2.6) {
        for (const side of [-1, 1]) {
          const off = side * (site.river.halfWidth + 1 + rand() * 9);
          const x = a.x + ((b.x - a.x) * s) / len + nx * off;
          const z = a.y + ((b.y - a.y) * s) / len + nz * off;
          if (fbm(landX(x) * 0.03, z * 0.03, 2) < 0.47 || road(x, z) < 15 || polylineDistance(x, z, pts) < site.river.halfWidth) continue;
          put('reed', x, z, 0.7 + rand() * 0.6, 0, 0.08);
        }
      }
    }
  }
  return out;
}

// ------------------------------------------------------------------------------------------ trees

interface Clump {
  at: [number, number, number];
  r: [number, number, number];
}

/** A colour on every vertex, and in `leaf` whether it is foliage: 0 wood, 1 a crown, 0.6 fronds, 0.5 blades (which do not fall). */
function paint(geo: THREE.BufferGeometry, leaf: number, color: (x: number, y: number, z: number) => THREE.Color): THREE.BufferGeometry {
  const pos = geo.attributes.position;
  const c = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) color(pos.getX(i), pos.getY(i), pos.getZ(i)).toArray(c, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('leaf', new THREE.BufferAttribute(new Float32Array(pos.count).fill(leaf), 1));
  geo.deleteAttribute('uv');
  return geo;
}

/** A trunk or a limb: a tapering tube along points. */
function limb(points: [number, number, number][], r0: number, r1: number, sides: number, hex: string): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  const at = points.map((p) => new THREE.Vector3(...p));
  at.forEach((p, i) => {
    const r = r0 + ((r1 - r0) * i) / (at.length - 1);
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      pos.push(p.x + Math.cos(a) * r, p.y, p.z + Math.sin(a) * r);
      if (i === at.length - 1) continue;
      const [q, n] = [i * sides, (k + 1) % sides];
      idx.push(q + k, q + k + sides, q + n, q + n, q + k + sides, q + n + sides);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const base = new THREE.Color(hex);
  return paint(geo, 0, (_x, y) => base.clone().multiplyScalar(0.75 + 0.02 * Math.min(y, 15)));
}

/**
 * The crown: masses of leaves, each a lumpy ball. They are lit as one round crown rather than as
 * separate balls, and are darker low down and inside, where the light does not reach.
 */
function crown(clumps: Clump[], detail: number, dark: string, light: string): THREE.BufferGeometry {
  const lo = Math.min(...clumps.map((c) => c.at[1] - c.r[1]));
  const hi = Math.max(...clumps.map((c) => c.at[1] + c.r[1]));
  const wide = Math.max(...clumps.map((c) => Math.hypot(c.at[0], c.at[2]) + c.r[0]));
  const mid = new THREE.Vector3(0, lo + (hi - lo) * 0.38, 0);
  const [d, l] = [new THREE.Color(dark), new THREE.Color(light)];
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const parts = clumps.map(({ at, r }, k) => {
    const raw = new THREE.IcosahedronGeometry(1, detail);
    raw.deleteAttribute('uv');
    raw.deleteAttribute('normal');
    const ball = mergeVertices(raw);
    const pos = ball.attributes.position;
    const normals = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const lump = 0.66 + 0.7 * valueNoise(v.x * 1.9 + k * 7.3 + v.z * 0.8, v.y * 1.9 + k * 3.1 - v.z * 1.7);
      n.set(v.x / r[0], v.y / r[1], v.z / r[2]).normalize();
      v.set(at[0] + v.x * r[0] * lump, at[1] + v.y * r[1] * lump, at[2] + v.z * r[2] * lump);
      pos.setXYZ(i, v.x, v.y, v.z);
      n.multiplyScalar(0.62).add(v.clone().sub(mid).normalize().multiplyScalar(0.6)).normalize().toArray(normals, i * 3);
    }
    ball.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    return paint(ball, 1, (x, y, z) => {
      const up = (y - lo) / (hi - lo);
      const out = Math.min(Math.hypot(x, z) / wide, 1);
      // Each clump's own underside is in its own shade.
      const under = ss((y - at[1]) / r[1], -0.9, 0.5);
      return d.clone().lerp(l, Math.min(0.12 + up * 0.5 + out * 0.2, 1) * (0.5 + 0.5 * under));
    });
  });
  return mergeGeometries(parts);
}

/** Blades from one root: rough grass, or reeds. Lit from above, like the ground they stand on. */
function blades(count: number, tall: number, spread: number, width: number, root: string, tip: string, seed: number): THREE.BufferGeometry {
  const rand = rng(seed);
  const pos: number[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand();
    const h = tall * (0.6 + rand() * 0.5);
    const out = spread * (0.35 + rand() * 0.75);
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const [bx, bz] = [cx * spread * 0.18, cz * spread * 0.18];
    const [mx, mz] = [bx + cx * out * 0.35, bz + cz * out * 0.35];
    const w = width * (0.7 + rand() * 0.6);
    pos.push(bx - cz * w, 0, bz + cx * w, bx + cz * w, 0, bz - cx * w, mx + cz * w * 0.7, h * 0.6, mz - cx * w * 0.7);
    pos.push(bx - cz * w, 0, bz + cx * w, mx + cz * w * 0.7, h * 0.6, mz - cx * w * 0.7, mx - cz * w * 0.7, h * 0.6, mz + cx * w * 0.7);
    pos.push(mx - cz * w * 0.7, h * 0.6, mz + cx * w * 0.7, mx + cz * w * 0.7, h * 0.6, mz - cx * w * 0.7, bx + cx * out, h, bz + cz * out);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  const [r, t] = [new THREE.Color(root), new THREE.Color(tip)];
  return mergeVertices(paint(geo, 0.5, (_x, y) => r.clone().lerp(t, Math.min(y / tall, 1))));
}

/** A date palm: a leaning, ringed trunk and a head of drooping fronds, each folded along its spine. */
function palm(): THREE.BufferGeometry {
  const rand = rng(77);
  const top = new THREE.Vector3(1.5, 14.5, 0.4);
  const trunk = limb([[0, 0, 0], [0.35, 4, 0.1], [0.85, 9, 0.2], [top.x, top.y, top.z]], 0.62, 0.4, 6, '#7a6248');
  const pos: number[] = [];
  const N = 13;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + rand() * 0.3;
    const rise = i % 2 ? 2.3 : 0.7;
    const long = 5.6 + rand() * 1.4;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const at = (k: number): [THREE.Vector3, number] => [
      new THREE.Vector3(top.x + cx * long * k, top.y + rise * Math.sin(k * 2.4) - k * k * (4.6 - rise * 0.7), top.z + cz * long * k),
      Math.sin(Math.min(k * 1.25 + 0.12, 1) * Math.PI) * 0.95 + 0.05,
    ];
    for (let s = 0; s < 4; s++) {
      const [[p, w], [q, v]] = [at(s / 4), at((s + 1) / 4)];
      for (const side of [-1, 1]) {
        const [px, pz] = [p.x - cz * w * side, p.z + cx * w * side];
        const [qx, qz] = [q.x - cz * v * side, q.z + cx * v * side];
        const [py, qy] = [p.y - w * 0.55, q.y - v * 0.55];
        const quad = side > 0 ? [p.x, p.y, p.z, q.x, q.y, q.z, px, py, pz, px, py, pz, q.x, q.y, q.z, qx, qy, qz] : [p.x, p.y, p.z, px, py, pz, q.x, q.y, q.z, px, py, pz, qx, qy, qz, q.x, q.y, q.z];
        pos.push(...quad);
      }
    }
  }
  const head = new THREE.BufferGeometry();
  head.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  // Lit as one spreading head, from above: a frond's own faces look every way.
  const n = new THREE.Vector3();
  const normals: number[] = [];
  for (let i = 0; i < pos.length; i += 3) n.set((pos[i] - top.x) * 0.16, 1, (pos[i + 2] - top.z) * 0.16).normalize().toArray(normals, i);
  head.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  const [d, l] = [new THREE.Color('#2f4420'), new THREE.Color('#7d9145')];
  paint(head, 0.6, (x, _y, z) => d.clone().lerp(l, Math.min(Math.hypot(x - top.x, z - top.z) / 5, 1)));
  return mergeGeometries([trunk, mergeVertices(head)]);
}

/** Masses of leaves scattered through a crown: `at(u)` gives where, and how big, going up it. */
function scatter(count: number, seed: number, at: (u: number, rand: () => number) => Clump): Clump[] {
  const rand = rng(seed);
  return Array.from({ length: count }, (_, i) => at(count === 1 ? 0.5 : i / (count - 1), rand));
}

/** The trees, full grown, as they are drawn at each tier. Each comes in two forms, so that a wood is not one tree over and over. */
function model(kind: Species, tier: Plant['tier'], form: number): THREE.BufferGeometry {
  const detail = tier === 0 ? 1 : 0;
  const sides = tier === 0 ? 6 : 3;
  const many = [1, 0.8, 0.45][tier];
  // Fewer masses, each the bigger for it, so a tree fills the same space at every tier.
  const fat = [1, 1.14, 1.42][tier];
  const n = (full: number) => Math.max(Math.round(full * many), 3);
  switch (kind) {
    case 'pine': {
      // A shore pine: a bent red trunk, bare below, and a ragged, spreading head.
      const bend = (y: number) => Math.sin(y * 0.13 + form * 2.6) * 1.5 - form * 0.75;
      const clumps = scatter(n(12), 5 + form * 8, (u, rand) => {
        const y = (form ? 13 : 10) + u * (form ? 11 : 15) + (rand() - 0.5) * 3;
        const a = u * 31 + rand() * 2.4;
        const out = Math.sin(Math.min(u * (form ? 0.75 : 1) + 0.3, 1) * Math.PI) * (form ? 6 : 4.6) * (0.35 + rand() * 0.85);
        const r = (1.9 + rand() * 1.9 - u * 0.5) * fat;
        return { at: [bend(y) + Math.cos(a) * out, y, Math.sin(a) * out], r: [r * (0.95 + rand() * 0.5), r * (0.62 + rand() * 0.3), r * (0.95 + rand() * 0.5)] };
      });
      const trunk = limb([0, 7, 14, 21, 25].slice(0, tier === 2 ? 4 : 5).map((y) => [bend(y), y, 0]), 0.75, 0.2, sides, '#6d4a34');
      const arms = tier ? [] : clumps.slice(0, 5).map((c) => limb([[bend(c.at[1] - 2), c.at[1] - 2.4, 0], [c.at[0], c.at[1] - 0.6, c.at[2]]], 0.28, 0.12, 4, '#6d4a34'));
      return mergeGeometries([trunk, ...arms, crown(clumps, detail, '#1a2c1c', '#587a42')]);
    }
    case 'broad': {
      // Broad and round, on a short trunk that forks.
      const clumps = scatter(n(11), 23 + form * 6, (u, rand) => {
        const a = u * 23 + rand();
        const ring = Math.sin(Math.min(u * 1.15 + 0.1, 1) * Math.PI);
        const r = (2.9 + rand() * 1.7) * fat;
        const wide = (form ? 6.4 : 5) * (0.75 + rand() * 0.4);
        return { at: [Math.cos(a) * ring * wide, 9 + u * (form ? 8 : 11), Math.sin(a) * ring * wide], r: [r, r * 0.82, r] };
      });
      const trunk = limb([[0, 0, 0], [0.2, 4, 0.1], [0.1, 8, 0]], 0.95, 0.6, sides, '#74604a');
      const arms = tier ? [] : [0.4, 2.5, 4.6].map((a) => limb([[0.1, 6.5, 0], [Math.cos(a) * 2, 10, Math.sin(a) * 2], [Math.cos(a) * 3.8, 13.5, Math.sin(a) * 3.8]], 0.45, 0.16, 5, '#74604a'));
      return mergeGeometries([trunk, ...arms, crown(clumps, detail, '#203414', '#78983f')]);
    }
    case 'slender': {
      // Tall and narrow, on a pale stem: the kind planted along water.
      const clumps = scatter(n(9), 41 + form, (u, rand) => {
        const y = 7 + u * 22;
        const a = u * 19 + rand();
        const r = (2.7 - Math.abs(u - 0.35) * 2.1) * fat;
        return { at: [Math.cos(a) * 0.9, y, Math.sin(a) * 0.9], r: [r, r * 1.5, r] };
      });
      const trunk = limb([[0, 0, 0], [0.2, 10, 0], [0.1, 24, 0.1]], 0.5, 0.18, sides, '#a3957c');
      return mergeGeometries([trunk, crown(clumps, detail, '#263a20', '#84a05c')]);
    }
    case 'scrub': {
      // Tamarisk and broom: many stems, no trunk, a dusty green.
      const clumps = scatter(n(6), 59, (u, rand) => {
        const a = u * 13 + rand();
        const out = u < 0.2 ? 0.4 : 2.4 + rand();
        const r = (2.1 + rand() * 0.8) * fat;
        return { at: [Math.cos(a) * out, 2 + rand() * 2.4, Math.sin(a) * out], r: [r, r * 0.9, r] };
      });
      return crown(clumps, detail, '#2a3420', '#8b935a');
    }
    case 'palm':
      return palm();
    case 'grass':
      return blades(11, 2.3, 1.9, 0.16, '#46602a', '#96994f', 3);
    case 'reed':
      return blades(8, 5.4, 1.5, 0.16, '#465626', '#9d985a', 4);
  }
}

/** What is left of a tree when its leaves are gone, beside the trunk it had: dead limbs, reaching up and out. */
function bones(kind: Species, tier: Plant['tier'], form: number): THREE.BufferGeometry {
  const rand = rng(91 + form * 13);
  const count = [13, 7, 5][tier];
  const sides = tier ? 3 : 4;
  // The first of them on the trunk, the last, how far out they reach and how steeply they climb.
  const [y0, y1, reach, climb, hex, stem] = (
    {
      pine: [form ? 12 : 9, 24, form ? 6.5 : 5, 0.35, '#6b5746', 0.3],
      broad: [5.5, 9, 7.5, 1.05, '#75685a', 0.42],
      slender: [7, 23, 2.6, 1.5, '#a09680', 0.2],
    } as Record<string, [number, number, number, number, string, number]>
  )[kind];
  const mid = (y: number) => (kind === 'pine' ? Math.sin(y * 0.13 + form * 2.6) * 1.5 - form * 0.75 : 0.15);
  const out: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const u = i / (count - 1);
    const y = y0 + (y1 - y0) * u;
    const a = i * 2.4 + rand() * 0.9;
    const long = reach * (0.55 + rand() * 0.6) * (kind === 'broad' ? 1 : 1.15 - 0.6 * u);
    const at = (k: number, up: number, turn = 0): [number, number, number] => [mid(y) + Math.cos(a + turn) * long * k, y + long * climb * up, Math.sin(a + turn) * long * k];
    // Each bends upward along its length; some fork.
    out.push(limb(tier === 2 ? [at(0, 0), at(1, 1)] : [at(0, 0), at(0.55, 0.36), at(1, 1.05)], stem * (1.15 - 0.4 * u), 0.05, sides, hex));
    if (tier === 0 || i % 2) out.push(limb([at(0.5, 0.33), at(0.95, 0.5 + 0.4 * rand(), 0.55 * (i % 2 ? 1 : -1))], stem * 0.55, 0.04, 3, hex));
  }
  return mergeGeometries(out);
}

/**
 * One of the forest's trees for a scene to plant itself, painted (`color`), in two parts so that it can
 * lose the one and keep the other: its leaves, and its trunk with the limbs that show without them.
 */
export function sceneTree(kind: 'pine' | 'broad' | 'slender', form: number, tier: Plant['tier'] = 1): { leaves: THREE.BufferGeometry; wood: THREE.BufferGeometry } {
  const tree = model(kind, tier, form);
  const { index, leaves } = sortLeaves(tree);
  const part = (g: THREE.BufferGeometry, from: number, to: number) => {
    const out = g.clone();
    out.setIndex(index.slice(from, to));
    const bare = out.toNonIndexed();
    bare.deleteAttribute('leaf');
    return bare;
  };
  const limbs = bones(kind, tier, form).toNonIndexed();
  limbs.deleteAttribute('leaf');
  return { leaves: part(tree, 0, leaves), wood: mergeGeometries([part(tree, leaves, index.length), limbs]) };
}

/** One of the forest's trees long dead: its trunk and what limbs it kept, for a scene to stand up or lay down. */
export function deadTree(kind: 'pine' | 'broad', form: number): THREE.BufferGeometry {
  const tree = model(kind, 0, form);
  const { index, leaves } = sortLeaves(tree);
  tree.setIndex(index.slice(leaves));
  const geo = mergeGeometries([tree, bones(kind, 0, form)]).toNonIndexed();
  geo.deleteAttribute('leaf');
  return geo;
}

/**
 * A tree as it is drawn: all of it in one geometry, of which only one run of triangles is ever drawn.
 * First a far simpler tree, to throw its shadow, and then the tree itself; and each in the same
 * order, its leaves, its wood, and the dead limbs that show once the leaves have gone. So either can
 * be drawn alive, dying or bare. In indices, where each of those begins; all 0 for what has no parts.
 */
interface Drawn {
  full: THREE.BufferGeometry;
  shadow: { wood: number; dead: number };
  tree: { leaves: number; wood: number; dead: number };
}

/** The leaves of a model first, and then the rest of it. */
function sortLeaves(geo: THREE.BufferGeometry): { index: number[]; leaves: number } {
  const leaf = geo.attributes.leaf;
  const old = Array.from(geo.index!.array);
  const tri = (keep: (v: number) => boolean) => old.filter((_, i) => keep(leaf.getX(old[i - (i % 3)])));
  const crown = tri((v) => v > 0.25);
  return { index: [...crown, ...tri((v) => v <= 0.25)], leaves: crown.length };
}

function inParts(kind: Species, tier: Plant['tier'], form: number): Drawn {
  const parts = (t: Plant['tier']) => {
    const tree = model(kind, t, form);
    const { index, leaves } = sortLeaves(tree);
    tree.setIndex(index);
    return { geo: kind === 'scrub' ? tree : mergeGeometries([tree, bones(kind, t, form)]), wood: leaves, dead: index.length };
  };
  const [far, near] = [parts(2), parts(tier)];
  const from = far.geo.index!.count;
  return { full: mergeGeometries([far.geo, near.geo]), shadow: { wood: far.wood, dead: far.dead }, tree: { leaves: from, wood: from + near.wood, dead: from + near.dead } };
}

// ---------------------------------------------------------------------------------------- drawing

/** Grows each plant with the green, sets it down on the river's plain, and moves the leaves in the wind. */
function growing(shader: THREE.WebGLProgramParametersWithUniforms, sway: boolean): void {
  Object.assign(shader.uniforms, eco);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      ${ECO_COMMON}
      uniform vec4 uPads[${MAX_PADS}];
      // Where on the path it stands beside, its own number, how far the river's plain drops it, and
      // whether it grows low: grass, reeds and scrub, not a tree.
      attribute vec4 aPlant;
      attribute float leaf;
      varying vec3 vTree;
      varying float vLeaf;
      varying float vSeed;
      varying float vDry;
      // One dead tree in four comes down: how far over it is.
      mat2 felled(float dry) {
        float a = (1.0 - aPlant.w) * step(0.74, fract(aPlant.y * 17.0)) * smoothstep(0.0, 0.2, dry - 0.3 - 0.25 * aPlant.y) * 1.45;
        return mat2(cos(a), -sin(a), sin(a), cos(a));
      }`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `#include <beginnormal_vertex>
      objectNormal.xy = felled(wilting(aPlant.x)) * objectNormal.xy;`,
    )
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      {
        float g = uGreenVis * greenBand(aPlant.x);
        vDry = wilting(aPlant.x);
        // Grass, reeds and scrub go first, one here and one there; of the trees, some come down.
        g *= 1.0 - aPlant.w * smoothstep(0.0, 0.25, vDry * 1.15 - 0.2 - aPlant.y * 0.8);
        vec2 root = instanceMatrix[3].xz;
        for (int i = 0; i < ${MAX_PADS}; i++)
          if (uPads[i].z > 0.0) g *= smoothstep(uPads[i].z * 0.8, uPads[i].z, length(root - uPads[i].xy));
        vTree = position * length(instanceMatrix[0].xyz);
        vLeaf = leaf;
        vSeed = aPlant.y;
        ${sway ? 'transformed.xz += leaf * position.y * position.y * 0.0011 * vec2(sin(uSway * 1.3 + aPlant.y * 40.0 + position.x), sin(uSway * 1.05 + aPlant.y * 31.0 + position.z));' : ''}
        transformed *= clamp(g * 1.5 - aPlant.y * 0.5, 0.0, 1.0);
        transformed.xy = felled(vDry) * transformed.xy;
        transformed.y -= aPlant.z * uRiver.z / length(instanceMatrix[1].xyz);
      }`,
    );
}

/** `grain`: how fine the leaves are drawn, which is as fine as they can be seen from where they are seen. */
function foliage(grain: number, sheet: boolean): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: sheet ? THREE.DoubleSide : THREE.FrontSide });
  mat.customProgramCacheKey = () => `forest ${grain} ${sheet}`;
  mat.onBeforeCompile = (shader) => {
    breathe(shader);
    growing(shader, true);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${AIR_GLSL}
        varying vec3 vTree;
        varying float vLeaf;
        varying float vSeed;
        varying float vDry;`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        float bunch = 0.5;
        float fine = 0.5;
        if (vLeaf > 0.25) {
          vec3 at = vTree * ${grain.toFixed(2)} + vSeed * 57.0;
          bunch = air_n3(at);
          fine = air_n3(at * 2.7 + 11.0);
          ${
            sheet
              ? ''
              : /* glsl */ `// Leaves stand out from the edge of a mass of them, with sky between.
          float edge = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          if (edge < 0.08 + 0.42 * fine * bunch + 0.14 * fine) discard;`
          }
          diffuseColor.rgb *= 0.46 + 0.4 * bunch + 0.72 * smoothstep(0.28, 0.72, fine);
          // No two trees are quite one green, and the last of them are brown.
          float hue = fract(vSeed * 7.13);
          diffuseColor.rgb *= mix(vec3(0.86, 0.98, 1.0), vec3(1.22, 1.04, 0.8), hue);
          float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, lum * vec3(1.75, 1.05, 0.5), smoothstep(0.0, 0.5, vDry) * (0.6 + 0.4 * hue));
          // Then they fall, a branch at a time.
          if (vLeaf > 0.55 && vDry > 0.2 && bunch * 0.65 + fine * 0.35 < smoothstep(0.2, 0.9, vDry + (hue - 0.5) * 0.2)) discard;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        ${
          sheet
            ? /* glsl */ `// Both sides of a blade are lit alike.
        if (vLeaf > 0.25) normal = normalize(vNormal);`
            : 'if (vLeaf > 0.75) normal = normalize(normal + (vec3(bunch, fine, 1.0 - bunch) - 0.5) * 0.8);'
        }`,
      );
  };
  return mat;
}

/** A forest, cut into pieces along the path so that only what is green and in view is drawn. */
export interface Forest {
  group: THREE.Group;
  plant: (site: ForestSite, tAtX: (x: number) => number) => void;
  /** Leave out the pieces nothing grows in just now. */
  show: () => void;
}

const CELL = 260;
/** The drought at which the last leaves are off the trees, and need not be drawn. */
const BARE = 0.88;

const formOf = (p: Plant) => (p.kind === 'pine' || p.kind === 'broad' || p.kind === 'slender' ? Math.floor(p.seed * 97) % 2 : 0);

/** The ground under the trees, as a map of how shaded it is, for the terrain to darken and litter it. */
function forestFloor(plants: readonly Plant[]): void {
  const trees = plants.filter((p) => p.kind === 'pine' || p.kind === 'broad' || p.kind === 'slender' || p.kind === 'scrub');
  if (!trees.length) return;
  const N = 1024;
  const [x0, x1] = [Math.min(...trees.map((p) => p.x)) - 20, Math.max(...trees.map((p) => p.x)) + 20];
  const [z0, z1] = [Math.min(...trees.map((p) => p.z)) - 20, Math.max(...trees.map((p) => p.z)) + 20];
  const [sx, sz] = [N / (x1 - x0), N / (z1 - z0)];
  const light = new Float32Array(N * N).fill(1);
  for (const p of trees) {
    const r = (p.kind === 'scrub' ? 5.5 : 10) * p.size;
    const [cx, cz] = [(p.x - x0) * sx, (p.z - z0) * sz];
    for (let j = Math.max(Math.floor(cz - r * sz), 0); j <= Math.min(cz + r * sz, N - 1); j++) {
      for (let i = Math.max(Math.floor(cx - r * sx), 0); i <= Math.min(cx + r * sx, N - 1); i++) {
        const d = Math.hypot((i + 0.5 - cx) / sx, (j + 0.5 - cz) / sz) / r;
        if (d < 1) light[j * N + i] *= 1 - 0.72 * (1 - d * d) * (1 - d * d);
      }
    }
  }
  const map = new THREE.DataTexture(Uint8Array.from(light, (v) => (1 - v) * 255), N, N, THREE.RedFormat);
  map.minFilter = THREE.LinearFilter;
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  eco.uWoods.value?.dispose();
  eco.uWoods.value = map;
  eco.uWoodsAt.value.set(x0, z0, 1 / (x1 - x0), 1 / (z1 - z0));
}

export function createForest(): Forest {
  const group = new THREE.Group();
  group.name = 'forest';
  const cells: { mesh: THREE.InstancedMesh; from: number; to: number }[] = [];
  // One for each tier, and one for what is flat: palms, grass and reeds.
  const leaves = [foliage(1.15, false), foliage(0.62, false), foliage(0.36, false)];
  const sheet = foliage(0.9, true);
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  shade.onBeforeCompile = (shader) => growing(shader, false);

  return {
    group,
    plant(site, tAtX) {
      for (const c of cells) {
        group.remove(c.mesh);
        c.mesh.geometry.dispose();
        c.mesh.dispose();
      }
      cells.length = 0;
      const sorted = new Map<string, Plant[]>();
      const plants = plan(site);
      forestFloor(plants);
      for (const p of plants) {
        const key = `${p.kind} ${p.tier} ${formOf(p)} ${Math.floor(p.x / CELL)}`;
        const list = sorted.get(key);
        if (list) list.push(p);
        else sorted.set(key, [p]);
      }
      const models = new Map<string, Drawn>();
      const m = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      for (const list of sorted.values()) {
        const { kind, tier } = list[0];
        const form = formOf(list[0]);
        const flat = kind === 'palm' || kind === 'grass' || kind === 'reed';
        const low = kind === 'scrub' || kind === 'grass' || kind === 'reed';
        const name = flat ? kind : `${kind} ${tier} ${form}`;
        // Far scrub throws no shadow of its own: the forest floor is dark under it already.
        const shades = tier < (kind === 'scrub' ? 1 : 2) && kind !== 'grass' && kind !== 'reed';
        if (!models.has(name)) models.set(name, flat ? { full: model(kind, tier, form), shadow: { wood: 0, dead: 0 }, tree: { leaves: 0, wood: 0, dead: 0 } } : inParts(kind, tier, form));
        const { full, shadow, tree } = models.get(name)!;
        const geo = full.clone();
        const data = new Float32Array(list.length * 4);
        const mesh = new THREE.InstancedMesh(geo, flat ? sheet : leaves[tier], list.length);
        let [from, to] = [Infinity, -Infinity];
        list.forEach((p, i) => {
          const t = tAtX(p.x);
          from = Math.min(from, t);
          to = Math.max(to, t);
          data.set([t, p.seed, p.drop, low ? 1 : 0], i * 4);
          q.setFromEuler(e.set(p.lean, p.yaw, p.lean * 0.6));
          const wide = p.size * (0.9 + 0.25 * ((p.seed * 13) % 1));
          mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y - 0.7 * p.size, p.z), q, new THREE.Vector3(wide, p.size, wide)));
        });
        geo.setAttribute('aPlant', new THREE.InstancedBufferAttribute(data, 4));
        mesh.computeBoundingSphere();
        mesh.name = `forest ${name}`;
        mesh.castShadow = shades;
        if (tree.leaves) {
          mesh.onBeforeRender = () => {
            const dry = eco.uDrought.value;
            const start = dry > BARE && !low ? tree.wood : tree.leaves;
            geo.setDrawRange(start, dry > 0.02 ? Infinity : tree.dead - start);
          };
          mesh.onBeforeShadow = () => (eco.uDrought.value > 0.5 && !low ? geo.setDrawRange(shadow.wood, tree.leaves - shadow.wood) : geo.setDrawRange(0, shadow.dead));
        }
        mesh.receiveShadow = true;
        mesh.customDepthMaterial = shade;
        cells.push({ mesh, from, to });
        group.add(mesh);
      }
      this.show();
    },
    show() {
      const b = eco.uGreen.value;
      const reach = eco.uGreenReach.value;
      group.visible = eco.uGreenVis.value > 0.005;
      for (const c of cells) c.mesh.visible = c.to > b.x - reach.x && c.from < b.w + reach.y;
    },
  };
}
