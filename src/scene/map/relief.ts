import { PLACES, RELIEF, type Relief } from '../../data/arrakis';
import { fbm, valueNoise } from '../noise';

type Pt = [number, number];

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/** Distance from (u, v) to a polyline, and how far along it (0..1) the nearest point is. */
function toPath(u: number, v: number, path: Pt[]): { d: number; k: number } {
  let best = Infinity;
  let bestK = 0;
  let run = 0;
  let total = 0;
  for (let i = 1; i < path.length; i++) total += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1];
    const [bx, by] = path[i];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 > 0 ? Math.min(Math.max(((u - ax) * dx + (v - ay) * dy) / len2, 0), 1) : 0;
    const d = Math.hypot(u - (ax + dx * t), v - (ay + dy * t));
    const seg = Math.sqrt(len2);
    if (d < best) {
      best = d;
      bestK = (run + seg * t) / total;
    }
    run += seg;
  }
  return { d: best, k: bestK };
}

/** How far inside an outline (u, v) is: nothing on it, less than nothing outside it. */
function within(u: number, v: number, outline: Pt[]): number {
  let near = Infinity;
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, ay] = outline[j];
    const [bx, by] = outline[i];
    const dx = bx - ax;
    const dy = by - ay;
    const t = Math.min(Math.max(((u - ax) * dx + (v - ay) * dy) / (dx * dx + dy * dy), 0), 1);
    near = Math.min(near, (u - ax - dx * t) ** 2 + (v - ay - dy * t) ** 2);
    if (ay > v !== by > v && u < ax + (dx * (v - ay)) / dy) inside = !inside;
  }
  return Math.sqrt(near) * (inside ? 1 : -1);
}

/** The box a shape's land lies in, so that most points need look at few shapes. */
const boxes = new WeakMap<Relief, readonly [number, number, number, number]>();
function boxOf(f: Relief): readonly [number, number, number, number] {
  let b = boxes.get(f);
  if (!b) {
    const points = 'path' in f ? f.path : 'outline' in f ? f.outline : [f.at];
    const [ru, rv] =
      'outline' in f ? [RAGGED, RAGGED]
      : f.kind === 'ridge' ? [f.width / 0.72, f.width / 0.72]
      : f.kind === 'chasm' ? [f.width, f.width]
      : f.kind === 'peak' ? [f.radius * 2.8, f.radius * 2.8]
      : f.kind === 'plateau' ? [f.radius / 0.8, f.radius / 0.8]
      : typeof f.radius === 'number' ? [f.radius, f.radius]
      : f.radius;
    const us = points.map((p) => p[0]);
    const vs = points.map((p) => p[1]);
    b = [Math.min(...us) - ru, Math.min(...vs) - rv, Math.max(...us) + ru, Math.max(...vs) + rv];
    boxes.set(f, b);
  }
  return b;
}

/** How far the edge of high ground wanders either side of its outline, in spurs and re-entrants. */
const RAGGED = 0.014;

/** 0 at the centre of an ellipse, 1 on its edge. */
const ellipse = (u: number, v: number, at: Pt, r: Pt) => Math.hypot((u - at[0]) / r[0], (v - at[1]) / r[1]);

/**
 * How high the ground stands, in metres above the Great Bled, at a point of the polar map. Stated
 * heights are met exactly where the book puts them: a peak's summit, a basin's floor, a pass's
 * lowest point, a chasm's bed.
 */
