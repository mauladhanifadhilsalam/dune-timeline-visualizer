import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Blur, type Stance } from './blur';
import { MATRE, TEG } from './gammu';
import { Kit, batter, box } from './kit';
import { Person, SEAT } from './person';
import { surface, type Lamps } from './surface';
import { Turn } from './turn';

const ease = THREE.MathUtils.smoothstep;

/** The room stands this far off the ground, on its own foot. */
export const PROBE_RAISE = 17;
const FLOOR = 15;
const ROOM = { x: 27, z: 17, tall: 23 };
const PEOPLE = 9;

const TURN = 24;
/** The probe goes deeper; he breaks out of it; he is at the door; and time goes on again. */
const BREAK = 5.5;
const DONE = 10.5;
const RESUME = 11.6;
const LEAVE = 16;
/** Seconds from the camera's arrival until he has gone. */
export const TEG_SEEN = 17;

/** Where he sits, and the way he takes through them and out. */
const CHAIR = new THREE.Vector3(0, 0, -6);
const CAPTORS: { x: number; z: number; yaw: number; when: number }[] = [
  { x: 7.5, z: -1.5, yaw: -2.1, when: 0.18 },
  { x: 17, z: 5, yaw: -2, when: 0.36 },
  { x: 14, z: -11, yaw: -1.2, when: 0.52 },
  { x: -10, z: -11.5, yaw: 1, when: 0.72 },
  { x: -13, z: 4.5, yaw: 2.2, when: 0.87 },
];
const ROUTE = new THREE.CatmullRomCurve3(
  [[0, -5], [5, 1], [9, 0.5], [15, 7.5], [19.5, 3], [16, -7], [11, -12.5], [0, -11], [-8, -13.5], [-12.5, -8], [-10, 2], [-15, 7], [-20.5, 1.5]].map(([x, z]) => new THREE.Vector3(x, FLOOR, z)),
  false,
  'centripetal',
);

/**
 * Miles Teg awakens, in Heretics of Dune: taken on Gammu and put under a T-probe, which copies a man
 * by way of his pain, the old Bashar finds something under the pain. The room all but stops: the lamp's
 * flicker, the sparks in the air, five people in the middle of what they were doing; and he goes
 * round it, a streak, from one to the next. Then it all goes on again, and they fall. What he does
 * is the novel's; the room is our own. Local frame as other pieces; open to +Z.
 */
export class TegAwakens {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly probe = new THREE.Color();
  private readonly door = new THREE.Color();
  private readonly seated: Person;
  private readonly free: Person;
  private readonly captors: Person[];
  private readonly blur = new Blur(TEG, PEOPLE * 1.05, 26);
  private readonly head = new THREE.Group();
  private readonly beam: THREE.Sprite;
  private readonly sparks: THREE.InstancedMesh;
  private readonly flung: THREE.Vector3[];
  private readonly o = new THREE.Object3D();
  private readonly v = new THREE.Vector3();

