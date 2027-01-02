import * as THREE from 'three';
import { haloTexture } from '../halo';
import { rng } from '../noise';
import { Shadow } from './abomination';
import { Kit, batter, box, dome, glow, lights } from './kit';
import { Person } from './person';
import { surface, type Lamps } from './surface';
import { Turn } from './turn';

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;

/** How far up the tower the room is. */
export const AERIE_RAISE = 21;
const FLOOR = AERIE_RAISE;
/** The room: half its length, its depth, its height. */
const W = 25;
const D = 26;
const H = 29;
const BACK = -D / 2;
/** The window in the back wall, on the right: how high its sill is, and the opening. */
const WINDOW = { x: 11.5, sill: 3.6, wide: 15, tall: 20 };
const SILL_Z = BACK + 1.4;
const PEOPLE = 8.4;

const TURN = 42;
/** Leto comes in to her; she is not herself; and then for a moment she is. */
const COMES = 0.8;
const FACES = 4;
const HERSELF = 9;
const RUNS = 10.6;
const STANDS = 13.4;
/** The curtain blows across; and when it falls there is nobody there. */
const BLOWS = 15.6;
const EMPTY = 17.4;
const RESET = 34;
/** Seconds from the camera's arrival until the window is empty. */
export const WINDOW_SEEN = EMPTY + 3.5;

const LAMP = new THREE.Vector3(-21, FLOOR + 5, 5);

/**
 * The end of Alia, in Children of Dune: her room at the top of the temple, cut open, with the whole
 * of Arrakeen's evening in its one great window. Her nephew has come for her, and on the wall behind
 * her is the shadow of the one who has her. Then for as long as it takes to cross the room she is her
 * own again, and she goes to the window. The curtain blows across it, and when it falls back there
 * is only the window, and the shadow has nobody to belong to. Local frame as other pieces.
 */
export class AliasWindow {
  readonly group = new THREE.Group();
  private readonly turn = new Turn(TURN);
  private readonly light = new THREE.Color();
  private readonly day = new THREE.Color();
  private readonly alia: Person;
  private readonly leto: Person;
  private readonly shadow = new Shadow();
  private readonly curtain: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  private readonly flame: THREE.Sprite;

