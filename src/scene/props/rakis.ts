import * as THREE from 'three';
import { rng } from '../noise';
import { Fires, type FireSpot } from './fire';
import { buildShip } from './ships';
import { Kit } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';

/**
 * One wall of a gutted building, on the ground from (0, 0) along +X for `long`: piers with the
 * window openings between them, storey upon storey, broken off along the top where the rest came
 * down. `crest` says how high it still stands (0..1 of the building) at each point along it.
 */
function gutted(kit: Kit, at: [number, number], turn: number, long: number, bays: number, storeys: number, crest: (u: number) => number): void {
  const THICK = 0.075;
  const put = (x: number, w: number, y0: number, y1: number, jag = 0) => {
    const g = new THREE.BoxGeometry(w, 1, THICK);
    const p = g.attributes.position as THREE.BufferAttribute;
    // Snapped off, not sawn: one side of a broken top stands higher than the other.
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) < 0 ? y0 : y1 + (p.getX(i) > 0 ? jag : -jag));
    g.translate(x, 0, 0).rotateY(turn).translate(at[0], 0, at[1]);
    kit.add(g, '#ffffff');
  };
  const bay = long / bays;
  const pier = bay * 0.62;
  for (let i = 0; i <= bays; i++) {
    const top = crest(i / bays);
    put(i * bay, i === 0 || i === bays ? pier * 0.8 : pier, 0, Math.max(top, 0.06), 0.05 * Math.sin(i * 7.3 + turn * 3 + long));
  }
  for (let i = 0; i < bays; i++) {
    const top = Math.min(crest(i / bays), crest((i + 1) / bays));
    // The wall under each window, and the lintel that is the next one's sill.
    for (let k = 0; k <= storeys; k++) {
      const y = k / storeys;
      const y1 = y + (k === 0 ? 0.42 : 0.5) / storeys;
      if (y1 < top) put((i + 0.5) * bay, bay - pier, y, y1);
    }
  }
}

/** How strongly the fire inside lights each corner of a ruin: its inner faces, less the ones between. */
function hearth(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const lit = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const r = Math.hypot(p.getX(i), p.getZ(i)) || 1;
    const inward = -(p.getX(i) * n.getX(i) + p.getZ(i) * n.getZ(i)) / r;
    lit[i] = n.getY(i) > 0.8 ? 0.25 : THREE.MathUtils.clamp(inward * 1.3 + 0.12, 0, 1);
  }
  g.setAttribute('aFire', new THREE.BufferAttribute(lit, 1));
  return g;
}

/** The shapes the ruins come in, each a unit across and a unit high, open to the sky. */
function shells(): THREE.BufferGeometry[] {
  const h = 0.5;
  const walls = (kit: Kit, bays: number, storeys: number, crests: ((u: number) => number)[]) => {
    const from: [[number, number], number][] = [[[-h, h], 0], [[h, h], Math.PI / 2], [[h, -h], Math.PI], [[-h, -h], -Math.PI / 2]];
    from.forEach(([at, turn], i) => crests[i] && gutted(kit, at, turn, 1, bays, storeys, crests[i]));
  };
  const jag = (u: number, k: number) => 0.09 * Math.sin(u * 11 + k) + 0.06 * Math.sin(u * 23 + k * 2);
  // A block with its front half down; a tower with a corner torn out of it; walls left at an angle.
  const block = new Kit();
  walls(block, 5, 3, [
    (u) => 0.3 + 0.5 * Math.abs(u - 0.35) + jag(u, 1),
    (u) => 0.62 + 0.3 * u + jag(u, 2),
    (u) => 0.94 - 0.16 * u + jag(u, 3),
    (u) => 0.74 - 0.4 * u + jag(u, 4),
  ]);
  const tower = new Kit();
  walls(tower, 3, 7, [
    (u) => 0.4 + 0.5 * u * u + jag(u, 5) * 0.5,
    (u) => 0.93 + jag(u, 6) * 0.5,
    (u) => 0.95 - 0.1 * u + jag(u, 7) * 0.5,
    (u) => 0.84 - 0.44 * u + jag(u, 8) * 0.5,
  ]);
  const corner = new Kit();
  walls(corner, 4, 2, [(u) => 0.12 + jag(u, 9) * 0.4, (u) => 0.2 + 0.7 * u + jag(u, 10), (u) => 0.92 - 0.75 * u + jag(u, 11)]);
  // Floors that came down inside and lie where they stuck.
  block.add(new THREE.BoxGeometry(0.86, 0.035, 0.5), '#ffffff', { at: [-0.02, 0.3, -0.16], turn: [0.5, 0, 0.12] });
  corner.add(new THREE.BoxGeometry(0.7, 0.05, 0.44), '#ffffff', { at: [0.1, 0.2, -0.2], turn: [0.62, 0.2, -0.1] });
  return [block, tower, corner].map((kit) => hearth(kit.build()));
}

