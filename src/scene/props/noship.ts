import * as THREE from 'three';
import { air } from '../air';
import { Kit, box, fin } from './kit';
import { surface } from './surface';

/** Makes a material go from sight as `veil` goes from 0 to 1: in patches, their edges alight. */
function vanishing<T extends THREE.Material>(mat: T, veil: THREE.IUniform<number>): T {
  const make = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    make.call(mat, shader, renderer);
    shader.uniforms.uVeil = veil;
    shader.uniforms.uVeilNoise = air.uNoise;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vVeilAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvVeilAt = vec2(position.x + position.z * 0.31, position.y + position.z * 0.23);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vVeilAt;
        uniform float uVeil;
        uniform sampler2D uVeilNoise;
        // Its own look at the noise, since not every material here has the air's.
        float veilAt(vec2 p) {
          vec2 i = floor(p) + 0.5;
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          #define look(d) texture2D(uVeilNoise, (i + d) / 256.0).r
          return mix(mix(look(vec2(0.0)), look(vec2(1.0, 0.0)), f.x), mix(look(vec2(0.0, 1.0)), look(vec2(1.0)), f.x), f.y);
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
        if (uVeil > 0.0) {
          float left = veilAt(vVeilAt * 0.09) * 0.6 + veilAt(vVeilAt * 0.31 + 40.0) * 0.4 - uVeil * 1.1 + 0.05;
          if (left < 0.0) discard;
          gl_FragColor.rgb += vec3(0.35, 0.6, 1.0) * (1.0 - smoothstep(0.0, 0.06, left)) * 1.3;
        }`,
      );
  };
  const key = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => `${key} vanishing`;
  return mat;
}

/**
 * The no-ship on Chapterhouse's landing field: a vessel no prescience can see, though eyes can.
 * Duncan Idaho and Sheeana are kept aboard it, and in it they escape at the end of Chapterhouse:
 * Dune. A long dark hull on landing struts, a lowered ramp, a few lit ports, and the faint
 * shimmer of the field that hides it from the mind's eye. Local frame as other pieces.
 */
export class NoShip {
  readonly group = new THREE.Group();
  private readonly field: THREE.MeshBasicMaterial;
  private readonly veiled = { value: 0 };
  private readonly solid: THREE.Mesh[] = [];

  constructor() {
    const hullMat = vanishing(surface({ grain: 'hull', scale: 2.4, vertexColors: true, metalness: 0.7, roughness: 0.3 }), this.veiled);
    const portMat = vanishing(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2b0').multiplyScalar(1.6) }), this.veiled);
    // A long hull, blunt astern and drawn to a point at the bow (+X), a little flattened.
    const profile = [
      [0, -88],
      [16, -86],
      [27, -70],
      [31, -40],
      [31, 0],
      [28, 36],
      [21, 64],
      [11, 84],
      [0, 96],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    const hullGeo = new THREE.LatheGeometry(profile, 32).rotateZ(-Math.PI / 2).scale(1, 0.78, 1);
    const kit = new Kit();
    const black = '#3a3e47';
    const seam = '#23262c';
    kit.add(hullGeo, black, { at: [0, 30, 0], smooth: true, shade: [0.6, 1.2] });
    // Long blades of armour laid along it, meeting at the bow; nothing on them to catch a signal.
    for (let i = 0; i < 9; i++) {
      const a = -0.35 + (i / 8) * (Math.PI + 0.7);
      const up = Math.sin(a);
      const out = Math.cos(a);
      kit.add(fin([[-74, 0], [34, 0], [58, -1.6], [30, 2.6], [-70, 2.6]], 1.6, 0.3), i % 2 ? black : seam, { at: [0, 30 + up * 23.6, out * 30.2], turn: [Math.PI / 2 - a, 0, 0] });
    }
    // The spine and its vanes, where the no-field is made.
    kit.add(fin([[-66, 0], [52, -3], [34, 5], [-50, 7]], 7, 0.6), black, { at: [-6, 50, 0], shade: [0.7, 1.25] });
    for (let i = 0; i < 7; i++) kit.add(fin([[4, 0], [-4, 0], [-10, 15 - i], [-7, 15.5 - i]], 1.2, 0.2), seam, { at: [-58 + i * 13, 54, 0] });
    kit.pair(fin([[14, 0], [-14, 0], [-30, 20], [-22, 21]], 2, 0.4), black, { at: [-62, 40, 18], turn: [0.95, 0, 0] });
    // Engines astern.
    for (const [y, z] of [[34, 9], [34, -9], [22, 0]]) kit.add(new THREE.CylinderGeometry(6, 7, 14, 18, 1, true).rotateZ(Math.PI / 2), seam, { at: [-86, y, z], smooth: true });
    // Struts: a leg, a brace and a broad foot at each.
    for (const [x, z] of [[-52, 18], [0, 24], [52, 18]]) {
      kit.pair(box(3.2, 20, 3.6), seam, { at: [x, 6, z], turn: [0.12, 0, 0] });
      kit.pair(box(1.8, 18, 1.8), seam, { at: [x - 5, 7, z - 2], turn: [0.12, 0, -0.45] });
      kit.pair(new THREE.CylinderGeometry(4, 5.4, 1.8, 14), seam, { at: [x, 0.4, z + 1.4] });
    }
    // A ramp let down from its flank, lit at the door.
    kit.add(box(12, 1.2, 34), seam, { at: [20, 9, 40], turn: [0.42, 0, 0] });
    for (const s of [-1, 1]) kit.add(box(0.5, 1.6, 34), black, { at: [20 + s * 6, 10, 40], turn: [0.42, 0, 0] });
    kit.add(box(13, 9.5, 3), seam, { at: [20, 19, 29], turn: [-0.25, 0, 0] });
    const hull = kit.mesh(hullMat);
    this.group.add(hull);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), portMat);
    door.position.set(20, 18.8, 30.7);
    door.rotation.x = -0.25;
    this.group.add(door);
    // Ports along the flanks.
    const ports = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 1, 0.6), portMat, 36);
    const m = new THREE.Matrix4();
    for (let i = 0; i < 36; i++) {
      const side = i < 18 ? 1 : -1;
      const x = ((i % 18) / 17) * 110 - 60;
      // On the flank, just above the widest line of the hull at this point along it.
      const r = 31 * Math.sqrt(Math.max(1 - (Math.max(x, 0) / 96) ** 2, 0.05));
      ports.setMatrixAt(i, m.makeTranslation(x, 33, side * r * 0.99));
    }
    this.group.add(ports);
    this.solid.push(hull, door, ports);
    // The no-field: a faint shell that wavers.
    this.field = new THREE.MeshBasicMaterial({
      color: '#9cc4ff',
      transparent: true,
      opacity: 0.05,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shell = new THREE.Mesh(hullGeo.clone().scale(1.04, 1.06, 1.06), this.field);
    shell.position.y = 30;
    this.group.add(shell);
  }

  /** 0 in plain sight, 1 with its field up and nothing to be seen where it is. */
  veil(k: number): void {
    this.veiled.value = k;
    for (const m of this.solid) {
      m.visible = k < 1;
      m.castShadow = k < 0.5 && m === this.solid[0];
    }
  }

  update(time: number): void {
    if (!this.group.visible) return;
    const k = this.veiled.value;
    if (k > 0) {
      // The field flares as it closes over the ship, and then there is not even that.
      this.field.opacity = 0.14 * Math.sin(Math.PI * k);
      return;
    }
    this.field.opacity = 0.02 + 0.025 * (0.5 + 0.5 * Math.sin(time * 1.7) * Math.sin(time * 0.53));
  }
}
