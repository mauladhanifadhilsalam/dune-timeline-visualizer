import * as THREE from 'three';
import { MAP_CENTER, MAP_RADIUS, PLACES, WORM_LINE } from '../../data/arrakis';
import { AIR_GLSL, breathe } from '../air';
import { ergAt, flatAt, openness, sunlit, weathered, type Heights } from './relief';

/** World units per unit of the polar map (the radius of its 60° line, some 840 km). */
export const SCALE = 1000;
/** World units per metre of height: about twelve times what the map's own scale would give. */
export const HEIGHT = 0.014;
const [CU, CV] = MAP_CENTER;

/** The sun over the map: low, from the upper left of the page, as relief maps are lit. */
export const MAP_SUN = new THREE.Vector3(-1, 0.46, -0.42).normalize();

/** How far the land is drawn beyond where the places are, before the dust takes it, in map units. */
const MARGIN = 0.22;
const HALF = MAP_RADIUS + MARGIN;
/** Points along a side of the square the land is worked out on. */
const N = 481;
const CELL = (2 * HALF * SCALE) / (N - 1);
const X0 = (CU - HALF) * SCALE;
const Z0 = (-CV - HALF) * SCALE;

/** The land, as the model draws it. */
export interface Land {
  heights: Heights;
  /** Height of the ground at a point of the world, on the model or off it. */
  at: (x: number, z: number) => number;
}

export function surveyLand(): Land {
  const y = new Float32Array(N * N);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const u = (X0 + c * CELL) / SCALE;
      const v = -(Z0 + r * CELL) / SCALE;
      const d = Math.hypot(u - CU, v - CV);
      // Down to the open desert's level at the edge, where the plain beyond begins.
      if (d < HALF) y[r * N + c] = weathered(u, v) * HEIGHT * Math.min((HALF - d) / 0.06, 1);
    }
  }
  const at = (x: number, z: number) => {
    const c = (x - X0) / CELL;
    const r = (z - Z0) / CELL;
    if (c < 0 || r < 0 || c >= N - 1 || r >= N - 1) return 0;
    const [c0, r0] = [Math.floor(c), Math.floor(r)];
    const [s, t] = [c - c0, r - r0];
    const i = r0 * N + c0;
    return (y[i] * (1 - s) + y[i + 1] * s) * (1 - t) + (y[i + N] * (1 - s) + y[i + N + 1] * s) * t;
  };
  return { heights: { n: N, cell: CELL, y }, at };
}

const COLORS = {
  uTrough: '#9c6a48',
  uFlank: '#d09d6c',
  uCrest: '#f4d8ab',
  uSalt: '#d9cbbd',
  uFlat: '#a58a78',
  uSpice: '#8f3414',
  uOchre: '#b47a4c',
  uRust: '#8a4c33',
  uBasalt: '#4c342f',
  uStone: '#c2a48c',
  uIce: '#cfd6e6',
  uGrid: '#ffcf8a',
};

const SOFT = /* glsl */ `
  // Noise in the round: each layer of it turned another way, or the grid it is made on would show from high up.
  float soft(vec2 p) {
    float n = air_n2(mat2(0.87, 0.5, -0.5, 0.87) * p) * 0.5;
    n += air_n2(mat2(0.26, 0.97, -0.97, 0.26) * p * 1.93 + 17.0) * 0.3;
    return n + air_n2(mat2(-0.64, 0.77, -0.77, -0.64) * p * 4.1 + 5.0) * 0.2;
  }`;

