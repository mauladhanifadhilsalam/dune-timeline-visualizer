import * as THREE from 'three';
import { rng } from '../noise';
import { Kit, batter, box, fin, loft } from './kit';
import { surface } from './surface';

/**
 * A crysknife rising from the dune like the worm's tooth it was made from: milky, curved, tip to
 * the sky, its bound grip half buried. About 60 units tall.
 */
export function buildCrysknife(): THREE.Group {
  const g = new THREE.Group();
  // The blade: a worm's tooth ground to two edges. Swept along a curve that leans to the tip, with
  // a lens for a section, thickest down the middle, and the hollow of the tooth's root left in it.
  const LONG = 40;
  const AROUND = 20;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= LONG; i++) {
    const t = i / LONG;
    const x = 11.5 * t ** 2.1 - 0.4 * t;
    const half = 4.3 * (1 - t ** 1.7) ** 0.8 * (0.94 + 0.12 * Math.sin(Math.min(t * 5, Math.PI)));
    const thick = 1.55 * (1 - t ** 1.5) ** 0.9;
    for (let k = 0; k < AROUND; k++) {
      const a = (k / AROUND) * Math.PI * 2;
      const u = Math.cos(a);
      const s = Math.sin(a);
      // A shallow channel down each flat.
      const groove = 1 - 0.34 * Math.exp(-((u / 0.3) ** 2)) * Math.max(1 - t * 1.4, 0);
      pos.push(x + u * half, t * 65, Math.sign(s) * Math.abs(s) ** 1.35 * thick * groove);
      if (i < LONG) {
        const n = i * AROUND + k;
        const m = i * AROUND + ((k + 1) % AROUND);
        idx.push(n, n + AROUND, m, m, n + AROUND, m + AROUND);
      }
    }
  }
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  blade.setIndex(idx);
  blade.computeVertexNormals();
  const bladeMat = surface({ grain: 'skin', scale: 5, color: '#f3ead9', emissive: '#ffe9c4', emissiveIntensity: 0.14, roughness: 0.22, metalness: 0.02 });
  // The grip: bound in cord from guard to pommel, all of it dark with use.
  const hilt = new Kit();
  hilt.add(loft([{ x: -7, w: 1, up: 0.9, down: 0.9 }, { x: -5.6, w: 2, up: 1.3, down: 1.5 }, { x: 0, w: 3, up: 1.1, down: 1.3 }, { x: 5.6, w: 2, up: 1.3, down: 1.5 }, { x: 7.4, w: 0.9, up: 1.5, down: 0.5, y: 0.5 }], 16), '#6b4a30', { at: [0, -1, 0], smooth: true });
  hilt.add(new THREE.CylinderGeometry(2.1, 1.9, 17, 14), '#3d2a1c', { at: [0, -10, 0] });
  for (let i = 0; i < 15; i++) hilt.add(new THREE.TorusGeometry(2.15, 0.5, 6, 18).rotateX(Math.PI / 2), i % 5 === 2 ? '#c79a4e' : '#8f6a43', { at: [0, -2.9 - i, 0], turn: [0.08, 0, 0.1], smooth: true });
  g.add(new THREE.Mesh(blade, bladeMat), hilt.mesh(surface({ grain: 'hide', scale: 0.5, vertexColors: true, roughness: 0.8 })));
  // Guard just clear of the sand, grip half buried, a slight lean as if driven in. (The outer
  // group's own transform belongs to whoever places it.)
  g.position.y = 3.4;
  g.rotation.z = -0.1;
  g.scale.setScalar(0.85);
  const holder = new THREE.Group();
  holder.add(g);
  return holder;
}

/**
 * Thinking-machine wreckage from the Butlerian Jihad: dead mechanical heads half sunk in the
 * sand, eyes still faintly red, and toppled pylons.
 */
