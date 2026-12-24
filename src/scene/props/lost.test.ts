import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { NewDesert } from './chapterhouse';
import type { Crowd } from './crowd';
import { ESCAPE_SEEN, NoShipEscape } from './escape';
import { LAST_WORM_SEEN, LastWorm } from './lastworm';
import type { NoShip } from './noship';
import { ORDERS_SEEN, OneOrder } from './orders';
import type { Particles } from './particles';
import { Turn } from './turn';

// The glow round a fire is painted on a canvas, and there is none here.
vi.mock('../halo', () => ({ haloTexture: () => new THREE.Texture() }));

/** Dust, smoke and sparks that go nowhere. */
const air = { emit: () => {} } as unknown as Particles;
const DT = 0.1;

/** Where each of a crowd stands. */
function places(crowd: Crowd): THREE.Vector3[] {
  const mesh = crowd.group.children[0] as THREE.InstancedMesh;
  const m = new THREE.Matrix4();
  return Array.from({ length: crowd.count }, (_, i) => (mesh.getMatrixAt(i, m), new THREE.Vector3().setFromMatrixPosition(m)));
}

describe("a scene's own clock", () => {
  it('waits for the camera, and starts over once the scene has gone', () => {
    const turn = new Turn(10);
    for (let i = 0; i < 50; i++) expect(turn.at(DT, true, false)).toBe(0);
    for (let i = 0; i < 20; i++) turn.at(DT, true, true);
    // It goes on once it has begun, though the camera should leave before the end.
    expect(turn.at(DT, true, false)).toBeCloseTo(2.1);
    expect(turn.at(DT, false, false)).toBe(0);
    expect(turn.at(DT, true, false)).toBe(0);
  });

  it('comes round again, or stays as it ended', () => {
    const again = new Turn(5);
    const once = new Turn(5, true);
    for (let i = 0; i < 69; i++) (again.at(DT, true, true), once.at(DT, true, true));
    expect(again.at(DT, true, true)).toBeCloseTo(2);
    expect(once.at(DT, true, true)).toBe(5);
  });
});

describe('the ships that go from sight', () => {
  const cases: [string, number, () => { group: THREE.Object3D; step(arrived: boolean): void }][] = [
    ['the one that takes the last worm off Rakis', LAST_WORM_SEEN, () => {
      const s = new LastWorm();
      let t = 0;
      return Object.assign(s, { step: (arrived: boolean) => s.update((t += DT), DT, air, air, air, air, arrived) });
    }],
    ['the one Duncan Idaho takes from Chapterhouse', ESCAPE_SEEN, () => {
      const s = new NoShipEscape();
      let t = 0;
      return Object.assign(s, { step: (arrived: boolean) => s.update((t += DT), DT, air, air, arrived) });
    }],
  ];
  for (const [name, seen, make] of cases) {
    it(`${name} is never seen to jump, and is gone while the tour still waits`, () => {
      const scene = make();
      const { ship, berth } = scene as unknown as { ship: NoShip; berth: THREE.Group };
      const solid = (ship as unknown as { solid: THREE.Object3D[] }).solid;
      const there = () => solid[0].visible;
      scene.step(true);
      expect(there()).toBe(true);
      const ground = berth.position.y;
      let gone = 0;
      let back = 0;
      let y = ground;
      for (let i = 1; i < 700; i++) {
        const was = there();
        scene.step(true);
        // From one tenth of a second to the next it climbs, and does not jump.
        if (was && there()) expect(Math.abs(berth.position.y - y), `at ${(i * DT).toFixed(1)} s`).toBeLessThan(5);
        if (was && !there()) {
          gone ||= i * DT;
          expect(berth.position.y).toBeGreaterThan(ground + 10);
        }
        if (!was && there()) {
          back ||= i * DT;
          expect(berth.position.y).toBeCloseTo(ground, 0);
        }
        y = berth.position.y;
      }
      expect(gone).toBeGreaterThan(5);
      expect(gone).toBeLessThanOrEqual(seen);
      expect(back).toBeGreaterThan(gone);
    });
  }

  it('the worm is all aboard before the ship leaves the ground', () => {
    const s = new LastWorm();
    const { worm, berth } = s as unknown as { worm: { group: THREE.Group }; berth: THREE.Group };
    let t = 0;
    s.update((t += DT), DT, air, air, air, air, true);
    const ground = berth.position.y;
    for (let i = 0; i < 380; i++) {
      s.update((t += DT), DT, air, air, air, air, true);
      if (worm.group.visible) expect(berth.position.y).toBeCloseTo(ground);
    }
  });
});

describe('Chapterhouse', () => {
  it('has the sand come on into the orchards once there is somebody to see it, and only then', () => {
    const s = new NewDesert();
    let t = 0;
    const run = (seconds: number, arrived: boolean) => {
      for (let i = 0; i < seconds / DT; i++) s.update((t += DT), DT, air, arrived);
      return s.reach;
    };
    const before = run(6, false);
    const some = run(8, true);
    const all = run(20, true);
    expect(some).toBeGreaterThan(before + 5);
    expect(all).toBeGreaterThan(some + 5);
    // Sand does not give ground back.
    expect(run(30, true)).toBe(all);
  });
});

describe('the two orders', () => {
  it('stand apart at first, and one among the other at the last', () => {
    const s = new OneOrder();
    const { matres, sisters } = s as unknown as { matres: Crowd; sisters: Crowd };
    let t = 0;
    s.update((t += DT), DT, true);
    expect(places(matres).every((p) => p.x > 0)).toBe(true);
    expect(places(sisters).every((p) => p.x < 0)).toBe(true);
    for (let i = 0; i < 340; i++) s.update((t += DT), DT, true);
    const [a, b] = [places(matres), places(sisters)];
    expect(Math.abs(a.filter((p) => p.x > 0).length / a.length - 0.5)).toBeLessThan(0.1);
    // Every one of them has one of the others beside her, and nobody stands where another does.
    const near = (p: THREE.Vector3, of: THREE.Vector3[]) => Math.min(...of.filter((q) => q !== p).map((q) => q.distanceTo(p)));
    for (const [one, other] of [[a, b], [b, a]]) for (const p of one) expect(near(p, other)).toBeLessThan(7);
    for (const p of a) expect(near(p, [...a, ...b])).toBeGreaterThan(3);
    expect(ORDERS_SEEN).toBeLessThan(34);
  });
});
