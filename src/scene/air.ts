import * as THREE from 'three';
import { rng } from './noise';
import { SKIES, type SkyPalette } from './skies';

/**
 * Where the sun stands beside an event's view: how far round to the left of it, and how high, in
 * radians. Just behind the viewer's shoulder, so that it lights the near side of things and rounds
 * them; ahead of the view it would leave every model a dark shape against its own glare.
 */
const SUN_ASIDE = (102 * Math.PI) / 180;
const SUN_HEIGHT = (14 * Math.PI) / 180;

/** The way to the low dusk sun. Arrakis orbits Canopus; this is it, setting. `turnSun` turns it. */
export const SUN_DIR = new THREE.Vector3(-1, 0.25, 0).normalize();

/**
 * Random numbers for the shaders' noise, looked up rather than worked out: the ground, the sky and
 * every surface are drawn with it, many times a pixel, and a look-up costs a fraction of the sum.
 * Green is red again from (37, 17) further on, so one look at (x, y) moved on by z times that gives
 * the numbers for two neighbouring layers of a third dimension.
 */
function noiseTable(): THREE.DataTexture {
  const N = 256;
  const rand = rng(10191);
  const red = Uint8Array.from({ length: N * N }, () => rand() * 256);
  const data = new Uint8Array(N * N * 2);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      data[i * 2] = red[i];
      data[i * 2 + 1] = red[((y + 17) % N) * N + ((x + 37) % N)];
    }
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGFormat, THREE.UnsignedByteType);
  t.needsUpdate = true;
  return t;
}

/**
 * The air everything stands in, as uniforms every shader shares: the sky's own colours, so that the
 * haze far ground fades into, the reflections in a hull and the light through a cloud of dust all
 * agree with the sky drawn behind them, whatever stretch of the story it is lit for.
 */
export const air = {
  uSkyZenith: { value: SKIES.dusk.zenith.clone() },
  uSkyMid: { value: SKIES.dusk.mid.clone() },
  uSkyHorizon: { value: SKIES.dusk.horizon.clone() },
  uSkyGlow: { value: SKIES.dusk.sunGlow.clone() },
  uSkyHaze: { value: SKIES.dusk.fog.clone() },
  /** The sun's light on things, colour times strength. */
  uSunLight: { value: SKIES.dusk.sun.clone() },
  uSunDir: { value: SUN_DIR.clone() },
  uAirTime: { value: 0 },
  uNoise: { value: noiseTable() },
};

/**
 * Stand the sun beside a view that looks along `heading` (radians, from +z toward +x). The path
 * winds through more than a hundred degrees, so a sun fixed in the world would light one stretch of
 * the story from the side and the next from straight behind.
 */
export function turnSun(heading: number): void {
  const a = heading + SUN_ASIDE;
  SUN_DIR.set(Math.sin(a) * Math.cos(SUN_HEIGHT), Math.sin(SUN_HEIGHT), Math.cos(a) * Math.cos(SUN_HEIGHT));
  air.uSunDir.value.copy(SUN_DIR);
}

/** Colour the air for a stretch of the story. */
export function setAir(p: SkyPalette): void {
  air.uSkyZenith.value.copy(p.zenith);
  air.uSkyMid.value.copy(p.mid);
  air.uSkyHorizon.value.copy(p.horizon);
  air.uSkyGlow.value.copy(p.sunGlow);
  air.uSkyHaze.value.copy(p.fog);
  air.uSunLight.value.copy(p.sun).multiplyScalar(p.sunIntensity);
}

/**
 * The sky in GLSL, guarded so that the haze (below) and a material that reflects the sky can both
 * bring it into one shader. `skyAt` is the whole dome without the sun's disc; `hazeAt` is what lies
 * at the end of a line of sight along the ground.
 */
