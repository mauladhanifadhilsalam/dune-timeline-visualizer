import * as THREE from 'three';

/** How many flattened pads the terrain shader supports at once. */
export const MAX_PADS = 4;

/** Points in the river course the terrain carves (a polyline sampled from a smooth curve). */
export const RIVER_POINTS = 16;
/**
 * The river's plain: how far beyond its banks the dunes are levelled, and how far above the water
 * they are left. A river through Leto II's green has a flood plain; and without one, the dunes
 * between the path and the water hide the river from the low camera.
 */
export const RIVER_PLAIN = 110;
export const PLAIN_RISE = 2.5;

/** A river channel cut into the terrain, in world coordinates. */
export interface RiverCourse {
  points: THREE.Vector2[];
  halfWidth: number;
  bank: number;
  /** Water surface height; the bed is cut below it. */
  level: number;
  /** 0..1: how much of the channel is cut (eased with the river's visibility). */
  amount: number;
}

/** A t-range on the path [rampIn0, rampIn1, rampOut0, rampOut1]; t outside [0, 1] disables it. */
export type Band = [number, number, number, number];
export const OFF: Band = [2, 2, 3, 3];

/** How dry the land has got by the Famine Times, and by the Scattering; by Heretics of Dune it is all sand again. */
const DRY_AT_FAMINE = 0.6;
const DRY_AT_SCATTERING = 0.9;

/**
 * How far the desert has taken Leto II's green back, 0 to 1, seen from moment `t`: not at all until
 * his death, then faster than it came. Told by where one stands in time and not by where the ground
 * lies, since the stretch from his death to the Scattering is only a few steps of the path.
 */
export function droughtAt(t: number, at: { death: number; famine: number; scattering: number; after: number }): number {
  const ramp = (a: number, b: number) => (t <= a ? 0 : t >= b ? 1 : (t - a) / (b - a));
  return (
    DRY_AT_FAMINE * ramp(at.death, at.famine) +
    (DRY_AT_SCATTERING - DRY_AT_FAMINE) * ramp(at.famine, at.scattering) +
    (1 - DRY_AT_SCATTERING) * ramp(at.scattering, at.after)
  );
}

/** Distance from (x, z) to a polyline. */
export function polylineDistance(x: number, z: number, pts: readonly THREE.Vector2[]): number {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x;
    const az = pts[i].y;
    const bx = pts[i + 1].x - ax;
    const bz = pts[i + 1].y - az;
    const h = Math.min(Math.max(((x - ax) * bx + (z - az) * bz) / Math.max(bx * bx + bz * bz, 1e-4), 0), 1);
    d = Math.min(d, Math.hypot(x - ax - bx * h, z - az - bz * h));
  }
  return d;
}

/**
 * What the terrain and the forest both go by, as uniforms they share. The ground knows, per vertex,
 * which moment of the timeline it lies beside (aPathT), so eras can colour it: green under Leto II,
 * scorched glass where the Honored Matres burned Rakis.
 */
export const eco = {
  uGreen: { value: new THREE.Vector4(...OFF) },
  /** How far beyond its own events the green spreads, before and after: to the horizon, seen from inside his reign. */
  uGreenReach: { value: new THREE.Vector2() },
  uGreenVis: { value: 0 },
  /** How far the green has dried out and the sand come back over it (`droughtAt`). */
  uDrought: { value: 0 },
  /** How shaded the ground is under Leto II's woods, and where that map lies: its corner, and one over its size. */
  uWoods: { value: null as THREE.DataTexture | null },
  uWoodsAt: { value: new THREE.Vector4() },
  /** The Royal Road where it lies on the ground, end to end, and how much of it is there. */
  uRoad: { value: new THREE.Vector4() },
  uRoadOn: { value: 0 },
  /** The ground of another world than Arrakis, wherever one looks: how green, and how far dried out (`worlds.ts`). */
  uElse: { value: new THREE.Vector2() },
  /** The wind's own clock, which stops when the wind does. */
  uSway: { value: 0 },
  uScorchVis: { value: 0 },
  uScorch: { value: new THREE.Vector4(...OFF) },
  uPads: { value: Array.from({ length: MAX_PADS }, () => new THREE.Vector4()) },
  uPadTint: { value: Array.from({ length: MAX_PADS }, () => new THREE.Vector4()) },
  /** A circle kept as desert whatever the era (x, z, radius, amount): Leto II's Sareer. */
  uDesert: { value: new THREE.Vector4() },
  /** River course points (world x, z) and (half width, level, amount, bank). */
  uRiverPts: { value: Array.from({ length: RIVER_POINTS }, () => new THREE.Vector2()) },
  uRiver: { value: new THREE.Vector4() },
  /** Bounding circle of the course (x, z, radius), so far-off vertices skip the distance loop. */
  uRiverBounds: { value: new THREE.Vector3() },
};

export const ECO_COMMON = /* glsl */ `
  uniform vec4 uGreen;
  uniform float uGreenVis;
  uniform float uDrought;
  uniform vec4 uScorch;
  uniform float uScorchVis;
  uniform vec4 uDesert;
  uniform vec2 uRiverPts[${RIVER_POINTS}];
  uniform vec4 uRiver;
  uniform vec3 uRiverBounds;
  uniform vec2 uGreenReach;
  uniform vec2 uElse;
  uniform float uSway;
  float ecoBand(vec4 r, float t) { return smoothstep(r.x, r.y, t) * (1.0 - smoothstep(r.z, r.w, t)); }
  float greenBand(float t) { return ecoBand(uGreen + vec4(-uGreenReach.xx, uGreenReach.yy), t); }
  // How dead what grows beside this moment is: with the drought, and at the end of the green's own stretch.
  float wilting(float t) { return max(uDrought, smoothstep(uGreen.z + uGreenReach.y, uGreen.w + uGreenReach.y, t)); }
  // Distance to the river's centre line (very large when there is no river, or far from it).
  float riverDist(vec2 p, float margin) {
    if (uRiver.z <= 0.0 || length(p - uRiverBounds.xy) > uRiverBounds.z + margin) return 1e9;
    float d = 1e9;
    for (int i = 0; i < ${RIVER_POINTS - 1}; i++) {
      vec2 a = uRiverPts[i];
      vec2 ba = uRiverPts[i + 1] - a;
      vec2 pa = p - a;
      float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
      d = min(d, length(pa - ba * h));
    }
    return d;
  }
  // 1 in the river channel, falling to 0 across the banks.
  float riverMask(vec2 p) {
    return uRiver.z * (1.0 - smoothstep(uRiver.x, uRiver.x + uRiver.w, riverDist(p, 0.0)));
  }
  // 1 on the river's plain, falling to 0 a little way beyond it.
  float riverPlain(vec2 p) {
    float bank = uRiver.x + uRiver.w;
    return uRiver.z * (1.0 - smoothstep(bank, bank + ${RIVER_PLAIN.toFixed(1)}, riverDist(p, ${RIVER_PLAIN.toFixed(1)})));
  }
  float desertMask(vec2 xz) {
    if (uDesert.z <= 0.0) return 0.0;
    return uDesert.w * (1.0 - smoothstep(uDesert.z - 14.0, uDesert.z + 4.0, length(xz - uDesert.xy)));
  }
`;
