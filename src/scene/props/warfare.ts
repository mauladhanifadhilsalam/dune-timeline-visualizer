import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { haloTexture } from '../halo';
import { SKIN, figureGeometry } from './figure';
import type { Particles } from './particles';

/** Lasgun beams: straight, thin, gone in a fraction of a second. Coordinates are the owner's frame. */
export class LasFire {
  readonly mesh: THREE.InstancedMesh;
  private readonly ends: number[];
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly d = new THREE.Vector3();
  private readonly s = new THREE.Vector3();
  private static readonly Z = new THREE.Vector3(0, 0, 1);
  private next = 0;
  private clock = 0;

  constructor(count: number) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(1, 1, 1, 5, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff6a4a').multiplyScalar(2.6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      count,
    );
    this.mesh.frustumCulled = false;
    this.ends = new Array(count).fill(0);
    this.clear();
  }

  fire(from: THREE.Vector3, to: THREE.Vector3, life = 0.16 + Math.random() * 0.2): void {
    const i = this.next;
    this.next = (i + 1) % this.ends.length;
    this.d.copy(to).sub(from);
    const len = this.d.length();
    this.q.setFromUnitVectors(LasFire.Z, this.d.divideScalar(Math.max(len, 1e-3)));
    this.mesh.setMatrixAt(i, this.m.compose(from, this.q, this.s.set(0.13, 0.13, len)));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.ends[i] = this.clock + life;
  }

  update(dt: number): void {
    this.clock += dt;
    this.ends.forEach((end, i) => {
      if (end === 0 || end > this.clock) return;
      this.ends[i] = 0;
      this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
      this.mesh.instanceMatrix.needsUpdate = true;
    });
  }

  clear(): void {
    for (let i = 0; i < this.ends.length; i++) {
      this.ends[i] = 0;
      this.mesh.setMatrixAt(i, this.m.makeScale(0, 0, 0));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Bursts of fire: a flash of light, a fountain of sparks, and a pall of smoke that hangs after. */
export class Bursts {
  readonly group = new THREE.Group();
  private readonly flashes: { sprite: THREE.Sprite; age: number; size: number }[] = [];
  private next = 0;

  constructor(count: number) {
    for (let i = 0; i < count; i++) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
      );
      sprite.visible = false;
      this.group.add(sprite);
      this.flashes.push({ sprite, age: 9, size: 1 });
    }
  }

  /** `at` in the group's frame, `world` the same point in the world, where the sparks and smoke live. */
  go(at: THREE.Vector3, world: THREE.Vector3, size: number, sparks: Particles, smoke: Particles, dust: Particles): void {
    const f = this.flashes[this.next];
    this.next = (this.next + 1) % this.flashes.length;
    f.age = 0;
    f.size = size;
    f.sprite.position.copy(at);
    for (let i = 0; i < 14; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 8 + Math.random() * 22;
      sparks.emit(world.x, world.y, world.z, Math.cos(a) * sp, 10 + Math.random() * 26, Math.sin(a) * sp, 0.6 + Math.random() * 0.7, 0.9 + Math.random() * 0.9);
      if (i % 3 === 0) smoke.emit(world.x, world.y + 2, world.z, Math.cos(a) * 3, 5 + Math.random() * 6, Math.sin(a) * 3, 4 + Math.random() * 3, size * (0.7 + Math.random() * 0.6));
      if (i % 2 === 0) dust.emit(world.x, world.y, world.z, Math.cos(a) * sp * 0.7, 3 + Math.random() * 7, Math.sin(a) * sp * 0.7, 2 + Math.random(), size * 0.8);
    }
  }

  update(dt: number): void {
    for (const f of this.flashes) {
      f.age += dt;
      const k = f.age / 0.55;
      f.sprite.visible = k < 1;
      if (k >= 1) continue;
      f.sprite.scale.setScalar(f.size * (1.2 + 2 * Math.sqrt(k)));
      f.sprite.material.color.setRGB(1, 0.62, 0.28).multiplyScalar(2.6 * (1 - k) ** 2);
    }
  }

  clear(): void {
    for (const f of this.flashes) {
      f.age = 9;
      f.sprite.visible = false;
    }
  }
}

interface Runner {
  from: THREE.Vector2;
  to: THREE.Vector2;
  start: number;
  time: number;
  beat: number;
}

