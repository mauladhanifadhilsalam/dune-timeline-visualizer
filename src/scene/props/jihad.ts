import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { rng } from '../noise';
import { Fleet } from './fleet';
import type { Particles } from './particles';

/** What Paul says of it himself in Dune Messiah: ninety planets sterilized. */
export const WORLDS = 90;
/** Seconds from the camera's arrival: when the first world catches, and when the last does. */
const FIRST = 9;
const LAST = 27;
/** How long the fire takes to go round one: the first, which is watched, and any other. */
const FIRST_ROUND = 6;
const ROUND = 3;
/** The lamps on the field go out behind the last of the ships. */
const LAMPS_OUT = [22, 29] as const;
/** By here the last of them is dark. */
const OVER = LAST + ROUND + 1.5;
/** Seconds from the camera's arrival until it is over, with a moment of the silence after it: how long a guided tour stays. */
export const WAR_SEEN = OVER + 4;

/** Where the event's camera stands in the piece's own frame, near enough: what the worlds are strewn across the sky of. */
const EYE = new THREE.Vector3(-10, 14, 250);
const DEG = Math.PI / 180;
/** The patch of that sky where the scene's name hangs, in degrees, which is left clear so it can be read. */
const NAME = { az: 4.4, el: 10.2, halfWidth: 6.2, halfHeight: 1.15 };

export interface World {
  at: THREE.Vector3;
  r: number;
  /** When it catches, in seconds from the camera's arrival. */
  dies: number;
}

/**
 * Ninety worlds over the field: strewn across the sky as the event's camera sees it, thickest over
 * the middle, none behind another. The one nearest and largest catches first, alone; then its
 * neighbours; and then faster than they can be counted, as twelve years of it would look from here.
 */
export function strewn(): World[] {
  const rand = rng(10193);
  const out: { az: number; el: number; size: number; d: number }[] = [{ az: -5.5, el: 7.9, size: 1.9, d: 330 }];
  for (let tries = 0; out.length < WORLDS && tries < 20000; tries++) {
    // Smaller as the sky fills up, so that the last of them still find room.
    const size = (0.42 + 0.95 * rand() ** 2.4) * (1 - 0.35 * (out.length / WORLDS));
    const az = (rand() + rand() + rand() - 1.5) * 24;
    const el = 1.7 + rand() * 10.6;
    if (Math.abs(az - NAME.az) < NAME.halfWidth + size && Math.abs(el - NAME.el) < NAME.halfHeight + size) continue;
    if (out.some((o) => Math.hypot(o.az - az, o.el - el) < (o.size + size) * 1.12 + 0.12)) continue;
    out.push({ az, el, size, d: 340 + rand() * 170 });
  }
  const [first] = out;
  const spread = [...out].sort((a, b) => Math.hypot(a.az - first.az, a.el - first.el) - Math.hypot(b.az - first.az, b.el - first.el));
  return spread.map((o, i) => ({
    at: new THREE.Vector3(Math.sin(o.az * DEG) * Math.cos(o.el * DEG), Math.sin(o.el * DEG), -Math.cos(o.az * DEG) * Math.cos(o.el * DEG)).multiplyScalar(o.d).add(EYE),
    r: Math.tan(o.size * DEG) * o.d,
    dies: FIRST + ((LAST - FIRST) * Math.log(1 + i)) / Math.log(out.length),
  }));
}

