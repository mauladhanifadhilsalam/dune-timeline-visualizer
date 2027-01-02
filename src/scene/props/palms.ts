import * as THREE from 'three';
import { Kit } from './kit';

/** Date palms, one at each place: arching fronds, folded along the middle, on a leaning trunk. */
export function palms(at: readonly (readonly [number, number, number])[], size = 1): THREE.InstancedMesh {
  const kit = new Kit();
  const trunk = new THREE.CylinderGeometry(0.2, 0.36, 7, 6, 4).translate(0, 3.5, 0);
  const p = trunk.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (p.getY(i) / 7) ** 2 * 0.7);
  kit.add(trunk, '#6a4b32', { shade: [0.5, 1] });
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + (i % 2) * 0.3;
    const frond = new THREE.PlaneGeometry(4.4, 0.95, 5, 2).rotateX(-Math.PI / 2).translate(2.2, 0, 0);
    const f = frond.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < f.count; k++) {
      const t = f.getX(k) / 4.4;
      // Arching up and over, folded along the middle, narrowing to the tip.
      f.setXYZ(k, f.getX(k) * 0.95, 1.5 * t - 3.1 * t * t - Math.abs(f.getZ(k)) * 0.5 - (i % 2) * t * 0.8, f.getZ(k) * (1 - t * 0.75));
    }
    kit.add(frond, i % 2 ? '#5d6b34' : '#6f7a3e', { at: [0.7, 6.95, 0], turn: [0, a, 0] });
  }
  const grove = new THREE.InstancedMesh(kit.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), at.length);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  at.forEach(([x, y, z], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * 2.1);
    const s = (0.85 + ((i * 37) % 10) * 0.035) * size;
    grove.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(s, s, s)));
  });
  return grove;
}
