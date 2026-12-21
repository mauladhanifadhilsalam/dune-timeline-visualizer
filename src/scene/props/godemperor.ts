import * as THREE from 'three';
import { createBannerPole } from './banner';
import { SKIN, figureGeometry } from './figure';
import { Kit, batter, box, glow } from './kit';
import { RoyalCart } from './leto';
import { surface } from './surface';

/** How much larger than the rest of his world this scene is drawn, he and all round him together. */
const SCALE = 1.7;
/** How far he is turned from facing the viewer, toward the middle of the view. */
const TURN = 0.62;

/**
 * The God Emperor on his Royal Cart, before his people: raised on a stepped platform of the Sareer's
 * stone between two files of Fish Speakers, the women soldiers of his guard, with glowglobes at his
 * side and petitioners on the ground before him. Drawn large and close, for his face is the point
 * of him. Local frame as other pieces; stands on a flattened pad.
 */
export class GodEmperor {
  readonly group = new THREE.Group();
  private readonly cart = new RoyalCart();
  private readonly globes: THREE.Mesh[] = [];

  constructor() {
    const stage = new THREE.Group();
    stage.scale.setScalar(SCALE);
    this.group.add(stage);

    // The platform: three broad steps, and a low wall of pylons behind.
    const kit = new Kit();
    const pale = '#b79a74';
    for (const [r, y, h] of [[21, -6, 7], [17.5, 0.9, 1.1], [14.5, 1.9, 1.1]]) kit.add(new THREE.CylinderGeometry(r - 0.4, r, h, 10).translate(0, h / 2, 0), pale, { at: [0, y, 0], turn: [0, 0.31, 0], shade: [0.6, 1.04] });
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * (1.18 + i * 0.16);
      const x = Math.cos(a) * 18.4;
      const z = Math.sin(a) * 18.4;
      kit.add(batter(4.4, 2.6, 13 + (i % 2) * 3 + 5, 3, 1.7), pale, { at: [x, -5, z], turn: [0, Math.PI / 2 - a, 0], shade: [0.55, 1.05] });
      kit.add(box(3.6, 0.8, 2.3), '#8d6f4d', { at: [x, 13.4 + (i % 2) * 3, z], turn: [0, Math.PI / 2 - a, 0] });
    }
    stage.add(kit.mesh(surface({ grain: 'masonry', scale: 0.8, dust: 0.4, vertexColors: true, roughness: 0.92 })));

    this.cart.group.position.set(0, 2.2, 0.5);
    this.cart.group.rotation.y = TURN;
    stage.add(this.cart.group);

    // Glowglobes on their suspensors, lighting him.
    const globe = new THREE.SphereGeometry(0.62, 14, 10);
    const light = glow('#ffd9a0', 2);
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Mesh(globe, light);
      this.globes.push(g);
      stage.add(g);
    }

    // His colours, either side.
    for (const s of [-1, 1]) {
      const pole = createBannerPole(24, 9, 5);
      pole.position.set(s * 19.5, 0, -6);
      pole.rotation.y = 0.2;
      stage.add(pole);
    }

    // Fish Speakers in two files, in grey, with lances grounded; petitioners before them, kneeling.
    const guards: [number, number, number][] = [];
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) guards.push([s * (12.8 + i * 2.3), 0, -1 + i * 4]);
    stage.add(...people(guards.map(([x, , z], i) => ({ x, y: i % 5 === 0 ? 2.9 : 0, z, yaw: -Math.sign(x) * 0.95, k: 5.5 })), '#4a4558'));
    const lance = new THREE.CylinderGeometry(0.07, 0.09, 8.4, 5).translate(0.95, 4.2, 0.3);
    const lances = new THREE.InstancedMesh(lance, new THREE.MeshStandardMaterial({ color: '#8d8578', metalness: 0.7, roughness: 0.35 }), guards.length);
    const m = new THREE.Matrix4();
    guards.forEach(([x, , z], i) => lances.setMatrixAt(i, m.makeRotationY(-Math.sign(x) * 0.95).setPosition(x, i % 5 === 0 ? 2.9 : 0, z)));
    stage.add(lances);
    stage.add(...people([[2, 21], [5.4, 23], [-2, 24.4], [8.4, 20.4]].map(([x, z], i) => ({ x, y: -1.5, z, yaw: Math.PI + 0.2 - i * 0.12, k: 5 })), '#6d5236', 0.42));
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.cart.update(time);
    this.globes.forEach((g, i) => {
      const a = TURN + (i % 2 ? 1 : -1) * (i < 2 ? 0.75 : 1.7);
      const r = i < 2 ? 13.5 : 9.5;
      g.position.set(Math.sin(a) * r, 11.5 + (i < 2 ? 0 : 1.6) + Math.sin(time * 0.7 + i * 1.9) * 0.35, 0.5 + Math.cos(a) * r);
    });
  }
}

/** People standing (or, `bent` forward, on their knees), one draw call a part. */
function people(at: { x: number; y: number; z: number; yaw: number; k: number }[], cloak: string, bent = 0): THREE.InstancedMesh[] {
  const geo = figureGeometry();
  const cloth = new THREE.MeshStandardMaterial({ color: cloak, roughness: 0.9 });
  const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.8 });
  const o = new THREE.Object3D();
  return ([[geo.robe, cloth], [geo.head, skin], [geo.hood, cloth]] as const).map(([g, mat]) => {
    const mesh = new THREE.InstancedMesh(g, mat, at.length);
    at.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z);
      o.rotation.set(bent, p.yaw, 0, 'YXZ');
      o.scale.setScalar(p.k);
      o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
    });
    return mesh;
  });
}
