import * as THREE from 'three';
import { haloTexture } from '../halo';
import { Kit, batter, box, dome } from './kit';
import { surface } from './surface';
import { SKIN, buildFigure, figureGeometry } from './figure';

const stone = surface({ grain: 'masonry', scale: 1.1, dust: 0.3, vertexColors: true, roughness: 0.9 });
/** The temple's lamps, seen through its open door. */
const lit = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb36a').multiplyScalar(1.3) });

const CROWD = 150;
/** Fremen stillsuit browns, pilgrims' pale robes, a few darker townsfolk. */
const ROBES = ['#3a2c22', '#4a3a2c', '#6b5640', '#8f7a5c', '#b39b74', '#a28a62', '#2e3a33', '#5c4a3a'];
/** Where he stands, on the top step. */
const PULPIT = new THREE.Vector3(0, 7.5, -24);

/**
 * The Preacher in Children of Dune: blind Paul come back out of the desert, led by a boy, preaching
 * against the priesthood raised in his own name, from the steps of Alia's temple in Arrakeen to a
 * throng packed into the plaza below. He is killed on these steps. Local frame as other pieces:
 * the temple stands to the back (-Z); he faces out over the plaza toward the path (+Z). The plaza
 * is the piece's flattened pad.
 */
export class Preacher {
  readonly group = new THREE.Group();
  private readonly preacher = buildFigure('#2a221c');
  private readonly guide = buildFigure('#5a4632');
  private readonly crowd: THREE.InstancedMesh[];
  private readonly people: { x: number; z: number; yaw: number; size: number; phase: number }[] = [];
  private readonly flames: THREE.Sprite[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor() {
    const pale = '#c9b28f';
    const dark = '#98805f';
    const gilt = '#c79a4e';
    const kit = new Kit();
    // Three broad steps up to a colonnade, a heavy entablature, a dark doorway and a dome behind.
    for (let k = 0; k < 3; k++) {
      kit.add(box(118 - k * 10, 2.5, 30 - k * 6), pale, { at: [0, 1.25 + k * 2.5, -25 - k * 3], shade: [0.65, 1.04] });
      kit.add(box(118.8 - k * 10, 0.5, 30.8 - k * 6), dark, { at: [0, 2.4 + k * 2.5, -25 - k * 3] });
    }
    // A wider bay in the middle, so the columns frame the door instead of standing in it.
    for (const x of [-45, -33, -21, -11, 11, 21, 33, 45]) {
      const shaft = new THREE.CylinderGeometry(1.8, 2.3, 22, 14);
      kit.add(shaft, pale, { at: [x, PULPIT.y + 13, -34], shade: [0.72, 1.06] });
      kit.add(batter(5.6, 5.6, 2, 4.8, 4.8), dark, { at: [x, PULPIT.y, -34] });
      kit.add(new THREE.CylinderGeometry(3, 1.8, 2.6, 14), pale, { at: [x, PULPIT.y + 25, -34], smooth: true, shade: [0.8, 1.1] });
      kit.add(box(5.8, 0.9, 5.8), dark, { at: [x, PULPIT.y + 26.4, -34] });
    }
    kit.add(box(104, 3.4, 12), pale, { at: [0, PULPIT.y + 28.4, -34], shade: [0.7, 1.05] });
    kit.add(box(107, 1.2, 14), dark, { at: [0, PULPIT.y + 30.6, -34] });
    kit.add(box(102, 2.4, 11), pale, { at: [0, PULPIT.y + 32.2, -34], shade: [0.85, 1.08] });
    for (let i = 0; i < 25; i++) kit.add(box(1.6, 2, 0.6), dark, { at: [-48 + i * 4, PULPIT.y + 28.6, -27.8] });
    kit.add(box(96, 32, 3), dark, { at: [0, PULPIT.y + 16, -41], shade: [0.5, 0.8] });
    // Pylons at either end, and the door's frame.
    for (const s of [-1, 1]) {
      kit.add(batter(15, 20, 48, 11.5, 15), pale, { at: [s * 57, 0, -36], shade: [0.5, 1.05] });
      kit.add(box(13, 1.6, 16.6), dark, { at: [s * 57, 48.6, -36] });
      kit.add(dome(5, 18, 8), gilt, { at: [s * 57, 49.4, -36], smooth: true, shade: [0.7, 1.15] });
      kit.add(batter(4, 3, 24, 3.2, 2.4), pale, { at: [s * 10, PULPIT.y, -39], shade: [0.6, 1.1] });
    }
    kit.add(box(26, 3, 3), pale, { at: [0, PULPIT.y + 22, -39], shade: [0.7, 1.1] });
    // The dome on its drum, ribbed and gilded: a god's house, raised by the priests of a living man.
    kit.add(new THREE.CylinderGeometry(27, 28.5, 12, 36), pale, { at: [0, PULPIT.y + 34, -62], smooth: true, shade: [0.6, 1] });
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      kit.add(batter(2, 1.6, 10, 1.6, 1.2), dark, { at: [Math.cos(a) * 28, PULPIT.y + 29, -62 + Math.sin(a) * 28], turn: [0, -a + Math.PI / 2, 0] });
    }
    kit.add(dome(26.4, 40, 14), gilt, { at: [0, PULPIT.y + 40, -62], smooth: true, shade: [0.62, 1.12] });
    for (let i = 0; i < 14; i++) kit.add(new THREE.TorusGeometry(26.6, 0.6, 5, 16, Math.PI / 2), pale, { at: [0, PULPIT.y + 40, -62], turn: [0, (i / 14) * Math.PI * 2, 0], smooth: true });
    kit.add(new THREE.CylinderGeometry(2.6, 3.4, 6, 12), pale, { at: [0, PULPIT.y + 68, -62], smooth: true });
    kit.add(new THREE.ConeGeometry(1.4, 13, 8), gilt, { at: [0, PULPIT.y + 77, -62], smooth: true });
    for (const x of [-14, 14]) kit.add(new THREE.CylinderGeometry(1.8, 0.8, 4.5, 12), dark, { at: [x, PULPIT.y + 2.25, PULPIT.z + 1] });
    this.group.add(kit.mesh(stone));
    // The open door, lit within: he stands against it, so the eye finds him even with the sun behind.
    const door = new THREE.Mesh(new THREE.BoxGeometry(16, 20, 1), lit);
    door.position.set(0, PULPIT.y + 10, -39.2);
    this.group.add(door);
    // A brazier either side of him on the top step.
    const flameMat = new THREE.SpriteMaterial({
      map: haloTexture(),
      color: new THREE.Color('#ff9a3c').multiplyScalar(1.6),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (const x of [-14, 14]) {
      const flame = new THREE.Sprite(flameMat);
      flame.position.set(x, PULPIT.y + 6, PULPIT.z + 1);
      flame.scale.setScalar(7);
      this.flames.push(flame);
      this.group.add(flame);
    }
    // He is drawn a little larger than the crowd, so the eye finds him; the boy who leads him at his side.
    this.preacher.scale.setScalar(5.4);
    this.preacher.position.copy(PULPIT);
    this.guide.scale.setScalar(3.3);
    this.guide.position.set(PULPIT.x + 6, PULPIT.y, PULPIT.z - 1);
    this.guide.rotation.y = -1.1;
    this.group.add(this.preacher, this.guide);

    // The throng: arcs packed round the foot of the steps, thinning toward the back, all facing him.
    const geo = figureGeometry();
    const cloth = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN, roughness: 0.8 });
    this.crowd = [
      new THREE.InstancedMesh(geo.robe, cloth, CROWD),
      new THREE.InstancedMesh(geo.head, skin, CROWD),
      new THREE.InstancedMesh(geo.hood, cloth, CROWD),
    ];
    const c = new THREE.Color();
    let r = 22;
    while (this.people.length < CROWD) {
      const span = 1.3 - r * 0.004;
      const n = Math.floor((span * 2 * r) / 6.2);
      for (let i = 0; i < n && this.people.length < CROWD; i++) {
        const a = -span + ((i + 0.5) / n) * span * 2 + (Math.random() - 0.5) * 0.06;
        const rr = r + (Math.random() - 0.5) * 2.4;
        const x = PULPIT.x + Math.sin(a) * rr;
        const z = PULPIT.z + Math.cos(a) * rr;
        if (z < -6) continue; // not up on the steps
        this.people.push({
          x,
          z,
          yaw: Math.atan2(PULPIT.x - x, PULPIT.z - z),
          size: 3.6 + Math.random() * 0.8,
          phase: Math.random() * 10,
        });
        const robe = ROBES[Math.floor(Math.random() * ROBES.length)];
        this.crowd[0].setColorAt(this.people.length - 1, c.set(robe));
        this.crowd[2].setColorAt(this.people.length - 1, c.set(robe));
      }
      r += 6.4;
    }
    for (const m of this.crowd) m.frustumCulled = false;
    this.group.add(...this.crowd);
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.flames.forEach((f, i) => f.scale.setScalar(6.5 + Math.sin(time * 9 + i * 2) * 0.6 + Math.sin(time * 23 + i) * 0.4));
    // He turns from one side of the crowd to the other as he speaks.
    this.preacher.rotation.y = Math.sin(time * 0.35) * 0.6;
    this.preacher.position.y = PULPIT.y + Math.abs(Math.sin(time * 1.9)) * 0.15;
    // The crowd sways and shifts, each to its own rhythm, turning a little to follow him.
    const follow = this.preacher.rotation.y * 0.15;
    for (let i = 0; i < this.people.length; i++) {
      const p = this.people[i];
      const sway = Math.sin(time * 1.1 + p.phase);
      this.dummy.position.set(p.x, Math.abs(Math.sin(time * 0.8 + p.phase * 1.7)) * 0.12, p.z);
      this.dummy.rotation.set(0, p.yaw + sway * 0.12 + follow, sway * 0.035);
      this.dummy.scale.setScalar(p.size);
      this.dummy.updateMatrix();
      for (const m of this.crowd) m.setMatrixAt(i, this.dummy.matrix);
    }
    for (const m of this.crowd) m.instanceMatrix.needsUpdate = true;
  }
}
