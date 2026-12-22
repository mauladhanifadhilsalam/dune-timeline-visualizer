import * as THREE from 'three';
import { AIR_GLSL, air } from '../air';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { createBanner } from './banner';
import { Crowd } from './crowd';
import { Kit, batter, box, dome, glow, lights } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';
import { Shrapnel } from './warfare';

/** The scene plays on this cycle (seconds), from the top each time the camera arrives. */
const CYCLE = 32;
/** White light begins to show at the cracks of the house, and then it goes. */
const LEAKS = 2.2;
const BURST = 3.8;
/** It burns at full strength until here, and has burned itself out by here. */
const WANES = 9.5;
const OUT = 12.5;
/** The dead and the blind go, the ruin sinks, and the house stands again for the next run. */
const RESET = 27;
/** Seconds from the camera's arrival until it is over: how long a guided tour stays. */
export const STONE_BURNER_SEEN = OUT + 2;

/** The house it goes off in, at the back of the square; and how far the light of it reaches over the ground. */
const HOUSE = { x: 0, z: -9, w: 15, d: 11.5, h: 7.6 };
const REACH = 68;
export const QUARTER_PAD = 98;
const TALL = 3.1;
/** How far everything is sunk, so no wall shows its foot. */
const SUNK = 8;

const MUD = ['#a98560', '#b08c66', '#a27d59', '#b7946d'];
const DARK = '#2a1c13';
const TRIM = '#7d5d43';

const ss = THREE.MathUtils.smoothstep;

interface Plot {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
}

/** Somebody in the square when it goes off. */
interface Bystander {
  x: number;
  z: number;
  yaw: number;
  /** Where they have come from by then, if they were on their way out of the house. */
  from: THREE.Vector2 | null;
  /** Too near it: knocked flat, and does not get up. */
  dies: boolean;
  beat: number;
}

/**
 * The stone burner of Dune Messiah: in the suburb of Arrakeen where the veterans of the Jihad are
 * quartered, rows of low mud-brick houses all alike, Paul comes away from the house of Otheym, and
 * an atomic charge meant for him goes off in it. It bursts out white, stands over the roofs as a
 * pillar of fire, and burns down into the rock; and of those in the square who are not killed, none
 * can see. Paul alone gets up and walks away as if he could. Local frame: X along the path, -Z away
 * from the viewer; the square is in front, open to the viewer.
 */
export class VeteransQuarter {
  readonly group = new THREE.Group();
  /** The light of it on the walls, white, in the shader of what it falls on. */
  private readonly light = new THREE.Color(0, 0, 0);
  private readonly whole: THREE.Object3D;
  private readonly ruin: THREE.Object3D;
  private readonly leaks: THREE.InstancedMesh;
  private readonly leakMat = new THREE.MeshBasicMaterial({ color: '#000000' });
  private readonly glare: THREE.Mesh;
  private readonly glareMat: THREE.MeshBasicMaterial;
  private readonly pillar: THREE.Mesh;
  private readonly fire = { uPower: { value: 0 }, uTall: { value: 1 } };
  private readonly flash: THREE.Sprite;
  private readonly halo: THREE.Sprite;
  private readonly ring: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly pit: THREE.Mesh;
  private readonly pitMat = new THREE.MeshBasicMaterial({ color: '#000000' });
  private readonly scorch: THREE.MeshBasicMaterial;
  private readonly shrapnel = new Shrapnel(54, '#8f6d4d', 0);
  private readonly people: Bystander[] = [];
  private readonly crowd: Crowd;
  /** For whoever asks for less motion: the light comes up over a second, and the screen does not go white. */
  gentle = false;
  private readonly paul = new Crowd(1, { cloak: '#22372c' });
  private readonly tmp = new THREE.Vector3();
  private clock = 0;
  private playing = false;
  private burst = false;
  private debt = 0;