const PARS = /* glsl */ `
  varying float vAlt;
  varying vec2 vErg;
  varying vec2 vLit;
  varying vec2 vW;
  varying vec3 vN;
  varying vec3 vBroad;
  uniform float uRadius;
  uniform vec2 uCenter;
  uniform float uZero;
  uniform vec4 uWorm;
  uniform float uWormUp;
  uniform vec2 uWormLine[${WORM_LINE.length}];
  // Beds of rock, thick and thin, that sag and rise a little over the country.
  float bedding(vec2 p, float alt) { return alt / 260.0 + air_n2(p * 0.013) * 2.2 + air_n2(vec2(alt * 0.0031, 4.0)) * 2.4; }
  uniform vec3 uTrough, uFlank, uCrest, uSalt, uFlat, uSpice, uOchre, uRust, uBasalt, uStone, uIce, uGrid;
  // 1 on the lines where x is a whole number, a pixel or so wide whatever the zoom.
  float lines(float x, float w) { return 1.0 - smoothstep(0.0, w * 1.2, abs(fract(x + 0.5) - 0.5)); }
  // A train of dunes, 0..1: long on the windward side and short on the lee, their crests wandering.
  float dunes(vec2 p, float f, float wander) {
    float c = dot(p, vec2(0.82, 0.57)) * f + air_n2(p * f * 0.23) * wander + air_n2(p * f * 0.85 + 7.0) * 0.4;
    float k = fract(c);
    return smoothstep(0.0, 0.72, k) * (1.0 - smoothstep(0.72, 1.0, k));
  }
${SOFT}
  float ridge(vec2 p) { return 1.0 - abs(2.0 * air_n2(p) - 1.0); }
  // A great worm going by under the sand: the mound over it, and the furrow it leaves.
  float worm(vec2 p) {
    vec2 to = p - uWorm.xy;
    float back = -dot(to, uWorm.zw);
    float side = abs(to.x * uWorm.w - to.y * uWorm.z) + sin(back * 0.09) * 1.2;
    float mound = exp(-pow(side / (3.4 + max(back, 0.0) * 0.045), 2.0)) * smoothstep(-7.0, 3.0, back) * (1.0 - smoothstep(12.0, 46.0, back));
    float wake = exp(-pow((side - 2.5 - max(back, 0.0) * 0.07) / 2.6, 2.0)) * smoothstep(4.0, 24.0, back) * (1.0 - smoothstep(60.0, 230.0, back));
    return (mound * 4.6 + wake * 1.5) * uWormUp;
  }
  // What lies on the land too fine for its own triangles, in units of height. The rock stands out in
  // ledges along its beds, so its faces are ruled by them whichever way they turn.
  // (lie: how the dunes swell, and where small ones stand between them.)
  float relief(vec2 p, float alt, float rock, float open, float pix, vec2 lie) {
    float h = 0.0;
    if (rock < 0.99) {
      float sand = 1.0 - rock;
      float erg = vErg.x;
      if (erg > 0.01) h += sand * erg * 4.4 * (0.25 + 0.9 * lie.x) * dunes(p, 0.03, 2.6) * (1.0 - smoothstep(0.12, 0.42, pix * 0.03));
      h += sand * (1.0 - erg) * open * 1.7 * lie.x * dunes(p + 300.0, 0.022, 2.4) * (1.0 - smoothstep(0.12, 0.42, pix * 0.022));
      if (pix < 5.0) h += sand * mix(0.3 * open, 0.75, erg) * lie.y * dunes(p.yx * vec2(1.0, -1.0) + 90.0, 0.07, 2.4) * (1.0 - smoothstep(0.1, 0.4, pix * 0.07));
      if (pix < 1.3) h += sand * 0.07 * (0.3 + open) * lie.y * dunes(p, 0.34, 4.0) * (1.0 - smoothstep(0.12, 0.4, pix * 0.34));
      if (uWormUp > 0.0 && distance(p, uWorm.xy) < 260.0) h += sand * worm(p);
    }
    if (rock > 0.01) {
      float beds = bedding(p, alt);
      float k = fract(beds);
      float hard = 0.25 + 0.75 * air_h2(vec2(floor(beds), 9.0));
      h += rock * 1.25 * hard * smoothstep(0.0, 0.42, k) * (1.0 - smoothstep(0.62, 1.0, k)) * (1.0 - smoothstep(0.5, 2.4, pix));
      h += rock * 2.6 * soft(p * 0.085) * (1.0 - smoothstep(0.14, 0.5, pix * 0.12));
      if (pix < 1.6) h += rock * 0.55 * soft(p * 0.42 + 11.0) * (1.0 - smoothstep(0.5, 1.6, pix));
    }
    return h;
  }`;

