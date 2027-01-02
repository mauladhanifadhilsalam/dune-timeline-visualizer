import * as THREE from 'three';
import { Crowd, Trail } from './crowd';
import type { Particles } from './particles';

/** One man's part in the fight: where he comes from and when he sets off. Times are the owner's clock. */
interface Run {
  trail: Trail;
  start: number;
  /** Ground covered in a second. */
  speed: number;
}

/** Two men who meet and fight until one of them is down. */
export interface Duel {
  fremen: Run;
  sardaukar: Run;
  /** Where the Sardaukar stands before he runs: which way he faces in the ranks. */
  ranked: number;
  /** How long it lasts, once both are there. */
  lasts: number;
  /** Who is left standing. */
  won: 'fremen' | 'sardaukar';
  /** Where a Fremen who has won goes on to. */
  onward: Trail;
}

const arrives = (r: Run): number => r.start + r.trail.length / r.speed;
/** When a duel's two are both there. */
export const meets = (d: Duel): number => Math.max(arrives(d.fremen), arrives(d.sardaukar));

/** How far apart they fight, and how far a lunge carries, against a figure 1 tall. */
export const APART = 0.98;
const LUNGE = 0.32;
/** Seconds for a man to fall, and for the other to get his breath. */
const FALLS = 0.6;
const BREATH = 1.1;

const ss = THREE.MathUtils.smoothstep;

/**
 * Hand to hand on the sand: the Sardaukar break ranks and run out, the Fremen come at them, and
 * they pair off, circling and cutting at each other by turns until one goes down. A Fremen who has
 * won goes on toward the Emperor's hutment. All of it follows from the time alone, so it can be
 * played again from the top. Owner's frame.
 */
export class Melee {
  readonly group = new THREE.Group();
  private readonly fremen: Crowd;
  private readonly sardaukar: Crowd;
  private duels: (Duel & { meet: number; yaw: number })[] = [];
  private readonly p = { x: 0, z: 0, yaw: 0 };
  private readonly tmp = new THREE.Vector3();
  private readonly beats: number[];

  constructor(
    readonly count: number,
    private readonly scale: number,
    private readonly groundAt: (x: number, z: number) => number,
  ) {
    this.fremen = new Crowd(count, { cloak: '#3b2c20', blade: { long: 0.36, color: '#f2e6c8' } });
    this.sardaukar = new Crowd(count, { cloak: '#80808c', skin: '#9a7a60', blade: { long: 0.62, color: '#c4cddd' } });
    this.beats = Array.from({ length: count }, (_, i) => (i * 1.9) % (Math.PI * 2));
    this.group.add(this.fremen.group, this.sardaukar.group);
  }

  /** The two trails of a duel end `APART` figures from each other, the Fremen's heading straight at the other's end. */
  set(duels: Duel[]): void {
    this.duels = duels.map((d) => {
      d.fremen.trail.at(Infinity, this.p);
      return { ...d, meet: meets(d), yaw: this.p.yaw };
    });
  }

