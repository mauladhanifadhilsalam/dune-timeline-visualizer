import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { ABOMINATION_SEEN, Abomination } from './abomination';
import { ACCESSION_SEEN, Accession } from './accession';
import { BIRTH_SEEN, BirthChamber } from './chamber';
import { MARTYR_SEEN, PreacherFalls } from './martyr';
import type { Particles } from './particles';
import { KeepGate } from './regency';
import { SKIN_SEEN, SandtroutSkin } from './runner';
import { LazaTigers, TIGERS_SEEN } from './tigers';
import { HaytWakes } from './waking';
import { AliasWindow, WINDOW_SEEN } from './window';

// The glow round a flame is painted on a canvas, and there is none here; nor for a banner.
vi.mock('../halo', () => ({ haloTexture: () => new THREE.Texture() }));
vi.mock('./banner', () => ({ createBanner: () => new THREE.Group() }));

const air = { emit: () => {} } as unknown as Particles;
const DT = 0.1;

interface Scene {
  group: THREE.Group;
  step(arrived?: boolean): void;
}

/** A scene that runs a tenth of a second at a time. */
function play<T extends { group: THREE.Group }>(scene: T, update: (s: T, time: number, arrived: boolean) => void): T & Scene {
  let time = 0;
  return Object.assign(scene, { step: (arrived = true) => update(scene, (time += DT), arrived) });
}
const run = (s: Scene, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) s.step();
};
/** What a scene keeps to itself. */
const inside = <T>(s: object) => s as unknown as T;

const birth = () => play(new BirthChamber(), (s, t, a) => s.update(t, DT, a));
const wakes = () => play(new HaytWakes(), (s, t, a) => s.update(t, DT, a));
const gate = () => play(new KeepGate(), (s, t) => s.update(t));
const dark = () => play(new Abomination(), (s, t, a) => s.update(t, DT, a));
const tigers = () => play(new LazaTigers(), (s, t, a) => s.update(t, DT, air, a));
const skin = () => play(new SandtroutSkin(), (s, t, a) => s.update(t, DT, air, a));
const martyr = () => play(new PreacherFalls(), (s, t, a) => s.update(t, DT, air, a));
const aerie = () => play(new AliasWindow(), (s, t, a) => s.update(t, DT, a));
const throne = () => play(new Accession(), (s, t, a) => s.update(t, DT, a));

/** Everything in the scene that is somewhere and can be seen, by what it is: people, animals, and each one of a crowd. */
function standing(root: THREE.Object3D): Map<string, THREE.Vector3> {
  const out = new Map<string, THREE.Vector3>();
  const m = new THREE.Matrix4();
  const scale = new THREE.Vector3();
  const turn = new THREE.Quaternion();
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => {
    if (o instanceof THREE.InstancedMesh) {
      for (let i = 0; i < o.count; i++) {
        const at = new THREE.Vector3();
        o.getMatrixAt(i, m);
        m.decompose(at, turn, scale);
        if (scale.x > 0.3) out.set(`${o.id}/${i}`, at);
      }
    } else if (o instanceof THREE.Group && o.scale.x > 0.3) out.set(`${o.id}${o.children.some((c) => c instanceof THREE.Group) ? '' : ' (a limb)'}`, o.getWorldPosition(new THREE.Vector3()));
  });
  return out;
}