  constructor() {
    const lamps: Lamps = { at: [LAMP, new THREE.Vector3(WINDOW.x, FLOOR + 13, BACK + 5)], color: [this.light, this.day], reach: 24 };
    const kit = new Kit();
    const [pale, stone, dark] = ['#c9b28f', '#a48d6c', '#7a6549'];
    const lit: THREE.Vector3[] = [];
    // The tower it is at the top of, and the lower roofs of the temple about its foot.
    kit.add(batter(66, 40, FLOOR + 8, 58, 34), stone, { at: [0, -8, 0], shade: [0.45, 1] });
    kit.add(box(61, 1.6, 36), pale, { at: [0, FLOOR - 1.6, 0] });
    for (let x = -26; x <= 26; x += 8.6) kit.add(batter(4, 5, FLOOR + 5, 2.8, 2), dark, { at: [x, -8, 18], shade: [0.45, 1.05] });
    for (let i = 0; i < 6; i++) lit.push(new THREE.Vector3(-21.6 + i * 8.6, 9.5, 18.2));
    const rand = rng(77);
    for (const [x, z, w, h] of [[-44, 6, 20, 13], [46, 4, 17, 9], [64, -10, 22, 14], [-62, -8, 19, 9], [52, 22, 13, 6], [-50, 24, 15, 7]]) {
      kit.add(batter(w, w * 0.8, h + 6, w * 0.92, w * 0.74), rand() < 0.5 ? stone : pale, { at: [x, -6, z], shade: [0.5, 1] });
      if (rand() < 0.6) kit.add(dome(w * 0.28, 18, 7), '#c79a4e', { at: [x, h, z], smooth: true, shade: [0.7, 1.1] });
      lit.push(new THREE.Vector3(x + w * 0.16, h * 0.55, z + w * 0.4), new THREE.Vector3(x - w * 0.2, h * 0.45, z + w * 0.4));
    }
    this.group.add(kit.mesh(surface({ grain: 'masonry', scale: 1.8, dust: 0.25, vertexColors: true, roughness: 0.92 })));
    // The room: floor, side walls broken off, and the back wall with the window in it.
    const { x, sill, wide, tall } = WINDOW;
    const room = new Kit();
    room.add(box(W * 2, 0.8, D), '#5b4436', { at: [0, FLOOR - 0.35, 0] });
    for (let i = 0; i < 12; i++) room.add(box(W / 6 - 0.3, 0.14, D - 0.8), i % 2 ? '#6e5140' : '#64493a', { at: [-W + (i + 0.5) * (W / 6), FLOOR + 0.08, 0] });
    const [left, right] = [x - wide / 2, x + wide / 2];
    room.add(box(left + W, H, 2.6), pale, { at: [(left - W) / 2, FLOOR + H / 2, BACK + 1], shade: [1, 0.8] });
    room.add(box(W - right, H, 2.6), pale, { at: [(right + W) / 2, FLOOR + H / 2, BACK + 1], shade: [1, 0.8] });
    room.add(box(wide, sill, 2.6), pale, { at: [x, FLOOR + sill / 2, BACK + 1] });
    room.add(box(wide, H - sill - tall, 2.6), pale, { at: [x, FLOOR + (H + sill + tall) / 2, BACK + 1] });
    for (const s of [-1, 1]) {
      for (const [d, h, z] of [[9, H, 0], [6, 18, 9], [6, 8, 15]]) room.add(box(2.6, h, d), stone, { at: [s * (W - 0.6), FLOOR + h / 2, BACK + z + d / 2], shade: [1, 0.75] });
      room.add(box(1.3, tall + 1, 3.6), dark, { at: [x + s * (wide / 2 + 0.3), FLOOR + sill + tall / 2, BACK + 1.4] });
    }
    room.add(box(wide + 4, 1.5, 4), dark, { at: [x, FLOOR + sill + tall + 0.7, BACK + 1.5] });
    room.add(box(wide + 2.6, 0.7, 4.8), dark, { at: [x, FLOOR + sill, BACK + 2] });
    room.add(box(W * 2 + 3, 2.2, 6), dark, { at: [0, FLOOR + H + 0.6, BACK + 2] });
    room.add(dome(8.5, 24, 9), '#c79a4e', { at: [-9, FLOOR + H + 1.6, BACK - 4], smooth: true, shade: [0.65, 1.12] });
    // Steps up to the sill, a couch along the wall, and the lamp.
    for (let i = 0; i < 2; i++) room.add(box(10 + i * 2, sill * (0.66 - i * 0.33), 2), dark, { at: [x, FLOOR + (sill * (0.66 - i * 0.33)) / 2, BACK + 5.3 + i * 1.9] });
    room.add(batter(13, 4.6, 2.2, 12.4, 4.2), '#4d2a26', { at: [-15.5, FLOOR, BACK + 5] });
    room.add(new THREE.CylinderGeometry(0.32, 0.9, 4, 8), dark, { at: [LAMP.x, FLOOR + 2, LAMP.z] });
    room.add(new THREE.CylinderGeometry(1.3, 0.6, 0.8, 12), '#8a6a35', { at: [LAMP.x, FLOOR + 4.1, LAMP.z] });
    this.group.add(room.mesh(surface({ vertexColors: true, roughness: 0.92, lamps })));
    this.group.add(lights(lit, new THREE.BoxGeometry(1.3, 2.6, 0.4), glow('#ffb36a', 1.1)));

    // What is in the window: the sun going down beyond the city, and the roofs of it, a long way under.
    const sky = new THREE.PlaneGeometry(wide + 1, tall + 1, 1, 8);
    const at = sky.attributes.position as THREE.BufferAttribute;
    const tints = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i++) {
      this.light.set('#ffd08a').lerp(this.day.set('#c8573c'), ss(at.getY(i) / tall + 0.5, 0.1, 1)).multiplyScalar(1.05).toArray(tints, i * 3);
    }
    sky.setAttribute('color', new THREE.BufferAttribute(tints, 3));
    const evening = new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true }));
    evening.position.set(x, FLOOR + sill + tall / 2, BACK - 0.6);
    evening.userData.noShadow = true;
    const roofs = new Kit();
    for (let u = left; u < right; ) {
      const w = 1 + rand() * 2.2;
      const h = 1.4 + rand() * 2.8;
      roofs.add(box(w, h, 0.2), '#7c4230', { at: [Math.min(u + w / 2, right - w / 2), FLOOR + sill + h / 2, BACK - 0.4] });
      if (rand() < 0.35) roofs.add(new THREE.CircleGeometry(w * 0.42, 14), '#7c4230', { at: [Math.min(u + w / 2, right - w / 2), FLOOR + sill + h, BACK - 0.35] });
      u += w;
    }
    this.group.add(evening, roofs.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })));

    this.shadow.mesh.position.z = BACK + 2.45;
    this.flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.flame.position.copy(LAMP);
    this.alia = new Person({ cloak: '#1a1513', hair: '#8a5a30', long: true, mantle: '#a3803e', skin: '#b08a70', reaches: true }, PEOPLE, lamps);
    this.leto = new Person({ cloak: '#6b5a45', hair: '#5a2c18', skin: '#c4beb2', reaches: true }, PEOPLE * 0.74, lamps);
    this.curtain = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 22, 16), surface({ color: '#e8c08e', roughness: 0.9, emissive: '#4a2c18', side: THREE.DoubleSide, lamps }));
    this.curtain.frustumCulled = false;
    this.group.add(this.shadow.mesh, this.flame, this.alia.group, this.leto.group, this.curtain);
  }

  update(time: number, dt: number, arrived: boolean): void {
    const t = this.turn.at(dt, this.group.visible, arrived);
    if (!this.group.visible) return;
    // Told again: the curtain blows once more, and there she is, in the room, as he left her.
    const again = t > RESET + 3;
    const blow = Math.max(ss(t, BLOWS, EMPTY - 0.5) * (1 - ss(t, EMPTY + 0.4, EMPTY + 3)), ss(t, RESET, RESET + 2.4) * (1 - ss(t, RESET + 4, TURN - 0.5)));
    this.hang(time, blow);

    const free = again ? 0 : ss(t, HERSELF, HERSELF + 1.2);
    const gone = !again && t > EMPTY - 0.45;
    const flicker = 1 + 0.05 * Math.sin(time * 11) + 0.04 * Math.sin(time * 23);
    this.light.set('#ff7a40').lerp(WARM, free).multiplyScalar(lerp(1.7, 2.1, free) * flicker);
    this.day.set('#ff9a78').multiplyScalar(0.75 + 0.35 * blow);
    this.flame.scale.setScalar(5 * flicker);
    this.flame.material.color.copy(this.light).multiplyScalar(0.6);

    // Hers no longer: stiff, her chin up, moving when he does. Then herself; and across the room, and up.
    const runs = again ? 0 : ss(t, RUNS, STANDS - 0.9);
    const up = again ? 0 : ss(t, STANDS - 1.3, STANDS);
    const x = lerp(-3.5, WINDOW.x, runs);
    const z = lerp(1.5, SILL_Z, ss(runs, 0.25, 1));
    const y = FLOOR + 0.15 + (WINDOW.sill + 0.2) * up;
    const torn = again ? 0 : ss(t, HERSELF - 1.6, HERSELF) * (1 - ss(t, HERSELF + 0.6, HERSELF + 1.6));
    // On the sill she turns, once, and looks at him; and the light is all behind her.
    const looksBack = again ? 0 : ss(t, STANDS, STANDS + 0.8);
    const off = ss(t, RUNS - 0.5, RUNS) * (again ? 0 : 1);
    const yaw = lerp(lerp(lerp(-0.9, -0.5, free), 2.3, off), -0.55, looksBack);
    this.alia.group.visible = !gone;
    this.alia.stand(x, y + (runs > 0 && runs < 1 ? Math.abs(Math.sin(time * 8)) * 0.2 : 0), z, yaw, -0.06 * (1 - free) + torn * 0.42 + (runs > 0 && up < 1 ? 0.18 : 0), torn * Math.sin(time * 7) * 0.05);
    const lifts = ss(t, FACES + 1, FACES + 2.4) * (1 - ss(t, HERSELF - 1.4, HERSELF - 0.4)) * (again ? 0 : 1);
    this.alia.arm!.rotation.set(-1.7 * lifts - 2.5 * torn - 0.35 * up, 0, -0.1 * lifts + 0.4 * torn - 1.15 * up);

    // Whose shadow it is; and that it cannot go where she goes.
    const holds = again ? ss(t, RESET + 3, TURN - 1) : 1 - ss(t, EMPTY - 0.6, EMPTY + 2.6);
        this.shadow.mesh.visible = holds > 0.01;
    this.shadow.mesh.material.opacity = 0.72 * holds;
    this.shadow.shape(lerp(-8.5, -6, runs), FLOOR + 0.3, lerp(25, 21, free) * (1 - 0.18 * (1 - holds)), runs * 0.3 + torn * 0.05 * Math.sin(time * 9), 1, time * lerp(1.2, 5, torn + runs * 0.5), lerp(0.8, 2.6, Math.max(free * 0.5, 1 - holds)));

    // Leto: he comes in, says it, and does not try to stop her.
    const comes = again ? 0 : ss(t, COMES, FACES);
    const leaves = ss(t, RESET - 6, RESET - 1);
    const lx = lerp(-31, -13, comes * (1 - leaves));
    const walking = (comes > 0 && comes < 1) || (leaves > 0 && leaves < 1);
    this.leto.group.visible = comes * (1 - leaves) > 0.02;
    this.leto.stand(lx, FLOOR + 0.15 + (walking ? Math.abs(Math.sin(time * 4.6)) * 0.12 : 0), 7, leaves > 0.01 ? -Math.PI / 2 : Math.PI / 2 + 0.25 + 0.35 * off, gone ? 0.14 * ss(t, EMPTY, EMPTY + 2) : 0.02);
    this.leto.arm!.rotation.set(-1.35 * ss(t, FACES + 0.4, FACES + 1.4) * (1 - ss(t, HERSELF, HERSELF + 1)), 0, 0);
  }

  /** A length of pale stuff over the window: hanging at one side of it, or blown in across the whole of it. */
  private hang(time: number, blow: number): void {
    const p = this.curtain.geometry.attributes.position as THREE.BufferAttribute;
    const { x: middle, sill, wide: open, tall } = WINDOW;
    const top = FLOOR + sill + tall - 0.1;
    const nx = 22;
    const ny = 16;
    for (let j = 0; j <= ny; j++) {
      const v = j / ny;
      for (let i = 0; i <= nx; i++) {
        const u = i / nx;
        const wide = lerp(3.4, open + 1.6, blow);
        // From the right-hand side of the window: in folds when it hangs, full when it blows in.
        const x = middle + open / 2 + 0.6 - u * wide;
        const fold = Math.sin(u * 26) * 0.55 * (1 - blow) + Math.sin(u * 7 + time * 3.4 - v * 3) * (0.2 + blow * 0.7) * v;
        const belly = blow * Math.sin(Math.PI * Math.min(v * 0.8 + 0.1, 1)) * (4.6 + Math.sin(time * 4.1) * 0.8) * (0.55 + 0.45 * Math.sin(Math.PI * u));
        p.setXYZ(j * (nx + 1) + i, x, top - v * lerp(tall + sill - 0.6, tall + 0.4, blow), BACK + 4.2 + fold + belly + v * v * blow * 1.6);
      }
    }
    p.needsUpdate = true;
    this.curtain.geometry.computeVertexNormals();
  }
}

const WARM = new THREE.Color('#ffc58a');
