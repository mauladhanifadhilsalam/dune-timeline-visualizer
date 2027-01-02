import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import type { Particles } from './particles';
import { Thopter } from './thopter';

const vertex = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vRay;
  varying vec3 vNormalW;
  void main() {
    vAt = vec3(position.x, uv.y, position.z);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vRay = wp.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragment = /* glsl */ `
  ${AIR_GLSL}
  uniform float uSpin;
  uniform float uSeed;
  uniform float uOpacity;
  varying vec3 vAt;
  varying vec3 vRay;
  varying vec3 vNormalW;

  float billows(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * abs(air_n3(p) * 2.0 - 1.0); p = p * 2.07 + 7.1; a *= 0.52; }
    return 1.0 - s;
  }
  void main() {
    // Turned with the storm, the sand high up trailing behind the sand below it.
    float h = vAt.y;
    float turn = uAirTime * uSpin - h * 0.9;
    float c = cos(turn), s = sin(turn);
    vec2 round = mat2(c, -s, s, c) * normalize(vAt.xz);
    vec3 p = vec3(round.x * 5.5, h * 3.4 - uAirTime * 0.05, round.y * 5.5) + uSeed;
    float swell = air_n3(p * 0.8);
    float b = billows(p + (swell - 0.5) * 1.3);
    // Sand driven along the wall smears into long level streaks.
    float streak = air_n3(vec3(round.x * 9.0, h * 46.0 + swell * 5.0, round.y * 9.0) + uSeed);
    // Its crest is torn and uneven, and it frays where the eye looks along the wall, not into it.
    float top = h + (b - 0.62) * 0.34 + (air_n3(p * 0.35 + 9.0) - 0.5) * 0.42;
    vec3 ray = normalize(vRay);
    float face = abs(dot(normalize(vNormalW), normalize(vec3(ray.x, 0.0, ray.z))));
    float a = (1.0 - smoothstep(0.6, 0.86, top)) * smoothstep(0.0, 0.62, face + (b - 0.72) * 0.9) * uOpacity;
    if (a < 0.01) discard;
    float sun = max(dot(ray, uSunDir), 0.0);
    vec3 out_ = normalize(vNormalW) * -sign(dot(vNormalW, ray));
    // Which swells the low sun catches: those on its side, and the far side is left black.
    float lit = smoothstep(-0.25, 0.85, dot(out_, uSunDir) + (b - 0.74) * 1.6);
    // Dark in the folds and at the foot, tawny on the swells.
    vec3 col = mix(vec3(0.035, 0.015, 0.011), vec3(0.3, 0.125, 0.062), smoothstep(0.4, 0.95, b) * (0.3 + 0.7 * h));
    col *= (0.78 + 0.44 * streak) * (0.5 + 0.75 * lit);
    col += uSunLight * vec3(0.085, 0.045, 0.024) * lit * smoothstep(0.55, 0.95, b) * (0.25 + 0.75 * h);
    col += uSkyGlow * (0.13 * pow(sun, 6.0) * smoothstep(0.55, 0.95, b) * h + 0.5 * pow(sun, 80.0));
    col += uSkyHorizon * 0.22 * smoothstep(0.45, 0.8, top) * a;
    // Its own weather: it takes only a light haze with distance, more of it at the foot.
    col = mix(col, hazeAt(ray), 0.2 * (1.0 - h * 0.75));
    gl_FragColor = vec4(col, a);
  }
`;

/**
 * A Coriolis storm: Arrakis's great sandstorms, which Herbert has scouring flesh off bone at
 * hundreds of kilometres an hour. Two nested shells of sand turn at different speeds; an
 * ornithopter flies into the wall on a loop, as Paul and Jessica escape the Harkonnens by flying
 * into the storm. Local frame as other pieces; the storm is centred on the origin.
 */
export class CoriolisStorm {
  readonly group = new THREE.Group();
  static readonly RADIUS = 320;
  private readonly thopter = new Thopter();
  private readonly tmp = new THREE.Vector3();
  private readonly dir = new THREE.Vector3();
  private dustDebt = 0;

  constructor() {
    const shells: [number, number, number][] = [
      // radius, height, spin
      [CoriolisStorm.RADIUS, 400, 0.05],
      [CoriolisStorm.RADIUS + 40, 330, 0.032],
    ];
    shells.forEach(([r, h, spin], i) => {
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...air, uSpin: { value: spin }, uSeed: { value: i * 17.3 }, uOpacity: { value: i ? 0.72 : 1 } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthWrite: false,
      });
      // Bulging, and wider at the top, so the wall leans out over whoever stands before it.
      const geo = new THREE.CylinderGeometry(r, r, h, 96, 14, true).translate(0, h / 2 - 12, 0);
      const p = geo.attributes.position as THREE.BufferAttribute;
      for (let k = 0; k < p.count; k++) {
        const y = (p.getY(k) + 12) / h;
        const a = Math.atan2(p.getZ(k), p.getX(k)) + i * 1.9;
        const bulge = Math.sin(a * 3 + y * 5) * 0.045 + Math.sin(a * 7 - y * 9) * 0.03 + Math.sin(a * 13 + y * 17) * 0.016;
        const out = 0.97 + 0.16 * y * y + bulge * (0.35 + y);
        p.setXYZ(k, p.getX(k) * out, p.getY(k) * (1 + (Math.sin(a * 2 + 1) * 0.1 + Math.sin(a * 5) * 0.06) * y), p.getZ(k) * out);
      }
      geo.computeVertexNormals();
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 2 + i;
      this.group.add(mesh);
    });

    this.thopter.group.scale.setScalar(2.6);
    this.group.add(this.thopter.group);
  }

  update(time: number, dt: number, dust: Particles): void {
    if (!this.group.visible) return;

    // The ornithopter: from the open desert nearer the path, low and fast, straight into the wall.
    const CYCLE = 13;
    const u = (time % CYCLE) / CYCLE;
    const R = CoriolisStorm.RADIUS;
    const from = this.tmp.set(-160, 80, R + 300);
    const x = from.x + (40 - from.x) * u;
    const z = from.z + (R * 0.55 - from.z) * u;
    const y = from.y - 25 * u + Math.sin(time * 1.3) * 2;
    this.thopter.group.position.set(x, y, z);
    this.thopter.group.rotation.set(0, Math.atan2(-(R * 0.55 - from.z), 40 - from.x), 0.12);
    // Swallowed by the sand as it crosses into the wall.
    const inside = THREE.MathUtils.smoothstep(Math.hypot(x, z), R + 20, R - 30);
    this.thopter.group.scale.setScalar(2.6 * (1 - inside));
    this.thopter.group.visible = inside < 0.99;
    this.thopter.update(time);

    // Sand ripping along the foot of the storm, tangential to its spin.
    this.dustDebt += dt * 30;
    while (this.dustDebt >= 1) {
      this.dustDebt -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = R * (0.95 + Math.random() * 0.15);
      const p = this.group.localToWorld(this.tmp.set(Math.cos(a) * r, 2 + Math.random() * 10, Math.sin(a) * r));
      const tangent = this.dir
        .set(-Math.sin(a), 0, Math.cos(a))
        .applyQuaternion(this.group.quaternion)
        .multiplyScalar(30 + Math.random() * 25);
      dust.emit(p.x, p.y, p.z, tangent.x, 4 + Math.random() * 8, tangent.z, 3.5, 26 + Math.random() * 20);
    }
  }
}
