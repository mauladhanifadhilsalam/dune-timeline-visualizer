import * as THREE from 'three';
import { haloTexture } from '../halo';
import { Kit, batter, box } from './kit';
import { Procession } from './procession';
import { FOOT, buildOutcrops, outcropRadius, type Outcrop } from './rocks';
import { surface } from './surface';

const ROCK: Outcrop = { x: 0, z: 0, r: 72, height: 40, kind: 'mesa', angle: 0, seed: 7.3 };
/** The piece's origin sits on the sand; the rock's foot goes below it. */
const SAND = -2;

/**
 * The cleft stands on the talus where it meets the sand, so it lies on the rock rather than
 * floating off it: this is where, in the sietch's frame.
 */
export const SIETCH_MOUTH = (() => {
  const yFrac = FOOT / (ROCK.height + FOOT);
  return { x: outcropRadius(ROCK, 0, yFrac) + yFrac * ROCK.height * 0.04 + 0.5, y: SAND, z: 0 };
})();

/**
 * A sietch: a Fremen cave-warren in a rock outcrop. Its mouth is a dark cleft at the foot with the
 * glow of glowglobes deep inside, and a band of Fremen comes in off the sand in file, in the
 * sandwalk. Local frame as other pieces; the mouth faces +X, where the band comes from.
 */
export class Sietch {
  readonly group = new THREE.Group();
  readonly band: Procession;

  constructor() {
    this.group.add(buildOutcrops([ROCK], () => SAND));
    // The cleft leans back with the slope.
    const face = SIETCH_MOUTH.x - 0.5;
    // Glowglobe light lying on the passage floor, and dark above it.
    const cleft = new THREE.RingGeometry(0.01, 9, 32, 6, 0, Math.PI);
    const p = cleft.attributes.position as THREE.BufferAttribute;
    const shade = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const dark = new THREE.Color('#0b0705');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const r = Math.hypot(x, y) / 9;
      // The cleft is a crack in rock, not an arch: its edge is ragged.
      const k = 1 - 0.13 * r ** 4 * Math.abs(Math.sin(Math.atan2(y, x) * 9) + Math.sin(Math.atan2(y, x) * 23) * 0.5);
      p.setXY(i, x * k, y * k * 1.5);
      c.set('#ff9d4a').multiplyScalar(1.3).lerp(dark, THREE.MathUtils.smoothstep(r + (y / 9) * 0.35, 0.02, 0.85)).toArray(shade, i * 3);
    }
    cleft.setAttribute('color', new THREE.BufferAttribute(shade, 3));
    cleft.rotateX(-0.49).rotateY(Math.PI / 2);
    const mouth = new THREE.Mesh(cleft, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mouth.position.set(face + 0.5, SAND, 0);
    // Jambs of living rock either side, a lintel fallen across, and worn steps up from the sand.
    const kit = new Kit();
    for (const s of [-1, 1]) {
      kit.add(batter(7, 6, 15, 3.4, 3), '#8a5a3c', { at: [face - 0.6, SAND - 2, s * 10.6], turn: [s * -0.12, s * 0.3, 0.42], shade: [0.6, 1.1] });
      kit.add(new THREE.DodecahedronGeometry(3.4, 0), '#7a4f36', { at: [face + 4.5, SAND, s * 13.5], scale: [1.2, 0.7, 1], turn: [0.4, s, 0] });
    }
    kit.add(batter(6, 20, 4, 4.4, 17), '#8a5a3c', { at: [face - 7.4, SAND + 11.6, 0], turn: [0.07, 0, 0.42], shade: [0.55, 1.05] });
    for (let i = 0; i < 3; i++) kit.add(box(3.4, 0.7, 13 - i), '#a06c48', { at: [face + 4.6 - i * 2, SAND + 0.2 + i * 0.6, 0] });
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: haloTexture(),
        color: new THREE.Color('#ffa65a').multiplyScalar(0.8),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    glow.position.set(face + 0.6, SAND + 6.4, 1.6);
    glow.scale.setScalar(6);
    this.group.add(mouth, glow, kit.mesh(surface({ grain: 'stone', scale: 1.4, dust: 0.5, vertexColors: true, roughness: 0.95 })));

    this.band = new Procession({
      count: 8,
      spacing: 9,
      scale: 5,
      cloak: '#3b2d22',
      route: [
        [face + 210, 95],
        [face + 140, 50],
        [face + 70, 14],
        [face + 3, 0],
      ],
      duration: 55,
      sandwalk: true,
    });
    this.group.add(this.band.group);
  }

  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    this.band.fit(center, quat);
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.band.update(time);
  }
}
