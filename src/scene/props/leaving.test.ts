import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { Exodus } from './exodus';
import { IN_LINE, breadLine, type Hungry } from './famine';
import { Particles } from './particles';

describe('the line in the Famine Times', () => {
  const at = (time: number) => {
    const out: Hungry[] = [];
    breadLine(time, (h) => (out[h.who] = { ...h }));
    return out;
  };

  it('has everyone in it once', () => {
    for (const t of [0, 3.1, 77.7, 1234.5]) expect(Object.keys(at(t))).toHaveLength(IN_LINE);
  });

  it('moves up without a jump, and through being turned away', () => {
    let last = at(0);
    for (let t = 0.05; t < 30; t += 0.05) {
      const now = at(t);
      now.forEach((h, i) => {
        // Whoever has gone from sight may come back anywhere: at the end of the line.
        if (h.k < 1 || last[i].k < 1) return;
        expect(Math.hypot(h.x - last[i].x, h.z - last[i].z), `${i} at ${t.toFixed(2)}`).toBeLessThan(0.6);
      });
      last = now;
    }
  });
});

describe('the Scattering', () => {
  const exodus = new Exodus();
  const none = () => new Particles({ capacity: 8, color: '#fff' });
  const [dust, exhaust] = [none(), none()];
  type Inside = {
    berths: { group: THREE.Group; slot: THREE.Vector3 }[];
    crowd: { parts: THREE.InstancedMesh[] };
    hidden: { group: THREE.Group; solid: THREE.Mesh[] };
  };
  const { berths, crowd, hidden } = exodus as unknown as Inside;
  const m = new THREE.Matrix4();
  const people = () =>
    Array.from({ length: crowd.parts[0].count }, (_, i) => {
      crowd.parts[0].getMatrixAt(i, m);
      return { x: m.elements[12], y: m.elements[13], z: m.elements[14], k: Math.hypot(m.elements[0], m.elements[1], m.elements[2]) };
    }).filter((p) => p.k > 0.5);

  it('lets nobody under a ship that is coming down or going up', () => {
    let most = 0;
    for (let t = 0; t < 60; t += 0.25) {
      exodus.update(t, 0.25, dust, exhaust);
      const about = people();
      most = Math.max(most, about.length);
      for (const b of berths) {
        if (b.group.position.y < b.slot.y + 1) continue;
        for (const p of about) expect(Math.hypot(p.x - b.slot.x, p.z - b.slot.z), `at ${t}`).toBeGreaterThan(14);
      }
    }
    expect(most).toBeGreaterThan(40);
  });

  it('has its no-ship go from sight only in the air, and come back only on the ground', () => {
    let gone = 0;
    let last = hidden.solid[0].visible;
    for (let t = 0; t < 110; t += 0.1) {
      exodus.update(t, 0.1, dust, exhaust);
      const seen = hidden.solid[0].visible;
      if (last && !seen) {
        gone++;
        expect(hidden.group.position.y).toBeGreaterThan(20);
      }
      if (!last && seen) expect(hidden.group.position.y).toBe(0);
      last = seen;
    }
    expect(gone).toBeGreaterThan(0);
  });
});
