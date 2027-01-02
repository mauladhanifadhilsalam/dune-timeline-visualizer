import * as THREE from 'three';
import { duneHeight } from '../desert';
import { createBanner } from './banner';
import { Kit, batter, box, dome, glow } from './kit';
import { surface } from './surface';

/**
 * The Keep in Arrakeen, from which Alia rules as regent: a stepped plinth, a tall tapering main
 * tower with four buttress towers, lit window slits, a domed crown with a beacon, and long green
 * and black banners hanging down the face that looks toward the path (local +Z).
 */
export function buildKeep(): THREE.Group {
  // Modelled at full size, shown at KEEP_SCALE: still three times anything in Arrakeen,
  // but it fits the frame from its own event. (The outer group's transform belongs to placement.)
  const outer = new THREE.Group();
  const g = new THREE.Group();
  g.scale.setScalar(KEEP_SCALE);
  outer.add(g);
  const stone = '#b08c67';
  const darker = '#8c6e52';
  const pale = '#c9a77e';
  const kit = new Kit();

  // Plinth: three steps, sunk a little so dune noise never shows a gap under it, with a stair up
  // the front between two walls.
  for (const [w, y, h] of [
    [150, -6, 14],
    [118, 8, 10],
    [92, 18, 12],
  ]) {
    kit.add(batter(w, w, h, w * 0.965, w * 0.965), darker, { at: [0, y, 0], shade: [0.55, 1.02] });
    kit.add(box(w * 0.975, 1.4, w * 0.975), stone, { at: [0, y + h, 0] });
  }
  for (let i = 0; i < 15; i++) kit.add(box(26, 2.2, 5), stone, { at: [0, 29 - i * 2.1, 47 + i * 2.6], shade: [0.6, 1.05] });
  for (const s of [-1, 1]) kit.add(batter(5, 40, 26, 4, 10), darker, { at: [s * 16, 2, 60], shade: [0.6, 1.05] });

  const BASE = 30;
  const TOWER_H = 190;
  const W0 = 64;
  const W1 = 44;
  // The tower, in five stages, each with a cornice and piers up its corners and faces.
  const wide = (y: number) => W0 - ((W0 - W1) * (y - BASE)) / TOWER_H;
  const STAGES = 5;
  for (let i = 0; i < STAGES; i++) {
    const y = BASE + (TOWER_H * i) / STAGES;
    const h = TOWER_H / STAGES;
    kit.add(batter(wide(y), wide(y), h, wide(y + h), wide(y + h)), stone, { at: [0, y, 0], shade: [i ? 0.86 : 0.6, 1.06] });
    kit.add(box(wide(y + h) + 3.4, 2.6, wide(y + h) + 3.4), darker, { at: [0, y + h - 1.6, 0], shade: [0.6, 1.2] });
    kit.add(box(wide(y + h) + 1.6, 1.2, wide(y + h) + 1.6), pale, { at: [0, y + h + 0.3, 0] });
    for (const t of [-1, -0.46, 0.46, 1]) {
      const at = (yy: number) => (wide(yy) / 2) * t;
      for (let face = 0; face < 4; face++) {
        const a = (face * Math.PI) / 2;
        const x = at(y + h / 2);
        const z = wide(y + h / 2) / 2;
        kit.add(batter(3.2, 2.8, h - 3, 2.6, 2.2), darker, { at: [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)], turn: [0, a, 0], shade: [0.75, 1.12] });
      }
    }
  }
  // Four buttress towers, joined to it by flying arches.
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const x = sx * 38;
    const z = sz * 38;
    kit.add(batter(20, 20, 150, 13, 13), darker, { at: [x, BASE, z], shade: [0.6, 1.08] });
    for (const y of [52, 100, 146]) kit.add(box(21.4 - y * 0.047, 1.8, 21.4 - y * 0.047), stone, { at: [x, BASE + y, z] });
    kit.add(new THREE.CylinderGeometry(6.6, 7.6, 9, 8), stone, { at: [x, BASE + 154, z], shade: [0.7, 1.05] });
    kit.add(dome(6.6, 18, 8), pale, { at: [x, BASE + 158.5, z], smooth: true, shade: [0.7, 1.15], scale: [1, 1.25, 1] });
    kit.add(new THREE.ConeGeometry(0.9, 11, 6), darker, { at: [x, BASE + 171, z] });
    for (const y of [70, 118]) kit.add(box(20, 4, 4.4), stone, { at: [sx * 28, BASE + y, sz * 28], turn: [0, sx * sz > 0 ? -Math.PI / 4 : Math.PI / 4, 0], shade: [0.6, 1.1] });
  }
  // The crown: a gallery of arches under a ribbed dome.
  const crownY = BASE + TOWER_H;
  kit.add(box(40, 3, 40), darker, { at: [0, crownY + 1.5, 0], shade: [0.6, 1.1] });
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    kit.add(new THREE.CylinderGeometry(1, 1.2, 11, 8), pale, { at: [Math.cos(a) * 16.4, crownY + 8, Math.sin(a) * 16.4], smooth: true });
  }
  kit.add(new THREE.CylinderGeometry(12, 12, 11, 20), '#4a3828', { at: [0, crownY + 8, 0] });
  kit.add(new THREE.CylinderGeometry(18.6, 18.6, 2.4, 28), darker, { at: [0, crownY + 14.4, 0], shade: [0.6, 1.15] });
  kit.add(dome(17, 32, 12), pale, { at: [0, crownY + 15.4, 0], smooth: true, shade: [0.7, 1.15] });
  for (let i = 0; i < 12; i++) kit.add(new THREE.TorusGeometry(17.1, 0.5, 5, 14, Math.PI / 2), darker, { at: [0, crownY + 15.4, 0], turn: [0, (i / 12) * Math.PI * 2, 0], smooth: true });
  kit.add(new THREE.ConeGeometry(2.4, 30, 10), darker, { at: [0, crownY + 46, 0], smooth: true });
  // The great door.
  kit.add(box(15, 25, 3), darker, { at: [0, BASE + 12.5, W0 / 2 + 1], shade: [0.6, 1.1] });
  g.add(kit.mesh(surface({ grain: 'masonry', scale: 2.2, dust: 0.3, vertexColors: true, roughness: 0.9 })));
  const door = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 18), glow('#ffb35e', 1.1));
  door.position.set(0, BASE + 9.4, W0 / 2 + 2.7);
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 12.2, 8, 20, 1, true), glow('#ffb35e', 0.8));
  gallery.position.y = crownY + 8;
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.2, 10, 8), glow('#ffdca8', 2.6));
  beacon.position.y = crownY + 62;
  g.add(door, gallery, beacon);

  // Window slits on the three faces the viewer can see, rows up the tower.
  const slit = new THREE.BoxGeometry(1.1, 4.4, 1.1);
  const windows = new THREE.InstancedMesh(slit, glow('#ffc978', 2.1), 220);
  const m4 = new THREE.Matrix4();
  let n = 0;
  const halfAt = (y: number) => (W0 / 2) * (1 - ((y - BASE) / TOWER_H) * (1 - W1 / W0));
  for (let y = BASE + 14; y < crownY - 8 && n < 214; y += 11) {
    const h = halfAt(y) + 0.4;
    for (const t of [-0.72, -0.24, 0.24, 0.72]) {
      if (((y * 7 + t * 13) | 0) % 5 === 0) continue; // a few dark rooms
      // Front face (+Z) leaves the middle clear for the banners.
      m4.makeTranslation(t * h, y, h);
      windows.setMatrixAt(n++, m4);
      m4.makeTranslation(h, y, t * h);
      windows.setMatrixAt(n++, m4);
      m4.makeTranslation(-h, y, t * h);
      windows.setMatrixAt(n++, m4);
    }
  }
  windows.count = n;
  g.add(windows);

  // Three long banners hung down the front face.
  for (const x of [-15, 0, 15]) {
    const top = crownY - 6;
    const b = createBanner('hanging', 9, 70, x * 0.2);
    b.position.set(x * (halfAt(top) / 22), top, halfAt(top - 60) + 3.4);
    g.add(b);
  }
  return outer;
}

