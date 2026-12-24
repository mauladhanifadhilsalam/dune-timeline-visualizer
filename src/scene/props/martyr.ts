import * as THREE from 'three';
import { rng } from '../noise';
import { Crowd } from './crowd';
import { Kit, batter, box, glow } from './kit';
import type { Particles } from './particles';
import { Person } from './person';
import { surface } from './surface';
import { TOP_STEP, Temple } from './temple';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

const CROWD = 150;
/** The same people as came to hear him the first time. */
const ROBES = ['#3a2c22', '#4a3a2c', '#6b5640', '#8f7a5c', '#b39b74', '#a28a62', '#2e3a33', '#5c4a3a'];

const TURN = 62;
/** A priest comes through them, up the steps, to him; the knife; he goes down. */
const COMES = 3.5;
const REACHES = 9.4;
const KNIFE = 10;
const DOWN = 12.4;
/** The crowd breaks, and is gone. */
const BREAK = 10.4;
const EMPTY = 21;
/** They come back, and close round him. */
const RETURN = 27;
const CARRIED = TURN - 7.6;
const HEARD = TURN - 7;
/** Behind one of the pillars, on the right. */
const PILLAR = { x: 33, z: -38 };
/** Seconds from the camera's arrival until the plaza has emptied. */
export const MARTYR_SEEN = 19;

/** Where the two who do not run stand: Leto, back out of the desert, and his sister. */
const STILL = { x: -19, z: 13 };
/** High in the right-hand pylon, a window. */
const WINDOW = { x: 57, y: 33, z: -27.2 };

interface Soul {
  x: number;
  z: number;
  yaw: number;
  tall: number;
  beat: number;
  /** Which way they run, and how soon. */
  to: THREE.Vector2;
  late: number;
}

/**
 * The death of the Preacher, in Children of Dune, on the steps of Alia's temple where he first
 * spoke: he is saying what he has to say about her when a priest of the religion made out of
 * him comes up out of the crowd with a knife. The people break and run, all but two, a boy in a
 * grey skin that nobody has looked at yet and his sister, who know whose death it is; and Alia
 * is at her window. Local frame as the temple's.
 */
export class PreacherFalls {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly temple = new Temple();
  private readonly crowd = new Crowd(CROWD, { cloak: '#ffffff', cloaks: ROBES });
  private readonly souls: Soul[] = [];
  private readonly preacher = new Person({ cloak: '#241d18', hair: '#8f8478', skin: '#8f6a50', reaches: true }, 8.6);
  private readonly guide = new Person({ cloak: '#6d543b', hair: '#241812' }, 5.4);
  private readonly priest = new Person({ cloak: '#b98a2e', reaches: true }, 8.2);
  private readonly leto = new Person({ cloak: '#6b5a45', skin: '#c4beb2', reaches: true }, 6.8);
  private readonly ghanima = new Person({ cloak: '#8d7453', hair: '#b45a2b', long: true, skin: '#b58a6d' }, 6.7);
  private readonly alia: Person;
  private readonly tmp = new THREE.Vector3();
  private debt = 0;

