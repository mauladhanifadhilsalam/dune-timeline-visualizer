import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';

export interface ParticleOptions {
  capacity: number;
  color: THREE.ColorRepresentation;
  /** Multiplier on the colour; > 1 makes particles feed the bloom pass. */
  intensity?: number;
  additive?: boolean;
  gravity?: number;
  /** Fraction of velocity lost per second. */
  drag?: number;
}

const vertex = /* glsl */ `
  attribute float aLife;
  attribute float aSize;
  attribute float aFloor;
  uniform float uScale;
  varying float vAlpha;
  varying float vAge;
  varying float vSeed;
  /** Height of the puff's middle over the ground under it, and its radius, both in units. */
  varying vec2 vOver;
  varying vec3 vRay;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vec4 mv = viewMatrix * wp;
    gl_Position = projectionMatrix * mv;
    // aLife: 0 just born .. 1 dead; < 0 unused slot.
    float alive = step(0.0, aLife) * step(aLife, 1.0);
    vAge = clamp(aLife, 0.0, 1.0);
    // A cloud goes on swelling as it thins.
    float size = aSize * (0.72 + 0.62 * vAge);
    gl_PointSize = alive * size * uScale / max(-mv.z, 1.0);
    // Up against the eye a puff would fill the screen: let it go.
    float close = smoothstep(size * 0.35, size * 1.3, -mv.z);
    vAlpha = alive * close * smoothstep(0.0, 0.08, vAge) * pow(1.0 - vAge, 1.4);
    vSeed = fract(float(gl_VertexID) * 0.61803);
    vOver = vec2(wp.y - aFloor, size * 0.5);
    vRay = wp.xyz - cameraPosition;
  }
`;

/** Sparks, embers, engine flame: soft points of light. */
const lightFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vAlpha * uOpacity;
    if (a < 0.003) discard;
    gl_FragColor = vec4(uColor, a);
  }
`;

/**
 * Dust and smoke: each puff a ragged, turning billow rather than a disc, lit as a cloud is, by the
 * sun from its own side and through its thin edges when the sun is behind it, and by the sky from
 * above. It thins out into the ground instead of being cut off by it.
 */
const cloudFragment = /* glsl */ `
  ${AIR_GLSL}
  uniform vec3 uColor;
  uniform float uHaze;
  uniform float uOpacity;
  uniform vec3 uCamRight;
  uniform vec3 uCamUp;
  varying float vAlpha;
  varying float vAge;
  varying float vSeed;
  varying vec2 vOver;
  varying vec3 vRay;
  void main() {
    vec2 p = vec2(gl_PointCoord.x - 0.5, 0.5 - gl_PointCoord.y) * 2.0;
    float r2 = dot(p, p);
    if (r2 > 1.0) discard;
    float turn = vSeed * 6.28 + vAge * (vSeed - 0.5) * 2.4;
    vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    float billow = air_n2(q * 2.2 + vSeed * 91.0) * 0.62 + air_n2(q * 5.1 + vSeed * 37.0 + vAge) * 0.38;
    float thick = (1.0 - r2) * 1.25 - (1.0 - billow) * (0.72 + 0.4 * vAge);
    float a = smoothstep(0.0, 0.62, thick) * vAlpha * uOpacity;
    // Thinner toward the ground, and gone where it meets it, or the sand would cut it off in a line:
    // how high this bit of the puff is over the sand under it.
    a *= smoothstep(0.0, 0.62, (vOver.x + p.y * vOver.y) / max(vOver.y, 0.01));
    if (a < 0.003) discard;
    vec3 n = normalize(uCamRight * p.x + uCamUp * p.y - normalize(vRay) * sqrt(1.0 - r2) + (billow - 0.5) * 0.9 * uCamUp);
    float facing = dot(n, uSunDir) * 0.5 + 0.5;
    float through = pow(max(dot(normalize(vRay), uSunDir), 0.0), 5.0) * (1.0 - smoothstep(0.1, 0.9, thick));
    // Light that has bounced about inside a cloud loses some of its colour.
    vec3 sun = mix(uSunLight, vec3(dot(uSunLight, vec3(0.35, 0.5, 0.15))), 0.45);
    vec3 light = sun * (0.03 + 0.2 * facing * facing + 0.4 * through) + mix(uSkyHaze, uSkyHorizon, n.y * 0.5 + 0.5) * 1.15;
    vec3 col = uColor * light;
    float far = 1.0 - exp(-uHaze * uHaze * dot(vRay, vRay));
    gl_FragColor = vec4(mix(col, veil(normalize(vRay), far), far), a);
  }