/** Display scale of the Keep model (its full-size crown beacon sits at about 281 units). */
export const KEEP_SCALE = 0.48;

/**
 * Leto II's Citadel in the Sareer: the one stretch of open desert he kept on a green Arrakis, walled
 * in, with his windowless fortress at its heart. The wall follows the dunes, so it is fitted to
 * the ground once the piece has been placed (`fit`).
 */
export class SareerCitadel {
  readonly group = new THREE.Group();
  /** Radius of the walled Sareer; the terrain is kept as desert inside it. */
  static readonly RADIUS = 185;
  private readonly wall: THREE.InstancedMesh;
  private readonly towers: THREE.InstancedMesh;
  private readonly wallAngles: number[] = [];
  private readonly towerAngles: number[] = [];

  constructor() {
    const R = SareerCitadel.RADIUS;
    const rock = surface({ grain: 'masonry', scale: 1.6, dust: 0.45, vertexColors: true, roughness: 0.94 });

    // The high wall around the Sareer: segments and towers, placed by fit(). About 16 units above
    // the sand, footings sunk 10 below it; a walk along the top behind merlons, and buttresses.
    const SEG = 96;
    const segLen = ((2 * Math.PI * R) / SEG) * 1.08;
    const pale = '#a5835f';
    const seg = new Kit();
    seg.add(batter(segLen, 7.4, 26, segLen, 4.4), pale, { at: [0, -10, 0], shade: [0.4, 1.02] });
    seg.add(box(segLen, 0.9, 5.8), '#86684a', { at: [0, 15.2, 0] });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) seg.add(box(2.2, 1.7, 0.9), pale, { at: [(i - 1) * segLen * 0.33, 16.5, s * 2.3] });
    seg.add(batter(2.8, 11, 24, 2.2, 5.4), '#94734f', { at: [0, -10, 0], shade: [0.45, 1.05] });
    this.wall = new THREE.InstancedMesh(seg.build(), rock, SEG);
    for (let i = 0; i < SEG; i++) this.wallAngles.push((i / SEG) * Math.PI * 2);
    const tower = new Kit();
    tower.add(batter(14, 14, 36, 9.4, 9.4), pale, { at: [0, -10, 0], shade: [0.4, 1.04] });
    tower.add(box(11.4, 2, 11.4), '#86684a', { at: [0, 26.6, 0], shade: [0.7, 1.1] });
    tower.add(batter(7, 7, 5, 1, 1), pale, { at: [0, 27.6, 0], shade: [0.8, 1.1] });
    this.towers = new THREE.InstancedMesh(tower.build(), rock, 12);
    for (let i = 0; i < 12; i++) this.towerAngles.push((i / 12) * Math.PI * 2 + Math.PI / 12);
    this.wall.frustumCulled = false;
    this.towers.frustumCulled = false;
    this.group.add(this.wall, this.towers);

