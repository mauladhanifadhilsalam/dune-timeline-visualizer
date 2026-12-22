import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { haloTexture } from '../halo';
import type { Particles } from './particles';

/** A fire in a piece's frame: where it burns, how big, and how high its smoke climbs. */
export interface FireSpot {
  x: number;
  y: number;
  z: number;
  size: number;
}

let tex: THREE.CanvasTexture | null = null;

/**
 * Flames: an upright sheet at each spot, turned to face the eye, on which tongues of fire climb and
 * tear off. One draw call however many fires there are.
 */
function flames(spots: readonly FireSpot[]): THREE.InstancedMesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vSeed;
      varying float vFar;
      void main() {
        vec4 foot = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float size = length(instanceMatrix[0].xyz);
        vec3 to = foot.xyz - cameraPosition;
        vec3 right = normalize(vec3(-to.z, 0.0, to.x));
        vec3 wp = foot.xyz + (right * position.x + vec3(0.0, position.y, 0.0)) * size;
        vUv = vec2(position.x * 2.0, position.y / 1.5);
        vSeed = fract(float(gl_InstanceID) * 0.618) * 40.0;
        vFar = exp(-dot(to, to) * 1.4e-6);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR_GLSL}
      varying vec2 vUv;
      varying float vSeed;
      varying float vFar;
      void main() {
        float t = uAirTime + vSeed;
        float lick = air_n2(vec2(vUv.x * 2.1 + vSeed, vUv.y * 2.0 - t * 1.5)) * 0.62 + air_n2(vec2(vUv.x * 5.0 - vSeed, vUv.y * 4.6 - t * 3.1)) * 0.38;
        // Leaning downwind as it climbs, and narrowing.
        float x = vUv.x + (lick - 0.5) * 0.9 * vUv.y;
        float body = 1.0 - abs(x) / (0.82 * pow(max(1.0 - vUv.y, 0.0), 0.6) + 0.02);
        float heat = smoothstep(0.0, 0.7, body - vUv.y * 0.55 + (lick - 0.5) * 1.5) * smoothstep(0.0, 0.12, vUv.y + 0.03);
        if (heat < 0.01) discard;
        vec3 col = mix(vec3(0.5, 0.05, 0.008), vec3(1.0, 0.34, 0.05), smoothstep(0.05, 0.55, heat));
        col = mix(col, vec3(1.35, 0.85, 0.34), smoothstep(0.6, 1.0, heat) * (1.0 - vUv.y * 0.8));
        gl_FragColor = vec4(col * heat * 1.25 * vFar, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1.5).translate(0, 0.75, 0), mat, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeScale(s.size * 1.5, s.size * 1.5, s.size * 1.5).setPosition(s.x, s.y - s.size * 0.45, s.z)));
  return mesh;
}

/**
 * Fires burning at fixed spots: flames and a flickering glow at each, a column of dark smoke rising from it
 * and leaning downwind, and embers thrown up. Cheap: a sprite and a sheet per fire, and particles from the
 * scene's shared systems.
 */
export class Fires {
  readonly group = new THREE.Group();
  private readonly glows: THREE.Sprite[] = [];
  private readonly tmp = new THREE.Vector3();
  private debt = 0;

  constructor(
    private readonly spots: FireSpot[],
    /** Smoke puffs per second, over all the fires. */
    private readonly rate = 24,
  ) {
    tex ??= haloTexture();
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: new THREE.Color('#ff7a26').multiplyScalar(1.7),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const s of spots) {
      const g = new THREE.Sprite(mat);
      g.position.set(s.x, s.y, s.z);
      this.glows.push(g);
      this.group.add(g);
    }
    this.group.add(flames(spots));
  }

  update(time: number, dt: number, smoke: Particles, embers: Particles): void {
    if (!this.group.visible) return;
    this.spots.forEach((s, i) => this.glows[i].scale.setScalar(s.size * (1.6 + 0.25 * Math.sin(time * 7 + i * 1.9) + 0.15 * Math.sin(time * 19 + i))));
    this.debt += dt * this.rate;
    while (this.debt >= 1) {
      this.debt -= 1;
      const s = this.spots[Math.floor(Math.random() * this.spots.length)];
      const p = this.group.localToWorld(this.tmp.set(s.x + (Math.random() - 0.5) * s.size, s.y + s.size * 0.3, s.z + (Math.random() - 0.5) * s.size));
      // Smoke climbs and drifts with the wind (local +X, along the path, as the banners fly).
      smoke.emit(p.x, p.y, p.z, 2 + Math.random() * 3, 7 + Math.random() * 6, (Math.random() - 0.5) * 2, 7 + Math.random() * 5, s.size * (3.2 + Math.random() * 2.4));
      if (Math.random() < 0.5) embers.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 6, 8 + Math.random() * 10, (Math.random() - 0.5) * 6, 1.2 + Math.random(), 1.4 + Math.random() * 1.2);
    }
  }
}
