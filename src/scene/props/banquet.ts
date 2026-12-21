import * as THREE from 'three';
import { haloTexture } from '../halo';
import { createBanner } from './banner';
import { buildFigure } from './figure';
import { Kit, batter, box, dome, fin, glow } from './kit';
import { surface } from './surface';

const FLOOR = 2;
/** Height of the table top above the floor of the hall. */
const TABLE = 5;
/** The hall's width along the path and its depth, and the table's length. */
const W = 76;
const D = 46;
const TABLE_LEN = 52;
const GUEST_ROBES = ['#9a5a3e', '#4a708a', '#a98f52', '#7a5478', '#8a4a34', '#b8a272'];

/**
 * The formal dinner at the Residency in Arrakeen, early in Dune: the great hall drawn as a cut-away,
 * roof off and the near side open, a long table under floating glowglobes, the guests along both
 * sides, the Duke standing at its head and Jessica at its foot, potted date palms in the corners
 * (each drinking water enough for a man, in a city that buys it by the litre). Local frame as other
 * pieces: X along the path, -Z away from it.
 */
export class Banquet {
  readonly group = new THREE.Group();
  private readonly globes: THREE.Sprite[] = [];
  private readonly guests: { figure: THREE.Group; yaw: number; phase: number }[] = [];
  private readonly duke: THREE.Group;