  constructor() {
    const lamps: Lamps = { at: [new THREE.Vector3(CHAIR.x, FLOOR + 13, CHAIR.z + 2), new THREE.Vector3(-ROOM.x + 1, FLOOR + 7, 1.5)], color: [this.probe, this.door], reach: 24 };
    const kit = new Kit();
    const { x: X, z: Z, tall } = ROOM;
    const [plate, iron, dark] = ['#565b5e', '#34373a', '#232527'];
    // The storey under it, which is all blind wall and buttress.
    kit.add(batter(X * 2 + 13, Z * 2 + 11, FLOOR + 7.4, X * 2 + 8, Z * 2 + 6), '#474a4b', { at: [0, -8, 0], shade: [0.55, 1] });
    for (let i = 0; i < 8; i++) kit.add(batter(2.6, 5, FLOOR + 5, 1.8, 1.4), iron, { at: [-X - 1 + (i * (X * 2 + 2)) / 7, -7, Z + 4.4], shade: [0.6, 1.1] });
    kit.add(box(X * 2 + 2, 0.5, Z * 2 + 2), plate, { at: [0, FLOOR - 0.2, 0] });
    kit.add(box(X * 2 + 6, tall, 3), plate, { at: [0, FLOOR + tall / 2, -Z - 1.5], shade: [1, 0.7] });
    kit.add(box(3, tall, Z * 2), plate, { at: [X + 1.5, FLOOR + tall / 2, 0], shade: [1, 0.7] });
    // The wall with the door in it.
    kit.add(box(3, tall, Z - 2.5), plate, { at: [-X - 1.5, FLOOR + tall / 2, -Z / 2 - 1.75], shade: [1, 0.7] });
    kit.add(box(3, tall, Z - 5.5), plate, { at: [-X - 1.5, FLOOR + tall / 2, Z / 2 + 2.75], shade: [1, 0.7] });
    kit.add(box(3, tall - 13, 9), plate, { at: [-X - 1.5, FLOOR + 13 + (tall - 13) / 2, 1.5] });
    kit.add(box(X * 2 + 6, 2.6, Z * 2 + 3), iron, { at: [0, FLOOR + tall + 1.3, -1.5] });
    // Ribs up the walls and across the ceiling; pipes; the cut edges.
    for (let i = 0; i < 6; i++) {
      const x = -X + 5 + (i * (X * 2 - 10)) / 5;
      kit.add(batter(1.7, 1.8, tall, 1.3, 1.1), iron, { at: [x, FLOOR, -Z + 0.6] });
      kit.add(box(1.4, 1.4, Z * 2), iron, { at: [x, FLOOR + tall - 0.6, 0] });
    }
    for (const z of [-9, 9.5]) kit.pair(batter(1.8, 1.7, tall, 1.1, 1.3), iron, { at: [X - 0.6, FLOOR, z] });
    for (const y of [15, 17]) kit.add(new THREE.CylinderGeometry(0.5, 0.5, X * 2, 8).rotateZ(Math.PI / 2), dark, { at: [0, FLOOR + y, -Z + 1.8], smooth: true });
    for (const s of [-1, 1]) kit.add(box(3.2, tall + 2.8, 0.5), '#73797c', { at: [s * (X + 1.5), FLOOR + tall / 2 + 1.2, Z + 0.1] });
    kit.add(box(X * 2 + 6, 2.8, 0.5), '#73797c', { at: [0, FLOOR + tall + 1.3, Z + 0.1] });
    // The chair he is strapped in, the cabinets that listen, and the arm the probe hangs from.
    const seat = SEAT * PEOPLE;
    kit.add(batter(4.6, 4.6, seat, 4.2, 4.2), iron, { at: [CHAIR.x, FLOOR, CHAIR.z] });
    kit.add(batter(4.4, 0.9, 9.5, 3.4, 0.7), iron, { at: [CHAIR.x, FLOOR, CHAIR.z - 2.2], turn: [-0.08, 0, 0] });
    for (const s of [-1, 1]) kit.add(box(0.8, 0.7, 4), dark, { at: [CHAIR.x + s * 2.3, FLOOR + seat + 1.8, CHAIR.z + 0.4] });
    for (const [x, h] of [[-19, 9], [-14.6, 7.6], [20, 10]] as const) {
      kit.add(batter(4, 3.4, h, 3.8, 3), dark, { at: [x, FLOOR, -Z + 3] });
      for (let k = 0; k < 4; k++) kit.add(box(2.8, 0.25, 0.2), '#7f8f9c', { at: [x, FLOOR + 2 + k * 1.3, -Z + 4.7] });
    }
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 2.6, vertexColors: true, roughness: 0.7, metalness: 0.15, lamps })));

    const arm = new Kit();
    arm.add(new THREE.CylinderGeometry(0.5, 0.6, tall - 14.5, 8), dark, { at: [0, (tall - 14.5) / 2 + 2.4, 0], smooth: true });
    arm.add(new THREE.CylinderGeometry(0.8, 2.1, 2.6, 16, 1), '#6a7076', { at: [0, 1.3, 0], smooth: true });
    arm.add(new THREE.TorusGeometry(1.9, 0.28, 6, 20).rotateX(Math.PI / 2), '#8d959c', { smooth: true });
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      arm.add(new THREE.ConeGeometry(0.16, 2.4, 6).rotateX(Math.PI), '#a9b2ba', { at: [Math.cos(a) * 1.5, -1.1, Math.sin(a) * 1.5], turn: [Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35] });
    }
    this.head.add(arm.mesh(surface({ grain: 'plain', vertexColors: true, metalness: 0.5, roughness: 0.4, lamps })));
    this.head.position.set(CHAIR.x, FLOOR + 12, CHAIR.z + 0.2);
    this.beam = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: '#8fb4dc', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.beam.position.set(CHAIR.x, FLOOR + 9.6, CHAIR.z + 1.4);
    this.group.add(this.head, this.beam);

    this.seated = new Person({ ...TEG, seated: true }, PEOPLE * 1.05, lamps);
    this.free = new Person({ ...TEG, reaches: true }, PEOPLE * 1.05, lamps);
    this.captors = CAPTORS.map((_, i) => new Person(i ? { cloak: ['', '#51462f', '#3f4640', '#51462f', '#3f4640'][i], hair: ['', '#2a1e16', '#6b4a2a', '#1b1714', '#4a3a2c'][i] } : MATRE, PEOPLE * (i ? 1 : 1.02), lamps));
    this.group.add(this.seated.group, this.free.group, ...this.captors.map((c) => c.group), this.blur.mesh);

    // What flies from the probe when he breaks it.
    const rand = rng(12);
    this.flung = Array.from({ length: 46 }, () => new THREE.Vector3(rand() - 0.5, rand() * 0.8 - 0.05, rand() - 0.35).normalize().multiplyScalar(5 + rand() * 13));
    this.sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d6e8ff').multiplyScalar(2) }), this.flung.length);
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
  }

  /** Where he is, that long after he broke free. */
  private readonly along = (t: number, out: Stance): void => {
    const u = THREE.MathUtils.clamp((t - BREAK) / (DONE - BREAK), 0, 1);
    // A check at each of them, and then on.
    let k = u;
    for (const c of CAPTORS) k += 0.022 * Math.sin(Math.PI * THREE.MathUtils.clamp((u - c.when) / 0.1 + 0.5, 0, 1) * 2);
    k = THREE.MathUtils.clamp(k, 0, 1);
    ROUTE.getPointAt(k, this.v);
    out.x = this.v.x;
    out.y = this.v.y;
    out.z = this.v.z;
    ROUTE.getTangentAt(k, this.v);
    out.yaw = Math.atan2(this.v.x, this.v.z);
    out.lean = 0.42 * Math.sin(Math.PI * Math.min(u * 1.02, 1)) ** 0.4;
  };

  update(dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    // Everybody's time but his: it all but stops when he breaks free, and comes back when he is done.
    const theirs = t < BREAK ? t : t < RESUME ? BREAK + (t - BREAK) * 0.07 : t - RESUME + BREAK + (RESUME - BREAK) * 0.07;
    const pain = ease(t, 1, BREAK);
    const broken = t >= BREAK;
    // The room is dark between one time through and the next.
    const up = 1 - ease(t, TURN - 3.2, TURN - 1.8) + ease(t, TURN - 0.7, TURN);
    const over = t > TURN - 1.2;
    const beat = Math.sin(theirs * (6 + pain * 5)) * Math.sin(theirs * 17.3);
    const shine = !broken || over ? (over ? 0.5 : 0.75 + pain * 1.5 + beat * (0.15 + pain * 0.55)) : t < RESUME ? 0.95 : 0.55 + (Math.sin(theirs * 31) > 0.55 ? 0.35 : 0);
    this.probe.set('#a9cdf2').multiplyScalar(Math.max(shine, 0.1) * 2.6 * up);
    this.door.set('#ffb070').multiplyScalar((0.8 + 1.2 * ease(t, DONE - 1.5, DONE)) * up);
    this.beam.scale.setScalar(broken && !over ? 0.001 : (3 + pain * 6 + beat * 1.2) * up);
    this.head.position.y = FLOOR + 12.6 - 1.7 * (over ? 0 : pain) + (broken && !over ? 0.7 : 0);
    this.head.rotation.z = broken && !over ? 0.35 : Math.sin(theirs * 23) * 0.02 * pain;

    this.seated.group.visible = !broken || over;
    this.seated.stand(CHAIR.x + Math.sin(theirs * 29) * 0.09 * pain, FLOOR, CHAIR.z, Math.sin(theirs * 3.1) * 0.06 * pain, -0.12 * pain, Math.sin(theirs * 21) * 0.045 * pain);

    // A streak; and then there he is, by the door, looking at his own hand.
    this.blur.show(t, 0.032, broken && t < DONE + 0.7 ? 0.85 * (1 - ease(t, DONE, DONE + 0.7)) : 0, this.along);
    this.free.group.visible = t > DONE - 0.12 && t < LEAVE + 1.6;
    const went = ease(t, LEAVE, LEAVE + 1.6);
    const turned = ease(t, DONE, DONE + 0.5) * (1 - ease(t, LEAVE - 0.7, LEAVE));
    this.free.stand(-20.5 - went * 9, FLOOR, 1.5, -Math.PI / 2 + turned * 1.9, 0.02 + 0.12 * turned, 0);
    if (this.free.arm) this.free.arm.rotation.set(-1.25 * ease(t, DONE + 0.8, DONE + 1.6) * (1 - ease(t, LEAVE - 1, LEAVE)), 0, 0.2);

    // Each begins to go when he passes, as slowly as everything else; and goes down when time does go on.
    CAPTORS.forEach((c, i) => {
      const hit = BREAK + c.when * (DONE - BREAK);
      const slow = broken && !over ? ease(t, hit, RESUME) * 0.3 : 0;
      const down = over ? 0 : Math.min(slow + (t > RESUME ? 0.7 * THREE.MathUtils.clamp((t - RESUME - i * 0.05) / 0.62, 0, 1) ** 2 : 0), 1);
      const lean = !broken ? 0.1 + pain * 0.12 + Math.sin(theirs * 0.9 + i) * 0.03 : 0.1;
      const way = i % 2 ? 1 : -1;
      this.captors[i].stand(c.x, FLOOR + 0.6 * down, c.z, c.yaw + down * 0.4 * way, lean - down * (Math.PI / 2 + 0.05), down * 0.3 * way);
    });

    // Sparks: flung, hanging, and falling to the floor.
    const flew = broken && !over ? theirs - BREAK + Math.min(t - BREAK, 0.09) * 5 : 0;
    this.sparks.visible = flew > 0 && flew < 2.2;
    if (this.sparks.visible) {
      this.flung.forEach((f, i) => {
        const y = FLOOR + 10.5 + f.y * flew - 9 * flew * flew;
        this.o.position.set(CHAIR.x + f.x * flew, Math.max(y, FLOOR + 0.2), CHAIR.z + 1 + f.z * flew);
        this.o.rotation.set(i, i * 2 + flew * 4, 0);
        this.o.scale.setScalar(Math.max(1 - flew / 2, 0.01));
        this.o.updateMatrix();
        this.sparks.setMatrixAt(i, this.o.matrix);
      });
      this.sparks.instanceMatrix.needsUpdate = true;
    }
  }
}
