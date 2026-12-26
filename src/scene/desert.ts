import * as THREE from 'three';
import { AIR_GLSL, SUN_DIR, air, breathe, setAir, turnSun } from './air';
import { ECO_COMMON, MAX_PADS, OFF, PLAIN_RISE, RIVER_PLAIN, RIVER_POINTS, eco, polylineDistance, type Band, type RiverCourse } from './ecology';
import { createForest, type ForestSite } from './forest';
import { fbm, rng } from './noise';
import { GoldenPath, PATH_HALF_X, landX, pathZ } from './path';
import { SKIES, type SkyPalette } from './skies';

export { SUN_DIR };
/** The dusk haze, as the scene starts; the light of each stretch of the story tints it (skies.ts). */
export const FOG_COLOR = SKIES.dusk.fog.clone();

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Transverse dunes: a gentle windward rise and a steeper slip face, domain-warped so crests wander,
 * riding on a larger erg undulation. A valley is carved under the path so it never clips.
 */
export function duneHeight(worldX: number, z: number): number {
  const x = landX(worldX);
  const warp = fbm(x * 0.0021, z * 0.0021, 3) * 5.5;
  const c = (x * 0.55 + z * 0.84) * 0.0145 + warp;
  const p = c - Math.floor(c);
  const crest = p < 0.7 ? smoothstep(0, 0.7, p) : 1 - smoothstep(0.7, 1, p);
  const erg = fbm(x * 0.0011 + 17.3, z * 0.0011 - 4.1, 4);
  let h = Math.pow(crest, 1.35) * (5 + 15 * erg) + erg * 22 - 9;
  const d = Math.abs(z - pathZ(worldX));
  const valley = smoothstep(14, 120, d);
  h = h * (0.22 + 0.78 * valley) - (1 - valley) * 3;
  return h;
}

/**
 * Grid coordinate warp: dense near the path, stretched toward the horizon, so the desert reaches
 * past the fog line without spending vertices where nobody looks closely.
 */
const warp = (u: number) => 0.3 * u + 0.7 * u * u * u * u * u;

/**
 * Which pads to level when more are wanted than the shader takes, as on a ride between crowded
 * events: those most fully there, so a scene on its way out never holds the ground of the one
 * being looked at. In the order given, which is the order they are laid over each other.
 */
export function foremostPads<T extends { shown: number }>(wanted: readonly T[]): T[] {
  if (wanted.length <= MAX_PADS) return [...wanted];
  const kept = new Set([...wanted].sort((a, b) => b.shown - a.shown).slice(0, MAX_PADS));
  return wanted.filter((p) => kept.has(p));
}

/**
 * The ground at (x, z) with a river's plain levelled and its channel cut, as the terrain shader
 * does them (at full strength): for things that must stand on that ground, like a road.
 */
export function riverGround(x: number, z: number, r: Omit<RiverCourse, 'amount'>): number {
  const h = duneHeight(x, z);
  const d = polylineDistance(x, z, r.points);
  const bank = r.halfWidth + r.bank;
  const plain = 1 - smoothstep(bank, bank + RIVER_PLAIN, d);
  let y = h + (Math.min(h, r.level + PLAIN_RISE) - h) * plain;
  const rm = 1 - smoothstep(r.halfWidth, bank, d);
  y += (Math.min(y, r.level - 5) - y) * rm;
  return y;
}

/** A flattened, tinted disc of ground for a city or a spice field. */
export interface Pad {
  x: number;
  z: number;
  radius: number;
  y: number;
  tint: THREE.Color;
  amount: number;
}

