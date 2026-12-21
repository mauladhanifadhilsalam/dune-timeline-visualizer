import * as THREE from 'three';
import { SKIES, type SkyPalette } from './skies';

/** Low dusk sun. Arrakis orbits Canopus; this is it, setting. */
export const SUN_DIR = new THREE.Vector3(-0.55, 0.16, -0.82).normalize();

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
};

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
  // How far toward the sun a direction looks, as warmth in the dust along it.
  float sunward(vec3 d) { return pow(max(dot(d, uSunDir), 0.0), 6.0); }
  // Along the ground the sky's horizon and the haze meet, so the desert has no hard edge.
  vec3 hazeAt(vec3 d) {
    return mix(uSkyHaze, uSkyHorizon, 0.62) + uSkyGlow * sunward(d) * 0.42;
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
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(air_h2(i), air_h2(i + vec2(1, 0)), f.x), mix(air_h2(i + vec2(0, 1)), air_h2(i + vec2(1, 1)), f.x), f.y);
  }
  float air_h3(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  float air_n3(vec3 p) {
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(air_h3(i), air_h3(i + vec3(1, 0, 0)), f.x), mix(air_h3(i + vec3(0, 1, 0)), air_h3(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(air_h3(i + vec3(0, 0, 1)), air_h3(i + vec3(1, 0, 1)), f.x), mix(air_h3(i + vec3(0, 1, 1)), air_h3(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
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