/** A crowd on foot, running from one place to another and holding there. Owner's frame. */
export class Rush {
  readonly group = new THREE.Group();
  private readonly parts: THREE.InstancedMesh[];
  private runners: Runner[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor(
    private readonly count: number,
    private readonly scale: number,
    cloak: string,
    private readonly groundAt: (x: number, z: number) => number,
  ) {
    const geo = figureGeometry();
    const cloth = new THREE.MeshStandardMaterial({ color: cloak, roughness: 0.95 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.8 });
    this.parts = [new THREE.InstancedMesh(geo.robe, cloth, count), new THREE.InstancedMesh(geo.head, skin, count), new THREE.InstancedMesh(geo.hood, cloth, count)];
    for (const p of this.parts) p.frustumCulled = false;
    this.group.add(...this.parts);
  }

  /** Each one's way, given how far through the crowd it is (0..1). */
  setWays(way: (k: number, i: number) => Runner): void {
    this.runners = Array.from({ length: this.count }, (_, i) => way(i / this.count, i));
  }

  /** `t`: seconds since the rush began. `sink`: 0..1, back under the sand. */
  update(t: number, sink: number): void {
    this.group.visible = t > 0 && sink < 1;
    if (!this.group.visible) return;
    this.runners.forEach((r, i) => {
      const k = THREE.MathUtils.clamp((t - r.start) / r.time, 0, 1);
      const x = r.from.x + (r.to.x - r.from.x) * k;
      const z = r.from.y + (r.to.y - r.from.y) * k;
      const running = k > 0 && k < 1;
      const stride = running ? Math.abs(Math.sin(t * 9 + r.beat)) : 0;
      this.dummy.position.set(x, this.groundAt(x, z) + stride * 0.16 * this.scale - sink * this.scale * 1.4, z);
      // Leaning into the run, rocking from foot to foot; once there, turning about in the fight.
      this.dummy.rotation.set(running ? 0.3 : 0.08, Math.atan2(r.to.x - r.from.x, r.to.y - r.from.y) + (k >= 1 ? Math.sin(t * 1.7 + r.beat) * 0.9 : 0), running ? Math.sin(t * 9 + r.beat) * 0.1 : 0, 'YXZ');
      this.dummy.scale.setScalar(k > 0 ? this.scale : 0);
      this.dummy.updateMatrix();
      for (const p of this.parts) p.setMatrixAt(i, this.dummy.matrix);
    });
    for (const p of this.parts) p.instanceMatrix.needsUpdate = true;
  }
}

/**
 * The great storm the Fremen attack under: a wall of sand standing across the horizon, turning over
 * on itself, lit from behind by the drowned sun and from inside by lightning. An arc about the
 * origin, open toward +Z.
 */
export class StormFront {
  readonly mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>;
  private readonly strike = { value: 0 };
  private readonly where = { value: 0.5 };
  private wait = 2;

  constructor({ radius, height, arc }: { radius: number; height: number; arc: number }) {
    const geo = new THREE.CylinderGeometry(radius * 1.08, radius, height, 48, 1, true, Math.PI - arc / 2, arc).translate(0, height / 2 - 24, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...air, uStrike: this.strike, uWhere: this.where },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vRay;
        varying vec3 vNormalW;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vRay = wp.xyz - cameraPosition;
          vNormalW = mat3(modelMatrix) * normal;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */ `
        ${AIR_GLSL}
        uniform float uStrike;
        uniform float uWhere;
        varying vec2 vUv;
        varying vec3 vRay;
        varying vec3 vNormalW;
        float billows(vec2 p) {
          float s = 0.0, a = 0.5;
          for (int i = 0; i < 5; i++) { s += a * abs(air_n2(p) * 2.0 - 1.0); p = p * 2.03 + 7.1; a *= 0.52; }
          return 1.0 - s;
        }
        void main() {
          vec2 p = vec2(vUv.x * 9.0 + uAirTime * 0.035, vUv.y * 3.0 - uAirTime * 0.05);
          vec2 warp = vec2(air_n2(p * 0.9 + uAirTime * 0.03), air_n2(p * 0.9 + 31.0)) - 0.5;
          float b = billows(p + warp * 1.1);
          float top = vUv.y + (b - 0.6) * 0.5 + (air_n2(vec2(vUv.x * 7.0, 3.0)) - 0.5) * 0.3;
          float a = (1.0 - smoothstep(0.56, 0.86, top)) * smoothstep(0.0, 0.16, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
          if (a < 0.01) discard;
          vec3 ray = normalize(vRay);
          // Seen along its length, from the desert behind, it thins out rather than ending in a line.
          a *= smoothstep(0.02, 0.42, abs(dot(normalize(vNormalW), normalize(vec3(ray.x, 0.0, ray.z)))) + (b - 0.7) * 0.3);
          float sun = max(dot(ray, uSunDir), 0.0);
          // Dark in the folds, tawny on the swells; its thin crest and the place before the sun glow.
          vec3 col = mix(vec3(0.05, 0.022, 0.016), vec3(0.4, 0.19, 0.1), smoothstep(0.35, 0.95, b) * (0.45 + 0.55 * vUv.y));
          col += uSkyGlow * (0.55 * pow(sun, 5.0) * smoothstep(0.5, 0.95, b) + 1.1 * pow(sun, 70.0));
          col += uSkyHorizon * 0.35 * smoothstep(0.42, 0.8, top) * a;
          col = mix(col, hazeAt(ray), 0.34 * (1.0 - vUv.y * 0.6));
          float near = exp(-pow((vUv.x - uWhere) * 11.0, 2.0) - pow((vUv.y - 0.42) * 2.6, 2.0));
          col += vec3(0.75, 0.7, 1.0) * uStrike * near * (0.25 + 1.2 * smoothstep(0.5, 0.95, b));
          gl_FragColor = vec4(col, a * 0.94);
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
  }

  update(dt: number): void {
    this.wait -= dt;
    if (this.wait < 0) {
      // Static off the driven sand: a stroke, often with a second on its heels.
      this.wait = Math.random() < 0.4 ? 0.16 : 1.2 + Math.random() * 3.2;
      this.strike.value = 0.8 + Math.random() * 0.9;
      this.where.value = 0.28 + Math.random() * 0.44;
    }
    this.strike.value *= Math.exp(-dt * 7);
  }
}
