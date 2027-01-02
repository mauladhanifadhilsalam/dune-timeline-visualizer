import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Ground } from './ground';
import { Kit } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** The ground levelled round where he kneels in the wet sand. */
export const SKIN_PAD = 58;
/** He is drawn far larger than anyone else on Arrakis: this is about what is happening to his hands. */
const TALL = 24;
const TROUT = 190;

const TURN = 46;
/** They have found him; he holds out his arms to them; and they are all of what can be seen of him. */
const FIND = 1;
const LAST = 13;
const WHOLE = 14.5;
/** He looks at his hands; and tries what he can do. */
const CROUCH = 17.5;
const RUNS = 18.6;
const GONE = 22.6;
const AGAIN = 27;
const PAST = 32;
const BACK = 36;
/** Seconds from the camera's arrival until he has run by. */
export const SKIN_SEEN = GONE;

const SKIN = '#a9785a';
/** His stillsuit, which he keeps on, as the sandtrout close over it; and the cloth belted round it. */
const SUIT = '#4a4038';
const CLOTH = '#7d6044';
/** Sandtrout: the leathery half-plant, half-animal that becomes the worm. */
const HIDE = '#8d887d';

/** Joints of a boy a unit tall: heights over the ground, and how far out. */
const HIP = 0.5;
const KNEE = 0.265;
const NECK = 0.82;
const SHOULDER = { x: 0.115, y: 0.775 };
const UPPER = 0.155;

/** A tapering piece of him, from `r0` at the top to `r1` at the foot, `long` down from its joint. */
const limb = (r0: number, r1: number, long: number, belly = 1.12): THREE.BufferGeometry => {
  const line = [[0, 0.02], [r0 * 0.8, 0.012], [r0, -long * 0.12], [((r0 + r1) / 2) * belly, -long * 0.42], [r1 * 1.02, -long * 0.85], [r1 * 0.85, -long], [0, -long - r1 * 0.4]];
  return new THREE.LatheGeometry(line.map(([r, y]) => new THREE.Vector2(r, y)).reverse(), 14);
};

/** A boy of nine, jointed so that he can run: every part a group hung from the one it moves with. */
class Boy {
  readonly group = new THREE.Group();
  readonly torso = new THREE.Group();
  readonly head = new THREE.Group();
  /** Left and right: thigh and shin, upper arm and forearm. */
  readonly thigh: THREE.Group[] = [];
  readonly shin: THREE.Group[] = [];
  readonly arm: THREE.Group[] = [];
  readonly fore: THREE.Group[] = [];

