import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { SUN_DIR, air, turnSun } from './air';
import { defaultEye, viewHeading } from './framing';

const UP = new THREE.Vector3(0, 1, 0);
const degrees = (r: number) => (r * 180) / Math.PI;

describe('the sun', () => {
  // Whichever way the path runs, with the camera on the side of it the app keeps to.
  const runs = Array.from({ length: 12 }, (_, i) => (i / 12) * Math.PI * 2).map((a) => {
    const tangent = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const toCamera = new THREE.Vector3().crossVectors(UP, tangent).negate();
    return { tangent, toCamera, heading: viewHeading(toCamera, tangent) };
  });

  it('is placed by the way an event is really looked at', () => {
    for (const { tangent, toCamera, heading } of runs) {
      const target = new THREE.Vector3(40, 3, -70);
      const look = target.clone().sub(defaultEye(target, toCamera, tangent, 90)).setY(0).normalize();
      expect(look.x).toBeCloseTo(Math.sin(heading));
      expect(look.z).toBeCloseTo(Math.cos(heading));
    }
  });

  it('stands low on the left, behind the viewer, so no event is seen against its glare', () => {
    for (const { heading } of runs) {
      turnSun(heading);
      const look = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      const left = new THREE.Vector3().crossVectors(UP, look);
      expect(degrees(look.angleTo(SUN_DIR))).toBeGreaterThan(90);
      expect(degrees(look.angleTo(SUN_DIR))).toBeLessThan(135);
      expect(SUN_DIR.dot(left)).toBeGreaterThan(0.7);
      expect(degrees(Math.asin(SUN_DIR.y))).toBeGreaterThan(8);
      expect(degrees(Math.asin(SUN_DIR.y))).toBeLessThan(20);
      expect(SUN_DIR.length()).toBeCloseTo(1);
      expect(air.uSunDir.value.equals(SUN_DIR)).toBe(true);
    }
  });
});