/** The temple of the priests of Rakis: a drum of arches with its dome burnt through to the ribs. */
function temple(): THREE.BufferGeometry {
  const kit = new Kit();
  const N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const stands = i < 10;
    const top = stands ? 0.5 : 0.18 + 0.16 * Math.abs(Math.sin(i * 5));
    kit.add(new THREE.BoxGeometry(0.09, top, 0.1), '#ffffff', { at: [Math.cos(a) * 0.5, top / 2, Math.sin(a) * 0.5], turn: [0, -a, 0] });
    if (!stands) continue;
    // The ring the dome stood on, and its ribs, some of them snapped.
    const b = ((i + 0.5) / N) * Math.PI * 2;
    if (i < 9) kit.add(new THREE.BoxGeometry(0.06, 0.06, 0.25), '#ffffff', { at: [Math.cos(b) * 0.5, 0.52, Math.sin(b) * 0.5], turn: [0, -b, 0] });
    const reach = [1, 0.62, 0.94, 1, 0.45, 0.88, 1, 0.7, 1, 0.38][i];
    const rib = new THREE.TorusGeometry(0.49, 0.02, 4, 9, (Math.PI / 2) * reach);
    kit.add(rib, '#ffffff', { at: [0, 0.54, 0], turn: [0, -a, 0] });
  }
  return hearth(kit.build());
}