export const AIR_GLSL = /* glsl */ `
  #ifndef GOLDEN_AIR
  #define GOLDEN_AIR
  uniform vec3 uSkyZenith;
  uniform vec3 uSkyMid;
  uniform vec3 uSkyHorizon;
  uniform vec3 uSkyGlow;
  uniform vec3 uSkyHaze;
  uniform vec3 uSunLight;
  uniform vec3 uSunDir;
  uniform float uAirTime;
  uniform highp sampler2D uNoise;
  // How far toward the sun a direction looks, as warmth in the dust along it.
  float sunward(vec3 d) { return pow(max(dot(d, uSunDir), 0.0), 6.0); }
  // Along the ground the sky's horizon and the haze meet, so the desert has no hard edge. The whole
  // of the sun's side is warm with it, and the side away from it falls into dusk.
  vec3 hazeAt(vec3 d) {
    float side = 0.5 + 0.5 * dot(d.xz, uSunDir.xz);
    side *= side;
    return mix(uSkyHaze, uSkyHorizon, 0.62) * (0.68 + 0.3 * side) + uSkyGlow * (sunward(d) * 0.42 + side * 0.55);
  }
  // The dust between the eye and something nearer: the first of it is dull and only the full depth
  // of it glows, so what stands in the middle distance keeps its shape against the sun.
  vec3 veil(vec3 d, float amount) {
    return mix(uSkyHaze * 0.72, hazeAt(d), amount * amount);
  }
  vec3 skyAt(vec3 d) {
    float y = d.y;
    if (y < 0.0) return hazeAt(d);
    vec3 col = mix(hazeAt(d), uSkyMid + uSkyGlow * sunward(d) * 0.42 * (1.0 - smoothstep(0.0, 0.5, y)), smoothstep(0.0, 0.24, y));
    return mix(col, uSkyZenith, smoothstep(0.18, 0.75, y));
  }
  float air_h2(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * 0.1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float air_n2(vec2 p) {
    vec2 f = fract(p);
    ivec2 i = ivec2(floor(p));
    f = f * f * (3.0 - 2.0 * f);
    #define AIR_AT(x, y) texelFetch(uNoise, (i + ivec2(x, y)) & 255, 0)
    return mix(mix(AIR_AT(0, 0).r, AIR_AT(1, 0).r, f.x), mix(AIR_AT(0, 1).r, AIR_AT(1, 1).r, f.x), f.y);
  }
  float air_n3(vec3 p) {
    vec3 f = fract(p);
    ivec3 c = ivec3(floor(p));
    ivec2 i = c.xy + c.z * ivec2(37, 17);
    f = f * f * (3.0 - 2.0 * f);
    vec2 layers = mix(mix(AIR_AT(0, 0).rg, AIR_AT(1, 0).rg, f.x), mix(AIR_AT(0, 1).rg, AIR_AT(1, 1).rg, f.x), f.y);
    return mix(layers.x, layers.y, f.z);
  }
  #endif
`;

/**
 * Haze that takes the sky's colour in the direction it is seen in: bright and warm toward the sun,
 * dull away from it. three's own fog is one flat colour, which draws a hard line where dark ground
 * meets a glowing horizon.
 *
 * It is done to three's fog itself, before any material is made, so that everything in the scene
 * stands in the same air without having to ask for it. A material with a shader hook of its own
 * calls `breathe` from it.
 */
export function breathe(shader: { uniforms: Record<string, THREE.IUniform> }): void {
  Object.assign(shader.uniforms, air);
}

THREE.ShaderChunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying float vFogDepth;
  varying vec3 vFogDir;
#endif
`;
THREE.ShaderChunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vFogDepth = - mvPosition.z;
  vFogDir = transpose(mat3(viewMatrix)) * mvPosition.xyz;
#endif
`;
THREE.ShaderChunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  uniform vec3 fogColor;
  varying float vFogDepth;
  varying vec3 vFogDir;
  uniform float fogDensity;
  ${AIR_GLSL}
#endif
`;
THREE.ShaderChunk.fog_fragment = /* glsl */ `
#ifdef USE_FOG
  float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, veil(normalize(vFogDir), fogFactor), fogFactor);
#endif
`;
THREE.Material.prototype.onBeforeCompile = breathe;