  constructor() {
    const at = new THREE.Vector3(HOUSE.x, 11, HOUSE.z);
    const brick = surface({ grain: 'masonry', dust: 0.4, vertexColors: true, roughness: 0.94, lamps: { at: [at], color: this.light, reach: 21 } });
    const windows: THREE.Vector3[] = [];
    const plots = this.plots();
    const kit = new Kit();
    const rand = rng(10207);
    plots.forEach((p) => home(kit, windows, p, rand));
    this.bounds(kit);
    this.group.add(kit.mesh(brick), lights(windows, box(0.5, 0.9, 0.5), glow('#ffb866', 1.5)));

    // The house, as it was and as it is left.
    const house = new Kit();
    const panes: THREE.Vector3[] = [];
    this.otheyms(house, panes);
    this.whole = house.mesh(brick);
    const left = new Kit();
    this.gutted(left);
    this.ruin = left.mesh(brick);
    this.leaks = lights(panes, box(1, 1, 1), this.leakMat);
    this.group.add(this.whole, this.ruin, this.leaks);

    // The Atreides colours either side of the way in.
    for (const s of [-1, 1]) {
      const flag = createBanner('hanging', 3.2, 7);
      flag.position.set(s * 13.5, 9, 44.5);
      this.group.add(flag);
    }

    // Its light lying on the ground, with the shadows of the houses in it.
    const soft = haloTexture();
    this.glareMat = new THREE.MeshBasicMaterial({ map: shadowMap(plots), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.glare = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2, REACH * 2).rotateX(-Math.PI / 2), this.glareMat);
    this.glare.position.y = 0.32;
    this.scorch = new THREE.MeshBasicMaterial({ map: soft, color: '#000000', transparent: true, depthWrite: false });
    const burnt = new THREE.Mesh(new THREE.PlaneGeometry(58, 58).rotateX(-Math.PI / 2), this.scorch);
    burnt.position.set(HOUSE.x, 0.24, HOUSE.z);
    this.pit = new THREE.Mesh(new THREE.CircleGeometry(4.6, 24).rotateX(-Math.PI / 2), this.pitMat);
    this.pit.position.set(HOUSE.x, 0.5, HOUSE.z);
    this.group.add(this.glare, burnt, this.pit);

    this.pillar = pillar(this.fire);
    this.pillar.position.set(HOUSE.x, 0.4, HOUSE.z);
    const additive = { map: soft, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false } as const;
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ ...additive, depthTest: false }));
    this.flash.position.set(HOUSE.x, 14, HOUSE.z + 6);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial(additive));
    this.halo.position.set(HOUSE.x, 24, HOUSE.z + 4);
    this.ringMat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.03, 6, 72).rotateX(Math.PI / 2), this.ringMat);
    this.ring.position.set(HOUSE.x, 3, HOUSE.z);
    this.group.add(this.pillar, this.flash, this.halo, this.ring, this.shrapnel.mesh);

    // The first is Paul. His guards come away from the house round him; the rest live here.
    const door = new THREE.Vector2(HOUSE.x, HOUSE.z + HOUSE.d / 2 + 0.5);
    this.people.push({ x: 2.5, z: 22, yaw: 0.1, from: door, dies: false, beat: 0 });
    for (const [x, z] of [[-1.5, 19.5], [5.8, 20.5], [0.6, 26], [5, 25.5], [-2.6, 14.5], [4.6, 13.5]])
      this.people.push({ x, z, yaw: (rand() - 0.5) * 0.4, from: door, dies: z < 16, beat: rand() * 6 });
    for (const [x, z] of [[-9, 5], [-11, 8], [10, 4], [-12, 22], [-9.6, 23.6], [-12.5, 25.4], [12, 17], [14, 18.6], [12.4, 27], [-6, 33], [-3.6, 34], [8, 35], [-14, 13], [15, 9], [7.6, 6.6], [3, 36.5]])
      this.people.push({ x, z, yaw: rand() * Math.PI * 2, from: null, dies: Math.hypot(x - HOUSE.x, z - HOUSE.z) < 17.5 && rand() < 0.7, beat: rand() * 6 });
    this.crowd = new Crowd(this.people.length - 1, { cloak: '#4a3726' });
    this.group.add(this.crowd.group, this.paul.group);
  }

  /** Rows of houses, all to one plan, on either side of the square and behind it. */
  private plots(): Plot[] {
    const rand = rng(10205);
    const out: Plot[] = [];
    [31, 15, -1, -17, -33, -48].forEach((z, row) => {
      for (let i = -3; i <= 3; i++) {
        const x = i * 15.5 + (row % 2 ? 1.5 : -1);
        // The square, open to the front, and the house at the back of it.
        if (row < 3 && Math.abs(x) < 22) continue;
        if (Math.abs(x - HOUSE.x) < 13 && Math.abs(z - HOUSE.z) < 15) continue;
        if (Math.hypot(x, z + 4) > 60) continue;
        // Each row a little higher than the one before it, so the roofs behind show over those in front.
        out.push({ x: x + (rand() - 0.5) * 1.2, z: z + (rand() - 0.5), w: 10, d: 8.4, h: 4.6 + row * 0.75 + rand() * 0.7 });
      }
    });
    return out;
  }

  /** A low wall along the front, with the way in through it, and a well in the square. */
  private bounds(kit: Kit): void {
    const paint = '#9b7756';
    for (const s of [-1, 1]) {
      kit.add(batter(29.5, 1.8, 1.9 + SUNK, 29.1, 1.1), paint, { at: [s * 29, -SUNK, 44], shade: [0.45, 1.04] });
      kit.add(batter(3.8, 3.6, 10 + SUNK, 2.5, 2.4), '#aa8562', { at: [s * 13.5, -SUNK, 43], shade: [0.42, 1.06] });
      kit.add(box(3.1, 0.7, 3), TRIM, { at: [s * 13.5, 10.3, 43] });
    }
    kit.add(new THREE.CylinderGeometry(2.2, 2.5, 1.7, 14), '#94714f', { at: [-9, 0.85, 15.5], smooth: true, shade: [0.6, 1.1] });
    kit.add(new THREE.CylinderGeometry(1.7, 1.7, 0.2, 14), '#1d140e', { at: [-9, 1.75, 15.5] });
    for (const s of [-1, 1]) kit.add(box(0.35, 4, 0.35), TRIM, { at: [-9 + s * 2.1, 2.6, 15.5] });
    kit.add(box(5, 0.4, 0.5), TRIM, { at: [-9, 4.6, 15.5] });
  }

  /** Otheym's house: one of the bigger ones, of two storeys, with a dome. */
  private otheyms(kit: Kit, panes: THREE.Vector3[]): void {
    const { x, z, w, d, h } = HOUSE;
    const paint = '#b8956f';
    kit.add(batter(w, d, h + SUNK, w * 0.9, d * 0.9), paint, { at: [x, -SUNK, z], shade: [0.45, 1.04] });
    parapet(kit, paint, x, h, z, w * 0.9, d * 0.9);
    kit.add(batter(w * 0.56, d * 0.6, 4, w * 0.51, d * 0.55), paint, { at: [x - 2, h, z - 1.2], shade: [0.7, 1.06] });
    parapet(kit, paint, x - 2, h + 4, z - 1.2, w * 0.51, d * 0.55);
    kit.add(dome(2.6, 18, 7), '#c8ab83', { at: [x - 2, h + 4.2, z - 1.2], smooth: true, shade: [0.8, 1.12] });
    kit.add(box(3.4, 4.6, 0.8), TRIM, { at: [x, 2.3, z + d / 2 - 0.1], shade: [0.6, 1.1] });
    kit.add(box(2.2, 3.8, 0.9), DARK, { at: [x, 1.9, z + d / 2 + 0.05] });
    kit.add(box(4.4, 0.12, 3), '#28503a', { at: [x + 4, h + 2.2, z + 1.4], turn: [0.14, 0, 0] });
    for (const s of [-1, 1]) kit.add(box(0.16, 2.4, 0.16), TRIM, { at: [x + 4 + s * 2, h + 1.1, z + 2.6] });
    // Where the light gets out: the door, the slits, the edges of the roof.
    for (const [px, py, pz] of [[0, 2, d / 2 + 0.2], [-4.9, 3.4, d / 2 - 0.1], [4.9, 3.4, d / 2 - 0.1], [-4.9, 5.6, d / 2 - 0.4], [4.9, 5.6, d / 2 - 0.4], [-3.6, h + 2, 1.9], [-0.5, h + 2, 1.9]]) panes.push(new THREE.Vector3(x + px, py, z + pz));
  }

  /** What is left of it: stumps of wall round a hole, and the brick of the rest lying about. */
  private gutted(kit: Kit): void {
    const rand = rng(77);
    const { x, z, w, d } = HOUSE;
    const char = ['#2b211b', '#3a2c22', '#241b16'];
    for (let i = 0; i < 22; i++) {
      const u = i / 22;
      const [px, pz, turned] = u < 0.3 ? [-w / 2 + (u / 0.3) * w, -d / 2, 0] : u < 0.5 ? [w / 2, -d / 2 + ((u - 0.3) / 0.2) * d, 1] : u < 0.8 ? [w / 2 - ((u - 0.5) / 0.3) * w, d / 2, 0] : [-w / 2, d / 2 - ((u - 0.8) / 0.2) * d, 1];
      const tall = 0.8 + rand() ** 1.6 * 4.6;
      const len = 2.3 + rand();
      kit.add(batter(turned ? 1.3 : len, turned ? len : 1.3, tall + SUNK, turned ? 0.8 : len * 0.7, turned ? len * 0.7 : 0.8), char[i % 3], { at: [x + px, -SUNK, z + pz], shade: [0.9, 1.3] });
    }
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2;
      const r = 5 + rand() ** 1.5 * 17;
      const s = 0.5 + rand() * 1.3;
      kit.add(box(s * 1.5, s * 0.7, s), i % 3 ? '#5a4330' : char[i % 2], { at: [x + Math.cos(a) * r, 0.2, z + Math.sin(a) * r], turn: [rand() - 0.5, rand() * 6, rand() - 0.5] });
    }
  }

  /**
   * `arrived`: the camera has settled on the event. Until then it is an ordinary evening in the
   * quarter, so the burner goes off in front of the viewer.
   */
  update(time: number, dt: number, dust: Particles, smoke: Particles, sparks: Particles, arrived: boolean): void {
    if (!this.group.visible) {
      this.playing = false;
      return;
    }
    if (!this.playing) {
      this.clock = 0;
      this.playing = arrived;
    } else this.clock = (this.clock + dt) % CYCLE;
    const t = this.clock;
    if (t < BURST && this.burst) {
      this.burst = false;
      this.shrapnel.clear();
    }
    const lit = t >= BURST;
    const under = ss(t, RESET, RESET + 1.8);
    const again = ss(t, RESET + 2.2, CYCLE - 0.6);
    // Up in a tenth of a second, steady but for a slow heave in it, and then burning down. It never
    // flickers: a light that fills the screen must not.
    const power = ss(t, BURST, BURST + (this.gentle ? 1.2 : 0.12)) * (1 - ss(t, WANES, OUT)) * (0.94 + 0.06 * Math.sin(time * 2.6) * Math.sin(time * 1.1));

    this.whole.visible = !lit || again > 0;
    this.whole.position.y = again > 0 ? (again - 1) * 14 : 0;
    this.ruin.visible = lit && under < 1;
    this.ruin.position.y = -under * 7;

    // Light at the cracks of the house, in the moment before.
    const leak = ss(t, LEAKS, BURST) ** 2;
    this.leaks.visible = !lit;
    this.leakMat.color.setRGB(1, 0.46, 0.16).multiplyScalar(1.1 * (1 - leak)).add(this.tmpColor.setRGB(4, 4.4, 5).multiplyScalar(leak));

    this.light.setRGB(1, 1.02, 1.12).multiplyScalar(24 * power + 1.4 * (lit ? 0 : leak));
    this.glareMat.color.setRGB(1, 1, 1.06).multiplyScalar(2.1 * power + 0.12 * (lit ? 0 : leak));
    this.glare.visible = power > 0.005 || leak > 0.01;
    for (const c of [this.crowd, this.paul]) c.cloth.emissive.setScalar(0.12 * power);

    this.fire.uPower.value = power;
    this.fire.uTall.value = 104 * (1 - (1 - THREE.MathUtils.clamp((t - BURST) / 0.45, 0, 1)) ** 3) * (0.35 + 0.65 * (1 - ss(t, WANES, OUT)));
    this.pillar.visible = power > 0.005;
    const f = this.gentle ? 0 : ss(t, BURST, BURST + 0.1) * (1 - ss(t, BURST + 0.15, BURST + 1.2));
    this.flash.visible = f > 0.01;
    this.flash.scale.setScalar(90 + 110 * ss(t, BURST, BURST + 0.35));
    this.flash.material.color.setRGB(1, 1, 1.05).multiplyScalar(3 * f);
    this.halo.visible = power > 0.005;
    this.halo.scale.set(64, 104, 1);
    this.halo.material.color.setRGB(0.72, 0.82, 1.1).multiplyScalar(0.85 * power);
    const wave = (t - BURST) / 1.7;
    this.ring.visible = wave > 0 && wave < 1;
    this.ring.scale.set(4 + 66 * Math.sqrt(Math.max(wave, 0)), 1, 4 + 66 * Math.sqrt(Math.max(wave, 0)));
    this.ringMat.color.setRGB(0.9, 0.95, 1.1).multiplyScalar(1.3 * Math.max(1 - wave, 0) ** 2);

    // The hole it burns: white, then yellow, then a red that takes its time to go.
    const cooling = ss(t, WANES, OUT + 2);
    this.pit.visible = lit && under < 1;
    this.pitMat.color.setRGB(4 - 2.5 * cooling, 4 - 3.68 * cooling, 4.4 - 4.36 * cooling).multiplyScalar((1 - 0.72 * ss(t, OUT, RESET - 3)) * (1 - under));
    this.scorch.opacity = 0.8 * ss(t, BURST + 1, OUT) * (1 - under);

    if (lit && !this.burst) this.goOff(dust);
    if (lit && under < 1) this.burning(t, dt, power, dust, smoke, sparks);
    this.shrapnel.update(dt, () => 0, under);
    this.stand(t, time, under, again);
  }

  private readonly tmpColor = new THREE.Color();

  /** The roof and the front of it flung over the quarter, and the dust driven down every lane. */
  private goOff(dust: Particles): void {
    this.burst = true;
    this.shrapnel.go(this.tmp.set(HOUSE.x, 7, HOUSE.z), 54, 2.6, 27);
    for (let i = 0; i < 110; i++) {
      const a = Math.random() * Math.PI * 2;
      const p = this.group.localToWorld(this.tmp.set(HOUSE.x + Math.cos(a) * 9, 1.2, HOUSE.z + Math.sin(a) * 9));
      const speed = 16 + Math.random() * 34;
      const v = this.tmp2.set(Math.cos(a) * speed, 1 + Math.random() * 5, Math.sin(a) * speed).applyQuaternion(this.group.quaternion);
      dust.emit(p.x, p.y, p.z, v.x, v.y, v.z, 2.4 + Math.random() * 2.4, 9 + Math.random() * 11);
    }
  }

  private readonly tmp2 = new THREE.Vector3();

  /** Sparks torn up the pillar while it burns; smoke from what is left, after. */
  private burning(t: number, dt: number, power: number, dust: Particles, smoke: Particles, sparks: Particles): void {
    this.debt += dt * 60;
    while (this.debt >= 1) {
      this.debt -= 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 5;
      const p = this.group.localToWorld(this.tmp.set(HOUSE.x + Math.cos(a) * r, 2, HOUSE.z + Math.sin(a) * r));
      if (Math.random() < power) sparks.emit(p.x, p.y, p.z, Math.cos(a) * 9, 38 + Math.random() * 46, Math.sin(a) * 9, 0.9 + Math.random() * 0.8, 0.9 + Math.random() * 1.3);
      if (power > 0.5 && Math.random() < 0.12) dust.emit(p.x + Math.cos(a) * 9, p.y, p.z + Math.sin(a) * 9, Math.cos(a) * 14, 3, Math.sin(a) * 14, 2.4, 10 + Math.random() * 8);
      if (t > WANES + 1 && t < RESET - 1 && Math.random() < 0.3) smoke.emit(p.x, p.y + 1, p.z, 2 + Math.random() * 3, 6 + Math.random() * 6, (Math.random() - 0.5) * 2, 6 + Math.random() * 4, 14 + Math.random() * 10);
    }
  }

  /** Everyone in the square: at their ease; struck down; and getting up blind. */
  private stand(t: number, time: number, under: number, again: number): void {
    const s = t - BURST;
    this.people.forEach((p, i) => {
      const crowd = i === 0 ? this.paul : this.crowd;
      const k = i === 0 ? 0 : i - 1;
      const down = (again > 0 ? 1 - again : under) * TALL * 1.3;
      if (s < 0 || again > 0) {
        // On the way out of the house, or standing talking.
        const walk = p.from && again === 0 ? THREE.MathUtils.clamp((t + 0.6 - i * 0.12) / (BURST + 0.2), 0, 1) : 1;
        if (p.from && again > 0) {
          crowd.hide(k);
          return;
        }
        const x = p.from ? p.from.x + (p.x - p.from.x) * walk : p.x;
        const z = p.from ? p.from.y + (p.z - p.from.y) * walk : p.z;
        const step = time * 6 + p.beat;
        const moving = p.from !== null && walk > 0 && walk < 1;
        const yaw = moving ? Math.atan2(p.x - p.from!.x, p.z - p.from!.y) : p.yaw + Math.sin(time * 0.6 + p.beat) * 0.25;
        if (p.from && walk === 0) crowd.hide(k);
        else crowd.put(k, x, (moving ? Math.abs(Math.sin(step)) * 0.05 * TALL : 0) - down, z, yaw, TALL, moving ? 0.1 : 0, moving ? Math.sin(step) * 0.05 : 0);
        return;
      }
      // Away from it, whichever way that is.
      const away = Math.atan2(p.x - HOUSE.x, p.z - HOUSE.z);
      const hit = Math.min(s / 0.45, 1);
      if (p.dies) {
        crowd.put(k, p.x + Math.sin(away) * 4 * hit, 0.13 * TALL * hit + Math.sin(Math.PI * hit) * 1.2 - down, p.z + Math.cos(away) * 4 * hit, away, TALL, 1.55 * hit, 0.3 * Math.sin(p.beat) * hit);
        return;
      }
      if (i === 0) {
        // Paul bows under it; and when it is over he straightens, and walks out by the gate.
        const up = ss(t, OUT - 0.5, OUT + 1);
        const walk = Math.max(t - OUT - 1.2, 0) * 1.7;
        const z = Math.min(p.z + walk, 52);
        const step = time * 5;
        const going = walk > 0 && z < 52;
        crowd.put(k, p.x * (1 - ss(z, 24, 44)), -0.16 * TALL * hit * (1 - up) + (going ? Math.abs(Math.sin(step)) * 0.05 * TALL : 0) - down, z, 0, TALL * 1.06, 0.5 * hit * (1 - up), going ? Math.sin(step) * 0.04 : 0);
        return;
      }
      // On their knees with their faces covered; then up, feeling their way about, and stopping, and turning.
      const up = ss(t, OUT + p.beat * 0.5, OUT + 1.6 + p.beat * 0.5);
      const lost = Math.max(t - OUT - 1 - p.beat * 0.5, 0);
      const wander = up * 1.5 * Math.sin(lost * 0.45 + p.beat);
      const yaw = away + up * (Math.sin(lost * 0.6 + p.beat) * 1.4);
      crowd.put(k, p.x + Math.sin(yaw) * wander, -0.3 * TALL * hit * (1 - up) - down, p.z + Math.cos(yaw) * wander, yaw, TALL, (0.75 * (1 - up) + 0.22 * up) * hit, up * 0.12 * Math.sin(lost * 1.7 + p.beat));
    });
    this.crowd.commit();
    this.paul.commit();
  }
}