function terrainShader(shader: THREE.WebGLProgramParametersWithUniforms): void {
  breathe(shader);
  Object.assign(shader.uniforms, eco);
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      ${ECO_COMMON}
      attribute float aPathT;
      attribute float aPathDist;
      uniform vec4 uPads[${MAX_PADS}];
      uniform vec4 uPadTint[${MAX_PADS}];
      varying float vGreen;
      varying float vWilt;
      varying float vScorch;
      varying vec3 vPadCol;
      varying float vPadA;
      varying vec2 vXZ;
      varying float vRiver;
      varying vec3 vBroad;
      ${AIR_GLSL}
      float padMask(vec2 xz, vec4 p) {
        if (p.z <= 0.0) return 0.0;
        return 1.0 - smoothstep(p.z * 0.72, p.z, length(xz - p.xy));
      }`,
    )
    .replace(
      '#include <beginnormal_vertex>',
      /* glsl */ `#include <beginnormal_vertex>
      float pms[${MAX_PADS}];
      float pmMax = 0.0;
      for (int i = 0; i < ${MAX_PADS}; i++) {
        pms[i] = padMask(position.xz, uPads[i]);
        pmMax = max(pmMax, pms[i]);
      }
      float rm = riverMask(position.xz);
      float rp = riverPlain(position.xz);
      objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), max(max(pmMax, rm * 0.6), rp * 0.8)));`,
    )
    .replace(
      '#include <begin_vertex>',
      /* glsl */ `#include <begin_vertex>
      vPadA = 0.0;
      vPadCol = vec3(0.0);
      for (int i = 0; i < ${MAX_PADS}; i++) {
        transformed.y = mix(transformed.y, uPads[i].w, pms[i]);
        vPadA += uPadTint[i].a * pms[i];
        vPadCol += uPadTint[i].rgb * uPadTint[i].a * pms[i];
      }
      vPadA = min(vPadA, 1.0);
      // The river levels its plain, then cuts its bed below the water line; ground already lower is
      // left alone. riverGround() in JS does the same, for things that stand on it.
      transformed.y = mix(transformed.y, min(transformed.y, uRiver.y + ${PLAIN_RISE.toFixed(1)}), rp);
      transformed.y = mix(transformed.y, min(transformed.y, uRiver.y - 5.0), rm);
      vRiver = rm;
      vGreen = uGreenVis * greenBand(aPathT) * (1.0 - smoothstep(1000.0, 2200.0, aPathDist));
      vGreen *= (1.0 - desertMask(position.xz)) * (1.0 - rm * 0.85);
      vWilt = wilting(aPathT);
      // On another world it is all that world's.
      if (uElse.x > 0.002) {
        vGreen = max(vGreen, uElse.x * (1.0 - smoothstep(1800.0, 3400.0, aPathDist)) * (1.0 - desertMask(position.xz)) * (1.0 - vPadA));
        vWilt = uElse.y;
      }
      vScorch = uScorchVis * ecoBand(uScorch, aPathT) * (1.0 - smoothstep(180.0, 480.0, aPathDist)) * (1.0 - uElse.x);
      vXZ = position.xz;
      // What varies over tens of metres is worked out here, not at every pixel: drifts of paler
      // sand, the patches ripples lie in, and gusts crossing the ground.
      vec2 along = vec2(dot(vXZ, vec2(0.93, 0.36)), dot(vXZ, vec2(-0.36, 0.93)));
      vBroad = vec3(
        air_n2(vXZ * 0.045),
        smoothstep(0.22, 0.75, air_n2(vXZ * 0.021 + 40.0)),
        smoothstep(0.5, 0.86, air_n2(along * vec2(0.008, 0.011) - vec2(uAirTime * 0.12, 0.0))));`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <common>',
      /* glsl */ `#include <common>
      varying float vGreen;
      varying float vWilt;
      varying float vScorch;
      varying vec3 vPadCol;
      varying float vPadA;
      varying vec2 vXZ;
      varying float vRiver;
      varying vec3 vBroad;
      ${AIR_GLSL}
      uniform float uDrought;
      uniform vec2 uElse;
      uniform sampler2D uWoods;
      uniform vec4 uWoodsAt;
      uniform vec4 uRoad;
      uniform float uRoadOn;
      float sandHeight;
      // Wind ripples: a train of small ridges across the wind, their crests wandering and forking,
      // steeper on the lee side. Fades out where they would be finer than a pixel.
      float ripples(vec2 p, float pix) {
        float wander = air_n2(p * 0.05) * 15.0 + air_n2(p * 0.27) * 3.4;
        float c = dot(p, vec2(0.55, 0.84)) * 4.4 + wander + air_n2(p * vec2(0.9, 0.5)) * 1.6;
        float ridge = fract(c / 6.2831853);
        ridge = smoothstep(0.0, 0.72, ridge) * (1.0 - smoothstep(0.72, 1.0, ridge));
        return ridge * (1.0 - smoothstep(0.18, 0.7, pix));
      }
      // Mud dried into plates: how far (0..1) a point is into the crack round its plate, and the
      // plate's own number. Lost with distance, as the ripples are.
      vec2 cracks(vec2 p, float pix) {
        vec2 cell = floor(p);
        vec2 f = p - cell;
        float near1 = 9.0;
        float near2 = 9.0;
        vec2 own = cell;
        for (int j = -1; j <= 1; j++)
          for (int i = -1; i <= 1; i++) {
            vec2 g = vec2(float(i), float(j));
            vec2 id = cell + g;
            vec2 to = g + 0.15 + 0.7 * vec2(air_h2(id), air_h2(id + 51.0)) - f;
            float d = length(to);
            if (d < near1) { near2 = near1; near1 = d; own = id; }
            else near2 = min(near2, d);
          }
        float gap = 1.0 - smoothstep(0.02 + pix * 0.4, 0.12 + pix, near2 - near1);
        return vec2(gap * (1.0 - smoothstep(0.25, 0.8, pix)), air_h2(own + 9.0));
      }`,
    )
    .replace(
      '#include <color_fragment>',
      /* glsl */ `#include <color_fragment>
      float pix = length(fwidth(vXZ));
      // Where the green has died the sand comes back over it, in drifts: first in the open, last in
      // the hollows, and with an edge to it.
      float lie = air_n2(vXZ * 0.016 + 13.0);
      float hold = 0.55 * lie + 0.45 * vBroad.x;
      float back = vWilt > 0.3 ? smoothstep(-0.06, 0.06, vWilt * 1.75 - 0.86 - hold) : 0.0;
      float green = vGreen * (1.0 - back);
      // Ripples are deepest on open sand, and there are none on paving, grass, glass or mud.
      float bare = (1.0 - vPadA * 0.8) * (1.0 - green) * (1.0 - vScorch) * (1.0 - vRiver);
      // The finer the pattern, the sooner it is lost with distance; most of the ground skips it.
      float ripple = pix < 0.7 ? ripples(vXZ, pix) : 0.0;
      float drift = vBroad.x;
      // The sand of any other world is paler than that of Arrakis, which is iron red.
      if (uElse.x > 0.002) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.55, 1.18, 0.8) * dot(diffuseColor.rgb, vec3(0.5, 0.45, 0.25)), 0.85 * uElse.x);
      float grit = pix < 0.45 ? air_n2(vXZ * 3.1) * (1.0 - smoothstep(0.1, 0.45, pix)) : 0.0;
      // They come and go over the ground in patches.
      float patchy = vBroad.y;
      sandHeight = bare * (0.25 + 0.75 * patchy) * ripple * 0.09 + grit * 0.022;
      diffuseColor.rgb *= 1.0 + bare * ((ripple - 0.4) * 0.13 * patchy * (1.0 - smoothstep(0.18, 0.7, pix)) + (drift - 0.5) * 0.22) + (grit - 0.5) * 0.12;
      // Sand streaming low over the ground on the wind: pale threads that slide along it.
      vec2 wind = vec2(0.93, 0.36);
      vec2 along = vec2(dot(vXZ, wind), dot(vXZ, vec2(-wind.y, wind.x)));
      float gust = vBroad.z;
      float thread = pix > 4.0 || gust < 0.01 ? 0.0 : smoothstep(0.55, 0.92, air_n2(along * vec2(0.05, 0.42) - vec2(uAirTime * 1.5, 0.0))) * (1.0 - smoothstep(1.2, 4.0, pix));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.6, 0.36), bare * gust * thread * 0.34);
      float lumV = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = diffuseColor.rgb * (1.0 - vPadA) + vPadCol * (0.7 + 0.9 * lumV);
      // A meadow, not a lawn: lush in the hollows, dry on the rises and in drifts, rough underfoot,
      // and coming up through the sand in patches where it is only beginning.
      float grown = vGreen > 0.002 ? smoothstep(0.0, 0.34, vGreen * 1.34 - 0.34 * (0.35 * lie + 0.65 * vBroad.x)) * (1.0 - back) : 0.0;
      if (grown > 0.002) {
        float dryness = clamp(smoothstep(0.5, 0.85, air_n2(vXZ * 0.034 + 70.0)) * 0.6 + smoothstep(0.1, 0.3, lumV) * 0.3, 0.0, 1.0);
        // Each layer of it turned another way, or the grid the noise is made on would show as a weave.
        vec2 turned = mat2(0.8, 0.6, -0.6, 0.8) * vXZ;
        float rough = pix < 1.6 ? mix(0.5, air_n2(turned * 0.43) * 0.65 + air_n2(mat2(0.28, 0.96, -0.96, 0.28) * vXZ * 1.07) * 0.35, 1.0 - smoothstep(0.3, 1.6, pix)) : 0.5;
        vec3 grass = mix(vec3(0.048, 0.108, 0.026), vec3(0.125, 0.215, 0.045), smoothstep(0.2, 0.75, lie));
        grass = mix(grass, vec3(0.31, 0.27, 0.105), dryness) * (0.62 + 0.76 * rough);
        sandHeight += grown * vGreen * rough * 0.24;
        // Under the trees, needles and leaves in the shade.
        vec2 at = (vXZ - uWoodsAt.xy) * uWoodsAt.zw;
        if (at.x > 0.0 && at.x < 1.0 && at.y > 0.0 && at.y < 1.0) {
          float shade = texture2D(uWoods, at).r;
          grass = mix(grass, vec3(0.05, 0.043, 0.02) * (0.6 + 0.8 * rough), shade * 0.85);
        }
        // It dies as it stands, bleached to straw; then there is only the soil, cracked.
        if (vWilt > 0.002) {
          vec3 straw = mix(vec3(0.27, 0.185, 0.085), vec3(0.42, 0.315, 0.15), smoothstep(0.25, 0.75, rough)) * (0.75 + 0.5 * lie);
          grass = mix(grass, straw, smoothstep(0.0, 0.5, vWilt * 1.5 - 0.35 * lie));
          float gone = smoothstep(-0.14, 0.14, vWilt * 1.5 - 0.5 - (0.75 * hold + 0.25 * rough));
          if (gone > 0.002) {
            // Only where water last stood does it split into plates; elsewhere it is blown bare.
            float split = smoothstep(0.55, 1.0, gone) * smoothstep(0.42, 0.62, air_n2(vXZ * 0.027 + 31.0));
            vec2 mud = pix < 1.4 && split > 0.01 ? cracks(turned * 0.27 + (rough - 0.5) * 0.5, pix * 0.27) : vec2(0.0, 0.5);
            vec3 soil = vec3(0.265, 0.18, 0.108) * (0.7 + 0.3 * mix(rough, mud.y, split) + 0.4 * lie) * (1.0 - 0.5 * mud.x * split);
            grass = mix(grass, soil, gone);
            sandHeight -= grown * gone * (mud.x * split * 0.12 + rough * 0.14);
          }
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, grass, grown);
      }
      // The Royal Road: paving, sunk in the grass at its edges, and lost under it at its ends.
      if (uRoadOn > 0.002) {
        vec2 run = uRoad.zw - uRoad.xy;
        float len = length(run);
        vec2 off = vXZ - uRoad.xy;
        float s = dot(off, run) / len;
        float aside = abs(off.x * run.y - off.y * run.x) / len;
        if (aside < 9.0 && s > 0.0 && s < len) {
          float worn = air_n2(vXZ * 0.35 + 5.0);
          float kept = 1.0 - smoothstep(4.6, 5.8, aside + worn * 1.6 - 0.6);
          kept *= smoothstep(0.0, 30.0, s - worn * 26.0) * smoothstep(0.0, 30.0, len - s - worn * 26.0);
          float joint = pix < 0.5 ? smoothstep(0.42, 0.5, abs(fract(s / 3.4) - 0.5)) * (1.0 - smoothstep(0.2, 0.5, pix)) : 0.0;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.4, 0.315, 0.2) * (0.7 + 0.45 * worn) * (1.0 - 0.3 * joint), kept * uRoadOn);
        }
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.045, 0.04), vScorch);
      // Wet mud on the banks; and when the river fails its bed dries, pale, and splits into plates.
      if (vRiver > 0.002) {
        vec3 mud = vec3(0.16, 0.11, 0.07);
        float parched = uDrought > 0.05 ? smoothstep(0.08, 0.5, uDrought) : 0.0;
        if (parched > 0.0) {
          vec2 plate = cracks(vXZ * 0.15 + (lie - 0.5) * 2.0, pix * 0.15);
          vec3 clay = mix(vec3(0.31, 0.225, 0.145), vec3(0.45, 0.34, 0.225), plate.y) * (0.8 + 0.4 * vBroad.x);
          mud = mix(mud, clay * (1.0 - 0.55 * plate.x), parched);
          sandHeight -= vRiver * parched * plate.x * 0.3;
        }
        diffuseColor.rgb = mix(diffuseColor.rgb, mud, vRiver * (0.75 + 0.2 * parched));
      }`,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      /* glsl */ `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.32, vScorch);`,
    )
    .replace(
      '#include <normal_fragment_maps>',
      /* glsl */ `#include <normal_fragment_maps>
      {
        vec3 sx = dFdx(-vViewPosition);
        vec3 sy = dFdy(-vViewPosition);
        vec3 r1 = cross(sy, normal);
        vec3 r2 = cross(normal, sx);
        float det = dot(sx, r1);
        vec3 slope = sign(det) * (dFdx(sandHeight) * r1 + dFdy(sandHeight) * r2);
        normal = normalize(abs(det) * normal - slope);
      }`,
    )
    .replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
      // The fused sand has crazed as it cools, and here and there it is still molten in the cracks.
      if (vScorch > 0.002) {
        float hot = smoothstep(0.5, 0.82, air_n2(vXZ * 0.031 + 3.0)) * (0.75 + 0.25 * sin(uAirTime * 0.9 + vXZ.x * 0.07));
        if (hot > 0.01) {
          vec2 warp = vec2(air_n2(vXZ * 0.21), air_n2(vXZ * 0.21 + 40.0));
          vec2 craze = cracks(vXZ * 0.34 + warp * 1.5, pix * 0.34);
          // Hottest in some of the cracks and dead in others, not one even mesh.
          float live = smoothstep(0.35, 0.8, air_n2(vXZ * 0.12 + 17.0));
          totalEmissiveRadiance += vec3(1.0, 0.27, 0.05) * vScorch * hot * (craze.x * 0.75 * live + 0.05 * hot);
        }
      }`,
    )
    .replace(
      '#include <lights_fragment_end>',
      /* glsl */ `#include <lights_fragment_end>
      {
        // Quartz in the sand catching the low sun, and the sky lying in fused glass.
        bool sparkles = pix < 0.16 && air_h2(floor(vXZ * 9.0)) > 0.996;
        if (sparkles || vScorch > 0.002) {
          vec3 glance = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          float spark = sparkles ? pow(max(dot(glance, uSunDir), 0.0), 9.0) * (1.0 - smoothstep(0.05, 0.16, pix)) : 0.0;
          reflectedLight.indirectSpecular += uSunLight * spark * bare * 0.7 + skyAt(glance) * vScorch * 0.22;
        }
      }`,
    );
}

