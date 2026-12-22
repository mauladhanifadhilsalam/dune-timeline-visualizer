import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { polylineDistance } from './ecology';
import { plan, type ForestSite, type Plant, type Sightline } from './forest';
import { pathZ } from './path';

const v = (x: number, z: number) => new THREE.Vector2(x, z);

/** The reign as placement lays it out: his court by the path, the Sareer behind it, the river to the right. */
const river = {
  points: [v(1299, -582), v(1330, -462), v(1357, -342), v(1369, -261), v(1343, -188), v(1271, -148), v(1194, -120), v(1155, -107)],
  halfWidth: 21,
  bank: 34,
  level: -0.7,
};
const road: [THREE.Vector2, THREE.Vector2] = [v(1125, -371), v(1255, 18)];
const court = { x: 1064, z: 73, r: 48 };
const sareer = { x: 865, z: -320, r: 210 };
const view: Sightline = { from: v(1383, pathZ(1383)), to: v(1230, -130), near: 16, far: 46 };
const site: ForestSite = {
  ground: () => 0,
  levelled: () => -2,
  reign: [1089, 1403],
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
    const [x0, x1, z0, z1] = [1000, 1500, -900, -500];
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
    const over = trees.filter((p) => p.x > 1180 && p.x < 1340 && p.z < -190 && p.z > -500);
    expect(over.length).toBeGreaterThan(80);
  });

  it('is set down on the plain the river levels', () => {
    for (const p of plants) expect(p.drop).toBe(2);
  });
});