export function buildWreckage(): THREE.Group {
  const g = new THREE.Group();
  const rand = rng(201);
  const hull = surface({ grain: 'hull', scale: 5, dust: 0.75, vertexColors: true, metalness: 0.6, roughness: 0.5 });
  const steel = '#6b6670';
  const dark = '#2f2c33';

  // A head, radius about 1, looking along +Z: a plated skull, a visor, sunken sockets, a jaw.
  const kit = new Kit();
  kit.add(new THREE.SphereGeometry(1, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), steel, { smooth: true, shade: [0.7, 1.1], scale: [0.86, 1, 1] });
  for (const a of [-0.5, 0, 0.5]) kit.add(new THREE.TorusGeometry(1.01, 0.035, 5, 26, Math.PI).rotateY(Math.PI / 2), dark, { turn: [0, 0, a], scale: [0.86, 1, 1], smooth: true });
  kit.add(box(1.36, 0.36, 0.5), dark, { at: [0, 0.12, 0.72] });
  kit.add(fin([[-0.72, 0], [0.72, 0], [0.6, 0.2], [0, 0.3], [-0.6, 0.2]], 0.3, 0.03), steel, { at: [0, 0.26, 0.86], turn: [0.3, 0, 0] });
  kit.add(fin([[-0.1, 0.3], [0.1, 0.3], [0.17, -0.3], [-0.17, -0.3]], 0.3, 0.03), steel, { at: [0, -0.08, 0.92] });
  kit.pair(new THREE.CylinderGeometry(0.34, 0.4, 0.18, 14).rotateX(Math.PI / 2).rotateY(Math.PI / 2), dark, { at: [0, 0, 0] });
  for (const s of [-1, 1]) {
    kit.add(new THREE.CylinderGeometry(0.32, 0.38, 0.2, 16).rotateZ(Math.PI / 2), steel, { at: [s * 0.86, 0.02, 0.05], smooth: true });
    kit.add(new THREE.CylinderGeometry(0.025, 0.045, 0.9, 5), dark, { at: [s * 0.96, 0.45, -0.1], turn: [-0.3, 0, -s * 0.2] });
    kit.add(batter(0.34, 0.8, 0.5, 0.4, 0.95), steel, { at: [s * 0.52, -0.62, 0.32], turn: [0.1, 0, 0] });
  }
  kit.add(fin([[-0.5, 0], [0.5, 0], [0.36, -0.36], [-0.36, -0.36]], 0.4, 0.04), steel, { at: [0, -0.42, 0.72], shade: [0.6, 1.05] });
  for (let i = 0; i < 6; i++) kit.add(box(0.08, 0.2, 0.06), dark, { at: [-0.3 + i * 0.12, -0.38, 0.95] });
  const heads = new THREE.InstancedMesh(kit.build(), hull, 6);
  const eyes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff2a1a').multiplyScalar(1.7) }), 12);
  const o = new THREE.Object3D();
  const e = new THREE.Object3D();
  o.add(e);
  for (let i = 0; i < 6; i++) {
    const r = 14 + rand() * 12;
    o.scale.set(r, r * (0.9 + rand() * 0.2), r);
    o.position.set(-140 + i * 56 + (rand() - 0.5) * 30, r * (0.12 + rand() * 0.3), -(rand() * 80));
    // Lying as they fell, but looking, more or less, at whoever comes.
    o.rotation.set(rand() * -0.4, (rand() - 0.5) * 1.1, (rand() - 0.5) * 0.9);
    for (const s of [0, 1]) {
      e.position.set((s - 0.5) * 0.66, 0.13, 0.98);
      o.updateMatrixWorld(true);
      eyes.setMatrixAt(i * 2 + s, e.matrixWorld);
    }
    heads.setMatrixAt(i, o.matrixWorld);
  }
  g.add(heads, eyes);

  // War machines on their backs, legs in the air, and a mast or two still standing at a slant.
  const wreck = new Kit();
  for (let i = 0; i < 3; i++) {
    const x = -96 + i * 98;
    const z = -34 - rand() * 50;
    const yaw = rand() * 6;
    wreck.add(loft([{ x: -15, w: 5, up: 4, down: 3, square: 4 }, { x: -6, w: 9, up: 6, down: 5, square: 4 }, { x: 8, w: 8, up: 5, down: 5, square: 4 }, { x: 15, w: 4, up: 2, down: 3, square: 3 }], 18), steel, { at: [x, 1.5, z], turn: [0.35, yaw, 0.2], shade: [0.6, 1.1] });
    for (let k = 0; k < 5; k++) {
      const a = yaw + (k / 5) * Math.PI * 2;
      const c = Math.cos(a);
      const s = -Math.sin(a);
      const up = 13 + rand() * 8;
      const lean = 0.35 + rand() * 0.35;
      // A thigh rising out from the body, and a shin bent back down from the knee.
      wreck.add(batter(2.4, 2.4, up, 1.6, 1.6), steel, { at: [x + c * 8, 4, z + s * 8], turn: [s * lean, 0, -c * lean], shade: [0.7, 1.05] });
      const kx = x + c * 8 + c * Math.sin(lean) * up;
      const kz = z + s * 8 + s * Math.sin(lean) * up;
      const ky = 4 + Math.cos(lean) * up;
      wreck.add(new THREE.SphereGeometry(1.7, 10, 8), dark, { at: [kx, ky, kz], smooth: true });
      if (k !== 2) wreck.add(new THREE.ConeGeometry(1.3, 17, 6).rotateX(Math.PI).translate(0, -8.5, 0), steel, { at: [kx, ky, kz], turn: [-s * 0.5, 0, c * 0.5], shade: [0.6, 1.05] });
    }
  }
  for (let i = 0; i < 4; i++) {
    const at: [number, number, number] = [-110 + i * 75, 4, -30 - rand() * 60];
    const turn: [number, number, number] = [(rand() - 0.5) * 0.4, rand() * Math.PI, 0.9 + rand() * 0.5];
    wreck.add(box(3.4, 60, 3.4), dark, { at, turn });
    wreck.add(box(5, 8, 5), steel, { at, turn });
  }
  g.add(wreck.mesh(hull));
  return g;
}
