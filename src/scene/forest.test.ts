import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { droughtAt, polylineDistance } from './ecology';
import { deadTree, plan, type ForestSite, type Plant, type Sightline } from './forest';
import { PATH_HALF_X, pathZ } from './path';

/** Where a point of the land as it was lies now, past all that has been let in before the reign. */
const here = (x: number) => x + PATH_HALF_X - 2000;
const v = (x: number, z: number) => new THREE.Vector2(here(x), z);

/** The reign as placement lays it out: his court by the path, the Sareer behind it, the river to the right. */
const river = {
  points: [v(1300, -582), v(1331, -462), v(1358, -342), v(1370, -261), v(1344, -188), v(1272, -148), v(1195, -120), v(1156, -107)],
  halfWidth: 21,
  bank: 34,
  level: -0.7,
};
const road: [THREE.Vector2, THREE.Vector2] = [v(1127, -371), v(1255, 18)];
const court = { x: here(1064), z: 74, r: 48 };
const sareer = { x: here(912), z: -255, r: 210 };
const view: Sightline = { from: v(1384, pathZ(here(1384))), to: v(1231, -130), near: 16, far: 46 };
const site: ForestSite = {
  ground: () => 0,
  levelled: () => -2,
  reign: [here(1090), here(1404)],
  river,
  road,
  sareer,
  clearings: [court],
  sightlines: [view],
};

const plants = plan(site);
const isTree = (p: Plant) => p.kind === 'pine' || p.kind === 'broad' || p.kind === 'slender';
const trees = plants.filter(isTree);
const off = (p: Plant, c: { x: number; z: number }) => Math.hypot(p.x - c.x, p.z - c.z);
/** How far behind the path, away from the camera. */
const behind = (p: Plant) => pathZ(p.x) - p.z;

describe("Leto II's forest", () => {
  it('is the same every time', () => {
    expect(plan(site)).toEqual(plants);
  });

  it('is a wood of several kinds, with open ground in it', () => {
    for (const kind of ['pine', 'broad', 'slender'] as const) {
      expect(trees.filter((p) => p.kind === kind).length / trees.length, kind).toBeGreaterThan(0.1);
    }
    // Of the far country, cut into squares, some is wooded and some is not.
    const squares = new Map<string, number>();
    const [x0, x1, z0, z1] = [here(1018), here(1518), -900, -500];
    for (const p of trees) {
      if (p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) continue;
      const key = `${Math.floor(p.x / 50)} ${Math.floor(p.z / 50)}`;
      squares.set(key, (squares.get(key) ?? 0) + 1);
    }
    const all = ((x1 - x0) / 50) * ((z1 - z0) / 50);
    const wooded = [...squares.values()].filter((n) => n >= 3).length;
    expect(wooded).toBeGreaterThan(all * 0.25);
    expect(squares.size).toBeLessThan(all);
  });

  it('is out of the river, off the road, off his dais and out of the Sareer', () => {
    for (const p of plants) {
      const wet = polylineDistance(p.x, p.z, river.points);
      expect(wet, p.kind).toBeGreaterThan(p.kind === 'reed' ? river.halfWidth - 1 : river.halfWidth + river.bank);
      expect(polylineDistance(p.x, p.z, road), p.kind).toBeGreaterThan(10);
      expect(off(p, sareer), p.kind).toBeGreaterThan(sareer.r);
      if (p.kind !== 'reed') expect(off(p, court), p.kind).toBeGreaterThan(court.r);
    }
  });

  it('leaves the path, the camera and the view of the river clear', () => {
    for (const p of trees) {
      expect(behind(p) > 40 || behind(p) < -145, `${p.x} ${p.z}`).toBe(true);
      // Nothing tall within a few steps of the line from the path to the bridge.
      const { from, to } = view;
      const len = from.distanceTo(to);
      const k = ((p.x - from.x) * (to.x - from.x) + (p.z - from.y) * (to.y - from.y)) / (len * len);
      if (k > 0 && k < 1) expect(polylineDistance(p.x, p.z, [from, to])).toBeGreaterThan(view.near - 1);
    }
  });

  it('stands thick behind his court and over the river', () => {
    expect(trees.filter((p) => off(p, court) < 170).length).toBeGreaterThan(25);
    const over = trees.filter((p) => p.x > here(1181) && p.x < here(1341) && p.z < -190 && p.z > -500);
    expect(over.length).toBeGreaterThan(80);
  });

  it('is set down on the plain the river levels', () => {
    for (const p of plants) expect(p.drop).toBe(2);
  });
});

describe('its end', () => {
  const at = { death: 0.848, famine: 0.856, scattering: 0.86, after: 0.916 };

  it('begins with his death, and leaves nothing by Heretics of Dune', () => {
    expect(droughtAt(0.8, at)).toBe(0);
    expect(droughtAt(at.death, at)).toBe(0);
    expect(droughtAt(at.after, at)).toBeCloseTo(1);
    expect(droughtAt(1, at)).toBeCloseTo(1);
  });

  it('only ever gets drier: half dead by the famine, and nearly all sand by the Scattering', () => {
    let last = 0;
    for (let t = 0.84; t < 0.93; t += 0.0005) {
      const now = droughtAt(t, at);
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(droughtAt(at.famine, at)).toBeGreaterThan(0.4);
    expect(droughtAt(at.famine, at)).toBeLessThan(0.75);
    expect(droughtAt(at.scattering, at)).toBeGreaterThan(0.85);
  });

  it('comes at one stroke where a time scale puts his death and the famine in the same year', () => {
    const together = { ...at, famine: at.death, scattering: at.death };
    expect(droughtAt(at.death, together)).toBe(0);
    expect(droughtAt(at.death + 1e-6, together)).toBeGreaterThan(0.85);
  });

  it('leaves trees that are bare, but still trees', () => {
    for (const kind of ['pine', 'broad'] as const) {
      const g = deadTree(kind, 0);
      g.computeBoundingBox();
      expect(g.boundingBox!.max.y).toBeGreaterThan(12);
      expect(g.attributes.leaf).toBeUndefined();
      expect([...g.attributes.position.array].every(Number.isFinite)).toBe(true);
    }
  });
});