function buildTerrain(path: GoldenPath): THREE.Mesh {
  const X_MAX = 7000;
  const Z_MAX = 6000;
  const geo = new THREE.PlaneGeometry(2, 2, 420, 280);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setX(i, warp(pos.getX(i)) * X_MAX);
    pos.setZ(i, warp(pos.getZ(i)) * Z_MAX);
  }
  const colors = new Float32Array(pos.count * 3);
  const trough = new THREE.Color('#7a4526');
  const flank = new THREE.Color('#b9733d');
  const crest = new THREE.Color('#e3a463');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const h = duneHeight(x, z);
    pos.setY(i, h);
    const k = smoothstep(-8, 26, h);
    tmp.copy(trough).lerp(flank, Math.min(k * 1.6, 1));
    if (k > 0.6) tmp.lerp(crest, (k - 0.6) / 0.4);
    const n = fbm(x * 0.02, z * 0.02, 2) * 0.16 - 0.08;
    tmp.offsetHSL(n * 0.08, 0, n);
    tmp.toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const pathT = new Float32Array(pos.count);
  const pathDist = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const cx = Math.min(Math.max(x, -PATH_HALF_X), PATH_HALF_X);
    pathT[i] = path.tAtX(x);
    pathDist[i] = Math.abs(pos.getZ(i) - pathZ(cx)) + Math.abs(x - cx);
  }
  geo.setAttribute('aPathT', new THREE.BufferAttribute(pathT, 1));
  geo.setAttribute('aPathDist', new THREE.BufferAttribute(pathDist, 1));
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.96,
    metalness: 0,
  });
  mat.onBeforeCompile = terrainShader;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'desert';
  return mesh;
}