  constructor(material: THREE.Material, paint: THREE.ColorRepresentation, hand: THREE.ColorRepresentation, cloth: THREE.Material, { face, swell = 1 }: { face: boolean; swell?: number }) {
    const w = swell;
    const part = (add: (k: Kit) => void) => {
      const k = new Kit();
      add(k);
      return k.mesh(material);
    };
    this.torso.position.y = HIP;
    const trunk = [[0, -0.03], [0.07, -0.03], [0.088, 0.01], [0.076, 0.08], [0.086, 0.16], [0.106, 0.235], [0.1, 0.275], [0.045, 0.3], [0.036, 0.33], [0, 0.34]].map(([r, y]) => new THREE.Vector2(r * w, y));
    this.torso.add(part((k) => k.add(new THREE.LatheGeometry(trunk, 22), paint, { scale: [1, 1, 0.68], smooth: true, shade: [0.86, 1.05] })));
    // A cloth belted round him, from the waist to above the knee: over everything, before and after.
    const hang = [[0.142, -0.125], [0.13, -0.06], [0.112, 0.01], [0.096, 0.064], [0.092, 0.082]].map(([r, y]) => new THREE.Vector2(r * (1 + (w - 1) * 0.55), y));
    const kit = new Kit().add(new THREE.LatheGeometry(hang, 24), CLOTH, { scale: [1, 1, 0.8], smooth: true, shade: [0.7, 1.08] });
    kit.add(new THREE.TorusGeometry(0.097 * (1 + (w - 1) * 0.55), 0.0095, 8, 28).rotateX(Math.PI / 2), '#3a2418', { at: [0, 0.074, 0], scale: [1, 1.6, 0.82], smooth: true });
    this.torso.add(kit.mesh(cloth));
    this.head.position.y = NECK - HIP + 0.075;
    if (face) {
      this.head.add(
        part((k) => {
          k.add(new THREE.SphereGeometry(0.074, 22, 16), SKIN, { scale: [0.88, 1.08, 0.96], smooth: true });
          k.add(new THREE.SphereGeometry(0.013, 8, 6), SKIN, { at: [0, -0.006, 0.073], scale: [0.8, 1.3, 1], smooth: true });
          k.add(new THREE.SphereGeometry(0.079, 20, 12, Math.PI * 0.66, Math.PI * 1.68, 0, Math.PI * 0.55), '#4c2415', { at: [0, 0.008, -0.006], smooth: true });
          for (const s of [-1, 1]) {
            k.add(new THREE.SphereGeometry(0.0095, 8, 6), '#142a78', { at: [s * 0.026, 0.012, 0.0655], scale: [1.4, 0.8, 0.6], smooth: true });
            k.add(new THREE.SphereGeometry(0.016, 8, 6), SKIN, { at: [s * 0.066, -0.005, 0], scale: [0.5, 1.2, 0.8], smooth: true });
          }
          k.add(new THREE.CapsuleGeometry(0.004, 0.02, 3, 6), '#7d4638', { at: [0, -0.036, 0.066], turn: [0, 0, Math.PI / 2], smooth: true });
        }),
      );
    } else {
      // It stops round the face, like a hood drawn close.
      this.head.add(part((k) => k.add(new THREE.TorusGeometry(0.066, 0.017, 10, 26), paint, { at: [0, 0, 0.022], scale: [0.94, 1.12, 1.3], smooth: true }).add(new THREE.SphereGeometry(0.086, 22, 14, Math.PI * 0.68, Math.PI * 1.64, 0, Math.PI * 0.75), paint, { at: [0, 0.004, -0.004], smooth: true })));
    }
    this.torso.add(this.head);
    for (const s of [-1, 1]) {
      const [thigh, shin, arm, fore] = [new THREE.Group(), new THREE.Group(), new THREE.Group(), new THREE.Group()];
      thigh.position.set(s * 0.046, 0, 0);
      thigh.add(part((k) => k.add(limb(0.052 * w, 0.034 * w, HIP - KNEE), paint, { smooth: true })));
      shin.position.y = KNEE - HIP;
      shin.add(part((k) => k.add(limb(0.036 * w, 0.02 * w, KNEE - 0.03, 1.25), paint, { smooth: true }).add(new THREE.SphereGeometry(0.026 * w, 10, 8), paint, { at: [0, -KNEE + 0.018, 0.022], scale: [0.85, 0.6, 1.9], smooth: true })));
      arm.position.set(s * SHOULDER.x, SHOULDER.y - HIP, 0);
      arm.add(part((k) => k.add(limb(0.034 * w, 0.023 * w, UPPER), paint, { smooth: true }).add(new THREE.SphereGeometry(0.036 * w, 12, 8), paint, { smooth: true })));
      fore.position.y = -UPPER;
      fore.add(
        part((k) => {
          k.add(limb(0.025 * w, 0.015 * w, 0.14), paint, { smooth: true });
          k.add(new THREE.SphereGeometry(0.021 * w, 10, 8), hand, { at: [0, -0.158, 0], scale: [0.55, 1.1, 1], smooth: true });
          for (let f = 0; f < 4; f++) k.add(new THREE.CapsuleGeometry(0.0058 * w, 0.028, 3, 6), hand, { at: [0, -0.19 + Math.abs(f - 1.4) * 0.003, (f - 1.5) * 0.0118], turn: [(f - 1.5) * -0.13, 0, 0], smooth: true });
          k.add(new THREE.CapsuleGeometry(0.006 * w, 0.02, 3, 6), hand, { at: [0, -0.166, 0.026], turn: [-0.7, 0, 0], smooth: true });
        }),
      );
      thigh.add(shin);
      arm.add(fore);
      this.group.add(thigh);
      this.torso.add(arm);
      this.thigh.push(thigh);
      this.shin.push(shin);
      this.arm.push(arm);
      this.fore.push(fore);
    }
    for (const t of this.thigh) t.position.y = HIP;
    this.group.add(this.torso);
  }

  /** Stand as another of him does. */
  copy(other: Boy): void {
    this.group.position.copy(other.group.position);
    this.group.quaternion.copy(other.group.quaternion);
    const joints = (b: Boy) => [b.torso, b.head, ...b.thigh, ...b.shin, ...b.arm, ...b.fore];
    const theirs = joints(other);
    joints(this).forEach((j, i) => {
      j.quaternion.copy(theirs[i].quaternion);
      j.position.copy(theirs[i].position);
    });
  }
}

