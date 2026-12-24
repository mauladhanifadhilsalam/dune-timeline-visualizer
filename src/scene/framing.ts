import * as THREE from 'three';

/** The camera's vertical field of view, in degrees. */
export const FOV = 50;

const UP = new THREE.Vector3(0, 1, 0);
/** How far back across the path the camera stands, and how far behind the event, for each unit away. */
const BACK = 0.86;
const BEHIND = 0.2;

/**
 * How far back the camera stands from an event: far enough to see the neighbours on either side,
 * not just the one light. Portrait screens have a narrow horizontal view, so it steps back further.
 */
export function eventDistance(importance: number, aspect: number): number {
  return (58 + importance * 8) * (aspect < 1 ? Math.min(1 / aspect, 2) : 1);
}

/**
 * Where the camera first stands for an event: back across the path on its own side, near eye level
 * so the horizon and the sky (heighliner, Shield Wall) stay in frame, and a little behind, so it
 * looks slightly ahead along the path. `toCamera` points from the path to the camera's side.
 */
export function defaultEye(
  target: THREE.Vector3,
  toCamera: THREE.Vector3,
  tangent: THREE.Vector3,
  d: number,
  out = new THREE.Vector3(),
): THREE.Vector3 {
  return out
    .copy(target)
    .addScaledVector(toCamera, d * BACK)
    .addScaledVector(UP, d * 0.2)
    .addScaledVector(tangent, -d * BEHIND);
}

/** Which way that view looks along the ground: radians from +z toward +x. */
export function viewHeading(toCamera: THREE.Vector3, tangent: THREE.Vector3): number {
  return Math.atan2(tangent.x * BEHIND - toCamera.x * BACK, tangent.z * BEHIND - toCamera.z * BACK);
}

/**
 * The scenes are placed for a frame about this wide for its height: a modest desktop, less the
 * event's card. One that is narrower, a phone's above all, cuts off whatever stands to one side
 * of the event's light.
 */
const PLACED_FOR = 1.1;
/** How near the edge of the frame the light may come, and how far inside it a point is well in view. */
const LIGHT_ROOM = 40;
const INSIDE = 36;
/** What a pixel of slide costs, against all of a scene in view (1): enough to stay put when it gains nothing. */
const COST = 0.0004;

/**
 * How far to slide the picture sideways, in pixels (to the right if positive), for a narrow frame
 * to show the most of an event's scenes, with its light still in it. `scenes` is where the ground
 * each stands on falls across the frame and how much it matters against the others, `light` where the event's light does; `height` is the
 * whole view's, which the field of view goes by.
 */
export function slideAside(scenes: readonly { xs: readonly number[]; weight: number }[], light: number, width: number, height: number): number {
  const seen = scenes.filter((s) => s.xs.length > 0);
  if (!seen.length || width / height >= PLACED_FOR) return 0;
  const all = seen.reduce((n, s) => n + s.weight, 0);
  const left = Math.min(LIGHT_ROOM - light, 0);
  const right = Math.max(width - LIGHT_ROOM - light, 0);
  let best = 0;
  let most = -Infinity;
  for (let dx = Math.ceil(left / 2) * 2; dx <= right; dx += 2) {
    let sum = 0;
    for (const { xs, weight } of seen) {
      let inView = 0;
      for (const x of xs) inView += THREE.MathUtils.clamp(Math.min(x + dx, width - x - dx) / INSIDE, 0, 1);
      sum += (weight * inView) / xs.length;
    }
    const score = sum / all - COST * Math.abs(dx);
    if (score > most) {
      most = score;
      best = dx;
    }
  }
  return best;
}