const skyVertex = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vDir = normalize(wp.xyz - cameraPosition);
    gl_Position = projectionMatrix * viewMatrix * wp;
    gl_Position.z = gl_Position.w; // pin to far plane
  }
`;

const skyFragment = /* glsl */ `
  ${AIR_GLSL}
  varying vec3 vDir;
  float wisps(vec3 p) { return air_n3(p) * 0.55 + air_n3(p * 2.1) * 0.3 + air_n3(p * 4.3) * 0.15; }
  void main() {
    vec3 d = normalize(vDir);
    float y = d.y;
    float sunAmt = max(dot(d, uSunDir), 0.0);
    vec3 col = skyAt(d);
    if (y > 0.0) {
      // Long bars of dust lying in the evening air, lit from below by the sun.
      vec3 q = vec3(d.x, y * 9.0, d.z) * 2.6 + vec3(uAirTime * 0.006, 0.0, 0.0);
      float bar = smoothstep(0.48, 0.8, wisps(q)) * smoothstep(0.015, 0.07, y) * (1.0 - smoothstep(0.16, 0.42, y));
      col = mix(col, uSkyHorizon * 1.05 + uSkyGlow * (0.3 + 0.6 * pow(sunAmt, 4.0)), bar * 0.5);
      // Above them, high thin cloud drawn out by the wind.
      vec2 hi = d.xz / (y + 0.16);
      float cirrus = air_n2(hi * vec2(1.1, 3.4) + air_n2(hi * 1.6) * 1.8 + uAirTime * 0.004);
      cirrus = smoothstep(0.56, 0.95, cirrus) * smoothstep(0.1, 0.26, y) * (1.0 - smoothstep(0.36, 0.66, y));
      col += (uSkyHorizon * 0.32 + uSkyGlow * (0.17 + 0.15 * pow(sunAmt, 2.0))) * cirrus;
      // The galaxy, a pale river over the night side of the sky.
      float band = abs(dot(d, normalize(vec3(0.62, 0.36, -0.7))));
      float river = exp(-band * band * 26.0) * smoothstep(0.16, 0.6, y);
      float dark = smoothstep(0.38, 0.7, wisps(d * 5.0));
      col += vec3(0.19, 0.16, 0.24) * river * (0.35 + 0.65 * dark) * 0.62;
    }
    // The sun through the dust: a wide glow, a tight one, and the disc.
    col += uSkyGlow * pow(sunAmt, 90.0) * 1.25;
    col += uSkyGlow * pow(sunAmt, 600.0) * 1.1;
    col += vec3(1.0, 0.85, 0.6) * smoothstep(0.99925, 0.9997, sunAmt) * 4.0;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function buildSky(): THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial> {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: { ...air },
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 24), mat);
  mesh.name = 'sky';
  // Drawn once everything solid is, so none of it is worked out behind the desert.
  mesh.renderOrder = 10;
  mesh.frustumCulled = false;
  return mesh;
}

