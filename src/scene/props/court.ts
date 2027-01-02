import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Crowd } from './crowd';
import { GuildTank } from './guild';
import { BACK, FLOOR, KeepHall, PEOPLE, SPYHOLE, THRONE, stair } from './hall';
import { Person, SEAT } from './person';

const HIS = 9;
/** The scene plays on this cycle (seconds), from the top each time the camera arrives. */
const CYCLE = 44;
/** The tank comes to rest; the ghola walks out from behind it; stands before the throne; bows. */
const RESTS = 6.5;
const STEPS_OUT = 6;
const STANDS = 11.5;
const BOWS = 12.4;
/** The Guild's party withdraws, and the ghola with it, for the next run. */
const LEAVES = 35;
/** Seconds from the camera's arrival until it has been given: how long a guided tour stays. */
export const COURT_SEEN = BOWS + 4;

const ss = THREE.MathUtils.smoothstep;

/**
 * The court of the Emperor Paul Muad'Dib, in the great hall of his Keep, on the day the Guild's
 * ambassador is received. Two colours in it: the green of the Emperor on his throne, his people in
 * browns and greys about him and his guards along the wall, and the Guild's orange. Edric comes up
 * the hall in his tank of orange gas with a gift, the ghola of Duncan Idaho, who walks out, stands before the throne and bows. Alia
 * watches from behind a spyhole. Local frame as other pieces: X along the path, -Z away from it.
 */
export class ThroneHall extends KeepHall {
  private readonly tank: GuildTank;
  private readonly paul: Person;
  private readonly chani: Person;
  private readonly irulan: Person;
  private readonly stilgar: Person;
  private readonly korba: Person;
  private readonly alia: Person;
  private readonly hayt: Person;
  private readonly glint: THREE.Sprite;
  private readonly court = new Crowd(13, { cloak: '#ffffff', cloaks: ['#4c3d2f', '#3e342a', '#62503d', '#2f2821', '#5c4d3c', '#4d3a2b'] });
  private readonly party = new Crowd(4, { cloak: '#ffffff', cloaks: ['#a85a26', '#85735a'] });
  private readonly seats: [number, number, number, number][] = [];
  private clock = 0;
  private playing = false;