    // The Citadel: a stepped mass, a tall windowless tower with a pyramid cap, four pylons.
    const citadel = new THREE.Group();
    const kit = new Kit();
    const dark = '#6b5442';
    const black = '#4c3c30';
    for (const [b, t, y, h] of [
      [112, 92, -8, 30],
      [84, 66, 22, 26],
      [60, 50, 48, 24],
    ]) {
      kit.add(batter(b, b, h, t, t), dark, { at: [0, y, 0], shade: [0.55, 1.04] });
      kit.add(box(t + 2.4, 2, t + 2.4), black, { at: [0, y + h - 0.6, 0], shade: [0.7, 1.2] });
      // Deep piers round each tier, to break its face into light and shadow.
      const n = Math.round(t / 13);
      for (let face = 0; face < 4; face++) {
        const a = (face * Math.PI) / 2;
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5) / n - 0.5) * t * 0.98;
          const z = (b + t) / 4;
          kit.add(batter(4, 5.4, h - 3, 3, 3), black, { at: [x * Math.cos(a) + z * Math.sin(a), y, -x * Math.sin(a) + z * Math.cos(a)], turn: [0, a, 0], shade: [0.6, 1.1] });
        }
      }
    }
    const towerBase = 72;
    const towerH = 210;
    const at = (y: number) => 30 - (8 * (y - towerBase)) / towerH;
    kit.add(batter(30, 30, towerH, 22, 22), pale, { at: [0, towerBase, 0], shade: [0.7, 1.06] });
    for (let i = 1; i <= 6; i++) kit.add(box(at(towerBase + i * 32) + 1.6, 1.6, at(towerBase + i * 32) + 1.6), dark, { at: [0, towerBase + i * 32, 0] });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      kit.add(batter(6.4, 6.4, towerH + 8, 3.4, 3.4), dark, { at: [sx * 13.6, towerBase, sz * 13.6], shade: [0.7, 1.1], turn: [sz * -0.019, 0, sx * 0.019] });
      kit.add(batter(11, 11, 84, 5.4, 5.4), pale, { at: [sx * 48, -6, sz * 48], shade: [0.5, 1.05] });
      kit.add(batter(5.4, 5.4, 7, 0.6, 0.6), black, { at: [sx * 48, 78, sz * 48] });
      for (const y of [28, 54]) kit.add(box(10.6 - y * 0.065, 1.4, 10.6 - y * 0.065), dark, { at: [sx * 48, y - 6, sz * 48] });
    }
    kit.add(box(26, 5, 26), dark, { at: [0, towerBase + towerH + 1, 0], shade: [0.6, 1.1] });
    kit.add(batter(24, 24, 36, 0.4, 0.4), black, { at: [0, towerBase + towerH + 3.5, 0], shade: [0.8, 1.2] });
    citadel.add(kit.mesh(surface({ grain: 'masonry', scale: 3, dust: 0.4, vertexColors: true, roughness: 0.92 })));
    // A handful of high apertures, the only light the fortress shows.
    const lights = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 6, 2), glow('#ffb35c', 2.3), 8);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const y of [258, 270]) {
      // Half-width of the tapering tower at this height, plus a hair so the light sits proud.
      const h = (30 - ((y - towerBase) / towerH) * 8) / 2 + 0.4;
      for (const [x, z] of [
        [0, h],
        [h, 0],
        [-h, 0],
        [0, -h],
      ]) {
        lights.setMatrixAt(n++, m.makeTranslation(x, y, z));
      }
    }
    citadel.add(lights);
    // Shown at 70%: still far the tallest thing on Leto's Arrakis, but it fits the frame.
    citadel.scale.setScalar(0.7);
    this.group.add(citadel);
  }

  /** Set every wall segment and tower on the dunes beneath it, given where the piece now stands. */
  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    const R = SareerCitadel.RADIUS;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const local = new THREE.Vector3();
    const world = new THREE.Vector3();
    const place = (mesh: THREE.InstancedMesh, angles: number[], r: number) => {
      angles.forEach((a, i) => {
        local.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        world.copy(local).applyQuaternion(quat).add(center);
        local.y = duneHeight(world.x, world.z) - center.y;
        q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a + Math.PI / 2);
        mesh.setMatrixAt(i, m.compose(local, q, new THREE.Vector3(1, 1, 1)));
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(this.wall, this.wallAngles, R);
    place(this.towers, this.towerAngles, R);
  }
}