const COLOUR = /* glsl */ `
  float pix = length(fwidth(vW));
  vec2 map = vec2(vW.x, -vW.y) / ${SCALE.toFixed(1)};
  float r = length(map);
  float edge = length(map - uCenter);
  // Past the last of the places nothing is known but blown dust, thick and slow.
  float cloud = 0.0;
  if (edge > uRadius * 0.72) {
    // Drawn out along the wind, each size of it carried and torn by the next.
    vec2 q = mat2(0.93, -0.36, 0.36, 0.93) * vW * vec2(0.0016, 0.0027);
    q += (vec2(air_n2(q * 1.7 + uAirTime * 0.008), air_n2(q * 1.7 + 31.0 - uAirTime * 0.006)) - 0.5) * 1.5;
    for (float a = 0.5, f = 1.0; a > 0.04; a *= 0.52, f *= 2.07) cloud += a * air_n2(mat2(0.8, 0.6, -0.6, 0.8) * q * f + f * 5.0 - vec2(uAirTime * 0.012 * f, 0.0));
  }
  float lost = smoothstep(0.0, 1.0, (edge - uRadius * 0.92) / (uRadius * 0.4) + (cloud - 0.5) * 1.1);
  float slope = 1.0 - vN.y;
  // Rock wherever the land is high or steep; sand lies on whatever is low and level.
  float rock = max(smoothstep(330.0, 760.0, vAlt), smoothstep(0.012, 0.07, slope) * smoothstep(60.0, 130.0, abs(vAlt)));
  float broad = vBroad.x;
  float mottle = soft(vW * 0.03 + 40.0);
  // The Great Flat: bare rock with the erg blowing over it.
  float blown = broad * 0.5 + mottle * 0.3 + air_n2(vW * 0.09 + 9.0) * 0.2;
  float flatRock = vErg.y * (1.0 - vErg.x) * (0.25 + 0.75 * smoothstep(0.34, 0.66, blown));
  // Salt, in the floor of a sink, thin at its shore; no dune stands on it.
  float salt = (1.0 - smoothstep(-0.12, 0.12, (vAlt + 300.0) / 330.0 + (blown - 0.5) * 1.1)) * step(-700.0, vAlt);
  float open = (0.35 + 0.65 * smoothstep(0.3, 0.7, broad)) * (1.0 - 0.8 * flatRock) * (1.0 - 0.94 * salt);
  vec2 lie = vec2(vBroad.z, pix < 5.0 ? smoothstep(0.42, 0.8, soft(vW * 0.02 + 60.0)) : 0.0);
  float h0 = 0.0;
  vec2 dh = vec2(0.0);
  if (lost < 0.99) {
    // Its slope, from two more looks a step to either side; the beds go by the land's own height there.
    float e = max(pix * 0.7, 0.35);
    vec2 rise = clamp(-vN.xz / vN.y, -3.0, 3.0) * e / ${HEIGHT.toFixed(4)};
    h0 = relief(vW, vAlt, rock, open, pix, lie);
    dh = vec2(relief(vW + vec2(e, 0.0), vAlt + rise.x, rock, open, pix, lie), relief(vW + vec2(0.0, e), vAlt + rise.y, rock, open, pix, lie)) - h0;
    dh /= e;
  }
  vec3 c = uTrough;
  if (lost < 0.99) {
    // Sand: iron red in the hollows, pale on the crests.
    float crest = clamp((h0 / mix(2.4, 5.4, vErg.x)) * 0.62 + (broad - 0.5) * 0.4 + 0.24, 0.0, 1.0);
    c = mix(mix(uTrough, uFlank, min(crest * 1.7, 1.0)), uCrest, smoothstep(0.5, 1.0, crest));
    // Whole countries of it differ: paler where the wind sorts it, redder in the lee of the walls.
    float country = vBroad.y * 0.75 + broad * 0.25;
    c *= mix(vec3(0.98, 0.84, 0.72), vec3(1.04, 1.06, 1.08), smoothstep(0.3, 0.7, country)) * (0.95 + 0.1 * mottle);
    if (pix < 1.4) c *= 1.0 + (air_n2(vW * 1.9) + air_n2(vW * 0.7) - 1.0) * 0.14 * (1.0 - smoothstep(0.5, 1.4, pix));
    // Spice, where it has blown up in the deep desert.
    if (vErg.x > 0.01) c = mix(c, uSpice, vErg.x * 0.5 * smoothstep(0.66, 0.84, air_n2(vW * 0.016 + 77.0)));
    float plates = pix < 3.0 ? ridge(vW * 0.21 + 60.0) * (1.0 - smoothstep(1.0, 3.0, pix)) : 0.5;
    c = mix(c, uFlat * (0.78 + 0.35 * mottle + 0.12 * plates), flatRock * 0.8);
    // Dried into great plates, and stained where water stood last.
    if (salt > 0.01) {
      float pan = smoothstep(0.86, 0.99, ridge(vW * 0.055 + soft(vW * 0.05) * 1.6)) * (1.0 - smoothstep(1.5, 4.5, pix));
      c = mix(c, uSalt * (0.66 + 0.5 * mottle) * (1.0 - 0.3 * pan) * mix(vec3(1.0), vec3(0.86, 0.78, 0.8), smoothstep(0.35, 0.7, broad)), salt * 0.9);
    }
    // Rock, in beds: ochre at the foot of the walls, rust above, basalt in the heights, pale summits.
    if (rock > 0.01) {
      float beds = bedding(vW, vAlt);
      float bed = air_h2(vec2(floor(beds), 3.0));
      float seam = smoothstep(0.0, 0.2, fract(beds)) * (1.0 - smoothstep(0.8, 1.0, fract(beds)));
      vec3 stone = mix(uOchre, uRust, smoothstep(450.0, 1700.0, vAlt));
      stone = mix(stone, uBasalt, smoothstep(2700.0, 4500.0, vAlt));
      stone = mix(stone, uStone, smoothstep(5600.0, 7600.0, vAlt));
      stone = mix(stone, uBasalt, 1.0 - smoothstep(-1500.0, -300.0, vAlt));
      float face = smoothstep(0.03, 0.2, slope);
      stone *= 1.0 + face * ((bed - 0.5) * 0.5 - 0.24 * (1.0 - seam)) + (mottle - 0.5) * 0.2;
      // Sand lies on its benches, and in drifts over the high country.
      stone = mix(stone, uFlank * 0.92, (1.0 - smoothstep(0.02, 0.11, slope)) * mix(0.14, 0.52, smoothstep(0.35, 0.7, blown)) * (1.0 - smoothstep(4200.0, 6200.0, vAlt)));
      c = mix(c, stone, rock);
    }
    // The cap at the pole, ragged, and gone thin toward its edge.
    if (r < 0.13) {
      float ice = 1.0 - smoothstep(0.024, 0.062, r + (mottle - 0.5) * 0.11);
      c = mix(c, uIce * (0.86 + 0.24 * soft(vW * 0.16)), ice * 0.92);
    }
    // Dust going over the ground on the wind.
    if (pix < 3.2) {
      vec2 along = vec2(dot(vW, vec2(0.93, 0.36)), dot(vW, vec2(-0.36, 0.93)));
      float gust = smoothstep(0.52, 0.86, air_n2(along * vec2(0.0042, 0.0085) - vec2(uAirTime * 0.05, 0.0))) * smoothstep(0.45, 0.9, air_n2(along * vec2(0.013, 0.1) - vec2(uAirTime * 0.42, 0.0))) * (1.0 - smoothstep(1.2, 3.2, pix));
      c = mix(c, vec3(0.86, 0.6, 0.36), gust * 0.3 * (1.0 - rock * 0.7));
    }
    diffuseColor.rgb = c;
  }`;