/** The rim of a flat roof. */
function parapet(kit: Kit, paint: string, x: number, y: number, z: number, w: number, d: number): void {
  for (const [px, pz, pw, pd] of [
    [0, d / 2 - 0.25, w, 0.5],
    [0, -d / 2 + 0.25, w, 0.5],
    [w / 2 - 0.25, 0, 0.5, d],
    [-w / 2 + 0.25, 0, 0.5, d],
  ])
    kit.add(box(pw, 0.8, pd), paint, { at: [x + px, y + 0.4, z + pz], shade: [0.95, 1.12] });
}

/**
 * One of the veterans' houses: a single storey behind a walled forecourt, a sealed door with a lamp
 * over it, and on the roof a dome, a stub of windtrap or an awning. By the doors of some, a pole
 * with a strip of the green and black they carried off Arrakis.
 */
function home(kit: Kit, windows: THREE.Vector3[], { x, z, w, d, h }: Plot, rand: () => number): void {
  const paint = MUD[Math.floor(rand() * MUD.length)];
  const w1 = w * 0.92;
  const d1 = d * 0.92;
  kit.add(batter(w, d, h + SUNK, w1, d1), paint, { at: [x, -SUNK, z], shade: [0.42, 1.04] });
  parapet(kit, paint, x, h, z, w1, d1);
  const front = z + d / 2;
  // The door, thick-jambed, and its lamp.
  const dx = rand() < 0.5 ? -1.8 : 1.8;
  kit.add(box(2.7, 3.7, 0.7), TRIM, { at: [x + dx, 1.85, front - 0.1], shade: [0.6, 1.1] });
  kit.add(box(1.6, 3, 0.8), DARK, { at: [x + dx, 1.5, front] });
  if (rand() < 0.7) windows.push(new THREE.Vector3(x + dx, 4.1, front + 0.1));
  if (rand() < 0.5) windows.push(new THREE.Vector3(x - dx, 2.7, front - 0.1));
  // The forecourt.
  const wallAt = (px: number, pz: number, len: number, across: boolean) =>
    kit.add(batter(across ? 0.8 : len, across ? len : 0.8, 1.7 + SUNK, across ? 0.5 : len, across ? len : 0.5), paint, { at: [px, -SUNK, pz], shade: [0.45, 0.98] });
  wallAt(x - dx * 0.95, front + 3.4, w - 4, false);
  wallAt(x - w / 2 + 0.4, front + 1.6, 3.4, true);
  wallAt(x + w / 2 - 0.4, front + 1.6, 3.4, true);
  const kind = rand();
  if (kind < 0.4) {
    kit.add(dome(2.5, 16, 6), '#c8ab83', { at: [x - dx * 0.7, h, z - 0.4], smooth: true, shade: [0.78, 1.12], scale: [1, 0.8, 1] });
  } else if (kind < 0.72) {
    kit.add(batter(2.5, 2.5, 4.2, 1.9, 1.9), paint, { at: [x - dx, h, z - 1.6], shade: [0.7, 1.06] });
    for (let k = 0; k < 2; k++) {
      kit.add(box(2.4, 0.3, 2.4), TRIM, { at: [x - dx, h + 4.4 + k * 0.9, z - 1.6] });
      kit.add(box(1.3, 0.6, 1.3), DARK, { at: [x - dx, h + 4.85 + k * 0.9, z - 1.6] });
    }
  } else {
    kit.add(box(w1 * 0.5, 0.12, d1 * 0.55), ['#8a3d24', '#a8702c', '#70492f'][Math.floor(rand() * 3)], { at: [x - dx * 0.8, h + 2.4, z], turn: [0.12, 0, 0] });
    for (const s of [-1, 1]) kit.add(box(0.14, 2.4, 0.14), TRIM, { at: [x - dx * 0.8 + s * w1 * 0.24, h + 1.1, z + d1 * 0.25] });
  }
  if (rand() < 0.35) {
    kit.add(box(0.2, 8, 0.2), '#3b3530', { at: [x + w / 2 - 0.6, 4, front + 0.6] });
    kit.add(box(0.95, 3.2, 0.08), '#2f6b45', { at: [x + w / 2 - 1.2, 6.2, front + 0.6] });
    kit.add(box(0.95, 1.4, 0.09), '#141311', { at: [x + w / 2 - 1.2, 4, front + 0.6] });
  }
}