  constructor() {
    const tank = new GuildTank();
    super({ sky: '#d98b58', bright: 0.75, listened: true, lamps: [{ at: tank.lamp, color: new THREE.Color('#ff8a35').multiplyScalar(2.2) }] });
    this.tank = tank;
    const { lamps } = this;
    this.paul = new Person({ cloak: '#1b211d', hair: '#1d1713', mantle: '#2a6a49', crown: '#e0b257', seated: true }, HIS, lamps);
    this.paul.stand(...this.onThrone(0, SEAT * -HIS + 4, 0.6), THRONE.yaw);
    this.chani = new Person({ cloak: '#5e4a38', hair: '#733a22', long: true }, PEOPLE, lamps);
    this.irulan = new Person({ cloak: '#84796a', hair: '#b3945c', long: true, mantle: '#5a4f43' }, PEOPLE, lamps);
    this.stilgar = new Person({ cloak: '#4a3828', hair: '#2b2019' }, PEOPLE * 1.04, lamps);
    this.korba = new Person({ cloak: '#54473a' }, PEOPLE, lamps);
    this.alia = new Person({ cloak: '#0f0d0c', hair: '#5a3a22', long: true }, PEOPLE * 0.92);
    this.hayt = new Person({ cloak: '#8b9096', hair: '#15110f' }, PEOPLE * 1.06, lamps);
    // Metal, where his eyes were.
    this.glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: '#ffffff' }));
    this.hall.add(this.tank.group, this.guards(), this.court.group, this.party.group, this.glint);
    for (const p of [this.paul, this.chani, this.irulan, this.stilgar, this.korba, this.alia, this.hayt]) this.hall.add(p.group);

    // Whoever has a place at court, down the back of the hall; the farther from the throne, the more of them.
    const rand = rng(10205);
    for (let i = 0; i < this.court.count; i++) {
      const x = -8 + (i % 7) * 6.6 + (rand() - 0.5) * 2;
      const z = BACK + 7.6 + Math.floor(i / 7) * 4 + (rand() - 0.5) * 1.4;
      this.seats.push([x, z, rand() * 6, PEOPLE * (0.94 + rand() * 0.1)]);
    }
  }

  /** `arrived`: the camera has settled on the event. Until then they are at the doors, waiting to be called. */
  update(time: number, dt: number, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived;
    } else this.clock = (this.clock + dt) % CYCLE;
    const t = this.clock;
    this.burn(time);

    const inside = ss(t, 0.3, RESTS) * (1 - ss(t, LEAVES, LEAVES + 6.5));
    const x = 40 - 25 * inside;
    this.tank.put(x, FLOOR + 1.8, 3.5, time, -Math.PI / 2 + 0.7);
    const moving = Math.min(Math.abs(t - RESTS / 2) < RESTS / 2 || t > LEAVES ? 1 : 0, 1);
    [[-6.6, -4.2], [-6.6, 5.4], [6.4, -4.6], [6.8, 5.2]].forEach(([dx, dz], i) => {
      this.party.put(i, x + dx, FLOOR + moving * Math.abs(Math.sin(time * 5 + i)) * 0.12, 3.5 + dz, -Math.PI / 2, PEOPLE * 0.98);
    });
    this.party.commit();
    this.present(t, time, x);
    this.attend(t, time);
  }

  /** The ghola: out from behind the tank, up the hall, and down on one knee. */
  private present(t: number, time: number, tank: number): void {
    const out = ss(t, STEPS_OUT, STANDS) * (1 - ss(t, LEAVES - 3.5, LEAVES + 1));
    const from = { x: tank + 7.4, z: 11.5 };
    const to = { x: -9.5, z: 3.4 };
    const walking = (t > STEPS_OUT && t < STANDS) || t > LEAVES - 3.5;
    const step = walking ? Math.sin(time * 5.4) : 0;
    const bow = ss(t, BOWS, BOWS + 1) * (1 - ss(t, BOWS + 2.6, BOWS + 3.8));
    const x = THREE.MathUtils.lerp(from.x, to.x, out);
    const z = from.z + (to.z - from.z) * ss(out, 0.15, 1);
    const yaw = -Math.PI / 2 - 0.25;
    this.hayt.stand(x, FLOOR + Math.abs(step) * 0.14 - bow * 1.4, z, yaw, bow * 0.5, step * 0.03);
    const flash = ss(t, STANDS, STANDS + 0.6) * (1 - ss(t, BOWS, BOWS + 0.7)) + 0.35 * ss(t, BOWS + 3, BOWS + 4) * (1 - ss(t, LEAVES - 4, LEAVES - 3));
    this.glint.visible = flash > 0.01;
    this.glint.position.set(x + Math.sin(yaw) * 0.9, FLOOR + 7.15, z + Math.cos(yaw) * 0.9);
    this.glint.scale.setScalar(1.8);
    this.glint.material.color.setRGB(0.8, 0.95, 1.15).multiplyScalar(1.8 * flash);
  }

  /** The Emperor and those about him, who all know that face. */
  private attend(t: number, time: number): void {
    const knows = ss(t, STANDS - 0.6, STANDS + 1.6) * (1 - ss(t, LEAVES - 2, LEAVES + 2));
    const [px, py, pz] = this.onThrone(0, SEAT * -HIS + 4, 0.6);
    this.paul.stand(px, py, pz, THRONE.yaw + Math.sin(time * 0.3) * 0.05, 0.02 + knows * 0.13);
    const near = (p: Person, angle: number, d: number, yaw: number, lean = 0) => {
      const x = THRONE.x + Math.sin(angle) * d;
      const z = THRONE.z + Math.cos(angle) * d;
      p.stand(x, stair(d), z, yaw, lean, Math.sin(time * 0.5 + d) * 0.012);
    };
    // Chani on the steps at his side; his wife in name below them, by the wall, where he put her.
    near(this.chani, -0.42, 7.6, 1.05 + knows * 0.2, knows * 0.06);
    near(this.irulan, 2.12, 11.5, 1.2 + Math.sin(time * 0.21) * 0.25);
    near(this.stilgar, 0.62, 13.2, 1.45 + Math.sin(time * 0.27) * 0.12, knows * 0.05);
    this.korba.stand(-13.5, FLOOR, -9.6, 1.35 + Math.sin(time * 0.33 + 1) * 0.15);
    // Alia comes to the spyhole when the tank is well inside, and moves from one side of it to the other.
    this.alia.stand(SPYHOLE.x + Math.sin(time * 0.24) * 1.7, SPYHOLE.y - 6.4 + ss(t, 4, 6) * 1.9, BACK + 3.9, 0.35 - Math.sin(time * 0.24) * 0.2);
    this.seats.forEach(([x, z, beat, tall], i) => {
      // Every head follows the gift up the hall.
      const to = Math.atan2(this.hayt.group.position.x - x, this.hayt.group.position.z - z);
      this.court.put(i, x, FLOOR, z, to * 0.8 + Math.sin(time * 0.6 + beat) * 0.12, tall, 0, Math.sin(time * 0.7 + beat) * 0.015);
    });
    this.court.commit();
  }
}