export function altitudeAt(u: number, v: number, relief: Relief[] = RELIEF): number {
  // The open desert: sand and rock, rolling a few tens of metres.
  let h = 45 * fbm(u * 7 + 11, v * 7 - 3, 3);
  for (const f of relief) {
    const [u0, v0, u1, v1] = boxOf(f);
    if (u < u0 || u > u1 || v < v0 || v > v1) continue;
    switch (f.kind) {
      case 'flat': {
        const m = 1 - smoothstep(0.6, 1, ellipse(u, v, f.at, f.radius));
        const outcrop = Math.max(fbm(u * 26, v * 26, 3) - 0.55, 0) / 0.45;
        h += (f.alt + f.outcrops * outcrop - h) * m;
        break;
      }
      case 'erg': {
        const m = 1 - smoothstep(0.55, 1, ellipse(u, v, f.at, f.radius));
        h += 70 * fbm(u * 18 - 5, v * 18 + 2, 2) * m;
        break;
      }
      case 'highland': {
        const d = within(u, v, f.outline) + RAGGED * 2 * (fbm(u * 34 + 9, v * 34 - 4, 3) - 0.5);
        if (d <= 0) break;
        // Broken country: hills of it, and valleys between them.
        const hills = 1 - Math.abs(2 * fbm(u * 11 - 3, v * 11 + 8, 3) - 1);
        h = Math.max(h, f.alt * (1 - f.rough * (1 - hills)) * smoothstep(0, f.edge, d));
        break;
      }
      case 'hollow': {
        const d = within(u, v, f.outline);
        if (d > 0) h += (f.alt - h) * smoothstep(0, f.edge, d * (0.8 + 0.6 * fbm(u * 28 + 1, v * 28 + 6, 2)));
        break;
      }
      case 'ridge': {
        const { d: d0, k } = toPath(u, v, f.path);
        if (d0 > f.width / 0.72) break;
        // Spurs and re-entrants along its flanks, so its edge wanders like a range's.
        const d = d0 * (0.72 + 0.56 * fbm(u * 15 + 5, v * 15 - 5, 3));
        if (d > f.width) break;
        // Tapering off at either end, broken along the crest by `rough`.
        const ends = smoothstep(0, 0.06, k) * smoothstep(1, 0.94, k);
        const crest = 1 - f.rough * fbm(u * 30 + 7, v * 30 - 7, 3);
        // Broad shoulders falling to foothills, so a range reads as a massif, not a wall of rock.
        const across = 1 - smoothstep(0, f.width, d);
        h = Math.max(h, f.alt * crest * across * (0.35 + 0.65 * ends));
        break;
      }
      case 'peak': {
        // Buttressed: arms of it run out from the summit, and the faces between them are hollow.
        const [du, dv] = [u - f.at[0], v - f.at[1]];
        const away = Math.hypot(du, dv) / f.radius;
        const a = Math.atan2(dv, du);
        const arms = 0.5 + 0.5 * Math.cos(a * 5 + 4 * fbm(u * 19 + 2, v * 19 + 5, 2));
        const d = away * (0.8 + 0.34 * arms * Math.min(away * 2, 1) + 0.3 * fbm(u * 34, v * 34, 2));
        // Sharp at the summit, and spreading at the foot.
        if (d < 2.2) h = Math.max(h, f.alt * Math.exp(-2.1 * d ** 1.4));
        break;
      }
      case 'plateau': {
        // A ragged edge, so it reads as broken high country rather than a drum.
        const d = (Math.hypot(u - f.at[0], v - f.at[1]) / f.radius) * (0.8 + 0.4 * fbm(u * 24 + 3, v * 24 - 9, 3));
        if (d < 1) h = Math.max(h, f.alt * (1 - f.rough * fbm(u * 40, v * 40, 2)) * (1 - smoothstep(0.45, 1, d)));
        break;
      }
      case 'basin': {
        const m = 1 - smoothstep(0.55, 1, ellipse(u, v, f.at, f.radius));
        h += (f.alt - h) * m;
        break;
      }
      case 'notch': {
        const d = Math.hypot(u - f.at[0], v - f.at[1]) / f.radius;
        if (d < 1 && h > f.alt) h = f.alt + (h - f.alt) * smoothstep(0.15, 1, d);
        break;
      }
      case 'chasm': {
        const { d } = toPath(u, v, f.path);
        if (d < f.width) h = Math.min(h, f.alt + (h - f.alt) * smoothstep(0.1, 1, d / f.width));
        break;
      }
    }
  }
  return h;
}

/** 0..1: how much a point lies in a sea of dunes, which the model draws as ripples. */
export function ergAt(u: number, v: number, relief: Relief[] = RELIEF): number {
  let m = 0;
  for (const f of relief) if (f.kind === 'erg') m = Math.max(m, 1 - smoothstep(0.5, 1, ellipse(u, v, f.at, f.radius)));
  return m;
}