  /**
   * `t`: the owner's clock. `under`: 0..1, everyone back beneath the sand. Before anyone runs the
   * Sardaukar stand in their ranks and no Fremen has come.
   */
  update(t: number, dt: number, under: number, sparks?: Particles): void {
    const S = this.scale;
    const down = under * S * 1.5;
    this.duels.forEach((d, i) => {
      const beat = this.beats[i];
      const { meet, yaw } = d;
      const over = meet + d.lasts;
      const M = this.p;

      if (t < meet) {
        this.run(this.fremen, i, d.fremen, t, beat, down, null, yaw);
        this.run(this.sardaukar, i, d.sardaukar, t, beat + 1, down, d.ranked, yaw + Math.PI);
        return;
      }
      d.fremen.trail.at(Infinity, M);
      const x = M.x + (Math.sin(yaw) * APART * S) / 2;
      const z = M.z + (Math.cos(yaw) * APART * S) / 2;
      // Round each other, slowly, one way or the other.
      const s = Math.min(t, over) - meet;
      const face = yaw + (Math.sin(s * 0.5 + beat) - Math.sin(beat)) * 0.5 + s * (i % 2 ? 0.11 : -0.11);
      // By turns, one steps in and cuts and the other gives ground.
      const turn = s * (0.85 + (i % 5) * 0.09) + (i % 2);
      const cut = Math.sin(Math.PI * Math.min((turn % 1) / 0.45, 1)) ** 2 * (1 - ss(t, over, over + 0.2));
      const mine = Math.floor(turn) % 2 === 0;
      if (sparks && cut > 0.8 && under === 0 && Math.random() < dt * 1.6) {
        const at = this.group.localToWorld(this.tmp.set(x, this.groundAt(x, z) + S * 0.62, z));
        for (let k = 0; k < 3; k++) sparks.emit(at.x, at.y, at.z, (Math.random() - 0.5) * 9, 2 + Math.random() * 6, (Math.random() - 0.5) * 9, 0.2 + Math.random() * 0.2, 0.35 + Math.random() * 0.3);
      }
      const gone = t - over;
      this.fight(this.fremen, i, x, z, face, mine ? cut : -cut * 0.6, beat, t, d.won === 'fremen' ? null : gone, down);
      this.fight(this.sardaukar, i, x, z, face + Math.PI, mine ? -cut * 0.6 : cut, beat + 2, t, d.won === 'sardaukar' ? null : gone, down);
      // The Fremen go on to the Emperor's door.
      if (d.won === 'fremen' && gone > BREATH) this.run(this.fremen, i, { trail: d.onward, start: over + BREATH, speed: d.fremen.speed * 0.8 }, t, beat, down, null, null, true);
    });
    this.fremen.commit();
    this.sardaukar.commit();
  }

  /**
   * On the way: standing at the start of it (facing `waits`; out of sight if that is null), running,
   * or there and braced, facing what is coming (`meets`; the way he ran, if null).
   */
  private run(crowd: Crowd, i: number, r: Run, t: number, beat: number, down: number, waits: number | null, meets: number | null, shown = false): void {
    const S = this.scale;
    const M = this.p;
    const d = (t - r.start) * r.speed;
    if (d <= 0 && waits === null && !shown) {
      crowd.hide(i);
      return;
    }
    r.trail.at(Math.max(d, 0), M);
    const y = this.groundAt(M.x, M.z) - down;
    if (d <= 0) crowd.put(i, M.x, y, M.z, waits ?? M.yaw, S, 0, 0, 0.2);
    else if (d < r.trail.length) {
      // Leaning into the run, rocking from foot to foot.
      const step = t * 9 + beat;
      crowd.put(i, M.x, y + Math.abs(Math.sin(step)) * 0.16 * S, M.z, M.yaw, S, 0.32, Math.sin(step) * 0.1, 1.2 + Math.sin(step) * 0.3);
    } else crowd.put(i, M.x, y, M.z, meets ?? M.yaw + Math.sin(t * 1.3 + beat) * 0.35, S, 0.14, 0, 0.5);
  }

  /** One of a pair, facing `yaw`, `cut` into his lunge (below 0, giving ground); down since `fallen`, if he is. */
  private fight(crowd: Crowd, i: number, x: number, z: number, yaw: number, cut: number, beat: number, t: number, fallen: number | null, down: number): void {
    const S = this.scale;
    const back = (LUNGE * cut - APART / 2) * S;
    const px = x + Math.sin(yaw) * back;
    const pz = z + Math.cos(yaw) * back;
    const y = this.groundAt(px, pz) - down;
    if (fallen === null || fallen <= 0) {
      const sway = Math.sin(t * 5 + beat) * 0.05;
      crowd.put(i, px, y + Math.max(cut, 0) * 0.06 * S, pz, yaw, S, 0.14 + 0.3 * cut, sway, 0.5 + 1.3 * Math.max(cut, 0));
      return;
    }
    // Over backwards, faster as he goes, and lying where he falls.
    const k = Math.min(fallen / FALLS, 1) ** 2;
    crowd.put(i, px, y + 0.13 * S * k, pz, yaw, S, 0.14 - (Math.PI / 2 + 0.1) * k, Math.sin(beat) * 0.3 * k, 0.6 - 0.9 * k);
  }
}