/** The burner's light on the ground: white round the house, dying off outward, the houses' shadows thrown across it. */
function shadowMap(plots: Plot[]): THREE.CanvasTexture {
  const S = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d')!;
  const px = (v: number) => (v / REACH / 2 + 0.5) * S;
  const [cx, cz] = [px(HOUSE.x), px(HOUSE.z)];
  const far = (REACH - 8) * (S / REACH / 2);
  const light = g.createRadialGradient(cx, cz, 0, cx, cz, far);
  for (let i = 0; i <= 10; i++) {
    const d = (i / 10) * (REACH - 8);
    light.addColorStop(i / 10, `rgba(255,255,255,${((1 - i / 10) ** 0.6 / (1 + (d / 19) ** 2)).toFixed(3)})`);
  }
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.fillStyle = light;
  g.fillRect(0, 0, S, S);
  // From a light 15 up, a wall `h` tall throws its shadow outward to this many times its distance.
  g.fillStyle = 'rgba(0,0,0,0.88)';
  // Each side of a shadow is filled on its own: in one path, sides wound opposite ways would cancel out.
  for (const p of plots) {
    const k = 15 / (15 - Math.min(p.h + 0.8, 11));
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [p.x + (a * p.w) / 2, p.z + (b * p.d) / 2]);
    const thrown = corners.map(([x, z]) => [HOUSE.x + (x - HOUSE.x) * k, HOUSE.z + (z - HOUSE.z) * k]);
    corners.forEach((corner, i) => {
      const j = (i + 1) % 4;
      g.beginPath();
      [corner, corners[j], thrown[j], thrown[i]].forEach(([a, b], n) => (n ? g.lineTo(px(a), px(b)) : g.moveTo(px(a), px(b))));
      g.fill();
    });
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.anisotropy = 4;
  return tex;
}

