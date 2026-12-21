import * as THREE from 'three';
import { rng } from '../noise';
import { Fires, type FireSpot } from './fire';
import { buildShip } from './ships';
import { Kit } from './kit';
import type { Particles } from './particles';
import { surface } from './surface';

const RUINS = 60;

/**
 * Rakis destroyed, in Heretics of Dune: the Honored Matres burn the planet to fused glass. The
 * city of Keen in ruins, broken blocks glowing in a fire that spreads through them, smoke over all,
 * and their attack ships passing low over it in formation. Local frame as other pieces.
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
    // Broken blocks: what is left of the old town, low and jagged, charred.
    const shell = new Kit();
    for (const [x, z, w, d, h] of [[0, 0.44, 1, 0.12, 1], [0.44, 0, 0.12, 1, 0.72], [-0.44, -0.1, 0.12, 0.8, 0.5], [0.1, -0.44, 0.7, 0.12, 0.34]]) {
      // Walls left standing round nothing, broken off along ragged tops.
      const wall = new THREE.BoxGeometry(w, 1, d, 5, 1, 1).translate(0, 0.5, 0);
      const p = wall.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.5) p.setY(i, h * (0.62 + 0.5 * Math.abs(Math.sin((p.getX(i) + p.getZ(i)) * 23 + x * 9))));
      shell.add(wall, '#ffffff', { at: [x, 0, z], shade: [0.55, 1.1] });
    }
    shell.add(new THREE.DodecahedronGeometry(0.3, 0), '#ffffff', { at: [0.1, 0.08, 0.05], scale: [1.3, 0.6, 1.1] });
    const burnt = surface({ grain: 'masonry', dust: 0.1, vertexColors: true, roughness: 1, side: THREE.DoubleSide });
    const drawn = burnt.onBeforeCompile;
    burnt.onBeforeCompile = (shader, renderer) => {
      drawn.call(burnt, shader, renderer);
      // Still alight inside, so the walls read against the smoke.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Heat showing through in fine cracks, over a dull glow where the fire is.
        vec3 cp = vSurf * 0.7 + (air_n3(vSurf * 0.5) - 0.5) * 1.6;
        float crack = 1.0 - abs(air_n3(cp) * 2.0 - 1.0);
        float heat = smoothstep(0.4, 0.72, air_n3(vSurf * 0.09));
        totalEmissiveRadiance += vec3(1.0, 0.2, 0.035) * (0.04 + heat * (0.17 + 0.32 * smoothstep(0.93, 1.0, crack)));`,
      );
    };
    burnt.customProgramCacheKey = () => 'ruins';
    const ruins = new THREE.InstancedMesh(shell.build(), burnt, RUINS);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const c = new THREE.Color();
    const spots: FireSpot[] = [];
    for (let i = 0; i < RUINS; i++) {
      const a = rand() * Math.PI * 2;
      const r = Math.pow(rand(), 0.7) * 95;
      const x = Math.cos(a) * r * 1.2;
      const z = Math.sin(a) * r * 0.7;
      const h = 3 + rand() * 16;
      // Leaning, as walls do when the floors behind them are gone.
      q.setFromEuler(new THREE.Euler((rand() - 0.5) * 0.35, rand() * Math.PI, (rand() - 0.5) * 0.35));
      m.compose(new THREE.Vector3(x, -6, z), q, new THREE.Vector3(6 + rand() * 12, h + 6, 6 + rand() * 12));
      ruins.setMatrixAt(i, m);
      ruins.setColorAt(i, c.set('#7d5c49').offsetHSL(0, 0, (rand() - 0.5) * 0.08));
      if (i % 6 === 0) spots.push({ x, y: h * 0.7, z, size: 6 + rand() * 6 });
    }
    this.fires = new Fires(spots, 34);
    this.group.add(ruins, this.fires.group);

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
