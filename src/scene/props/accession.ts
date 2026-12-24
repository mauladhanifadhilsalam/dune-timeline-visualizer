import * as THREE from 'three';
import { rng } from '../noise';
import { Crowd } from './crowd';
import { BACK, D, FLOOR, KeepHall, PEOPLE, THRONE, W, climb } from './hall';
import { Kit, batter, box } from './kit';
import { palms } from './palms';
import { Person, SEAT } from './person';
import { surface } from './surface';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** They are nine years old, and the throne was too big for their father. */
const HIS = 7.2;
const HERS = 6.9;

const TURN = 44;
/** She goes up to him; he puts out his hand; and what he says goes down the hall. */
const GOES_UP = 1.5;
const BESIDE = 7;
const SAYS = 7.6;
const BOW = 9;
/** They get up again, and she comes down. */
const RISE = 31;
/** Seconds from the camera's arrival until the whole hall is on its knees. */
export const ACCESSION_SEEN = 16;

/** Where the light from the doors lies along the floor, and how far it has to come. */
const PATH = { z: 4.6, from: W / 2 + 6, to: THRONE.x + 11, wide: 3.1 };
/** The scribe, at the foot of the steps on the viewer's side. */
const DESK = { x: -13.5, z: 14 };

interface Place {
  x: number;
  z: number;
  beat: number;
  tall: number;
}

/**
 * Leto II takes the throne, in Children of Dune: the hall his father held court in, in daylight for
 * once, with the first green outside the doors. He is a child, grey to the chin with the skin that
 * will be all of him in the end, and his feet do not reach the step. Ghanima goes up to stand by
 * him; Farad'n, who was to have been Emperor, writes it down. As the hall kneels the light comes in
 * at the doors and along the floor to the throne, a narrow golden path. Local frame as other pieces.
 */
export class Accession extends KeepHall {
  private readonly turn = new Turn(TURN);
  /** The day at the doors, and as much of it as has reached the throne. */
  private readonly morning: THREE.Color;
  private readonly first: THREE.Color;
  private readonly leto: Person;
  private readonly ghanima: Person;
  private readonly scribe: Person;
  private readonly court = new Crowd(27, { cloak: '#ffffff', cloaks: ['#4c3d2f', '#6b563f', '#62503d', '#857055', '#5c4d3c', '#3e342a', '#9a8464'] });
  private readonly places: Place[] = [];
  /** The light along the floor, and in the air over it. */
  private readonly path: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly shaft: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  constructor() {
    const morning = new THREE.Color();
    const first = new THREE.Color();
    super({
      sky: '#f0e2a4',
      bright: 1.05,
      listened: false,
      lamps: [
        { at: new THREE.Vector3(W / 2 - 12, FLOOR + 15, 8), color: morning },
        { at: new THREE.Vector3(THRONE.x + 13, FLOOR + 16, 9), color: first },
      ],
    });
    this.morning = morning;
    this.first = first;
    const { lamps } = this;
    this.leto = new Person({ cloak: '#cfc3ab', skin: '#aaa59b', hair: '#5a2c18', seated: true, reaches: true }, HIS, lamps);
    this.ghanima = new Person({ cloak: '#a4895f', skin: '#b58a6d', hair: '#b45a2b', long: true, mantle: '#2f6a4c' }, HERS, lamps);
    this.scribe = new Person({ cloak: '#4f4a52', skin: '#b58a6d', hair: '#8a6a3e', reaches: true }, PEOPLE, lamps);
    for (const p of [this.leto, this.ghanima, this.scribe]) this.hall.add(p.group);
    this.hall.add(this.guards(), this.court.group, this.desk());
    this.path = this.lightPath();
    this.shaft = this.lightShaft();
    this.hall.add(this.path, this.shaft);
    this.group.add(this.garden());

    // Two companies of them, and the way between them left clear, as if they had been told.
    const rand = rng(10214);
    for (let i = 0; i < this.court.count; i++) {
      const far = i < 20;
      const [n, row] = far ? [i % 10, Math.floor(i / 10)] : [i - 20, 0];
      this.places.push({
        x: (far ? -9 : 3) + n * (far ? 5 : 5.4) + row * 1.6 + (rand() - 0.5) * 1.6,
        z: (far ? BACK + 9 + row * 4.8 : D / 2 - 4) + (rand() - 0.5) * 1.2,
        beat: rand() * 6,
        tall: PEOPLE * (0.93 + rand() * 0.12),
      });
    }
  }