  constructor() {
    const pale = '#cdb692';
    const dark = '#8f785b';
    const back = -D / 2;
    const kit = new Kit();
    // The hall's floor on a dais of two steps, laid in squares; its back wall with tall arched
    // windows on the night, columns and a beam before it, and stubs of the side walls, cut away so
    // the room can be seen into.
    kit.add(batter(W + 5, D + 5, FLOOR * 0.5, W + 4.4, D + 4.4), dark, { shade: [0.6, 1] });
    kit.add(box(W, FLOOR, D), pale, { at: [0, FLOOR / 2, 0], shade: [0.7, 1] });
    for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) if ((i + k) % 2) kit.add(box(W / 12, 0.1, D / 7), dark, { at: [-W / 2 + (i + 0.5) * (W / 12), FLOOR + 0.03, back + (k + 0.5) * (D / 7)] });
    const bays = [-26, -13, 0, 13, 26];
    kit.add(box(W, 6, 2), pale, { at: [0, FLOOR + 3, back + 1] });
    kit.add(box(W, 8.4, 2), pale, { at: [0, FLOOR + 26.4, back + 1] });
    for (const x of [-34.5, -19.5, -6.5, 6.5, 19.5, 34.5]) kit.add(box(Math.abs(x) > 30 ? 9 : 6, 17, 2), pale, { at: [x, FLOOR + 14, back + 1] });
    for (const x of bays) {
      // An arched head to each window, a sill, and a lattice across it.
      kit.add(new THREE.TorusGeometry(3.7, 0.55, 5, 14, Math.PI), dark, { at: [x, FLOOR + 18.6, back + 2.1] });
      for (const s of [-1, 1]) kit.add(fin([[0, 0], [3.6, 0], [3.6, 3.6], [2.5, 1.2], [1.2, 0.3]], 1.6), pale, { at: [x + s * 3.6, FLOOR + 22.3, back + 1], scale: [-s, -1, 1] });
      kit.add(box(8.4, 0.9, 1.6), dark, { at: [x, FLOOR + 6.2, back + 2.2] });
      for (const s of [-1, 1]) kit.add(box(0.3, 15.6, 0.3), dark, { at: [x + s * 1.2, FLOOR + 14, back + 1.6] });
      for (const y of [10, 14, 18]) kit.add(box(7, 0.3, 0.3), dark, { at: [x, FLOOR + y, back + 1.6] });
    }
    for (const x of [-34, -19.5, -6.5, 6.5, 19.5, 34]) {
      kit.add(new THREE.CylinderGeometry(1.2, 1.5, 22, 12), pale, { at: [x, FLOOR + 13, back + 5.5], shade: [0.8, 1.05] });
      kit.add(batter(4, 4, 2, 3.2, 3.2), dark, { at: [x, FLOOR, back + 5.5] });
      kit.add(new THREE.CylinderGeometry(2.3, 1.2, 2.4, 12), pale, { at: [x, FLOOR + 25.2, back + 5.5] });
    }
    kit.add(box(W, 2.4, 6), pale, { at: [0, FLOOR + 27.6, back + 5] });
    kit.add(box(W + 2, 1, 7.4), dark, { at: [0, FLOOR + 29.3, back + 5] });
    for (let i = 0; i < 26; i++) kit.add(box(1.4, 1.1, 0.5), dark, { at: [-W / 2 + 1.6 + i * 2.91, FLOOR + 27.4, back + 8.1] });
    for (const s of [-1, 1]) {
      // The side walls, stepped down to nothing toward the viewer, as if the page were torn there.
      const cut: [number, number, number][] = [[14, 24, 0], [12, 14, 14], [10, 7, 26], [10, 2.6, 36]];
      for (const [d, h, z] of cut) kit.add(box(2, h, d), pale, { at: [s * (W / 2 - 1), FLOOR + h / 2, back + z + d / 2], shade: [0.75, 1.04] });
      kit.add(box(3.4, 1, 4), dark, { at: [s * (W / 2 - 1), FLOOR + 24.4, back + 12] });
    }
    // The table: a cloth to the floor, places laid, and platters down the middle.
    const linen = '#f1e7d0';
    kit.add(batter(TABLE_LEN + 0.6, 10.8, TABLE - 0.2, TABLE_LEN, 10), linen, { at: [0, FLOOR, 0], shade: [0.62, 1] });
    kit.add(box(TABLE_LEN + 1.4, 0.5, 11), linen, { at: [0, FLOOR + TABLE, 0] });
    kit.add(box(TABLE_LEN, 0.12, 2.6), '#2c6b46', { at: [0, FLOOR + TABLE + 0.3, 0] });
    for (const x of [-20, -10, 0, 10, 20]) {
      for (const s of [-1, 1]) {
        kit.add(new THREE.CylinderGeometry(1.05, 0.8, 0.22, 14), '#c9a24e', { at: [x, FLOOR + TABLE + 0.36, s * 3.7] });
        // High-backed chairs, a hawk's wings cut in the crest.
        kit.add(box(3.4, 6, 0.5), '#5a3f2b', { at: [x, FLOOR + 3, s * 11.2] });
        kit.add(fin([[-1.9, 0], [-1.5, 0.9], [0, 0.45], [1.5, 0.9], [1.9, 0], [0, -0.35]], 0.55, 0.05), '#c9a24e', { at: [x, FLOOR + 6, s * 11.2] });
        kit.add(box(3.6, 0.6, 3.4), '#5a3f2b', { at: [x, FLOOR + 3.2, s * 9.3] });
      }
      if (x % 20 === 10 || x % 20 === -10) kit.add(dome(1.5, 14, 6), '#a9672f', { at: [x, FLOOR + TABLE + 0.6, 0], smooth: true, scale: [1.5, 0.7, 1] });
    }
    // The green carpet of the house.
    kit.add(box(W - 12, 0.14, 25), '#1f5d3b', { at: [0, FLOOR + 0.12, 0] });
    kit.add(box(W - 14, 0.16, 23), '#2a7449', { at: [0, FLOOR + 0.14, 0] });
    const globes = [-20, -7, 7, 20].map((x) => new THREE.Vector3(x, FLOOR + 17, 0));
    this.group.add(kit.mesh(surface({ vertexColors: true, roughness: 0.85, lamps: { at: globes, color: new THREE.Color('#ffae5c').multiplyScalar(0.75), reach: 24 } })));
    // The night beyond the windows, and the lights of the town in it.
    const night = new THREE.Mesh(new THREE.PlaneGeometry(W - 6, 20), new THREE.MeshBasicMaterial({ color: '#141a2e' }));
    night.position.set(0, FLOOR + 13.5, back + 0.9);
    this.group.add(night);
    const town = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.34, 0.34), glow('#ffc070', 1.3), 40);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 40; i++) town.setMatrixAt(i, m.makeTranslation(bays[i % 5] + (((i * 0.618) % 1) - 0.5) * 6, FLOOR + 6.8 + ((i * 0.377) % 1) ** 2 * 6, back + 1));
    this.group.add(town);
    // The Atreides green and black, hung between the windows.
    for (const x of [-34, 34]) {
      const b = createBanner('hanging', 5, 15, x);
      b.position.set(x * 0.985, FLOOR + 25, back + 8.6);
      this.group.add(b);
    }
    // Water in glass on the table: wealth, on Arrakis.
    const glass = new THREE.MeshStandardMaterial({ color: '#8cc4ea', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.8, emissive: '#2a4a60', emissiveIntensity: 0.6 });
    const flagon = new THREE.LatheGeometry([[0, 0], [0.9, 0], [1.1, 0.8], [0.75, 2], [0.4, 2.7], [0.55, 3.4]].map(([r, y]) => new THREE.Vector2(r, y)), 14);
    const flagons = new THREE.InstancedMesh(flagon, glass, 5);
    [-20, -10, 0, 10, 20].forEach((x, i) => flagons.setMatrixAt(i, m.makeTranslation(x + 2.6, FLOOR + TABLE + 0.35, 0)));
    this.group.add(flagons);

    // Guests down both sides, seated (the table hides their knees), turned to the table.
    for (const side of [1, -1]) {
      [-20, -10, 0, 10, 20].forEach((x, i) => {
        const figure = buildFigure(GUEST_ROBES[(i + (side > 0 ? 0 : 3)) % GUEST_ROBES.length]);
        figure.scale.setScalar(8.4);
        figure.position.set(x, FLOOR - 1.9, side * 8.2);
        const yaw = side > 0 ? Math.PI : 0;
        figure.rotation.y = yaw;
        this.guests.push({ figure, yaw, phase: i * 1.3 + side });
        this.group.add(figure);
      });
    }
    // The Duke stands at the head; Jessica sits at the foot.
    this.duke = buildFigure('#1f3d2c');
    this.duke.scale.setScalar(10);
    this.duke.position.set(TABLE_LEN / 2 + 5, FLOOR, 0);
    this.duke.rotation.y = -Math.PI / 2;
    const jessica = buildFigure('#2b2a3a');
    jessica.scale.setScalar(8.6);
    jessica.position.set(-TABLE_LEN / 2 - 5, FLOOR - 1.7, 0);
    jessica.rotation.y = Math.PI / 2;
    // Attendants by the back wall.
    const attendants = [-16, 16].map((x) => {
      const a = buildFigure('#d8ccb2');
      a.scale.setScalar(8.4);
      a.position.set(x, FLOOR, -D / 2 + 9);
      return a;
    });
    this.group.add(this.duke, jessica, ...attendants);

    // Glowglobes floating over the table.
    const globeMat = new THREE.SpriteMaterial({
      map: haloTexture(),
      color: new THREE.Color('#ffd28a').multiplyScalar(1.5),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const x of [-20, -7, 7, 20]) {
      const g = new THREE.Sprite(globeMat);
      g.position.set(x, FLOOR + 17, 0);
      g.scale.setScalar(4.5);
      this.globes.push(g);
      this.group.add(g);
    }

    // Date palms in tubs at the corners.
    const trunk = new THREE.MeshStandardMaterial({ color: '#6b4f33', roughness: 1 });
    const frond = new THREE.MeshStandardMaterial({ color: '#4d6b32', roughness: 0.9, side: THREE.DoubleSide, flatShading: true });
    for (const [x, z] of [
      [-W / 2 + 6, -D / 2 + 9],
      [W / 2 - 6, -D / 2 + 9],
      [-W / 2 + 6, D / 2 - 6],
      [W / 2 - 6, D / 2 - 6],
    ]) {
      const palm = new THREE.Group();
      const tub = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2, 3, 12), new THREE.MeshStandardMaterial({ color: '#a5703f', roughness: 0.8 }));
      tub.position.y = 1.5;
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.8, 15, 7), trunk);
      t.position.y = 10;
      palm.add(tub, t);
      for (let i = 0; i < 7; i++) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(1.3, 9, 4).translate(0, 4.5, 0), frond);
        f.position.y = 17;
        f.rotation.set(1.05, (i / 7) * Math.PI * 2, 0, 'YXZ');
        f.scale.z = 0.3;
        palm.add(f);
      }
      palm.position.set(x, FLOOR, z);
      this.group.add(palm);
    }
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.globes.forEach((g, i) => (g.position.y = FLOOR + 17 + Math.sin(time * 0.8 + i * 1.7) * 0.8));
    // Heads turning to whoever speaks; the Duke turning down the table as he talks.
    for (const g of this.guests) g.figure.rotation.y = g.yaw + Math.sin(time * 0.5 + g.phase) * 0.35;
    this.duke.rotation.y = -Math.PI / 2 + Math.sin(time * 0.4) * 0.3;
  }
}