const HAZE = /* glsl */ `
  // The graticule, as light on the land: latitude every ten degrees (the 60° line bolder), meridians
  // every thirty from the zero. Each angle is measured from two sides so neither seam draws a line.
  {
    float lat = lines(r * 3.0, fwidth(r * 3.0)) * smoothstep(0.06, 0.12, r);
    float a1 = (atan(map.x, map.y) - uZero) / (PI / 6.0);
    float a2 = (atan(-map.x, -map.y) - uZero) / (PI / 6.0);
    float meridian = lines(a1, min(fwidth(a1), fwidth(a2))) * smoothstep(0.1, 0.2, r);
    float sixty = 1.0 - smoothstep(0.0, fwidth(r) * 1.6, abs(r - 1.0));
    // The worm line, round the pole: a pen's width like the rest, and as unsteady as a hand.
    float limit = 0.0;
    if (r < 0.42) {
      vec2 p = map + (vec2(air_n2(map * 34.0), air_n2(map * 34.0 + 20.0)) - 0.5) * 0.018;
      float near = 9.0;
      for (int i = 0; i < ${WORM_LINE.length}; i++) {
        vec2 a = uWormLine[i];
        vec2 e = uWormLine[(i + 1) % ${WORM_LINE.length}] - a;
        vec2 q = p - a - e * clamp(dot(p - a, e) / dot(e, e), 0.0, 1.0);
        near = min(near, dot(q, q));
      }
      limit = 1.0 - smoothstep(0.0, pix / ${SCALE.toFixed(1)} * 1.3, sqrt(near));
    }
    gl_FragColor.rgb += uGrid * limit * 0.17;
    gl_FragColor.rgb += uGrid * max(max(lat, meridian) * 0.05, sixty * 0.13) * (1.0 - 0.6 * rock);
  }
  vec3 dust = mix(uSkyHaze * 0.5, uSkyHorizon * 0.55 + uSkyGlow * 0.05, smoothstep(0.2, 0.8, cloud)) * (1.0 - 0.55 * smoothstep(uRadius * 0.9, uRadius * 2.0, edge));
  gl_FragColor.rgb = mix(gl_FragColor.rgb, dust, lost);
  #include <fog_fragment>`;