  constructor() {
    const w = WINDOW;
    const kit = new Kit();
    // The window's frame and its sill.
    for (const s of [-1, 1]) kit.add(box(1.2, 11.4, 1.6), '#c9b28f', { at: [w.x + s * 3.5, w.y + 5.2, w.z + 0.3] });
    kit.add(box(8.6, 1.4, 1.8), '#c9b28f', { at: [w.x, w.y + 11.4, w.z + 0.3] });
    kit.add(batter(9.4, 2.6, 1.3, 9.8, 3), '#98805f', { at: [w.x, w.y - 1.2, w.z + 0.7] });
    const lit = new THREE.Mesh(box(5.8, 11, 0.4), glow('#ff9c50', 0.85));
    lit.position.set(w.x, w.y + 5.3, w.z + 0.05);
    this.group.add(this.temple.group, kit.mesh(surface({ grain: 'masonry', scale: 1.1, dust: 0.3, vertexColors: true, roughness: 0.9 })), lit);
    this.alia = new Person({ cloak: '#171310', hair: '#8a5a30', long: true, mantle: '#c79a4e' }, 7.8, {
      at: [new THREE.Vector3(w.x, w.y + 6, w.z + 0.6)],
      color: new THREE.Color('#ffa65a').multiplyScalar(1.5),
      reach: 8,
    });
    // Against the light of the door, as before.
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.3, 5).scale(1, 1, 0.45).rotateX(Math.PI), new THREE.MeshStandardMaterial({ color: '#e9ecec', emissive: '#c4ccd2', emissiveIntensity: 0.8, roughness: 0.3 }));
    blade.position.set(-0.055, -0.52, 0.02);
    this.priest.arm!.add(blade);
    this.group.add(this.crowd.group, ...[this.preacher, this.guide, this.priest, this.leto, this.ghanima, this.alia].map((p) => p.group));

    const rand = rng(10214);
    let r = 20;
    while (this.souls.length < CROWD) {
      const span = 1.3 - r * 0.004;
      const n = Math.floor((span * 2 * r) / 6.4);
      for (let i = 0; i < n && this.souls.length < CROWD; i++) {
        const a = -span + ((i + 0.5) / n) * span * 2 + (rand() - 0.5) * 0.06;
        const far = r + (rand() - 0.5) * 2.4;
        const x = TOP_STEP.x + Math.sin(a) * far;
        const z = TOP_STEP.z + Math.cos(a) * far;
        // Not up on the steps, nor where the two are, nor on the way he comes through them.
        if (z < -7 || Math.hypot(x - STILL.x, z - STILL.z) < 7.5) continue;
        // Away from him, whichever side they are on, and to the sides rather than at the camera.
        const side = Math.sign(x + (rand() - 0.5) * 12) || 1;
        const to = new THREE.Vector2(x + side * (62 + rand() * 38), z + 4 + rand() * 26 - Math.max(z - 16, 0) * 0.7);
        this.souls.push({ x, z, yaw: Math.atan2(TOP_STEP.x - x, TOP_STEP.z - z), tall: 5 + rand() * 1, beat: rand() * 10, to, late: (far - 20) * 0.03 + rand() * 0.7 });
      }
      r += 6.4;
    }
  }

  update(time: number, dt: number, dust: Particles, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    this.temple.update(time);
    this.steps(t, time);
    this.people(t, time, dt, dust);
  }

  /** On the top step, in front of the lit door. */
  private steps(t: number, time: number): void {
    const { x, y, z } = TOP_STEP;
    // While they stand close round him he is carried off, out of sight; and as they step back he comes,
    // the boy before him, out from behind a pillar of the colonnade, to be heard.
    const again = t > HEARD;
    const enters = again ? THREE.MathUtils.clamp((t - HEARD) / (TURN - HEARD - 0.2), 0, 1) : 1;
    const walks = enters < 1 ? Math.abs(Math.sin(time * 4.6)) * 0.13 : 0;
    const [ex, ez] = [lerp(PILLAR.x, x, enters), lerp(PILLAR.z, z, ss(enters, 0, 0.7))];
    const along = -1.35 * (1 - ss(enters, 0.85, 1));
    const down = again ? 0 : ss(t, KNIFE + 0.2, DOWN);
    const struck = again ? 0 : ss(t, KNIFE, KNIFE + 0.35) * (1 - down);
    const speaks = again ? ss(enters, 0.9, 1) : 1 - ss(t, KNIFE - 0.4, KNIFE);
    this.preacher.group.visible = this.guide.group.visible = again || t < CARRIED;
    this.preacher.stand(ex - down * 2.6, y + 0.6 * down + walks + speaks * Math.abs(Math.sin(time * 1.9)) * 0.14, ez + down * 1.2, Math.sin(time * 0.35) * 0.55 * speaks + down * 0.5 + along, struck * 0.35 - down * (Math.PI / 2 - 0.04), 0);
    this.preacher.arm!.rotation.set(-(1.5 + Math.sin(time * 1.3) * 0.5) * speaks * (0.55 + 0.45 * Math.sin(time * 0.6)) - struck * 0.8 - 0.9 * (1 - ss(enters, 0.8, 1)), 0, -0.1);
    // The boy who led him comes back to him, and stays.
    const flinch = again ? 0 : ss(t, KNIFE + 0.3, KNIFE + 1) * (1 - ss(t, KNIFE + 3, KNIFE + 5.5));
    const kneels = again ? 0 : ss(t, KNIFE + 4, KNIFE + 6);
    const ahead = ss(enters, 0.8, 1);
    this.guide.stand(ex + lerp(-3.4, 7.5, ahead) + flinch * 6 - kneels * 4.4, y + walks - kneels * 1.3, ez - lerp(-0.6, 1, ahead) - flinch * 2 + kneels * 1.6, lerp(-1.4, -1.1, ahead) - flinch * 0.5 - kneels * 0.35, kneels * 0.55);

    // The priest: one more in the crowd, until he is not.
    const up = ss(t, COMES, REACHES);
    const flees = ss(t, KNIFE + 1.1, KNIFE + 8.5);
    const px = lerp(-9, x - 3.8, up) - flees * 58;
    const pz = lerp(8, z + 1.6, up) + ss(flees, 0, 0.22) * 14 + flees * 9;
    const py = y * THREE.MathUtils.clamp((-9 - pz) / 9, 0, 1);
    const going = (up > 0 && up < 1) || (flees > 0 && flees < 1) ? 1 : 0;
    const strike = ss(t, KNIFE - 0.75, KNIFE - 0.3) * (1 - ss(t, KNIFE, KNIFE + 0.12));
    // He turns from it, and only then can he be seen to run.
    const to = Math.atan2(x - lerp(-9, x - 3.8, up) + 0.01, z - 0.5 - lerp(8, z + 1.6, up));
    const yaw = to + short(-1.4 - to) * ss(t, KNIFE + 0.8, KNIFE + 1.9);
    this.priest.group.visible = t > COMES - 1.2 && flees < 0.98;
    this.priest.stand(px, py + going * Math.abs(Math.sin(time * (flees ? 8 : 4.4))) * 0.15, pz, yaw, 0.05 + (flees > 0 ? 0.22 : 0) + (1 - strike) * ss(t, KNIFE, KNIFE + 0.1) * (1 - ss(t, KNIFE + 0.6, KNIFE + 1)) * 0.35);
    this.priest.arm!.rotation.set(-2.7 * strike - 1.05 * ss(t, KNIFE, KNIFE + 0.1) * (1 - ss(t, KNIFE + 0.7, KNIFE + 1.2)), 0, 0);
    this.priest.arm!.children.at(-1)!.visible = t > KNIFE - 0.8 && t < KNIFE + 1.4;

    // She steps up to the glass, and stays a while when it is done.
    const w = WINDOW;
    const looks = again ? 0 : ss(t, 1, 4) * (1 - ss(t, 26, 30));
    this.alia.stand(w.x + 0.6 - (1 - looks) * 3.4, w.y, w.z + 0.75, -0.75 * looks + 1.2 * (1 - looks), 0.1 * looks);
    this.alia.group.visible = looks > 0.01;
  }

  private people(t: number, time: number, dt: number, dust: Particles): void {
    const near = ss(t, CARRIED - 3.4, CARRIED - 0.2) * (1 - ss(t, HEARD, TURN - 1.5));
    this.souls.forEach((p, i) => {
      const away = bolt(t, p.late);
      // Not all of them come back at once, nor walk as fast as they ran.
      const u = THREE.MathUtils.clamp((t - RETURN - (p.beat % 1) * 5) / 17, 0, 1);
      const home = lerp(u, ss(u, 0, 1), 0.4);
      const out = away * (1 - home);
      const running = away > 0.002 && away < 0.998;
      const walking = home > 0.002 && home < 0.998;
      const jolt = ss(t, KNIFE + 0.1, KNIFE + 0.4) * (1 - ss(t, KNIFE + 0.7, KNIFE + 1.3));
      let x = p.x + (p.to.x - p.x) * out;
      let z = p.z + (p.to.y - p.z) * out + Math.sin(Math.PI * out) * 5 * Math.sign(p.beat - 5);
      // The front ranks press up round him, and stand back.
      const front = THREE.MathUtils.clamp(1 - (Math.hypot(p.x, p.z - TOP_STEP.z) - 20) / 9, 0, 1) * near;
      x = lerp(x, TOP_STEP.x + (p.x - TOP_STEP.x) * 0.42, front);
      z = lerp(z, TOP_STEP.z + 4.4 + (i % 3) * 1.7, front);
      const y = front > 0 ? TOP_STEP.y * THREE.MathUtils.clamp((-9 - z) / 9, 0, 1) : 0;
      const run = Math.atan2(p.to.x - p.x, p.to.y - p.z);
      const sway = Math.sin(time * 1.1 + p.beat);
      const turn = running ? ss(away, 0, 0.06) : 0;
      const yaw = running ? p.yaw + short(run - p.yaw) * turn : walking ? run + Math.PI : p.yaw + sway * 0.12;
      const shown = 1 - ss(out, 0.86, 0.99);
      const step = running ? Math.abs(Math.sin(time * 9 + p.beat)) * 0.32 : walking ? Math.abs(Math.sin(time * 5 + p.beat)) * 0.14 : 0;
      this.crowd.put(i, x + sway * 0.05, y + step, z - jolt * 0.7, yaw, Math.max(p.tall * shown, 0.001), running ? 0.24 : -jolt * 0.16, sway * 0.03);
    });
    this.crowd.commit();

    // In the middle of it, two who stand where they are. When it has emptied, he puts back his hood's edge to see.
    const seen = ss(t, 15, 18) * (1 - ss(t, 28, 31));
    const to = Math.atan2(TOP_STEP.x - STILL.x, TOP_STEP.z - STILL.z);
    this.leto.stand(STILL.x, 0, STILL.z, to, 0.02);
    this.leto.arm!.rotation.set(-0.35 * seen, 0, -0.9 * seen);
    this.ghanima.stand(STILL.x + 4.3, 0, STILL.z + 0.6, to + 0.1 - seen * 0.5, 0.03 + seen * 0.12);

    if (t < BREAK + 0.6 || t > EMPTY - 2) return;
    this.debt += dt * 42;
    for (; this.debt >= 1; this.debt--) {
      const p = this.souls[Math.floor(Math.random() * this.souls.length)];
      const k = bolt(t, p.late);
      if (k < 0.05 || k > 0.9) continue;
      this.group.localToWorld(this.tmp.set(lerp(p.x, p.to.x, k), 0.5, lerp(p.z, p.to.y, k)));
      dust.emit(this.tmp.x, this.tmp.y, this.tmp.z, (Math.random() - 0.5) * 5, 1.5 + Math.random() * 2.5, (Math.random() - 0.5) * 5, 2 + Math.random() * 1.6, 5 + Math.random() * 6);
    }
  }
}

/** How far somebody who started `late` has got away: quick off the mark, and they do not slow down. */
const bolt = (t: number, late: number): number => THREE.MathUtils.clamp((t - BREAK - late) / ((EMPTY - BREAK) * 0.85), 0, 1) ** 1.35;

/** The short way round between two headings. */
const short = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