/** One of them: flat, thick in the middle and thin at the rim, with no more shape than that. */
function trout(): THREE.BufferGeometry {
  const line = [[0, 0.16], [0.42, 0.14], [0.78, 0.07], [1, 0], [0.8, -0.05], [0, -0.06]].map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(line.reverse(), 13);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i));
    const k = 1 + 0.13 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 3 + 2);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k * 1.3);
  }
  g.computeVertexNormals();
  return new Kit().add(g, '#ffffff', { smooth: true, shade: [0.72, 1.06] }).build();
}

/** A place on him, on one of his parts, and the way out from it. */
interface Perch {
  part: (b: Boy) => THREE.Object3D;
  at: THREE.Vector3;
  out: THREE.Vector3;
  /** How big the one that takes it is, and when it starts up him. */
  r: number;
  when: number;
  /** Where in the sand it comes from. */
  from: THREE.Vector2;
}

/**
 * Leto II and the sandtrout, in Children of Dune. He stands by a seep in the sand and holds out his
 * hands to them, and they come: over his feet, up his legs, over his stillsuit, from finger to finger, each lying down against the next until there is no edge between them and
 * they have closed round his face. Then he runs. With the living skin on him he is stronger than any
 * man and faster than anything on the open sand. Local frame as other pieces.
 */
export class SandtroutSkin {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly ground = new Ground(SKIN_PAD);
  private readonly boy: Boy;
  private readonly hide: Boy;
  private readonly trout: THREE.InstancedMesh;
  private readonly perches: Perch[] = [];
  private readonly wet: THREE.Mesh;
  private readonly m = new THREE.Matrix4();
  private readonly o = new THREE.Object3D();
  private readonly p = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly flat = new THREE.Quaternion();
  private readonly tmp = new THREE.Vector3();
  private debt = 0;

  constructor() {
    const cloth = surface({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
    this.boy = new Boy(surface({ vertexColors: true, roughness: 0.72 }), SUIT, SKIN, cloth, { face: true });
    const living = surface({ grain: 'skin', scale: 0.03, vertexColors: true, roughness: 0.38, emissive: '#1b1714' });
    this.hide = new Boy(living, HIDE, HIDE, cloth, { face: false, swell: 1.2 });
    for (const b of [this.boy, this.hide]) b.group.scale.setScalar(TALL);
    this.trout = new THREE.InstancedMesh(trout(), surface({ grain: 'skin', scale: 0.4, vertexColors: true, color: HIDE, roughness: 0.4, emissive: '#1b1714' }), TROUT);
    this.trout.frustumCulled = false;
    // The seep: they wall off water, and so where there are so many of them the sand is dark.
    this.wet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: haloTexture(), color: '#2e1b12', roughness: 0.3, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.wet.scale.set(36, 1, 21);
    this.wet.position.set(1, 0.35, 2);
    this.wet.userData.noShadow = true;
    this.group.add(this.wet, this.trout, this.boy.group, this.hide.group);
    this.perch();
  }

  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    this.ground.fit(center, quat);
  }

  /** Where each of them will lie: thick over every part of him but the face. */
  private perch(): void {
    const rand = rng(10214);
    // Each part: how long it is, how thick at its top and its foot, how many it takes, and when they get there.
    const parts: { part: (b: Boy) => THREE.Object3D; long: number; r0: number; r1: number; up?: boolean; n: number; squash: number; when: [number, number] }[] = [
      { part: (b) => b.torso, long: 0.3, r0: 0.086, r1: 0.1, up: true, n: 50, squash: 0.68, when: [0.42, 0.86] },
      ...[0, 1].flatMap((s) => [
        { part: (b: Boy) => b.shin[s], long: 0.24, r0: 0.037, r1: 0.024, n: 15, squash: 1, when: [0.22, 0] as [number, number] },
        { part: (b: Boy) => b.thigh[s], long: 0.235, r0: 0.054, r1: 0.038, n: 18, squash: 1, when: [0.46, 0.22] as [number, number] },
        { part: (b: Boy) => b.fore[s], long: 0.17, r0: 0.026, r1: 0.018, n: 15, squash: 1, when: [0.45, 0.08] as [number, number] },
        { part: (b: Boy) => b.arm[s], long: UPPER, r0: 0.036, r1: 0.026, n: 13, squash: 1, when: [0.72, 0.45] as [number, number] },
      ]),
      { part: (b) => b.head, long: 0, r0: 0.08, r1: 0.08, n: 18, squash: 1, when: [0.86, 1] },
    ];
    for (const { part, long, r0, r1, up, n, squash, when } of parts) {
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        const a = i * 2.39996 + rand() * 0.4;
        const at = new THREE.Vector3();
        const out = new THREE.Vector3();
        if (long) {
          const r = lerp(r0, r1, k);
          out.set(Math.sin(a), 0, Math.cos(a) * squash);
          at.set(out.x * r, (up ? 1 : -1) * k * long, out.z * r);
          out.set(Math.sin(a) * squash, 0, Math.cos(a)).normalize();
        } else {
          // Over the crown and the back of the head and round under the chin, never on the face.
          const b = lerp(0.62, Math.PI * 1.02, k);
          out.set(Math.sin(a) * Math.sin(b), Math.cos(a) * Math.sin(b), Math.cos(b)).normalize();
          at.copy(out).multiplyScalar(r0);
        }
        const from = rand() * Math.PI * 2;
        const far = 0.55 + rand() * 0.75;
        this.perches.push({
          part,
          at,
          out,
          r: (long ? 0.034 + Math.min(r0, 0.07) * 0.2 : 0.034) * (0.85 + rand() * 0.35),
          when: lerp(when[0], when[1], k) * 0.8 + rand() * 0.05,
          from: new THREE.Vector2(Math.sin(from) * far * 1.5, Math.cos(from) * far),
        });
      }
    }
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    this.pose(t, time);
    const whole = ss(t, LAST - 0.5, WHOLE) * (1 - ss(t, PAST, PAST + 1));
    this.hide.copy(this.boy);
    this.hide.group.visible = whole > 0 && this.boy.group.visible;
    // It rises through them as they lie closer, until it is all that is to be seen.
    this.hide.group.scale.setScalar(TALL);
    for (const j of [...this.hide.thigh, ...this.hide.shin, ...this.hide.arm, ...this.hide.fore, this.hide.head]) j.scale.set(lerp(0.76, 1, whole), 1, lerp(0.76, 1, whole));
    this.hide.torso.scale.set(lerp(0.8, 1, whole), 1, lerp(0.76, 1, whole));
    this.lay(t, time);

    // The plume: sand thrown up behind him at every stride.
    const running = (t > RUNS && t < GONE) || (t > AGAIN && t < PAST);
    if (!running) return;
    this.debt += dt * 85;
    for (; this.debt >= 1; this.debt--) {
      const { x, y, z } = this.boy.group.position;
      const way = t < GONE ? 1 : -1;
      this.group.localToWorld(this.tmp.set(x - way * (3 + Math.random() * 8), y + 0.6, z + (Math.random() - 0.5) * 5));
      dust.emit(this.tmp.x, this.tmp.y, this.tmp.z, (Math.random() - 0.5) * 9, 3 + Math.random() * 9, (Math.random() - 0.5) * 9, 1.8 + Math.random() * 1.6, 8 + Math.random() * 11);
    }
  }