  /** A low desk, and the sheets on it. */
  private desk(): THREE.Mesh {
    const kit = new Kit();
    const { x, z } = DESK;
    kit.add(batter(3, 5.4, 3.4, 2.7, 5), '#4a3524', { at: [x - 2.6, FLOOR, z - 0.4], turn: [0, 0.25, 0] });
    kit.add(box(2.1, 0.14, 3), '#e8dcc0', { at: [x - 2.5, FLOOR + 3.5, z - 0.3], turn: [0, 0.32, 0.03] });
    return kit.mesh(surface({ vertexColors: true, roughness: 0.8, lamps: this.lamps }));
  }

  /** The light from the doors: a band of it, soft at the edges, as long as it has yet come. */
  private lightPath(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const g = new THREE.PlaneGeometry(1, 1, 24, 6).rotateX(-Math.PI / 2).translate(-0.5, 0, 0);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const gold = new THREE.Color('#ffc65c');
    for (let i = 0; i < p.count; i++) {
      const across = 1 - (Math.abs(p.getZ(i)) * 2) ** 2.4;
      const along = ss(-p.getX(i), 0, 0.1) * (1 - ss(-p.getX(i), 0.9, 1) * 0.8);
      const k = Math.max(across, 0) * along;
      col.set([gold.r * k, gold.g * k, gold.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    mesh.position.set(PATH.from, FLOOR + 0.16, PATH.z);
    mesh.userData.noShadow = true;
    return mesh;
  }

  /** And over it, in the dust of the hall: from the height of the doors down to where he sits. */
  private lightShaft(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial> {
    const n = 32;
    const rows = 10;
    const g = new THREE.PlaneGeometry(1, 1, n, rows);
    const p = g.attributes.position as THREE.BufferAttribute;
    const col = new Float32Array(p.count * 3);
    const gold = new THREE.Color('#ffc866');
    for (let i = 0; i < p.count; i++) {
      const u = 0.5 - p.getX(i);
      const v = p.getY(i) + 0.5;
      const low = lerp(FLOOR - 0.5, THRONE.y - 1.5, ss(u, 0.62, 1));
      p.setXYZ(i, lerp(PATH.from - 4, THRONE.x + 2, u), lerp(low, lerp(FLOOR + 24, THRONE.y + 11, u), v), lerp(PATH.z, THRONE.z + 4, u));
      const k = Math.sin(Math.PI * Math.min(v * 0.86 + 0.14, 1)) ** 1.3 * ss(u, 0, 0.12) * (1 - ss(u, 0.86, 1)) * lerp(1, 0.75, u);
      col.set([gold.r * k, gold.g * k, gold.b * k], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    mesh.userData.noShadow = true;
    return mesh;
  }

  /** The first green on Arrakis that nobody has to guard: grass, and young palms, about the foot of the Keep. */
  private garden(): THREE.Group {
    const out = new THREE.Group();
    const rand = rng(41);
    const at: [number, number, number][] = [];
    for (let i = 0; i < 18; i++) {
      const s = i % 2 ? 1 : -1;
      at.push([s * (27 + rand() * 44), -0.4, D / 2 + 14 + rand() * 20]);
    }
    for (let i = 0; i < 7; i++) at.push([W / 2 + 21 + rand() * 13, -0.4, -16 + i * 6 + rand() * 3]);
    out.add(palms(at, 1.5));
    const n = 420;
    const tuft = new Kit();
    for (let i = 0; i < 5; i++) tuft.add(new THREE.ConeGeometry(0.34, 1.7, 4), i % 2 ? '#8aa84a' : '#6d8f3a', { at: [Math.sin(i * 1.26) * 0.55, 0.7, Math.cos(i * 1.26) * 0.55], turn: [Math.cos(i * 1.26) * 0.3, 0, -Math.sin(i * 1.26) * 0.3], shade: [0.6, 1.15] });
    const grass = new THREE.InstancedMesh(tuft.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), n);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      o.position.set(s * (22 + rand() * 54), -0.2, D / 2 + 13 + rand() ** 1.4 * 28);
      o.rotation.y = rand() * 6;
      o.scale.setScalar(0.45 + rand() * 0.75);
      o.updateMatrix();
      grass.setMatrixAt(i, o.matrix);
    }
    out.add(grass);
    return out;
  }

  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    this.burn(time);

    // The light, from the doors to the foot of the throne, as they go down on their knees before it.
    const come = ss(t, SAYS, BOW + 6) * (1 - ss(t, RISE + 2, TURN - 1.5));
    this.path.visible = come > 0.01;
    this.path.scale.set((PATH.from - PATH.to) * Math.max(come, 0.001), 1, PATH.wide * 2);
    this.path.material.color.setScalar(0.85 + 0.05 * Math.sin(time * 0.8));
    this.shaft.visible = come > 0.01;
    this.shaft.material.color.setScalar(come * (0.4 + 0.03 * Math.sin(time * 0.6)));
    this.morning.set('#ffdc9c').multiplyScalar(1.5 + 0.9 * come);
    this.first.set('#ffcf80').multiplyScalar(0.5 + 1.5 * ss(come, 0.4, 1));

    // He is where he will be for three thousand five hundred years.
    const says = ss(t, SAYS - 0.6, SAYS + 0.6) * (1 - ss(t, 17, 20));
    const [x, y, z] = this.onThrone(0, SEAT * -HIS + 4, 0.8);
    this.leto.stand(x, y, z, THRONE.yaw + Math.sin(time * 0.27) * 0.05, 0.02 + says * 0.06);
    this.leto.arm!.rotation.set(-0.55 - says * 0.95, 0, says * -0.25);

    // Up the steps to his right hand; and there she turns, and they are looked at together.
    const up = ss(t, GOES_UP, BESIDE) * (1 - ss(t, RISE + 3, TURN - 1));
    const walking = up > 0.01 && up < 0.99;
    const d = lerp(17, 6.7, up);
    const a = lerp(1.05, -0.62, ss(up, 0.35, 1));
    const gx = THRONE.x + Math.sin(a) * d;
    const gz = THRONE.z + Math.cos(a) * d;
    const inward = Math.atan2(THRONE.x - gx, THRONE.z - gz);
    const facing = lerp(inward, THRONE.yaw + 0.1, t < RISE ? ss(up, 0.8, 1) : 1);
    this.ghanima.stand(gx, climb(d) + (walking ? Math.abs(Math.sin(time * 4.8)) * 0.12 : 0), gz, facing, says * 0.05);

    // He looks up at it, now and then, and writes it down.
    const looks = Math.max(ss(t, SAYS, SAYS + 0.8) * (1 - ss(t, SAYS + 2, SAYS + 3)), ss(Math.sin(time * 0.31), 0.93, 0.99));
    this.scribe.stand(DESK.x, FLOOR, DESK.z, -Math.PI / 2 - 0.25 - looks * 0.35, 0.3 * (1 - looks) + 0.03);
    this.scribe.arm!.rotation.set(-1.0 + Math.sin(time * 7) * 0.05 * (1 - looks), 0, 0.25 + Math.sin(time * 1.3) * 0.14 * (1 - looks));

    this.places.forEach(({ x: px, z: pz, beat, tall }, i) => {
      // From the throne to the doors, each when those before them have; and up again the same way.
      const late = (px + 12) * 0.075 + (beat % 1) * 0.5;
      const kneel = ss(t, BOW + late, BOW + late + 1.3) * (1 - ss(t, RISE + late * 0.6, RISE + late * 0.6 + 1.8));
      const to = Math.atan2(THRONE.x - px, THRONE.z + 6 - pz);
      this.court.put(i, px, FLOOR - kneel * 1.9, pz, to + Math.sin(time * 0.6 + beat) * 0.09 * (1 - kneel), tall, kneel * 0.62, Math.sin(time * 0.7 + beat) * 0.015 * (1 - kneel));
    });
    this.court.commit();
  }
}