/** The land itself, lit by the low sun, with its shadows worked out beforehand; and the plain beyond it, lost in dust. */
export function buildGround({ heights }: Land): { group: THREE.Group; worm: { at: THREE.Vector4; up: THREE.IUniform<number> } } {
  const { y } = heights;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N * N * 3);
  const normal = new Float32Array(N * N * 3);
  const alt = new Float32Array(N * N);
  /** How much of it is sea of dunes, and how much the bare rock of the Great Flat. */
  const erg = new Float32Array(N * N * 2);
  const lit = new Float32Array(N * N * 2);
  const sun = sunlit(heights, MAP_SUN.z / -MAP_SUN.x, MAP_SUN.y / Math.hypot(MAP_SUN.x, MAP_SUN.z), 5);
  const sky = openness(heights, 4, 26);
  const wide = openness(heights, 14, 90);
  const inside = new Uint8Array(N * N);
  const n = new THREE.Vector3();
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const i = r * N + c;
      const x = X0 + c * CELL;
      const z = Z0 + r * CELL;
      pos.set([x, y[i], z], i * 3);
      const u = x / SCALE;
      const v = -z / SCALE;
      inside[i] = Math.hypot(u - CU, v - CV) < HALF ? 1 : 0;
      alt[i] = y[i] / HEIGHT;
      if (inside[i]) {
        erg[i * 2] = ergAt(u, v);
        erg[i * 2 + 1] = flatAt(u, v);
      }
      const l = c ? i - 1 : i;
      const e = c < N - 1 ? i + 1 : i;
      const a = r ? i - N : i;
      const b = r < N - 1 ? i + N : i;
      n.set(y[l] - y[e], 2 * CELL, y[a] - y[b]).normalize().toArray(normal, i * 3);
      lit[i * 2] = sun[i];
      lit[i * 2 + 1] = sky[i] * (0.55 + 0.45 * wide[i]);
    }
  }
  const index: number[] = [];
  for (let r = 0; r < N - 1; r++) {
    for (let c = 0; c < N - 1; c++) {
      const i = r * N + c;
      if (!(inside[i] && inside[i + 1] && inside[i + N] && inside[i + N + 1])) continue;
      // Split along the diagonal that bends least, so a ridge that runs across the grid is not a saw.
      if (Math.abs(y[i] - y[i + N + 1]) < Math.abs(y[i + 1] - y[i + N])) index.push(i, i + N, i + N + 1, i, i + N + 1, i + 1);
      else index.push(i, i + N, i + 1, i + 1, i + N, i + N + 1);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('aAlt', new THREE.BufferAttribute(alt, 1));
  geo.setAttribute('aErg', new THREE.BufferAttribute(erg, 2));
  geo.setAttribute('aLit', new THREE.BufferAttribute(lit, 2));
  geo.setIndex(index);

  // The plain it stands in, out to the horizon.
  const far = new THREE.RingGeometry((HALF - 0.02) * SCALE, 7000, 128, 6).rotateX(-Math.PI / 2).translate(CU * SCALE, -0.4, -CV * SCALE);
  const count = far.attributes.position.count;
  far.setAttribute('aAlt', new THREE.BufferAttribute(new Float32Array(count), 1));
  far.setAttribute('aErg', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  far.setAttribute('aLit', new THREE.BufferAttribute(new Float32Array(count * 2).fill(1), 2));

  const obs = PLACES.find((p) => p.id === 'observatory-mt')!.at;
  const worm = { at: new THREE.Vector4(0, 0, 1, 0), up: { value: 0 } };
  const uniforms: Record<string, THREE.IUniform> = {
    uRadius: { value: MAP_RADIUS },
    uCenter: { value: new THREE.Vector2(CU, CV) },
    // The zero meridian runs through Observatory Mountain.
    uZero: { value: Math.atan2(obs[0], obs[1]) },
    uWorm: { value: worm.at },
    uWormUp: worm.up,
    uWormLine: { value: WORM_LINE.map(([u, v]) => new THREE.Vector2(u, v)) },
  };
  for (const [k, c] of Object.entries(COLORS)) uniforms[k] = { value: new THREE.Color(c) };
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    breathe(shader);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        attribute float aAlt;
        attribute vec2 aErg;
        attribute vec2 aLit;
        varying float vAlt;
        varying vec2 vErg;
        varying vec2 vLit;
        varying vec2 vW;
        varying vec3 vN;
        varying vec3 vBroad;
        ${AIR_GLSL}
        ${SOFT}`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vAlt = aAlt;
        vErg = aErg;
        vLit = aLit;
        vW = position.xz;
        vN = normal;
        // What varies over many miles is worked out here, not at every pixel: drifts of sand, whole
        // countries of it, and how a train of dunes swells and dies away along its crests.
        vBroad = vec3(
          smoothstep(0.2, 0.8, soft(vW * 0.0075 + 3.0)),
          soft(vW * 0.0019 + 12.0),
          smoothstep(0.2, 0.75, air_n2(mat2(0.6, 0.8, -0.8, 0.6) * vW * 0.012 + 21.0)));`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${AIR_GLSL}\n${PARS}`)
      .replace('#include <color_fragment>', COLOUR)
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `{
          vec3 g = normalize(vN);
          normal = normalize((viewMatrix * vec4(normalize(vec3(g.x / g.y - dh.x, 1.0, g.z / g.y - dh.y)), 0.0)).xyz);
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        reflectedLight.directDiffuse *= vLit.x;
        reflectedLight.directSpecular *= vLit.x;
        reflectedLight.indirectDiffuse *= vLit.y;`,
      )
      .replace('#include <fog_fragment>', HAZE);
  };
  const land = new THREE.Mesh(geo, mat);
  land.name = 'arrakis-relief';
  return { group: new THREE.Group().add(land, new THREE.Mesh(far, mat)), worm };
}
