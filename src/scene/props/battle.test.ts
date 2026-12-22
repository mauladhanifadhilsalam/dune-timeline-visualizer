import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { duneHeight, foremostPads, levelled } from '../desert';
import { MAX_PADS } from '../ecology';
import { CAMP_PAD, CAMP_RANKS, CAMP_RING, FRIGATE_DOWN, campDoorstep, campGroundClear, campTrail, fallAt } from './camp';
import { SET_PIECES } from './catalog';
import { Crowd, Trail } from './crowd';
import { RAID_FOOTPRINT, RAID_PAD } from './raid';

const v = (x: number, z: number) => new THREE.Vector2(x, z);
const at = { x: 0, z: 0, yaw: 0 };

describe('a frigate that is hit', () => {
  it('stands until then, and is right over and in the sand at the end', () => {
    expect(fallAt(-1)).toEqual({ over: 0, sunk: 0 });
    const { over, sunk } = fallAt(60);
    expect(over).toBeCloseTo(1, 2);
    expect(sunk).toBeCloseTo(1, 5);
  });

  it('goes over without a jump, and only sinks once it is down', () => {
    let last = fallAt(0);
    for (let t = 0; t < 14; t += 1 / 60) {
      const now = fallAt(t);
      expect(Math.abs(now.over - last.over)).toBeLessThan(0.05);
      expect(now.sunk).toBeGreaterThanOrEqual(last.sunk);
      if (t < FRIGATE_DOWN) expect(now.sunk).toBe(0);
      last = now;
    }
  });
});

describe('a trail', () => {
  const bent = new Trail([v(0, 0), v(10, 0), v(10, 5)]);

  it('is as long as its legs, and is walked at an even pace', () => {
    expect(bent.length).toBe(15);
    bent.at(4, at);
    expect([at.x, at.z]).toEqual([4, 0]);
    bent.at(12, at);
    expect([at.x, at.z]).toEqual([10, 2]);
  });

  it('stops at its ends, facing the way it was going', () => {
    bent.at(-3, at);
    expect([at.x, at.z]).toEqual([0, 0]);
    expect(at.yaw).toBeCloseTo(Math.PI / 2);
    bent.at(Infinity, at);
    expect([at.x, at.z]).toEqual([10, 5]);
    expect(at.yaw).toBeCloseTo(0);
  });
});

describe('a crowd', () => {
  const bounds = (c: Crowd) => (c.group.children as THREE.InstancedMesh[]).map((m) => m.boundingSphere!);

  it('is drawn wherever its people have got to, and only there', () => {
    const crowd = new Crowd(3, { cloak: '#000000', blade: { long: 0.5, color: '#ffffff' } });
    const stand = (x: number) => {
      crowd.put(0, x, 0, 0, 0, 3);
      crowd.put(1, x + 20, 2, 10, 0, 3);
      crowd.hide(2);
      crowd.commit();
    };
    for (const x of [0, 400]) {
      stand(x);
      for (const b of bounds(crowd)) {
        // Heads and all, but not whoever is hidden under the sand.
        expect(b.containsPoint(new THREE.Vector3(x, 3, 0))).toBe(true);
        expect(b.containsPoint(new THREE.Vector3(x + 20, 5, 10))).toBe(true);
        expect(b.radius).toBeLessThan(20);
      }
    }
    for (const m of crowd.group.children) expect(m.frustumCulled).toBe(true);
  });

  it('takes up no room once everyone has gone', () => {
    const crowd = new Crowd(2, { cloak: '#000000' });
    crowd.commit();
    for (const m of crowd.group.children) expect(m.visible).toBe(false);
    crowd.put(0, 5, 0, 5, 0, 3);
    crowd.commit();
    for (const m of crowd.group.children) expect(m.visible).toBe(true);
  });
});

describe("the Emperor's camp", () => {
  it('keeps its ranks and its ring of frigates on the levelled ground', () => {
    // Fully level out to 0.72 of the pad.
    for (const { at: place } of CAMP_RANKS) expect(place.length()).toBeLessThan(CAMP_PAD * 0.72);
    expect(Math.max(CAMP_RING.x, CAMP_RING.z)).toBeLessThan(CAMP_PAD * 0.72);
  });

  it('sends no one through the hutment', () => {
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const from = v(Math.cos(a) * 60, Math.sin(a) * 60);
      const to = campDoorstep(v(-from.x, -from.y));
      const trail = campTrail(from, to, (p) => p);
      for (let d = 0; d <= trail.length; d += 1) {
        trail.at(d, at);
        // Just inside the wall of the doorstep's own ring is still outside the hutment.
        const door = campDoorstep(v(at.x, at.z));
        expect(Math.hypot(at.x, at.z)).toBeGreaterThan(door.length() * 0.85);
      }
    }
    expect(campGroundClear(0, 0)).toBe(false);
  });
});

describe('levelled ground', () => {
  it('is flat over the middle of a pad and the open desert outside it', () => {
    const sand = duneHeight(500, 500);
    expect(levelled(sand, 0, 100, 3)).toBeCloseTo(3);
    expect(levelled(sand, 70, 100, 3)).toBeCloseTo(3);
    expect(levelled(sand, 100, 100, 3)).toBeCloseTo(sand);
  });

  it('carries the whole of the raid', () => {
    for (const { x, z, r } of RAID_FOOTPRINT) expect(Math.hypot(x, z) + r * 0.5).toBeLessThan(RAID_PAD * 0.85);
  });

  it('goes to the scenes most fully there when too many want it', () => {
    const wanted = [1, 0.002, 1, 0.9, 0.3].map((shown, i) => ({ shown, i }));
    expect(foremostPads(wanted).map((p) => p.i)).toEqual([0, 2, 3, 4]);
    expect(foremostPads(wanted.slice(0, MAX_PADS))).toHaveLength(MAX_PADS);
  });
});

describe('scenes with a story', () => {
  it('give the raid, the battle and the stone burner time to be seen', () => {
    for (const kind of ['sietch-raid', 'shield-breach', 'stone-burner']) {
      const piece = SET_PIECES.find((p) => p.kind === kind);
      expect(piece, kind).toBeDefined();
      expect(piece!.moment, kind).toBeDefined();
      expect(piece!.hold, kind).toMatch(/^until /);
    }
  });
});