const vertex = /* glsl */ `
  attribute vec4 aWorld; // seed, kind, when it comes out, when it catches
  attribute vec4 aFire;  // where on it the fire starts, and how long it takes to go round
  uniform float uClock;
  varying vec3 vOn;
  varying vec3 vNormalW;
  varying vec3 vRay;
  varying vec4 vWorld;
  varying vec4 vFire;
  void main() {
    vOn = position;
    vWorld = aWorld;
    vFire = aFire;
    mat4 m = modelMatrix * instanceMatrix;
    vNormalW = normalize(mat3(m) * position);
    vec4 wp = m * vec4(position, 1.0);
    vRay = wp.xyz - cameraPosition;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const fragment = /* glsl */ `
  ${AIR_GLSL}
  uniform float uClock;
  uniform float uShow;
  varying vec3 vOn;
  varying vec3 vNormalW;
  varying vec3 vRay;
  varying vec4 vWorld;
  varying vec4 vFire;
  void main() {
    float out_ = uShow * smoothstep(0.0, 1.4, uClock - vWorld.z);
    if (out_ < 0.004) discard;
    vec3 n = normalize(vNormalW);
    vec3 ray = normalize(vRay);
    vec3 p = normalize(vOn);
    vec3 q = p * 1.5 + vWorld.x;
    float rough = air_n3(q) * 0.58 + air_n3(q * 2.3 + 7.0) * 0.28 + air_n3(q * 5.1 + 3.0) * 0.14;
    float fine = air_n3(q * 11.0 + 11.0);

    // Living: seas and land of its own colours, ice at the poles, cloud over them, and on the night
    // side its cities. Each has a sun of its own, whiter than the one that sets on Arrakis.
    float day = dot(n, uSunDir);
    float lit = smoothstep(-0.2, 0.8, day);
    float coast = smoothstep(0.5, 0.55, rough);
    vec3 sea = mix(vec3(0.03, 0.17, 0.42), vec3(0.04, 0.3, 0.4), vWorld.y);
    vec3 land = mix(vec3(0.13, 0.36, 0.13), vec3(0.55, 0.42, 0.22), smoothstep(0.45, 0.95, vWorld.y));
    vec3 live = mix(sea, land * (0.75 + 0.5 * fine), coast);
    float cloud = smoothstep(0.52, 0.72, air_n3(vec3(q.x * 1.8, q.y * 4.0, q.z * 1.8) + uClock * 0.03));
    live = mix(live, vec3(0.95), max(cloud * 0.8, smoothstep(0.8, 0.92, abs(p.y) + 0.12 * rough)));
    float cities = smoothstep(0.78, 0.9, air_n3(q * 21.0)) * coast * (1.0 - smoothstep(-0.3, 0.05, day));
    float rim = pow(1.0 - max(dot(n, -ray), 0.0), 2.6);
    vec3 alive = live * (vec3(1.25, 1.18, 1.08) * lit + 0.05)
      + vec3(0.3, 0.6, 1.0) * rim * (0.08 + 0.75 * lit) + vec3(1.0, 0.7, 0.36) * cities;

    // The fire goes round it from one side, ragged; behind it is nothing but ash, soon cold.
    float gone = uClock - vWorld.w;
    float along = 0.5 - 0.5 * dot(p, vFire.xyz) + (rough - 0.5) * 0.4;
    float front = gone / vFire.w * 1.35 - 0.18;
    float behind = front - along;
    float burnt = gone > 0.0 ? smoothstep(-0.015, 0.02, behind) : 0.0;
    float edge = gone > 0.0 ? exp(-abs(behind) * 26.0) : 0.0;
    float hot = burnt * exp(-max(behind, 0.0) * 5.0) * exp(-max(gone - vFire.w, 0.0) * 1.1);
    float cracks = pow(1.0 - abs(air_n3(q * 5.0 + 19.0) * 2.0 - 1.0), 4.0);
    vec3 ash = vec3(0.05, 0.047, 0.052) * (0.35 + 1.1 * rough) * (0.25 + 1.5 * lit);

    vec3 col = mix(alive, ash, burnt);
    // Dust between here and there takes the edge off them, as it does off everything on Arrakis.
    col = mix(col, veil(ray, 0.6), mix(0.12, 0.07, burnt));
    col += vec3(1.0, 0.34, 0.08) * (edge * 2.6 + hot * (0.12 + 1.6 * cracks));
    gl_FragColor = vec4(col, out_);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

/**
 * Muad'Dib's Jihad, and what it leaves. The ships go up from Arrakis under the green and black, one
 * after another, once, and do not come back. Over the empty field stand ninety worlds, one for each
 * of the planets Paul says it sterilized: alive, with seas and cities, until the fire goes round
 * them, first one, then a few, then all the rest. Then the lamps are out, and only the banners
 * still fly. The number is Herbert's; that they can all be seen from Arrakis at once is ours. Local
 * frame as other pieces: X along the path, -Z into the background.
 */
export class HolyWar {
  readonly group = new THREE.Group();
  private readonly fleet = new Fleet({ banners: true, once: true });
  private readonly uniforms = { ...air, uClock: { value: 0 }, uShow: { value: 0 } };
  /** Seconds since the camera arrived; it plays from the top each time it does. */
  private clock = 0;
  private playing = false;

  constructor() {
    const worlds = strewn();
    const rand = rng(61);
    const geo = new THREE.SphereGeometry(1, 30, 20);
    const spec = new Float32Array(worlds.length * 4);
    const fire = new Float32Array(worlds.length * 4);
    const v = new THREE.Vector3();
    const mesh = new THREE.InstancedMesh(
      geo,
      new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vertex, fragmentShader: fragment, transparent: true }),
      worlds.length,
    );
    const m = new THREE.Matrix4();
    worlds.forEach((w, i) => {
      mesh.setMatrixAt(i, m.makeScale(w.r, w.r, w.r).setPosition(w.at));
      // Out like stars, the first to burn among the first to show.
      spec.set([rand() * 60, rand(), i === 0 ? 0 : 0.2 + rand() * 2.6, w.dies], i * 4);
      // It starts on the side toward the viewer, somewhere near the edge.
      const a = rand() * Math.PI * 2;
      v.set(Math.cos(a), Math.sin(a), 0.5).normalize().toArray(fire, i * 4);
      fire[i * 4 + 3] = i === 0 ? FIRST_ROUND : ROUND;
    });
    geo.setAttribute('aWorld', new THREE.InstancedBufferAttribute(spec, 4));
    geo.setAttribute('aFire', new THREE.InstancedBufferAttribute(fire, 4));
    mesh.userData.noShadow = true;
    this.group.add(this.fleet.group, mesh);
  }

  /** Whether the last of them has gone dark: what the scene is called changes with it. */
  get over(): boolean {
    return this.clock > OVER;
  }

  update(time: number, dt: number, dust: Particles, exhaust: Particles, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      this.clock = 0;
      this.uniforms.uShow.value = 0;
      this.fleet.rewind();
      return;
    }
    if (arrived && !this.playing) {
      this.playing = true;
      this.clock = 0;
      this.fleet.rewind();
    } else if (!arrived && this.playing) {
      this.playing = false;
    }
    if (this.playing) this.clock += dt;
    // They are only there to be seen from this event: on the way to another they fade, and the field stays as it was left.
    const show = this.uniforms.uShow;
    show.value = THREE.MathUtils.clamp(show.value + (this.playing ? dt : -dt * 1.6), 0, 1);
    this.uniforms.uClock.value = this.clock;
    this.fleet.lamps(1 - THREE.MathUtils.smoothstep(this.clock, LAMPS_OUT[0], LAMPS_OUT[1]));
    this.fleet.update(time, dt, dust, exhaust, this.playing);
  }
}
