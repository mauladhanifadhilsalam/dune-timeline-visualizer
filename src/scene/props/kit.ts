import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export interface PartOptions {
  at?: [number, number, number];
  /** Euler angles, radians. */
  turn?: [number, number, number];
  scale?: number | [number, number, number];
  /** Keep the shape's own rounded normals; otherwise every face is flat. */
  smooth?: boolean;
  /** How light the part is at its foot and at its top: things are darkest where they meet the ground. */
  shade?: [number, number];
}

/**
 * Builds a model out of simple painted shapes and hands it back as one geometry, so that a thing
 * of two hundred parts is still one draw call. Paint is per vertex; use a material with
 * `vertexColors`.
 */
export class Kit {
  private readonly parts: THREE.BufferGeometry[] = [];
  private readonly m = new THREE.Matrix4();
  private readonly c = new THREE.Color();

  add(geo: THREE.BufferGeometry, paint: THREE.ColorRepresentation, o: PartOptions = {}): this {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    if (!o.smooth) g.computeVertexNormals();
    const p = g.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(p.count * 3);
    this.c.set(paint);
    const [low, high] = o.shade ?? [1, 1];
    g.computeBoundingBox();
    const y0 = g.boundingBox!.min.y;
    const tall = Math.max(g.boundingBox!.max.y - y0, 1e-6);
    for (let i = 0; i < p.count; i++) {
      const k = low + (high - low) * ((p.getY(i) - y0) / tall);
      colors[i * 3] = this.c.r * k;
      colors[i * 3 + 1] = this.c.g * k;
      colors[i * 3 + 2] = this.c.b * k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const s = o.scale ?? 1;
    this.m.compose(
      new THREE.Vector3(...(o.at ?? [0, 0, 0])),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.turn ?? [0, 0, 0]))),
      typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
    );
    g.applyMatrix4(this.m);
    // A mirrored part is wound inside out: turn its triangles round.
    if (this.m.determinant() < 0) flip(g);
    this.parts.push(g);
    return this;
  }

  /** The same part on both sides, mirrored across the long (X) axis. */
  pair(geo: THREE.BufferGeometry, paint: THREE.ColorRepresentation, o: PartOptions = {}): this {
    this.add(geo, paint, o);
    const [x, y, z] = o.at ?? [0, 0, 0];
    const [a, b, c] = o.turn ?? [0, 0, 0];
    const s = o.scale ?? 1;
    const [sx, sy, sz] = typeof s === 'number' ? [s, s, s] : s;
    return this.add(geo, paint, { ...o, at: [x, y, -z], turn: [-a, -b, c], scale: [sx, sy, -sz] });
  }

  get empty(): boolean {
    return this.parts.length === 0;
  }

  /**
   * The model as it looks from far off: only the parts at least `least` across both ways, without
   * its rails, rods and rivets. Leaves the parts for `build`.
   */
  far(least: number): THREE.BufferGeometry {
    const size = new THREE.Vector3();
    return mergeGeometries(
      this.parts.filter((p) => {
        p.computeBoundingBox();
        const [, second] = p.boundingBox!.getSize(size).toArray().sort((a, b) => b - a);
        return second >= least;
      }),
    );
  }

  build(): THREE.BufferGeometry {
    const g = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    this.parts.length = 0;
    return g;
  }

  mesh(material: THREE.Material): THREE.Mesh {
    return new THREE.Mesh(this.build(), material);
  }
}

function flip(g: THREE.BufferGeometry): void {
  for (const a of Object.values(g.attributes) as THREE.BufferAttribute[]) {
    const n = a.itemSize;
    const v = a.array as Float32Array;
    for (let i = 0; i < a.count; i += 3) {
      for (let k = 0; k < n; k++) {
        const t = v[(i + 1) * n + k];
        v[(i + 1) * n + k] = v[(i + 2) * n + k];
        v[(i + 2) * n + k] = t;
      }
    }
  }
}

export const box = (w: number, h: number, d: number): THREE.BufferGeometry => new THREE.BoxGeometry(w, h, d);

/**
 * A block standing on y = 0 whose walls lean in as they rise, as mud brick and desert stone are
 * built: its size at the foot and at the top.
 */
export function batter(w0: number, d0: number, h: number, w1 = w0 * 0.86, d1 = d0 * 0.86): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setXYZ(i, p.getX(i) * (w0 + (w1 - w0) * y), y * h, p.getZ(i) * (d0 + (d1 - d0) * y));
  }
  return g;
}

/** A dome standing on y = 0. */
export const dome = (r: number, around = 24, up = 9): THREE.BufferGeometry =>
  new THREE.SphereGeometry(r, around, up, 0, Math.PI * 2, 0, Math.PI / 2);

/** One rib of a lofted hull: where it stands along X, and the shape of the hull there. */
export interface Rib {
  x: number;
  /** Half the width, and the height above and below the rib's middle. */
  w: number;
  up: number;
  down: number;
  /** Height of its middle. */
  y?: number;
  /** 2 is an ellipse; higher is squarer. */
  square?: number;
}

/** A hull stretched over ribs, nose along +X, closed at both ends. */
export function loft(ribs: Rib[], around = 24): THREE.BufferGeometry {
  const pos: number[] = [];
  const idx: number[] = [];
  for (const r of ribs) {
    const e = 2 / (r.square ?? 2);
    for (let k = 0; k < around; k++) {
      const a = ((k + 0.5) / around) * Math.PI * 2;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const z = Math.sign(c) * Math.abs(c) ** e * r.w;
      const y = Math.sign(s) * Math.abs(s) ** e * (s > 0 ? r.up : r.down);
      pos.push(r.x, (r.y ?? 0) + y, z);
    }
  }
  const up = ribs.length > 1 && ribs[1].x > ribs[0].x;
  const tri = (a: number, b: number, c: number) => (up ? idx.push(a, c, b) : idx.push(a, b, c));
  for (let i = 0; i < ribs.length - 1; i++) {
    for (let k = 0; k < around; k++) {
      const n = (k + 1) % around;
      const a = i * around + k;
      const b = i * around + n;
      tri(a, b, a + around);
      tri(b, b + around, a + around);
    }
  }
  for (const [i, face] of [
    [0, false],
    [ribs.length - 1, true],
  ] as const) {
    const c = pos.length / 3;
    pos.push(ribs[i].x, ribs[i].y ?? 0, 0);
    for (let k = 0; k < around; k++) {
      const a = i * around + k;
      const b = i * around + ((k + 1) % around);
      if (face) tri(c, a, b);
      else tri(c, b, a);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flat fin or wing: an outline in the XY plane, given thickness along Z, centred on it. */
export function fin(outline: [number, number][], thick: number, bevel = 0): THREE.BufferGeometry {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const depth = Math.max(thick - bevel * 2, 0.01);
  return new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1,
  }).translate(0, 0, -depth / 2);
}

/** Lamps, windows, anything that gives its own light: brighter than 1 feeds the glow. */
export const glow = (hex: THREE.ColorRepresentation, k: number, fog = true): THREE.MeshBasicMaterial =>
  new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(k), fog });

/** Many small lights of one size and colour, as one draw call. */
export function lights(at: readonly THREE.Vector3[], geo: THREE.BufferGeometry, material: THREE.Material): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geo, material, Math.max(at.length, 1));
  const m = new THREE.Matrix4();
  at.forEach((p, i) => mesh.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z)));
  mesh.count = at.length;
  return mesh;
}