`;

/**
 * A ring buffer of CPU-integrated particles drawn as one Points call. Emitters push into it;
 * the oldest particle is overwritten when it is full, so cost is fixed whatever the scene does.
 */
export class Particles {
  readonly points: THREE.Points;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly span: Float32Array;
  private readonly size: Float32Array;
  private readonly floor: Float32Array;
  private readonly uniforms: { uScale: THREE.IUniform<number>; uColor: THREE.IUniform; uOpacity: THREE.IUniform<number> };
  private head = 0;
  private readonly gravity: number;
  private readonly drag: number;

  constructor(private readonly opts: ParticleOptions) {
    const n = opts.capacity;
    this.pos = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n).fill(-1);
    this.span = new Float32Array(n).fill(1);
    this.size = new Float32Array(n);
    this.floor = new Float32Array(n);
    this.gravity = opts.gravity ?? 0;
    this.drag = opts.drag ?? 0.2;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aLife', new THREE.BufferAttribute(this.life, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    geo.setAttribute('aFloor', new THREE.BufferAttribute(this.floor, 1));
    this.uniforms = {
      uScale: { value: 400 },
      uColor: { value: new THREE.Color(opts.color).multiplyScalar(opts.intensity ?? 1) },
      uOpacity: { value: 1 },
    };
    const eye = { uCamRight: { value: new THREE.Vector3(1, 0, 0) }, uCamUp: { value: new THREE.Vector3(0, 1, 0) }, uHaze: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: opts.additive ? this.uniforms : { ...this.uniforms, ...eye, ...air },
      vertexShader: vertex,
      fragmentShader: opts.additive ? lightFragment : cloudFragment,
      transparent: true,
      depthWrite: false,
      blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.onBeforeRender = (_r, scene, camera) => {
      eye.uCamRight.value.setFromMatrixColumn(camera.matrixWorld, 0);
      eye.uCamUp.value.setFromMatrixColumn(camera.matrixWorld, 1);
      eye.uHaze.value = scene.fog instanceof THREE.FogExp2 ? scene.fog.density : 0;
    };
  }

  /**
   * `floor` is the height of the ground a cloud thins out into; left out, it is taken to rise from
   * where it stands. Something in the air has none (-Infinity).
   */
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, floor = y - 1): void {
    const i = this.head;
    this.head = (this.head + 1) % this.opts.capacity;
    const o = i * 3;
    this.pos[o] = x;
    this.pos[o + 1] = y;
    this.pos[o + 2] = z;
    this.vel[o] = vx;
    this.vel[o + 1] = vy;
    this.vel[o + 2] = vz;
    this.life[i] = 0;
    this.span[i] = life;
    this.size[i] = size;
    this.floor[i] = Math.max(floor, -1e5);
    (this.points.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (this.points.geometry.attributes.aFloor as THREE.BufferAttribute).needsUpdate = true;
  }

  /** Scale point sizes with the viewport so puffs look the same on every screen. */
  setViewportHeight(px: number, pixelRatio: number): void {
    this.uniforms.uScale.value = px * pixelRatio * 0.9;
  }

  setOpacity(a: number): void {
    this.uniforms.uOpacity.value = a;
  }

  update(dt: number): void {
    const keep = Math.max(1 - this.drag * dt, 0);
    let any = false;
    for (let i = 0; i < this.opts.capacity; i++) {
      if (this.life[i] < 0) continue;
      any = true;
      this.life[i] += dt / this.span[i];
      if (this.life[i] > 1) {
        this.life[i] = -1;
        continue;
      }
      const o = i * 3;
      this.vel[o] *= keep;
      this.vel[o + 1] = this.vel[o + 1] * keep - this.gravity * dt;
      this.vel[o + 2] *= keep;
      this.pos[o] += this.vel[o] * dt;
      this.pos[o + 1] += this.vel[o + 1] * dt;
      this.pos[o + 2] += this.vel[o + 2] * dt;
    }
    if (any) {
      (this.points.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.points.geometry.attributes.aLife as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
