import * as THREE from 'three';
import type { Resolved } from '../timeline/model';
import type { Placement } from '../timeline/placement';

/** Everything that colours the light: the sky's gradient, the haze, and the lamps of the scene. */
export interface SkyPalette {
  zenith: THREE.Color;
  mid: THREE.Color;
  horizon: THREE.Color;
  /** The warm bloom round the sun and the horizon under it. */
  sunGlow: THREE.Color;
  /** The haze distant ground fades into, which is also the sky below the horizon. */
  fog: THREE.Color;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemi: number;
  sun: THREE.Color;
  sunIntensity: number;
  /** The cool fill from across the view, opposite the sun. */
  fill: THREE.Color;
  fillIntensity: number;
}

export type SkyName = 'dusk' | 'green' | 'wan' | 'gammu' | 'burning' | 'cold' | 'beyond';

const palette = (p: {
  zenith: string;
  mid: string;
  horizon: string;
  sunGlow: string;
  fog: string;
  hemi: [string, string, number];
  sun: [string, number];
  fill: [string, number];
}): SkyPalette => ({
  zenith: new THREE.Color(p.zenith),
  mid: new THREE.Color(p.mid),
  horizon: new THREE.Color(p.horizon),
  sunGlow: new THREE.Color(p.sunGlow),
  fog: new THREE.Color(p.fog),
  hemiSky: new THREE.Color(p.hemi[0]),
  hemiGround: new THREE.Color(p.hemi[1]),
  hemi: p.hemi[2],
  sun: new THREE.Color(p.sun[0]),
  sunIntensity: p.sun[1],
  fill: new THREE.Color(p.fill[0]),
  fillIntensity: p.fill[1],
});

/**
 * The light of each stretch of the story. Always the same dusk, so the scenes read as one world,
 * but tinted by what the books say hangs in its air.
 */
export const SKIES: Record<SkyName, SkyPalette> = {
  /** Arrakis at dusk: the sun low and orange through the dust, violet overhead. */
  dusk: palette({
    zenith: '#07060f',
    mid: '#2a1d38',
    horizon: '#8a4d45',
    sunGlow: '#ff9a52',
    fog: '#6a3f45',
    hemi: ['#8c7bb3', '#5a3322', 0.95],
    sun: ['#ffad70', 4.0],
    fill: ['#9a96cf', 1.1],
  }),
  /**
   * Leto II's green Arrakis: rain and open water, so the dust is gone from the air and a damp green
   * haze hangs over the forest instead, under a softer, yellower sun.
   */
  green: palette({
    zenith: '#060a0e',
    mid: '#1f343a',
    horizon: '#74866f',
    sunGlow: '#e2aa5a',
    fog: '#465a4e',
    hemi: ['#93a69c', '#2e3a22', 1.15],
    sun: ['#ffcb8c', 3.5],
    fill: ['#9fb0c0', 1.1],
  }),
  /**
   * The Famine Times: no rain any more, and the soil of a dead garden in the air. A bleached, yellow
   * pall, the sun pale behind it, and little blue left overhead.
   */
  wan: palette({
    zenith: '#0e0c0f',
    mid: '#3a3130',
    horizon: '#94795a',
    sunGlow: '#e0b074',
    fog: '#6c5846',
    hemi: ['#a89a88', '#4d3b2a', 1.1],
    sun: ['#ffd09a', 3.3],
    fill: ['#a39c96', 1.0],
  }),
  /**
   * Gammu, which was the Harkonnens' Giedi Prime: a world of trees again after them, but the air never
   * quite came clean. A low grey-green overcast, with the light coming in under it.
   */
  gammu: palette({
    zenith: '#080b0e',
    mid: '#262f33',
    horizon: '#6f7568',
    sunGlow: '#d3a468',
    fog: '#4b524c',
    hemi: ['#98a39d', '#343527', 1.15],
    sun: ['#ffdcae', 3.4],
    fill: ['#9aa9b8', 1.0],
  }),
  /**
   * Rakis burning under the Honored Matres' attack: smoke over the whole sky, the sun a red coal
   * through it, the ground lit from below by fire.
   */
  burning: palette({
    zenith: '#0a0507',
    mid: '#26120f',
    horizon: '#8f4026',
    sunGlow: '#ff7030',
    fog: '#43231c',
    hemi: ['#86594e', '#42190d', 1.0],
    sun: ['#ff945a', 3.4],
    fill: ['#84707c', 0.85],
  }),
  /**
   * Chapterhouse: the Bene Gesserit's own world, far from Arrakis, its new desert only just
   * spreading. Cleaner air and a colder light, the sun pale.
   */
  cold: palette({
    zenith: '#05070f',
    mid: '#1a2239',
    horizon: '#5f6679',
    sunGlow: '#d4b09c',
    fog: '#4a5063',
    hemi: ['#8f9dc9', '#3a3431', 1.1],
    sun: ['#ffe2c4', 3.4],
    fill: ['#9cace0', 1.0],
  }),
  /**
   * Wherever the old couple's garden is, on the last page: no place the saga names. A clear, still
   * evening, going from peach to a deep blue in which what they have hung up there can be seen.
   */
  beyond: palette({
    zenith: '#050816',
    mid: '#16244a',
    horizon: '#a2766f',
    sunGlow: '#e8a56c',
    fog: '#5c5468',
    hemi: ['#94a0cc', '#443a30', 1.15],
    sun: ['#ffd2a0', 3.5],
    fill: ['#98a6dc', 1.05],
  }),
};

