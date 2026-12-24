import * as THREE from 'three';
import { AIR_GLSL, breathe } from '../air';

/**
 * What a surface is made of, drawn in the shader rather than in triangles or textures:
 *  - `stone`: weathered rock in uneven beds;
 *  - `masonry`: plastered courses of block, worn and stained;
 *  - `hull`: riveted plates of metal, each a little different from the next, streaked with use;
 *  - `hide`: a sandworm's skin, wrinkled round the body and pitted;
 *  - `skin`: living sandtrout grown together, soft and finely creased;
 *  - `pelt`: a tiger's: short fur in dark stripes round the body, pale underneath;
 *  - `plain`: nothing of its own, only the light.
 */
export type Grain = 'stone' | 'masonry' | 'hull' | 'hide' | 'skin' | 'pelt' | 'plain';

export interface SurfaceOptions extends THREE.MeshStandardMaterialParameters {
  grain?: Grain;
  /** Size of the grain: 1 suits something the size of a house or a frigate; larger is coarser. */
  scale?: number;
  /** 0..1: how much sand has settled on whatever faces up. */
  dust?: number;
  /**
   * Lamps that light this one model, in its own frame: far cheaper than lights for the whole scene.
   * Given a THREE.Color, or one for each lamp, it is kept, so changing it later turns them up and
   * down; and so are the points, so moving one moves the lamp.
   */
  lamps?: Lamps;
}

export interface Lamps {
  at: THREE.Vector3[];
  color: THREE.ColorRepresentation | THREE.Color[];
  reach: number;
}

/** Blown sand, where it lies on things. */
const DUST = new THREE.Color('#c98d57');