/** 0..1: how much a point lies on the open rock of the Great Flat. */
export function flatAt(u: number, v: number, relief: Relief[] = RELIEF): number {
  let m = 0;
  for (const f of relief) if (f.kind === 'flat') m = Math.max(m, 1 - smoothstep(0.55, 1, ellipse(u, v, f.at, f.radius)));
  return m;
}

/** Where the book gives a height, which weathering leaves as it is. */
const STATED = PLACES.filter((p) => p.alt !== undefined && !p.altNote).map((p) => p.at);
/** Metres of rock from one bench of a cliff to the next. */
const BED = 520;
const ridged = (x: number, y: number) => 1 - Math.abs(2 * valueNoise(x, y) - 1);

/**
 * The land as the wind has left it: `altitudeAt` with gullies cut in its rock, which stands in beds,
 * a cliff to a bench. It only ever wears the land down, by less than a third, and not at all where the
 * book says how high it is.
 */
export function weathered(u: number, v: number): number {
  const h = altitudeAt(u, v);
  const rock = smoothstep(260, 900, h);
  if (rock === 0) return h;
  let near = Infinity;
  for (const [a, b] of STATED) near = Math.min(near, Math.hypot(u - a, v - b));
  const wear = rock * smoothstep(0.003, 0.014, near);
  if (wear === 0) return h;
  // Each gully bends with the next larger one, so they branch.
  const bend = valueNoise(u * 13 + 4, v * 13 - 8);
  const broad = ridged(u * 21 + bend * 1.6, v * 21 - bend * 1.6);
  const fine = ridged(u * 52 + broad * 1.3 + 31, v * 52 + bend * 2);
  const cut = h * (1 - wear * (0.2 * (1 - broad) + 0.11 * (1 - fine)));
  const k = cut / BED + (bend - 0.5) * 0.5;
  const bench = (Math.floor(k) + smoothstep(0.42, 0.96, k - Math.floor(k)) - (bend - 0.5) * 0.5) * BED;
  return Math.max(Math.min(cut + (bench - cut) * 0.72 * wear, h), h * 0.67);
}

/** A square of heights, `n` points on a side, `cell` apart, in rows of rising z. */
export interface Heights {
  readonly n: number;
  readonly cell: number;
  readonly y: Float32Array;
}

/**
 * 0..1 for each point of the land: whether the sun reaches it. The sun stands to the left, `slant` of
 * z for each step of x toward it, `steep` high for each step along the ground. Worked out in one pass
 * from the sun's side, each column from the one before, and once for all: nothing here moves.
 */
export function sunlit({ n, cell, y }: Heights, slant: number, steep: number, soft: number): Float32Array {
  const out = new Float32Array(n * n).fill(1);
  const drop = cell * Math.hypot(1, slant) * steep;
  // How high the shadow stands over each point of a column.
  let was = new Float32Array(n).fill(-Infinity);
  let now = new Float32Array(n);
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const from = Math.min(Math.max(j + slant, 0), n - 1);
      const a = Math.min(Math.floor(from), n - 2);
      const k = from - a;
      const top = (r: number) => Math.max(y[r * n + i - 1], was[r]);
      now[j] = top(a) * (1 - k) + top(a + 1) * k - drop;
      out[j * n + i] = 1 - smoothstep(0, soft, now[j] - y[j * n + i]);
    }
    [was, now] = [now, was];
  }
  return out;
}

/** 0..1 for each point of the land: how much of the sky it sees, less in a gully or at the foot of a cliff than round it. */
export function openness({ n, y }: Heights, reach: number, deep: number): Float32Array {
  const pass = (from: Float32Array, step: number, line: number) => {
    const to = new Float32Array(n * n);
    for (let l = 0; l < n; l++) {
      const at = (i: number) => from[l * line + Math.min(Math.max(i, 0), n - 1) * step];
      let sum = 0;
      for (let i = -reach; i <= reach; i++) sum += at(i);
      for (let i = 0; i < n; i++) {
        to[l * line + i * step] = sum / (2 * reach + 1);
        sum += at(i + reach + 1) - at(i - reach);
      }
    }
    return to;
  };
  const round = pass(pass(y, 1, n), n, 1);
  return round.map((r, i) => 1 - Math.min(Math.max((r - y[i]) / deep, 0), 1));
}