  /** He holds out his arms; looks at what he has become; crouches; and is off to the right, and back across further out. */
  private pose(t: number, time: number): void {
    const b = this.boy;
    const run = (t0: number, t1: number) => THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1);
    const [one, two] = [run(RUNS, GONE), run(AGAIN, PAST)];
    // The next time it is told, he comes walking in, out of the open desert, with nothing on him.
    const home = ss(t, BACK - 0.5, TURN - 0.6);
    const walk = home > 0 && home < 1 ? Math.min(home * 12, (1 - home) * 12, 1) : 0;
    const low = ss(t, CROUCH, RUNS - 0.2) * (1 - ss(t, RUNS, RUNS + 0.45));
    let [x, z, yaw, going] = [0, 0, 0, 0];
    if (t >= RUNS && t < AGAIN) {
      x = one ** 1.25 * 175;
      z = -Math.sin(one * 1.4) * 14;
      // Out of the crouch and into his stride at once, but not in no time.
      going = ss(t, RUNS, RUNS + 0.45);
      yaw = (Math.PI / 2) * going;
    } else if (home > 0) {
      x = (1 - home) * -128;
      z = (1 - home) * -46;
      yaw = 1.22 * Math.min((1 - home) * 6, 1);
    } else if (t >= AGAIN) {
      x = 185 - two * 390;
      z = -96;
      yaw = -Math.PI / 2;
      going = 1;
    }
    b.group.visible = !((t > GONE && t < AGAIN) || (t > PAST && home <= 0));
    // Each stride a leap, longer than he is tall.
    const stride = t * 11;
    const spring = going * Math.abs(Math.sin(stride / 2));
    const y = this.ground.height(x, z) + 0.2 + spring * 4.2 - low * 3.1;
    b.group.position.set(x, y, z);
    b.group.rotation.set(0, yaw + (1 - going) * (0.1 + Math.sin(time * 0.3) * 0.05) + low * 1.1, 0);