const GRAINS: Record<Grain, string> = {
  plain: '',
  stone: /* glsl */ `
    float beds = sp.y * 0.42 + air_n3(sp * 0.07) * 3.2;
    float bed = air_n2(vec2(floor(beds), 3.0));
    float seam = smoothstep(0.0, 0.16, fract(beds)) * (1.0 - smoothstep(0.86, 1.0, fract(beds)));
    // Weathered along its beds, so it is streaked rather than spotted.
    float rough = air_n3(sp * vec3(0.24, 1.3, 0.24)) * near(1.2) + air_n3(sp * vec3(1.3, 2.2, 1.3)) * 0.5 * near(0.45);
    tone = 0.72 + 0.3 * bed + 0.34 * (rough - 0.6) - 0.2 * (1.0 - seam) * near(1.0);
    height = rough * 0.36 + seam * 0.16;`,
  masonry: /* glsl */ `
    vec2 g = face / vec2(1.25, 0.52);
    float row = floor(g.y);
    g.x += air_h2(vec2(row, 7.0));
    vec2 id = vec2(floor(g.x), row);
    vec2 e = min(fract(g), 1.0 - fract(g)) * vec2(1.25, 0.52);
    float joint = 1.0 - smoothstep(0.01, 0.035 + pix * 0.5, min(e.x, e.y));
    float worn = air_n3(sp * 0.16);
    // Mostly plaster; the brick shows only where it has fallen away.
    float show = near(0.5) * smoothstep(0.56, 0.7, worn + (air_n3(sp * 0.9) - 0.5) * 0.2);
    float stain = air_n2(vec2(face.x * 0.8, face.y * 0.11));
    tone = 0.84 + 0.3 * (worn - 0.5) + 0.12 * (air_h2(id) - 0.5) * show - 0.2 * joint * show - 0.1 * show + 0.24 * (stain - 0.5);
    height = air_n3(sp * 1.3) * 0.1 * near(0.8) - joint * show * 0.04 - show * 0.03;
    gloss = 0.0;`,
  hull: /* glsl */ `
    vec2 cell = vec2(4.6, 2.1);
    vec2 g = face / cell;
    float row = floor(g.y);
    g.x += air_h2(vec2(row, 7.0)) * 5.0;
    // Every so often a plate is cut into smaller ones: hatches and repairs.
    vec2 id = vec2(floor(g.x), row);
    float cut = step(0.72, air_h2(id + 17.0));
    vec2 f = fract(g);
    if (cut > 0.5) { f = fract(f * vec2(3.0, 2.0)); id += floor(fract(g) * vec2(3.0, 2.0)) * 0.37; cell /= vec2(3.0, 2.0); }
    vec2 e = min(f, 1.0 - f) * cell;
    float joint = (1.0 - smoothstep(0.03, 0.08 + pix, min(e.x, e.y))) * clamp(0.5 / (0.3 + pix), 0.0, 1.0);
    float plate = air_h2(id + 3.0);
    float streak = air_n2(vec2(face.x * 0.9, face.y * 0.12)) * 0.6 + air_n3(sp * 0.35) * 0.4;
    tone = 0.86 + 0.26 * (plate - 0.5) * near(3.0) - 0.42 * joint + 0.36 * (streak - 0.5);
    gloss = (plate - 0.5) * 0.22 * near(3.0) - (streak - 0.5) * 0.35;
    height = -joint * 0.07 + plate * 0.03 * near(3.0);`,
  hide: /* glsl */ `
    float fold = air_n3(sp * vec3(0.55, 0.55, 2.6)) * near(0.5);
    float pit = air_n3(sp * vec3(2.4, 2.4, 3.4)) * near(0.35);
    float blotch = air_n3(sp * 0.22);
    float score = air_n2(vec2(atan(sp.y, sp.x) * 9.0, sp.z * 0.35));
    tone = 0.62 + 0.36 * fold + 0.18 * (pit - 0.5) + 0.5 * (blotch - 0.4) + 0.24 * (score - 0.5);
    height = fold * 0.42 + smoothstep(0.35, 0.65, pit) * 0.12 + score * 0.1;
    gloss = (0.5 - fold) * 0.25;`,
  skin: /* glsl */ `
    float vein = 1.0 - abs(air_n3(sp * vec3(1.1, 1.1, 2.2)) * 2.0 - 1.0);
    float mottle = air_n3(sp * 0.5) * 0.6 + air_n3(sp * 1.7) * 0.4;
    float crease = air_n3(sp * vec3(1.6, 1.6, 7.0)) * near(0.3);
    tone = 0.78 + 0.42 * (mottle - 0.4) - 0.16 * smoothstep(0.86, 1.0, vein) + 0.14 * (crease - 0.5);
    height = crease * 0.035 + mottle * 0.05;
    gloss = (mottle - 0.5) * 0.3;`,
  pelt: /* glsl */ `
    // Rings round the length of it (X), broken and forked, thinning out over the belly.
    float bend = air_n3(sp * vec3(0.9, 1.3, 1.3)) * 1.5 + abs(sp.z) * 0.35;
    float ring = abs(fract(sp.x * 1.15 + bend) * 2.0 - 1.0);
    float under = smoothstep(-0.75, -0.2, vSurfN.y);
    float stripe = smoothstep(0.62, 0.74, ring + (air_n3(sp * 2.6) - 0.5) * 0.3) * under;
    float fur = air_n3(sp * vec3(3.0, 9.0, 9.0)) * near(0.12);
    tone = mix(1.45, 1.0, under) * (1.0 - 0.88 * stripe) + 0.12 * (fur - 0.5);
    height = fur * 0.03;`,
};

/**
 * A standard material that stands in the scene's own air: it mirrors the sky it is under, as much
 * as its roughness lets it, which is what makes metal read as metal with no picture of a sky to
 * hand; it has a grain of its own; and sand lies on it where sand would. Fine grain fades out with
 * distance instead of shimmering.
 */