/** Charred masonry with a fire behind it: black outside, lit from within, coals in the wreckage. */
function charred(): THREE.MeshStandardMaterial {
  const mat = surface({ grain: 'masonry', dust: 0.12, vertexColors: true, roughness: 1 });
  const drawn = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    drawn.call(mat, shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', 'attribute float aFire;\nvarying float vFire;\nvarying float vHigh;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFire = aFire;\nvHigh = position.y * length(instanceMatrix[1].xyz);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', 'varying float vFire;\nvarying float vHigh;\n#include <common>')
      .replace(
        '#include <emissivemap_fragment>',
        /* glsl */ `#include <emissivemap_fragment>
        {
          // Each ruin's fire is its own: some roar, some are nearly out.
          float blaze = air_n3(vSurf * 0.035 + vec3(0.0, uAirTime * 0.05, 0.0));
          blaze = smoothstep(0.3, 0.7, blaze) * (0.85 + 0.15 * sin(uAirTime * 7.0 + vSurf.x * 0.2) * sin(uAirTime * 4.3 + vSurf.z * 0.2));
          float lick = air_n3(vSurf * vec3(0.3, 0.16, 0.3) - vec3(0.0, uAirTime * 0.9, 0.0));
          float fall = exp(-max(vHigh, 0.0) * (0.1 + 0.08 * lick));
          totalEmissiveRadiance += mix(vec3(0.75, 0.075, 0.012), vec3(1.3, 0.48, 0.12), fall * lick) * vFire * vFire * fall * (0.22 + 1.5 * blaze);
          // Coals: clusters of small hot points low in the wreckage, breathing.
          float grit = air_n3(vSurf * 2.3) * 0.6 + air_n3(vSurf * 5.1) * 0.4;
          float bed = smoothstep(0.5, 0.75, air_n3(vSurf * 0.22 + 7.0)) * exp(-max(vHigh, 0.0) * 0.16);
          totalEmissiveRadiance += vec3(1.25, 0.3, 0.05) * smoothstep(0.6, 0.78, grit) * bed * (0.7 + 0.3 * sin(uAirTime * 1.7 + vSurf.x + vSurf.z));
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'charred';
  return mat;
}

/** How many of each shape stand in the ruins: blocks, towers, corners. */
const RUINS = [24, 10, 26];
const RUBBLE = 230;

/**
 * Rakis destroyed, in Heretics of Dune: the Honored Matres burn the planet to fused glass. The
 * city of Keen in ruins, its buildings gutted and alight inside, the priests' temple among them with
 * its dome burnt through, smoke over all, and their attack ships passing low over it in formation. Local frame as other pieces.
 */
export class RakisBurning {
  readonly group = new THREE.Group();
  private readonly fires: Fires;
  private readonly ships: { group: THREE.Group; engines: THREE.Object3D[]; offset: THREE.Vector3 }[] = [];
  private readonly tmp = new THREE.Vector3();
  private readonly heading = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly at = new THREE.Vector3();
  private debt = 0;

  constructor() {
    const rand = rng(15214);
    const burnt = charred();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    const c = new THREE.Color();
    const spots: FireSpot[] = [];
    const taken: [number, number, number][] = [[0, 0, 24]];
    const char = () => c.set('#77604f').offsetHSL(0, 0, (rand() - 0.5) * 0.07);

    const keep = new THREE.InstancedMesh(temple(), burnt, 1);
    keep.setMatrixAt(0, m.compose(at.set(0, -1, 0), q.identity(), size.set(40, 44, 40)));
    keep.setColorAt(0, c.set('#8a705c'));
    this.group.add(keep);
    spots.push({ x: 4, y: 4, z: -2, size: 13 }, { x: -9, y: 3, z: 6, size: 8 });

    shells().forEach((geo, kind) => {
      const mesh = new THREE.InstancedMesh(geo, burnt, RUINS[kind]);
      for (let i = 0; i < RUINS[kind]; i++) {
        const wide = kind === 1 ? 8 + rand() * 4 : 11 + rand() * 9;
        // Somewhere there is still room for it, close to the middle for choice.
        let x = 0;
        let z = 0;
        for (let k = 0; k < 40; k++) {
          const a = rand() * Math.PI * 2;
          const r = 24 + Math.pow(rand(), 0.8) * 76;
          x = Math.cos(a) * r * 1.2;
          z = Math.sin(a) * r * 0.75;
          if (taken.every(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) > tr + wide * 0.55)) break;
        }
        taken.push([x, z, wide * 0.55]);
        const h = [9 + rand() * 8, 22 + rand() * 16, 7 + rand() * 6][kind];
        // Leaning a little, as walls do when the floors behind them are gone.
        q.setFromEuler(e.set((rand() - 0.5) * 0.12, Math.round(rand() * 3) * (Math.PI / 2) + (rand() - 0.5) * 0.5, (rand() - 0.5) * 0.12));
        mesh.setMatrixAt(i, m.compose(at.set(x, -0.8, z), q, size.set(wide, h, wide * (0.75 + rand() * 0.4))));
        mesh.setColorAt(i, char());
        if (i % 4 === 0) spots.push({ x, y: 2.5, z, size: 5 + rand() * 5 });
      }
      this.group.add(mesh);
    });

    // What came down lies in drifts between them, hot underneath.
    const lump = hearth(new Kit().add(new THREE.DodecahedronGeometry(0.5, 0), '#ffffff').build());
    const under = lump.attributes.aFire as THREE.BufferAttribute;
    for (let i = 0; i < under.count; i++) under.setX(i, THREE.MathUtils.clamp(-lump.attributes.normal.getY(i) * 0.8 + 0.1, 0, 1));
    const rubble = new THREE.InstancedMesh(lump, burnt, RUBBLE);
    for (let i = 0; i < RUBBLE; i++) {
      const by = taken[Math.floor(rand() * taken.length)];
      const a = rand() * Math.PI * 2;
      const r = by[2] * (0.7 + rand() * 0.9);
      const s = 0.8 + Math.pow(rand(), 2) * 3.4;
      q.setFromEuler(e.set(rand() * 3, rand() * 3, rand() * 3));
      rubble.setMatrixAt(i, m.compose(at.set(by[0] + Math.cos(a) * r, s * 0.18, by[1] + Math.sin(a) * r), q, size.set(s * 1.4, s * 0.8, s)));
      rubble.setColorAt(i, char());
    }
    this.group.add(rubble);

    this.fires = new Fires(spots, 34);
    this.group.add(this.fires.group);

    // Three attack ships in a vee.
    for (const offset of [new THREE.Vector3(0, 0, 0), new THREE.Vector3(-26, 4, 20), new THREE.Vector3(-26, 4, -20)]) {
      const s = buildShip('lance');
      s.engineMat.color.set('#ffb08a').multiplyScalar(2.2);
      this.ships.push({ group: s.group, engines: s.engines, offset });
      this.group.add(s.group);
    }
  }

  update(time: number, dt: number, smoke: Particles, embers: Particles, exhaust: Particles): void {
    if (!this.group.visible) return;
    this.fires.update(time, dt, smoke, embers);
    // A long loop over the ruins and away, low and fast.
    const a = time * 0.32;
    const lead = this.tmp.set(Math.cos(a) * 190, 70 + Math.sin(a * 2) * 10, Math.sin(a) * 90);
    this.heading.set(-Math.sin(a) * 190, 0, Math.cos(a) * 90).normalize();
    const yaw = Math.atan2(-this.heading.z, this.heading.x);
    this.debt += dt * 30;
    const emit = Math.floor(this.debt);
    this.debt -= emit;
    for (const s of this.ships) {
      // Formation offsets are in the leader's frame: x along its heading, z to its side.
      this.side.set(-this.heading.z, 0, this.heading.x);
      s.group.position.copy(lead).addScaledVector(this.heading, s.offset.x).addScaledVector(this.side, s.offset.z);
      s.group.position.y += s.offset.y;
      s.group.rotation.set(0, yaw, -0.3);
      for (let e = 0; e < emit; e++) {
        const p = s.engines[e % s.engines.length].getWorldPosition(this.at);
        exhaust.emit(p.x, p.y, p.z, (Math.random() - 0.5) * 4, -6, (Math.random() - 0.5) * 4, 0.4, 1.1 + Math.random());
      }
    }
  }
}