    const held = ss(t, 0.2, 2.4) * (1 - ss(t, WHOLE, WHOLE + 1.4));
    const looks = ss(t, WHOLE + 0.2, WHOLE + 1.4) * (1 - ss(t, CROUCH - 0.2, CROUCH + 0.6));
    const breath = Math.sin(time * 1.2) * 0.02;
    b.torso.rotation.set(breath + low * 0.75 + going * 0.52, going * Math.sin(stride / 2) * 0.2, 0);
    b.torso.position.y = HIP;
    b.head.rotation.set(held * 0.22 + looks * 0.45 - going * 0.4 - low * 0.5, held * Math.sin(time * 0.45) * 0.45 + looks * Math.sin(time * 1.1) * 0.25, 0);
    [-1, 1].forEach((s, i) => {
      const swing = going * Math.sin(stride / 2 + (i ? Math.PI : 0)) + walk * 0.42 * Math.sin(t * 4.6 + (i ? Math.PI : 0));
      b.thigh[i].rotation.set(-swing * 1.15 - low * 1.0, 0, s * 0.05 * (1 - going) + s * low * 0.12);
      b.shin[i].rotation.set(going * (0.35 + Math.max(-Math.sin(stride / 2 + (i ? Math.PI : 0) - 0.9), 0) * 1.5) + low * 1.55 + walk * Math.max(-Math.sin(t * 4.6 + (i ? Math.PI : 0) - 0.9), 0) * 0.7, 0, 0);
      // Held out to them, palms up; then up before his face.
      b.arm[i].rotation.set(-held * 0.45 - looks * 1.05 + swing * 1.05 + low * 0.7, 0, s * (0.1 + held * 0.95 + looks * 0.12) + held * Math.sin(time * 0.8 + i * 2) * 0.03);
      b.fore[i].rotation.set(-held * 0.35 - looks * 1.25 - going * 1.35 - low * 0.4, 0, s * -held * 0.1);
    });
    b.group.updateMatrixWorld(true);
  }

  /** Over the sand to him, up him, and down flat where each belongs. */
  private lay(t: number, time: number): void {
    const { o, p, n, q, flat, m, perches } = this;
    const base = m.copy(this.group.matrixWorld).invert().clone();
    // From when it is one skin, until they are in the sand again for the next telling.
    this.trout.visible = t < WHOLE || t > BACK - 1;
    if (!this.trout.visible) return;
    // While he is being told of again, they are in the sand.
    const again = t > BACK - 1;
    const hidden = again ? 1 - ss(t, TURN - 4, TURN - 0.5) : 0;
    const now = again ? 0 : t;
    perches.forEach((perch, i) => {
      const begins = FIND + perch.when * (LAST - FIND - 3.2);
      const over = ss(now, begins - 1.5, begins + 1.4);
      const up = ss(now, begins + 1.1, begins + 3);
      const wander = (1 - over) * 0.5;
      const fx = (perch.from.x + Math.sin(time * 0.5 + i * 2.3) * 0.04) * TALL * (1 - over * 0.86);
      const fz = (perch.from.y + Math.cos(time * 0.43 + i) * 0.04) * TALL * (1 - over * 0.86) + 1;
      // They hump themselves along.
      const hump = Math.sin(time * 5 + i * 1.7) * (0.05 + 0.1 * over * (1 - up));
      const part = perch.part(this.boy);
      p.copy(perch.at).addScaledVector(perch.out, 0.004).applyMatrix4(part.matrixWorld).applyMatrix4(base);
      n.copy(perch.out).transformDirection(part.matrixWorld).transformDirection(base);
      q.setFromUnitVectors(UP, n);
      flat.setFromAxisAngle(UP, Math.atan2(-fx, -fz) + wander * Math.sin(time * 0.4 + i));
      o.position.set(fx, 0.45, fz).lerp(p, up);
      // On the way it goes round the outside of him.
      o.position.addScaledVector(n, Math.sin(Math.PI * up) * 0.8);
      o.quaternion.copy(flat).slerp(q, up);
      const r = perch.r * TALL * lerp(1.35, 1.12, up) * (1 - hidden);
      o.scale.set(r * (1 - hump), r * lerp(1.2, 0.5, up) * (1 + hump * 2), r * (1 + hump));
      o.updateMatrix();
      this.trout.setMatrixAt(i, o.matrix);
    });
    this.trout.instanceMatrix.needsUpdate = true;
  }
}

const UP = new THREE.Vector3(0, 1, 0);
