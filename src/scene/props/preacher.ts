import * as THREE from 'three';
import { SKIN, buildFigure, figureGeometry } from './figure';
import { TOP_STEP, Temple } from './temple';

const CROWD = 150;
/** Fremen stillsuit browns, pilgrims' pale robes, a few darker townsfolk. */
const ROBES = ['#3a2c22', '#4a3a2c', '#6b5640', '#8f7a5c', '#b39b74', '#a28a62', '#2e3a33', '#5c4a3a'];
/** Where he stands. */
const PULPIT = TOP_STEP;

/**
 * The Preacher in Children of Dune: blind Paul come back out of the desert, led by a boy, preaching
 * against the priesthood raised in his own name, from the steps of Alia's temple in Arrakeen to a
 * throng packed into the plaza below. He is killed on these steps. Local frame as other pieces:
 * the temple stands to the back (-Z); he faces out over the plaza toward the path (+Z). The plaza
 * is the piece's flattened pad.
 */
export class Preacher {
  readonly group = new THREE.Group();
  private readonly temple = new Temple();
  private readonly preacher = buildFigure('#2a221c');
  private readonly guide = buildFigure('#5a4632');
  private readonly crowd: THREE.InstancedMesh[];
  private readonly people: { x: number; z: number; yaw: number; size: number; phase: number }[] = [];
  private readonly dummy = new THREE.Object3D();

  constructor() {
    this.group.add(this.temple.group);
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
    this.temple.update(time);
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