export function surface({ grain = 'plain', scale = 1, dust = 0, lamps, ...params }: SurfaceOptions): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial(params);
  mat.onBeforeCompile = (shader) => {
    breathe(shader);
    shader.uniforms.uGrain = { value: 1 / scale };
    if (lamps) {
      shader.uniforms.uLampAt = { value: lamps.at };
      const c = lamps.color;
      const one = Array.isArray(c) || c instanceof THREE.Color ? c : new THREE.Color(c);
      shader.uniforms.uLamp = { value: Array.isArray(one) ? one : lamps.at.map(() => one) };
      shader.uniforms.uLampReach = { value: lamps.reach };
    }
    shader.uniforms.uDust = { value: new THREE.Vector4(DUST.r, DUST.g, DUST.b, dust) };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        varying vec3 vSurf;
        varying vec3 vSurfN;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
        vSurf = position;
        vSurfN = objectNormal;
        #ifdef USE_INSTANCING
          // At the instance's own size, and different from one instance to the next.
          vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
          vSurf = vSurf * size + vec3(float(gl_InstanceID) * 13.7);
          vSurfN = objectNormal / max(size, vec3(1e-4));
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
        ${AIR_GLSL}
        uniform float uGrain;
        uniform vec4 uDust;
        ${lamps ? `uniform vec3 uLampAt[${lamps.at.length}]; uniform vec3 uLamp[${lamps.at.length}]; uniform float uLampReach;` : ''}
        varying vec3 vSurf;
        varying vec3 vSurfN;
        float grainHeight;
        float grainGloss;
        vec3 roughen(vec3 pos, vec3 n, float h) {
          vec3 sx = dFdx(pos);
          vec3 sy = dFdy(pos);
          vec3 r1 = cross(sy, n);
          vec3 r2 = cross(n, sx);
          float det = dot(sx, r1);
          vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
          return normalize(abs(det) * n - slope);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        /* glsl */ `#include <color_fragment>
        {
          vec3 sp = vSurf * uGrain;
          float pix = length(fwidth(sp));
          // 1 while features this size still show, 0 once they are smaller than a pixel.
          #define near(featureSize) (1.0 - smoothstep(0.35, 1.0, pix / (featureSize)))
          vec3 an = abs(vSurfN);
          vec2 face = an.y > max(an.x, an.z) ? sp.xz : an.x > an.z ? sp.zy : sp.xy;
          float tone = 1.0;
          float height = 0.0;
          float gloss = 0.0;
          ${GRAINS[grain]}
          diffuseColor.rgb *= max(tone, 0.12);
          grainHeight = height / uGrain;
          grainGloss = gloss;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + grainGloss, 0.08, 1.0);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        /* glsl */ `#include <normal_fragment_maps>
        ${grain === 'plain' ? '' : 'normal = roughen(-vViewPosition, normal, grainHeight);'}
        ${
          dust > 0
            ? /* glsl */ `
        {
          float up = inverseTransformDirection(normal, viewMatrix).y;
          float lie = uDust.a * smoothstep(0.35, 0.95, up + (air_n3(vSurf * uGrain * 0.35) - 0.5) * 0.7);
          diffuseColor.rgb = mix(diffuseColor.rgb, uDust.rgb, lie);
          roughnessFactor = mix(roughnessFactor, 1.0, lie);
          metalnessFactor *= 1.0 - lie;
        }`
            : ''
        }`,
      )
      .replace(
        '#include <lights_fragment_end>',
        /* glsl */ `#include <lights_fragment_end>
        ${
          lamps
            ? /* glsl */ `
        for (int i = 0; i < ${lamps.at.length}; i++) {
          vec3 to = uLampAt[i] - vSurf;
          float d = length(to) / uLampReach;
          reflectedLight.indirectDiffuse += material.diffuseColor * uLamp[i] * max(dot(normalize(to), normalize(vSurfN)) * 0.8 + 0.2, 0.0) / (1.0 + d * d * 4.0);
        }`
            : ''
        }
        {
          // The sky in the surface: sharp in polished metal, smeared toward straight up in dull.
          vec3 mirror = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          mirror = normalize(mix(mirror, inverseTransformDirection(normal, viewMatrix), material.roughness * material.roughness));
          reflectedLight.indirectSpecular += skyAt(mirror) * (material.specularColorBlended * material.dfg.x + material.specularF90 * material.dfg.y);
        }`,
      );
  };
  mat.customProgramCacheKey = () => `surface-${grain}-${dust > 0}-${lamps?.at.length ?? 0}`;
  return mat;
}