function buildStars(): THREE.Points {
  const rand = rng(10191);
  const N = 2600;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const c = new THREE.Color();
  let n = 0;
  while (n < N) {
    const u = rand() * 2 - 1;
    const th = rand() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    const v = new THREE.Vector3(r * Math.cos(th), u, r * Math.sin(th));
    if (v.y < 0.04) continue;
    v.multiplyScalar(5200);
    v.toArray(pos, n * 3);
    const fade = smoothstep(0.04, 0.4, u);
    const b = (0.35 + rand() * 0.9) * fade;
    c.setHSL(0.08 + rand() * 0.55, 0.35, 0.75).multiplyScalar(b);
    c.toArray(col, n * 3);
    n++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // Additive, so a faint star fades into a bright dusk sky instead of showing as a dark speck.
  const mat = new THREE.PointsMaterial({
    size: 1.6,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.name = 'stars';
  return pts;
}

/**
 * Moon disc on a canvas. The second moon carries the shadow Fremen read as Muad'Dib,
 * the desert mouse — "the one who points the way".
 */
function moonTexture(withMouse: boolean, seed: number): THREE.CanvasTexture {
  const S = 256;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const rand = rng(seed);
  const grad = g.createRadialGradient(S * 0.42, S * 0.4, S * 0.05, S / 2, S / 2, S * 0.48);
  grad.addColorStop(0, '#fff7ea');
  grad.addColorStop(0.7, '#e9dcc6');
  grad.addColorStop(1, '#bfae97');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(S / 2, S / 2, S * 0.47, 0, Math.PI * 2);
  g.fill();
  g.save();
  g.clip();
  for (let i = 0; i < 26; i++) {
    const x = S * (0.15 + rand() * 0.7);
    const y = S * (0.15 + rand() * 0.7);
    const r = S * (0.015 + rand() * 0.06);
    g.fillStyle = `rgba(120, 100, 85, ${0.12 + rand() * 0.18})`;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  if (withMouse) {
    g.fillStyle = 'rgba(96, 78, 66, 0.42)';
    g.beginPath();
    g.ellipse(S * 0.5, S * 0.56, S * 0.17, S * 0.1, -0.25, 0, Math.PI * 2); // body
    g.fill();
    g.beginPath();
    g.ellipse(S * 0.33, S * 0.47, S * 0.075, S * 0.06, -0.4, 0, Math.PI * 2); // head
    g.fill();
    g.beginPath();
    g.arc(S * 0.34, S * 0.39, S * 0.045, 0, Math.PI * 2); // ear
    g.fill();
    g.strokeStyle = 'rgba(96, 78, 66, 0.4)';
    g.lineWidth = S * 0.02;
    g.beginPath(); // tail
    g.moveTo(S * 0.66, S * 0.6);
    g.quadraticCurveTo(S * 0.82, S * 0.72, S * 0.76, S * 0.84);
    g.stroke();
  }
  g.restore();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMoon(dir: THREE.Vector3, size: number, withMouse: boolean, seed: number): THREE.Sprite {
  const mat = new THREE.SpriteMaterial({
    map: moonTexture(withMouse, seed),
    fog: false,
    depthWrite: false,
    transparent: true,
  });
  mat.color.setScalar(1.15);
  const s = new THREE.Sprite(mat);
  s.position.copy(dir.clone().normalize().multiplyScalar(5000));
  s.scale.setScalar(size);
  s.renderOrder = -9;
  return s;
}

/** Sky, stars and moons. They ride with the camera (whoever draws them moves them), so they show no parallax. */
export function createCelestial(): THREE.Group {
  return new THREE.Group().add(
    buildSky(),
    buildStars(),
    buildMoon(new THREE.Vector3(0.5, 0.42, 0.75), 300, false, 7),
    buildMoon(new THREE.Vector3(0.82, 0.26, 0.5), 170, true, 11),
  );
}

const sandVertex = /* glsl */ `
  uniform float uTime;
  uniform vec3 uCenter;
  uniform vec3 uBox;
  uniform float uPixelRatio;
  uniform float uSize;
  uniform float uIntensity;
  attribute float aSeed;
  varying float vAlpha;
  void main() {
    vec3 wind = vec3(9.0, 0.6, 3.5) * (0.6 + aSeed);
    vec3 p = position + wind * uTime;
    p.y += sin(uTime * 0.7 + aSeed * 40.0) * 1.5;
    vec3 rel = mod(p - uCenter + uBox * 0.5, uBox) - uBox * 0.5;
    vec4 mv = modelViewMatrix * vec4(uCenter + rel, 1.0);
    gl_Position = projectionMatrix * mv;
    float dist = -mv.z;
    gl_PointSize = clamp(90.0 * uSize / dist, 0.6, 3.0 * uSize) * uPixelRatio;
    vAlpha = uIntensity * (1.0 - smoothstep(60.0, 220.0, dist)) * (0.3 + 0.5 * aSeed);
  }
`;

const sandFragment = /* glsl */ `
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float a = smoothstep(0.5, 0.1, length(c)) * vAlpha;
    gl_FragColor = vec4(uColor, a);
  }
`;

function buildSand(
  N = 2400,
  color = new THREE.Color(1, 0.72, 0.42).multiplyScalar(0.9),
  size = 1,
  seedValue = 2024,
): { points: THREE.Points; uniforms: Record<string, THREE.IUniform> } {
  const rand = rng(seedValue);
  const box = new THREE.Vector3(420, 50, 420);
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    pos[i * 3] = (rand() - 0.5) * box.x;
    pos[i * 3 + 1] = rand() * box.y;
    pos[i * 3 + 2] = (rand() - 0.5) * box.z;
    seed[i] = rand();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const uniforms = {
    uTime: { value: 0 },
    uCenter: { value: new THREE.Vector3() },
    uBox: { value: box },
    uPixelRatio: { value: 1 },
    uSize: { value: size },
    uIntensity: { value: 1 },
    uColor: { value: color },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: sandVertex,
    fragmentShader: sandFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.name = 'sand';
  return { points, uniforms };
}

export interface Desert {
  group: THREE.Group;
  tick: (time: number, focus: THREE.Vector3, eye: THREE.Vector3, pixelRatio: number) => void;
  setWind: (on: boolean) => void;
  /** Where on the path (t) the ground is green and where it is scorched. */
  setEcology: (green: Band | null, scorch: Band | null) => void;
  /** Up to MAX_PADS flattened pads (city, spice field, launch apron…). */
  setPads: (pads: Pad[]) => void;
  /** A circle of ground kept as open desert, even where the era has turned it green. */
  setDesertPatch: (patch: { x: number; z: number; radius: number; amount: number } | null) => void;
  /** A river channel cut through the terrain. */
  setRiver: (river: RiverCourse | null) => void;
  /** 0..1: how thick the glowing spice motes hang in the air around the camera. */
  setSpice: (level: number) => void;
  /** The Royal Road, painted on the ground from one end to the other, faded in by `amount`. */
  setRoad: (road: [THREE.Vector2, THREE.Vector2] | null, amount: number) => void;
  /**
   * How much of the green and scorched bands show (0..1 each), how far the green spreads beyond its
   * own stretch, and how far it has dried out (0..1), given where the camera is in time.
   */
  setEcologyVisibility: (green: number, scorch: number, reach: [number, number], drought: number) => void;
  /** The ground of another world than Arrakis: how green it is and how far dried out (0..1 each); 0, 0 on Arrakis. */
  setElsewhere: (green: number, dry: number) => void;
  /** Turn the sun, over a couple of seconds, to stand beside a view looking along `heading`. */
  turnLight: (heading: number, dt: number) => void;
  /** Whether the sun casts shadows. */
  setShadows: (on: boolean) => void;
  /** Colour the sky and the lights (the haze is the scene's fog, which the world holds). */
  setSky: (sky: SkyPalette) => void;
  /** Plant Leto II's forest round what stands in his reign. */
  plantForest: (site: Omit<ForestSite, 'ground' | 'levelled'>) => void;
}

/** The cool light on the near side of things comes over the viewer's right shoulder, across from the sun. */
const FILL_ASIDE = Math.PI * 1.2;

/** Half the width of the ground the sun's shadows are drawn on, and how far ahead of the eye's focus it lies. */
const SHADOW_HALF = 420;
const SHADOW_AHEAD = 190;

/**
 * Shadows from the setting sun. It stands fourteen degrees up, so they run four times as long as
 * what casts them is high, across the view, and tie each thing to the sand it stands on. Seen
 * from the sun the ground is a thin strip, so the map is wide and shallow.
 */
function castFrom(sun: THREE.DirectionalLight): void {
  sun.castShadow = true;
  const s = sun.shadow;
  const small = window.matchMedia('(max-width: 800px)').matches;
  s.mapSize.set(small ? 1024 : 2048, small ? 512 : 1024);
  s.camera.left = -SHADOW_HALF;
  s.camera.right = SHADOW_HALF;
  s.camera.top = 190;
  s.camera.bottom = -130;
  s.camera.near = 100;
  s.camera.far = 2300;
  s.bias = -0.0012;
  s.normalBias = 0.9;
  s.radius = 2.2;
}

/** Keep the shadows round what the camera is looking at, a whole texel at a time so they do not crawl. */
function followShadow(sun: THREE.DirectionalLight, focus: THREE.Vector3, eye: THREE.Vector3): void {
  const at = sun.target.position;
  const ahead = shadowAhead.set(focus.x - eye.x, 0, focus.z - eye.z);
  if (ahead.lengthSq() > 1) ahead.normalize().multiplyScalar(SHADOW_AHEAD);
  at.set(focus.x, 0, focus.z).add(ahead);
  // Along the light's own right-hand side, and along the ground toward it.
  const texel = (2 * SHADOW_HALF) / sun.shadow.mapSize.x;
  const rx = -SUN_DIR.z;
  const rz = SUN_DIR.x;
  const len = Math.hypot(rx, rz);
  const across = Math.round((at.x * rx + at.z * rz) / len / texel) * texel;
  const deep = Math.round((at.x * -rz + at.z * rx) / len / 12) * 12;
  at.set((across * rx - deep * rz) / len, 0, (across * rz + deep * rx) / len);
  sun.position.copy(SUN_DIR).multiplyScalar(1200).add(at);
}
const shadowAhead = new THREE.Vector3();

export function createDesert(path: GoldenPath): Desert {
  const group = new THREE.Group();
  group.add(buildTerrain(path));
  const forest = createForest();
  group.add(forest.group);
  const celestial = createCelestial();
  group.add(celestial);

  const dusk = SKIES.dusk;
  const hemi = new THREE.HemisphereLight(dusk.hemiSky, dusk.hemiGround, dusk.hemi);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(dusk.sun, dusk.sunIntensity);
  group.add(sun, sun.target);
  castFrom(sun);
  // Cool fill from across the view so slip faces are not black. Both lights are placed by `turnLight`.
  const moonFill = new THREE.DirectionalLight(dusk.fill, dusk.fillIntensity);
  group.add(moonFill);

  const sand = buildSand();
  group.add(sand.points);
  // Melange in the air: fewer, larger, cinnamon-bright motes that feed the bloom.
  const spice = buildSand(900, new THREE.Color(1.0, 0.42, 0.12).multiplyScalar(2.2), 1.6, 10191);
  spice.points.name = 'spice';
  group.add(spice.points);
  let spiceLevel = 0;
  let spiceTarget = 0;
  let greenTarget = 0;
  let scorchTarget = 0;
  let droughtTarget = 0;
  const elseTarget = new THREE.Vector2();
  const reachTarget = new THREE.Vector2();
  let wind = true;
  let windTime = 0;
  let last = 0;
  let heading: number | null = null;

  return {
    group,
    turnLight(to, dt) {
      const off = heading === null ? 0 : Math.atan2(Math.sin(to - heading), Math.cos(to - heading));
      if (heading !== null && Math.abs(off) < 1e-4) return;
      heading = heading === null ? to : heading + off * Math.min(dt * 1.6, 1);
      turnSun(heading);
      const behind = heading + FILL_ASIDE;
      moonFill.position.set(Math.sin(behind), 0.55, Math.cos(behind)).multiplyScalar(1000);
    },
    setShadows(on) {
      sun.castShadow = on;
    },
    tick(time, focus, eye, pixelRatio) {
      celestial.position.copy(eye);
      followShadow(sun, focus, eye);
      air.uAirTime.value = time;
      const dt = Math.min(time - last, 0.1);
      last = time;
      if (wind) windTime += dt;
      for (const f of [sand, spice]) {
        f.uniforms.uTime.value = windTime;
        (f.uniforms.uCenter.value as THREE.Vector3).set(focus.x, 0, focus.z);
        f.uniforms.uPixelRatio.value = pixelRatio;
      }
      spiceLevel += (spiceTarget - spiceLevel) * Math.min(dt * 1.5, 1);
      spice.uniforms.uIntensity.value = spiceLevel;
      spice.points.visible = spiceLevel > 0.01;
      eco.uGreenVis.value += (greenTarget - eco.uGreenVis.value) * Math.min(dt * 1.2, 1);
      eco.uScorchVis.value += (scorchTarget - eco.uScorchVis.value) * Math.min(dt * 1.2, 1);
      eco.uDrought.value += (droughtTarget - eco.uDrought.value) * Math.min(dt * 1.2, 1);
      eco.uGreenReach.value.lerp(reachTarget, Math.min(dt * 1.2, 1));
      // From one world to another in the time one ride takes. Coming down on one, it is as dry as it is from the first.
      const other = eco.uElse.value;
      if (other.x < 0.02) other.y = elseTarget.y;
      else if (elseTarget.x > 0) other.y += (elseTarget.y - other.y) * Math.min(dt * 1.6, 1);
      other.x += (elseTarget.x - other.x) * Math.min(dt * 2.6, 1);
      if (elseTarget.x === 0 && other.x < 0.004) other.x = 0;
      eco.uSway.value = windTime;
      forest.show();
    },
    setWind(on) {
      wind = on;
    },
    setEcology(green, scorch) {
      eco.uGreen.value.set(...(green ?? OFF));
      eco.uScorch.value.set(...(scorch ?? OFF));
    },
    setPads(pads) {
      for (let i = 0; i < MAX_PADS; i++) {
        const p = pads[i];
        if (p) {
          eco.uPads.value[i].set(p.x, p.z, p.radius, p.y);
          eco.uPadTint.value[i].set(p.tint.r, p.tint.g, p.tint.b, p.amount);
        } else {
          eco.uPads.value[i].set(0, 0, 0, 0);
          eco.uPadTint.value[i].set(0, 0, 0, 0);
        }
      }
    },
    setRiver(r) {
      if (!r || r.amount <= 0.001) {
        eco.uRiver.value.set(0, 0, 0, 0);
        return;
      }
      let cx = 0;
      let cz = 0;
      for (const p of r.points) {
        cx += p.x / r.points.length;
        cz += p.y / r.points.length;
      }
      let rad = 0;
      for (let i = 0; i < RIVER_POINTS; i++) {
        const p = r.points[Math.min(i, r.points.length - 1)];
        eco.uRiverPts.value[i].copy(p);
        rad = Math.max(rad, Math.hypot(p.x - cx, p.y - cz));
      }
      eco.uRiver.value.set(r.halfWidth, r.level, r.amount, r.bank);
      eco.uRiverBounds.value.set(cx, cz, rad + r.halfWidth + r.bank + 10);
    },
    setDesertPatch(p) {
      if (p) eco.uDesert.value.set(p.x, p.z, p.radius, p.amount);
      else eco.uDesert.value.set(0, 0, 0, 0);
    },
    setSpice(level) {
      spiceTarget = level;
    },
    setRoad(road, amount) {
      if (road) eco.uRoad.value.set(road[0].x, road[0].y, road[1].x, road[1].y);
      eco.uRoadOn.value = road ? amount : 0;
    },
    setEcologyVisibility(green, scorch, reach, drought) {
      // Eased, so stepping across an era boundary grows the forest rather than switching it on.
      greenTarget = green;
      scorchTarget = scorch;
      reachTarget.set(...reach);
      droughtTarget = drought;
    },
    setElsewhere(green, dry) {
      elseTarget.set(green, dry);
    },
    plantForest(site) {
      const { river } = site;
      forest.plant({ ...site, ground: duneHeight, levelled: river ? (x, z) => riverGround(x, z, river) : duneHeight }, (x) => path.tAtX(x));
    },
    setSky(p) {
      setAir(p);
      hemi.color.copy(p.hemiSky);
      hemi.groundColor.copy(p.hemiGround);
      hemi.intensity = p.hemi;
      sun.color.copy(p.sun);
      sun.intensity = p.sunIntensity;
      moonFill.color.copy(p.fill);
      moonFill.intensity = p.fillIntensity;
    },
  };
}

/** How high the sand lies `d` from the middle of a pad that levels it to `level`; as the terrain shader draws it. */
export function levelled(sand: number, d: number, radius: number, level: number): number {
  return level + (sand - level) * smoothstep(radius * 0.72, radius, d);
}