/**
 * Where the light changes, in story order: from the start of an era, or from the stretch of path
 * nearer an event than the one before it. Each holds until the next.
 */
export const SKY_CHANGES: { from: From; sky: SkyName }[] = [
  { from: { era: 'before-jihad' }, sky: 'dusk' },
  { from: { era: 'god-emperor' }, sky: 'green' },
  // The Famine Times: the rain stops, and the wind has the soil.
  { from: { era: 'scattering' }, sky: 'wan' },
  // The desert is back.
  { from: { event: 'scattering' }, sky: 'dusk' },
  // Off Rakis, to Gammu and back.
  { from: { event: 'heretics-ghola' }, sky: 'gammu' },
  { from: { event: 'rakis-destroyed' }, sky: 'burning' },
  { from: { event: 'chapterhouse-desert' }, sky: 'cold' },
  { from: { event: 'daniel-and-marty' }, sky: 'beyond' },
];

/** Where a stretch begins. */
export type From = { era: string } | { event: string };

/** Changes that each hold until the next, placed on the path, as t, in order. */
export function placed<T extends { from: From }>(changes: readonly T[], p: Placement, res: Resolved): (T & { t: number })[] {
  const ts = [...p.events.values()].map((e) => e.t).sort((a, b) => a - b);
  const stops = changes.flatMap((change) => {
    const { from } = change;
    if ('era' in from) {
      const i = res.eras.findIndex((e) => e.id === from.era);
      return i < 0 ? [] : [{ ...change, t: i === 0 ? -Infinity : p.eras[i] }];
    }
    const t = p.events.get(from.event)?.t;
    if (t === undefined) return [];
    // Halfway from the event before, as scenes do, so all has turned by the time it arrives.
    const k = ts.indexOf(t);
    return [{ ...change, t: k > 0 ? (ts[k - 1] + t) / 2 : -Infinity }];
  });
  return stops.sort((a, b) => a.t - b.t);
}

/** The changes of light placed on the path, as t, in order. */
export const skyStops = (p: Placement, res: Resolved): { t: number; sky: SkyName }[] => placed(SKY_CHANGES, p, res);

/** Which light a point on the path is under. */
export function skyAt(stops: { t: number; sky: SkyName }[], t: number): SkyName {
  let sky: SkyName = 'dusk';
  for (const s of stops) if (t >= s.t) sky = s.sky;
  return sky;
}

/** A palette `k` of the way from `from` to `to`, written into `out`. */
export function mixSky(out: SkyPalette, from: SkyPalette, to: SkyPalette, k: number): SkyPalette {
  for (const key of Object.keys(out) as (keyof SkyPalette)[]) {
    const a = from[key];
    const b = to[key];
    if (a instanceof THREE.Color) (out[key] as THREE.Color).copy(a).lerp(b as THREE.Color, k);
    else (out[key] as number) = (a as number) + ((b as number) - (a as number)) * k;
  }
  return out;
}

const clonePalette = (p: SkyPalette): SkyPalette =>
  Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v instanceof THREE.Color ? v.clone() : v])) as unknown as SkyPalette;

/**
 * The light as it is right now: eased toward the sky of wherever the camera is looking, so walking
 * into a new stretch of the story turns the light over a couple of seconds rather than at a cut.
 */
export class SkyLight {
  readonly current = clonePalette(SKIES.dusk);
  private stops: { t: number; sky: SkyName }[] = [];
  private settled = false;
  private target: SkyName = 'dusk';

  layout(p: Placement, res: Resolved): void {
    this.stops = skyStops(p, res);
  }

  /** Ease toward the light at path position `t`. Returns whether the light changed. */
  update(dt: number, t: number): boolean {
    const target = skyAt(this.stops, t);
    if (target !== this.target) {
      this.target = target;
      this.settled = false;
    }
    if (this.settled) return false;
    const goal = SKIES[target];
    mixSky(this.current, this.current, goal, Math.min(dt * 1.1, 1));
    if (closeTo(this.current, goal)) {
      mixSky(this.current, goal, goal, 0);
      this.settled = true;
    }
    return true;
  }
}

function closeTo(a: SkyPalette, b: SkyPalette): boolean {
  for (const key of Object.keys(a) as (keyof SkyPalette)[]) {
    const x = a[key];
    const y = b[key];
    if (x instanceof THREE.Color) {
      const c = y as THREE.Color;
      if (Math.abs(x.r - c.r) + Math.abs(x.g - c.g) + Math.abs(x.b - c.b) > 0.002) return false;
    } else if (Math.abs((x as number) - (y as number)) > 0.002) return false;
  }
  return true;
}