/**
 * The pillar of fire: a sheet standing on the ground and turned to face the eye, white all through
 * the middle, tearing upward, its edges going to blue.
 */
function pillar(fire: { uPower: THREE.IUniform<number>; uTall: THREE.IUniform<number> }): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...air, ...fire },
    vertexShader: /* glsl */ `
      uniform float uTall;
      varying vec2 vUv;
      void main() {
        vec4 foot = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 to = foot.xyz - cameraPosition;
        vec3 right = normalize(vec3(-to.z, 0.0, to.x));
        vec3 wp = foot.xyz + right * position.x * 46.0 + vec3(0.0, position.y * uTall, 0.0);
        vUv = vec2(position.x * 2.0, position.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${AIR_GLSL}
      uniform float uPower;
      varying vec2 vUv;
      void main() {
        float t = uAirTime;
        float tear = air_n2(vec2(vUv.x * 3.0, vUv.y * 5.0 - t * 5.5)) * 0.6 + air_n2(vec2(vUv.x * 8.0 + 9.0, vUv.y * 13.0 - t * 12.0)) * 0.4;
        float x = abs(vUv.x + (tear - 0.5) * 0.22 * (0.25 + vUv.y));
        // Narrow where it comes out of the ground, spreading as it climbs, ragged at the top.
        float wide = (0.17 + 0.2 * pow(vUv.y, 0.8) + 0.12 * exp(-vUv.y * 22.0)) * (0.55 + 0.45 * uPower);
        float top = 1.0 - smoothstep(0.5, 0.98, vUv.y + (tear - 0.5) * 0.5);
        float body = smoothstep(1.0, 0.35, x / wide);
        float sheath = exp(-pow(x / (wide * 1.5), 2.0) * 1.6) * (1.0 - smoothstep(0.75, 1.0, abs(vUv.x)));
        vec3 col = vec3(3.1, 3.2, 3.4) * body * (0.72 + 0.4 * tear) + vec3(0.32, 0.5, 1.15) * sheath * (0.35 + 0.8 * tear);
        gl_FragColor = vec4(col * top * uPower, 1.0);
      }`,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 8).translate(0, 0.5, 0), mat);
  mesh.frustumCulled = false;
  return mesh;
}