describe('the scenes from the end of Dune Messiah through Children of Dune', () => {
  // How far anything in it may go in a tenth of a second: a run, a spring, and Leto in his new skin.
  const cases: [string, number, number, () => Scene][] = [
    ['the birth', 74, 1.4, birth],
    ['the ghola and his knife', 82, 1.4, wakes],
    ["the regent's gate", 60, 1.6, gate],
    ['the Baron in the dark', 80, 2.4, dark],
    ['the tigers', 112, 5, tigers],
    ['the sandtrout', 96, 11, skin],
    ["the Preacher's death", 126, 2.6, martyr],
    ["Alia's window", 88, 2.6, aerie],
    ["Leto's accession", 92, 1.2, throne],
  ];
  for (const [name, seconds, most, make] of cases) {
    it(`${name}: twice through, and nobody in it is seen to jump`, () => {
      const scene = make();
      scene.step();
      let was = standing(scene.group);
      for (let i = 1; i < seconds / DT; i++) {
        scene.step();
        const now = standing(scene.group);
        for (const [who, at] of now) {
          const before = was.get(who);
          // An arm or a leg goes faster than whoever it belongs to.
          if (before && before.distanceTo(at) > most * (who.endsWith('limb)') ? 1.6 : 1)) expect.fail(`${who} went ${before.distanceTo(at).toFixed(1)} at ${(i * DT).toFixed(1)} s, to ${at.toArray().map((v) => v.toFixed(1))}`);
        }
        was = now;
      }
    });
  }

  it('wait for the camera', () => {
    for (const make of [birth, wakes, dark, tigers, skin, martyr, aerie, throne]) {
      const scene = make();
      scene.step(false);
      const clock = inside<{ turn: { t: number } }>(scene).turn;
      const at = JSON.stringify(clock);
      for (let i = 0; i < 40; i++) scene.step(false);
      expect(JSON.stringify(clock)).toBe(at);
    }
  });

  it('Paul comes to her, sees both children lit while the tour waits, and goes out the way he faces', () => {
    const s = birth();
    const { paul, cradle } = inside<{ paul: { group: THREE.Group }; cradle: THREE.Color[] }>(s);
    s.step();
    expect(paul.group.visible).toBe(false);
    run(s, 7);
    expect(paul.group.visible).toBe(true);
    expect(cradle[0].r).toBe(0);
    run(s, BIRTH_SEEN - 7.5);
    expect(Math.min(cradle[0].r, cradle[1].r)).toBeGreaterThan(1);
    // On foot, wherever he goes, he goes forwards.
    const was = paul.group.position.clone();
    const ahead = new THREE.Vector3();
    for (let i = 0; i < 740; i++) {
      s.step();
      const went = paul.group.position.clone().sub(was).setY(0);
      was.copy(paul.group.position);
      if (paul.group.visible && went.length() > 0.12 && went.length() < 3) expect(went.normalize().dot(ahead.set(0, 0, 1).applyQuaternion(paul.group.quaternion).setY(0).normalize())).toBeGreaterThan(0.5);
    }
  });

  it('the ghola drops the knife, takes it up again as Duncan Idaho, and both of them go in', () => {
    const s = wakes();
    const at = inside<{ knife: THREE.Object3D; paul: { group: THREE.Group }; hayt: { group: THREE.Group } }>(s);
    run(s, 9);
    expect(at.knife.position.y).toBeGreaterThan(6);
    run(s, 4);
    expect(at.knife.position.y).toBeLessThan(0.5);
    run(s, 13);
    expect(at.knife.position.y).toBeGreaterThan(2);
    expect(at.hayt.group.visible && at.paul.group.visible).toBe(true);
    run(s, 8.5);
    expect(at.hayt.group.visible || at.paul.group.visible).toBe(false);
  });

  it('the Baron is in the room with her while the tour still waits', () => {
    const s = dark();
    s.step();
    const his = inside<{ baron: THREE.Object3D }>(s).baron.position.z;
    run(s, ABOMINATION_SEEN - 1);
    expect(inside<{ baron: THREE.Object3D }>(s).baron.position.z).toBeGreaterThan(his + 3);
  });

  it('both tigers come, and both are down before Leto goes off alone', () => {
    const s = tigers();
    const { tigers: two, leto, ghanima } = inside<{ tigers: { group: THREE.Group; body: THREE.Group }[]; leto: { group: THREE.Group }; ghanima: { group: THREE.Group } }>(s);
    s.step();
    expect(two.every((t) => t.body.rotation.x < 0.1)).toBe(true);
    run(s, 17);
    expect(two.every((t) => t.body.rotation.x > 1.3)).toBe(true);
    const together = leto.group.position.distanceTo(ghanima.group.position);
    run(s, TIGERS_SEEN - 17);
    expect(leto.group.position.distanceTo(ghanima.group.position)).toBeGreaterThan(together + 5);
  });

  it('the sandtrout close over him, and only then does he run', () => {
    const s = skin();
    const { hide, boy } = inside<{ hide: { group: THREE.Group }; boy: { group: THREE.Group } }>(s);
    s.step();
    expect(hide.group.visible).toBe(false);
    const x = boy.group.position.x;
    let whole = 0;
    let away = 0;
    for (let t = DT; t < SKIN_SEEN; t += DT) {
      s.step();
      if (hide.group.visible) whole ||= t;
      if (Math.abs(boy.group.position.x - x) > 10) away ||= t;
    }
    expect(whole).toBeGreaterThan(5);
    expect(away).toBeGreaterThan(whole);
  });

  it('the Preacher is dead, the crowd gone, and two have not moved', () => {
    const s = martyr();
    const { preacher, leto, ghanima, crowd } = inside<Record<'preacher' | 'leto' | 'ghanima' | 'crowd', { group: THREE.Group }>>(s);
    s.step();
    const stood = [leto, ghanima].map((p) => p.group.position.clone());
    const near = () => [...standing(crowd.group).values()].filter((p) => p.x > -40 && p.x < 40).length;
    expect(near()).toBeGreaterThan(60);
    expect(Math.abs(preacher.group.rotation.x)).toBeLessThan(0.1);
    run(s, MARTYR_SEEN);
    expect(preacher.group.rotation.x).toBeLessThan(-1.4);
    expect(near()).toBeLessThan(6);
    [leto, ghanima].forEach((p, i) => expect(p.group.position.distanceTo(stood[i])).toBeLessThan(0.5));
  });

  it('Alia is at her window; the curtain blows across it; the window is empty and the shadow with it', () => {
    const s = aerie();
    const { alia, shadow } = inside<{ alia: { group: THREE.Group }; shadow: { mesh: THREE.Mesh } }>(s);
    s.step();
    const floor = alia.group.position.y;
    expect(shadow.mesh.visible).toBe(true);
    let sill = 0;
    for (let t = DT; t < WINDOW_SEEN; t += DT) {
      s.step();
      if (alia.group.visible) sill = Math.max(sill, alia.group.position.y - floor);
      // She is never seen to leave it.
      else expect(sill).toBeGreaterThan(3);
    }
    expect(alia.group.visible).toBe(false);
    expect(shadow.mesh.visible).toBe(false);
  });

  it('the hall kneels to Leto, with Ghanima beside him and the light at his feet', () => {
    const s = throne();
    const { leto, ghanima, path } = inside<{ leto: { group: THREE.Group }; ghanima: { group: THREE.Group }; path: THREE.Mesh }>(s);
    s.step();
    const apart = leto.group.position.distanceTo(ghanima.group.position);
    expect(path.visible).toBe(false);
    run(s, ACCESSION_SEEN);
    expect(leto.group.position.distanceTo(ghanima.group.position)).toBeLessThan(Math.min(apart, 9));
    expect(path.scale.x).toBeGreaterThan(65);
  });
});
