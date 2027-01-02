import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { Kit, box, dome, fin, loft } from './kit';
import { surface } from './surface';

/** Half the tank's width, and its height between its two ends of metal. */
const R = 4.7;
const H = 10.5;

const VERTEX = /* glsl */ `
  varying vec3 vAt;
  varying vec3 vFace;
  varying vec3 vEye;
  void main() {
    vAt = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vFace = normalMatrix * normal;
    vEye = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;

/**
 * A Guild Navigator in the only air he can live in: a tank with clear walls, riding a hand's
 * breadth of nothing on its suspensors, full of orange spice gas, and in it something that was a
 * man, long and thin, finned at the feet and with great webbed fans for hands, swimming. The gas
 * gives the light; `lamp` is where it shines from, for the room round it.
 */
export class GuildTank {
  readonly group = new THREE.Group();
  /** The middle of the tank, in the frame it is placed in: kept, so a room can be lit by it. */
  readonly lamp = new THREE.Vector3();
  private readonly swimmer = new THREE.Group();
  private readonly arms: THREE.Mesh[] = [];

  constructor() {
    const metal = new Kit();
    const mid = H / 2 + 1.6;
    // A foot and a cap of worked metal, a ring round the waist, and four stays between them.
    metal.add(new THREE.CylinderGeometry(R * 0.78, R * 0.5, 1.5, 24), '#6d665d', { at: [0, 0.75, 0], shade: [0.6, 1] });
    metal.add(new THREE.CylinderGeometry(R * 0.86, R * 0.86, 0.5, 24), '#b98f4c', { at: [0, 1.7, 0] });
    metal.add(new THREE.CylinderGeometry(R * 0.7, R * 0.84, 0.9, 24), '#6d665d', { at: [0, H + 1.6, 0] });
    metal.add(dome(R * 0.66, 20, 5), '#7d7468', { at: [0, H + 2, 0], smooth: true, scale: [1, 0.42, 1] });
    metal.add(new THREE.TorusGeometry(R * 0.86, 0.22, 6, 28), '#b98f4c', { at: [0, H + 1.4, 0], turn: [Math.PI / 2, 0, 0] });
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      // The glass swells out between its ends, and the stays with it.
      for (const s of [-1, 1]) metal.add(box(0.26, H * 0.52, 0.34), '#6d665d', { at: [Math.sin(a) * R * 0.96, mid + s * H * 0.24, Math.cos(a) * R * 0.96], turn: [s * -0.1, a, 0] });
      metal.add(box(1.2, 0.7, 1.6), '#4d4740', { at: [Math.sin(a) * R * 0.66, 0.5, Math.cos(a) * R * 0.66], turn: [0, a, 0] });
    }
    this.group.add(metal.mesh(surface({ vertexColors: true, metalness: 0.65, roughness: 0.4 })));

    const uniforms = { ...air };
    const shell = (r: number) => {
      const wall = [[0.8, 0], [0.96, 0.18], [1.04, 0.5], [0.96, 0.82], [0.78, 1]].map(([k, y]) => new THREE.Vector2(r * k, 1.7 + y * (H - 0.3)));
      return new THREE.LatheGeometry(new THREE.SplineCurve(wall).getPoints(14), 32);
    };
    // The gas is drawn on the far wall, so he swims dark against the glow of it...
    const gas = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        ${AIR_GLSL}
        varying vec3 vAt;
        void main() {
          float t = uAirTime;
          vec3 p = vAt * 0.34 + vec3(0.0, -t * 0.16, t * 0.05);
          float curl = air_n3(p + air_n3(p * 0.7 + 4.0) * 1.8);
          float fine = air_n3(p * 2.6 + vec3(t * 0.12, 0.0, 0.0));
          float d = 0.45 + 0.75 * curl + 0.25 * fine;
          gl_FragColor = vec4(mix(vec3(0.26, 0.036, 0.003), vec3(0.82, 0.2, 0.02), smoothstep(0.5, 1.2, d)) * d, 1.0);
        }`,
      side: THREE.BackSide,
    });
    // ...and a little of it in front of him, with the light along the edge of the glass.
    const glass = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: VERTEX,
      fragmentShader: /* glsl */ `
        ${AIR_GLSL}
        varying vec3 vAt;
        varying vec3 vFace;
        varying vec3 vEye;
        void main() {
          float t = uAirTime;
          float edge = 1.0 - abs(dot(normalize(vFace), normalize(vEye)));
          float wisp = smoothstep(0.42, 0.8, air_n3(vAt * 0.5 + vec3(t * 0.08, -t * 0.22, 3.0)));
          vec3 col = vec3(0.9, 0.26, 0.04) * (0.02 + 0.2 * wisp) + vec3(1.0, 0.6, 0.32) * pow(edge, 5.0) * 0.4;
          gl_FragColor = vec4(col, 1.0);
        }`,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.group.add(new THREE.Mesh(shell(R), gas), new THREE.Mesh(shell(R * 1.01), glass));

    this.swim();
    this.swimmer.position.y = mid;
    this.group.add(this.swimmer);
  }

  /** What was a man: upright in the gas, drawn out, with fans for hands and fins for feet. */
  private swim(): void {
    const hide = '#3a2318';
    const kit = new Kit();
    kit.add(
      loft(
        [
          { x: -3.2, w: 0.12, up: 0.12, down: 0.12 },
          { x: -1.4, w: 0.42, up: 0.34, down: 0.34 },
          { x: 0.6, w: 0.72, up: 0.5, down: 0.55 },
          { x: 1.7, w: 0.86, up: 0.46, down: 0.5 },
          { x: 2.2, w: 0.3, up: 0.26, down: 0.26 },
        ],
        14,
      ),
      hide,
      { turn: [0, 0, Math.PI / 2], smooth: true },
    );
    kit.add(new THREE.SphereGeometry(0.72, 14, 10), hide, { at: [0, 2.9, 0.1], scale: [0.86, 1.12, 1], smooth: true });
    for (const s of [-1, 1]) kit.add(fin([[0, 0], [s * 0.35, -0.9], [s * 1.3, -1.9], [s * 0.4, -1.75], [s * -0.1, -2.1]], 0.1), hide, { at: [s * 0.12, -2.7, 0], turn: [0.35, 0, 0] });
    const dark = surface({ vertexColors: true, roughness: 0.7 });
    this.swimmer.add(kit.mesh(dark));
    for (const s of [-1, 1]) {
      const arm = new Kit();
      arm.add(new THREE.CylinderGeometry(0.13, 0.2, 2, 7), hide, { at: [s * 0.95, 0.1, 0], turn: [0, 0, s * 1.25] });
      // A hand spread into a fan: long fingers, and skin between them.
      arm.add(fin([[0, 0], [s * 0.5, 1.15], [s * 0.85, 0.75], [s * 1.35, 0.95], [s * 1.25, 0.35], [s * 1.6, 0], [s * 1.1, -0.2], [s * 0.9, -0.7], [s * 0.4, -0.35]], 0.07), hide, { at: [s * 1.8, 0.4, 0] });
      const mesh = arm.mesh(dark);
      mesh.position.set(s * 0.6, 1.5, 0);
      this.arms.push(mesh);
      this.swimmer.add(mesh);
    }
  }

  /** Where it floats (its foot), and which way he faces in it. */
  put(x: number, y: number, z: number, time: number, yaw = 0): void {
    const bob = Math.sin(time * 0.9) * 0.22;
    this.group.position.set(x, y + bob, z);
    this.group.rotation.set(Math.sin(time * 0.7) * 0.012, 0, Math.cos(time * 0.6) * 0.012);
    this.lamp.set(x, y + bob + H / 2 + 1.6, z);
    this.swimmer.rotation.set(Math.sin(time * 0.37) * 0.16, yaw + Math.sin(time * 0.23) * 0.4, Math.sin(time * 0.31) * 0.2);
    this.swimmer.position.x = Math.sin(time * 0.29) * 0.5;
    this.arms.forEach((a, i) => (a.rotation.z = (i ? 1 : -1) * (0.1 + Math.sin(time * 0.8 + i * 0.7) * 0.32)));
  }
}
