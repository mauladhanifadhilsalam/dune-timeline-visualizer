import * as THREE from 'three';
import { AIR_GLSL, breathe } from '../air';
import { duneHeight, riverGround } from '../desert';
import { RIVER_POINTS, type RiverCourse } from '../ecology';
import { Kit, batter, box, glow, lights } from './kit';
import { LETO_LENGTH, LetoBody } from './leto';
import { surface } from './surface';

/**
 * The course in the piece's local frame (x along the path, -z away from it): a U opening away from
 * the path. It comes down out of the background on the right toward the viewer, bends nearest the
 * path, and runs back out on the left. Seen from the low camera a river across the view is a thin
 * stripe; one coming at it reads as a river. It never runs alongside the path, which elsewhere
 * bends back toward it.
 */
const COURSE: [number, number][] = [
  [230, -200],
  [170, -110],
  [100, -10],
  [40, 65],
  [0, 95],
  [-60, 90],
  [-140, 55],
  [-220, 10],
];
/**
 * Where the bridge crosses: on the left arm, well to the side of the event's light and label, which
 * stand in the middle of the view; and on the left, because the event's card covers the right. Far
 * enough up the arm that Leto II's body, carried down toward the bend from it, lies in open water
 * left of his death's light and name rather than behind them.
 */
const BRIDGE: [number, number] = [-172, 37];
const HALF_WIDTH = 21;
const BANK = 34;
/** The bridge: deck height above the water, and how far out its abutments stand from its middle. */
const DECK_Y = 14;
/** The bridge deck's width, between its parapets' outer faces: whatever crosses it must fit. */
export const DECK_WIDTH = 10;
const ABUTMENT = 47;
/** The Royal Road: half its width, its run either side of the bridge, and its ramps up to the deck. */
const ROAD_HALF = 6;
const ROAD_BACK = 260;
const ROAD_FRONT = 150;
const RAMP = 70;
const ROAD_STEPS = 44;

/**
 * The bridge and the Royal Road through it, in the piece's frame: fixed by the course, so placement
 * can know the road's ground before anything is built. The road runs straight along the deck, from
 * deep inside the U, across the river and on toward the path, so whoever walks it comes toward the
 * viewer. The river flows down the left arm, round the bend and away up the right, so what falls
 * from the bridge drifts toward the bend, in open water in front of everything.
 */
export const RIVER_ROAD = (() => {
  const curve = new THREE.CatmullRomCurve3(COURSE.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  let best = 0;
  let bestD = Infinity;
  const p = new THREE.Vector3();
  for (let i = 0; i <= 400; i++) {
    curve.getPointAt(i / 400, p);
    const d = Math.hypot(p.x - BRIDGE[0], p.z - BRIDGE[1]);
    if (d < bestD) {
      bestD = d;
      best = i / 400;
    }
  }
  const at = curve.getPointAt(best);
  // Against course order: the course runs right to left.
  const flow = curve.getTangentAt(best).setY(0).normalize().negate();
  // The deck runs across the flow; the road's "back" end is the one away from the path.
  const deck = new THREE.Vector3(flow.z, 0, -flow.x);
  if (deck.z > 0) deck.negate();
  const point = (t: number): [number, number] => [at.x + deck.x * t, at.z + deck.z * t];
  return { curve, at, flow, deck, point, from: point(ROAD_BACK), to: point(-ROAD_FRONT) };
})();
const TROUT = 72;
/** Seconds for the sandtrout to spread from the body and fade. */
const SPREAD = 16;

/** Circles covering the course (river plus banks) and the road's ends, for placement. */
export const RIVER_FOOTPRINT = [
  ...COURSE.map(([x, z]) => ({ x, z, r: HALF_WIDTH + BANK })),
  ...[RIVER_ROAD.from, RIVER_ROAD.to].map(([x, z]) => ({ x, z, r: 22 })),
];

/**
 * The Idaho River in God Emperor of Dune: Leto II's wedding procession crosses it on the Royal
 * Road, the bridge is cut with a lasgun, and the God Emperor falls into the water, which is death to
 * the sandtrout skin. His body breaks apart, the sandtrout spreading away into the current. The
 * terrain shader levels the plain and cuts the channel; this draws the water, the road, the bridge
 * (whole, then cut), his body and the trout.
 */
export class IdahoRiver {
  readonly group = new THREE.Group();
  private readonly curve: THREE.CatmullRomCurve3;
  private readonly water: THREE.Mesh;
  private readonly waterTime = { value: 0 };
  /** 0 a river, 1 a few pools standing in its bed. */
  private readonly failing = { value: 0 };
  private readonly bridge = new THREE.Group();
  /** The bridge as it stands until the ambush, and as the lasgun leaves it. */
  private readonly whole = new THREE.Group();
  private readonly cut = new THREE.Group();
  private broken = true;
  /** How much of Leto II's body, and the sandtrout, the river has carried off. */
  private gone = 0;
  private readonly body = new LetoBody();
  private readonly trout: THREE.InstancedMesh;
  private readonly troutSeed: { angle: number; reach: number; offset: number; size: number }[] = [];
  private readonly flow = RIVER_ROAD.flow;
  private readonly bridgeAt = RIVER_ROAD.at;
  private readonly road: THREE.Mesh;
  private levelLocal = 0;
  private center = new THREE.Vector3(NaN, 0, 0);
  private quat = new THREE.Quaternion();
  /** World-space course for the terrain, set by fit(). */
  course: Omit<RiverCourse, 'amount'> | null = null;
  /** The Royal Road's two ends in the world, for the forest to be cleared along it; set by fit(). */
  roadEnds: [THREE.Vector2, THREE.Vector2] | null = null;
  private readonly m = new THREE.Matrix4();
  private readonly q = new THREE.Quaternion();
  private readonly v = new THREE.Vector3();

  constructor() {
    this.curve = RIVER_ROAD.curve;

    // Water: a ribbon along the curve, fading out at both ends so the river has no hard edges.
    const N = 160;
    const pos = new Float32Array((N + 1) * 2 * 3);
    const col = new Float32Array((N + 1) * 2 * 4);
    // How far across the river, -1 to 1, and how far down it.
    const reach = new Float32Array((N + 1) * 2 * 2);
    const long = this.curve.getLength();
    const idx: number[] = [];
    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    const water = new THREE.Color('#4f8f98');
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      this.curve.getPointAt(u, p);
      this.curve.getTangentAt(u, t);
      const sx = -t.z;
      const sz = t.x;
      const w = HALF_WIDTH + 1.5;
      pos.set([p.x + sx * w, 0, p.z + sz * w, p.x - sx * w, 0, p.z - sz * w], i * 6);
      const a = THREE.MathUtils.smoothstep(u, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(u, 0.9, 1));
      col.set([water.r, water.g, water.b, a * 0.94, water.r, water.g, water.b, a * 0.94], i * 8);
      reach.set([1, u * long, -1, u * long], i * 4);
      if (i < N) {
        const k = i * 2;
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    geo.setAttribute('aReach', new THREE.BufferAttribute(reach, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      roughness: 0.5,
      metalness: 0,
      depthWrite: false,
    });
    mat.onBeforeCompile = (shader) => {
      breathe(shader);
      shader.uniforms.uTime = this.waterTime;
      shader.uniforms.uFailing = this.failing;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aReach;\nvarying vec2 vReach;\nvarying vec2 vRipple;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReach = aReach;\nvRipple = (modelMatrix * vec4(position, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vReach;\nvarying vec2 vRipple;\nuniform float uTime;\nuniform float uFailing;\n${AIR_GLSL}`)
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          // Threads of silt and foam drawn out along the current.
          vec2 wp = vRipple * 0.08;
          float silt = air_n2(wp * vec2(1.0, 0.4) + uTime * 0.04) * 0.6 + air_n2(wp * 3.1 - uTime * 0.07) * 0.4;
          diffuseColor.rgb *= 0.62 + 0.5 * silt;
          // As it fails it draws in from its banks, wanders, and at last only stands in the deep places.
          if (uFailing > 0.0) {
            float deep = air_n2(vec2(vReach.y * 0.021 + 3.0, 2.0));
            float width = mix(1.0, -0.3 + 1.05 * smoothstep(0.3, 0.75, deep), smoothstep(0.0, 1.0, uFailing));
            float bend = (air_n2(vec2(vReach.y * 0.03, 9.0)) - 0.5) * 0.9 * uFailing;
            float shore = width - abs(vReach.x - bend) + (air_n2(vRipple * 0.16) - 0.5) * 0.35 * uFailing;
            diffuseColor.a *= smoothstep(0.0, 0.06, shore);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.12, 0.07), uFailing * 0.75);
            if (diffuseColor.a < 0.01) discard;
          }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          // Small moving ripples, in two trains, finer than the river's own bends.
          vec2 rp = vRipple * 0.55;
          float e = 0.12;
          // Far off they are too fine to see one by one, and the water lies smooth.
          float calm = 1.0 - smoothstep(0.12, 0.9, length(fwidth(vRipple)));
          #define swell(p) (air_n2((p) + uTime * vec2(0.5, 0.35)) + 0.55 * air_n2((p) * 2.3 - uTime * vec2(0.45, 0.8)))
          float h0 = swell(rp);
          vec3 lap = vec3(h0 - swell(rp + vec2(e, 0.0)), 0.0, h0 - swell(rp + vec2(0.0, e))) / e;
          normal = normalize(normal + (viewMatrix * vec4(lap * (0.02 + 0.13 * calm), 0.0)).xyz);`,
        )
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          // The sky lying in the water, more of it the lower one looks; and the sun as a broken
          // path of glints rather than one white glare over the bridge and all that crosses it.
          vec3 glass = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          float facing = max(dot(normal, geometryViewDir), 0.0);
          float lie = 0.04 + 0.42 * pow(1.0 - facing, 4.0);
          reflectedLight.directSpecular *= 0.06;
          reflectedLight.directDiffuse *= 1.0 - lie;
          reflectedLight.indirectDiffuse *= 1.0 - lie;
          reflectedLight.indirectSpecular += min(skyAt(normalize(vec3(glass.x, abs(glass.y), glass.z))), vec3(1.1)) * lie;
          reflectedLight.indirectSpecular += uSunLight * 0.16 * pow(max(dot(glass, uSunDir), 0.0), 260.0);`,
        );
    };
    this.water = new THREE.Mesh(geo, mat);
    this.water.renderOrder = 1;
    this.group.add(this.water);

    // The bridge across: whole until the ambush; then its middle span cut away, one slab lying in
    // the river.
    const stone = surface({ grain: 'masonry', scale: 0.9, dust: 0.3, vertexColors: true, roughness: 0.85 });
    const pale = '#b09a7c';
    const dark = '#86725a';
    const deckY = DECK_Y;
    // Piers with cutwaters, and abutments on the banks, standing whether it is cut or not.
    const piers = new Kit();
    for (const s of [-1, 1]) {
      piers.add(batter(7, 10.4, deckY + 8, 5.4, 9), pale, { at: [s * 19, -8, 0], shade: [0.4, 1.02] });
      for (const z of [-1, 1]) piers.add(batter(5, 5, deckY * 0.62 + 8, 3.6, 3.6), dark, { at: [s * 19, -8, z * 5], turn: [0, Math.PI / 4, 0], shade: [0.4, 1.05] });
      piers.add(box(8, 1.6, 11.4), dark, { at: [s * 19, deckY - 2.2, 0], shade: [0.7, 1.1] });
      piers.add(batter(10.5, 14, deckY + 10, 9, 12.4), pale, { at: [s * ABUTMENT, -10, 0], shade: [0.4, 1.02] });
      // A pylon either side of the road at each end, with a lamp on it.
      for (const z of [-1, 1]) {
        piers.add(batter(3.4, 3, deckY + 21, 2.2, 2), pale, { at: [s * (ABUTMENT + 1), -10, z * 6.3], shade: [0.5, 1.06] });
        piers.add(box(3, 0.8, 2.8), dark, { at: [s * (ABUTMENT + 1), deckY + 11.3, z * 6.3] });
      }
    }
    this.bridge.add(piers.mesh(stone));
    const lampAt = [-1, 1].flatMap((s) => [-1, 1].map((z) => new THREE.Vector3(s * (ABUTMENT + 1), deckY + 12.6, z * 6.3)));
    this.bridge.add(lights(lampAt, new THREE.SphereGeometry(0.8, 10, 8), glow('#ffd9a0', 1.9)));
    /** A length of deck from `x0` to `x1` with its parapets, and the arch rings that carry it. */
    const deck = (kit: Kit, x0: number, x1: number, arches: number[]) => {
      const w = x1 - x0;
      const x = (x0 + x1) / 2;
      kit.add(box(w, 3, DECK_WIDTH), pale, { at: [x, deckY, 0], shade: [0.62, 1.04] });
      for (const z of [-1, 1]) {
        kit.add(box(w, 1.7, 0.8), pale, { at: [x, deckY + 2.35, z * 4.6], shade: [0.8, 1.05] });
        kit.add(box(w, 0.5, 1.2), dark, { at: [x, deckY + 3.4, z * 4.6] });
        for (let p = x0 + 2; p < x1 - 1; p += 5) kit.add(box(0.9, 2.6, 1.2), dark, { at: [p, deckY + 2.6, z * 4.7] });
      }
      for (const c of arches) {
        for (const z of [-3.6, 0, 3.6]) kit.add(new THREE.TorusGeometry(15, 1.1, 5, 16, Math.PI * 0.5).rotateZ(Math.PI * 0.25).scale(1, 0.62, 1.5), dark, { at: [c, deckY - 11, z], shade: [0.6, 1.05] });
      }
    };
    const whole = new Kit();
    deck(whole, -47, 47, [0, -34, 34]);
    this.whole.add(whole.mesh(stone));
    const cut = new Kit();
    for (const s of [-1, 1]) {
      deck(cut, s > 0 ? 9 : -47, s > 0 ? 47 : -9, [s * 34]);
      cut.add(box(4, 3.4, 9), dark, { at: [s * 10, deckY - 0.4, 0], turn: [0, 0, s * 0.35] }); // broken, sagging end
    }
    cut.add(box(17, 2.6, DECK_WIDTH), pale, { at: [2, 0.2, 6], turn: [0.1, 0.2, 0.42] }); // the cut span, fallen
    cut.add(box(6, 2, 4), dark, { at: [-9, -0.4, 9], turn: [0.4, 0.8, 0.2] });
    this.cut.add(cut.mesh(stone));
    // The lasgun's cut, still glowing along both broken ends.
    const seared = glow('#ff6a2a', 1.1);
    for (const s of [-1, 1]) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.5, DECK_WIDTH * 0.92), seared);
      edge.position.set(s * 8.2, deckY - 1.2, 0);
      this.cut.add(edge);
    }
    this.bridge.add(this.whole, this.cut);
    this.group.add(this.bridge);

    // Leto II's body in the water below the bridge, the same body that rode the Royal Cart over it.
    this.group.add(this.body.group);

    // Sandtrout leaving the body.
    this.trout = new THREE.InstancedMesh(
      new THREE.SphereGeometry(1, 8, 6).scale(1.3, 0.35, 0.8),
      new THREE.MeshStandardMaterial({ color: '#3a2d24', roughness: 0.7 }),
      TROUT,
    );
    for (let i = 0; i < TROUT; i++) {
      this.troutSeed.push({
        angle: Math.random() * Math.PI * 2,
        reach: 10 + Math.random() * 30,
        offset: Math.random() * SPREAD,
        // Small beside his body, but not so small that the swarm leaving it vanishes from the path.
        size: 0.42 + Math.random() * 0.48,
      });
    }
    this.trout.frustumCulled = false;
    this.group.add(this.trout);

    // The Royal Road: a paved causeway either side of the bridge, its sides walled down to the
    // ground, rising on ramps to the deck. Heights are filled in by fit(), once the ground is known.
    const strips = 2;
    const perStep = 4; // top-left, top-right, foot-left, foot-right
    const rpos = new Float32Array(strips * (ROAD_STEPS + 1) * perStep * 3);
    const rcol = new Float32Array(rpos.length);
    const ridx: number[] = [];
    const paving = new THREE.Color('#b3a07f');
    const wall = new THREE.Color('#7d6b55');
    for (let k = 0; k < strips; k++) {
      for (let i = 0; i <= ROAD_STEPS; i++) {
        const v = (k * (ROAD_STEPS + 1) + i) * perStep;
        paving.toArray(rcol, v * 3);
        paving.toArray(rcol, (v + 1) * 3);
        wall.toArray(rcol, (v + 2) * 3);
        wall.toArray(rcol, (v + 3) * 3);
        if (i === ROAD_STEPS) continue;
        const n = v + perStep;
        ridx.push(v, n, v + 1, v + 1, n, n + 1); // paving
        ridx.push(v + 2, n + 2, v, v, n + 2, n); // left wall
        ridx.push(v + 1, n + 1, v + 3, v + 3, n + 1, n + 3); // right wall
      }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.BufferAttribute(rpos, 3));
    roadGeo.setAttribute('color', new THREE.BufferAttribute(rcol, 3));
    roadGeo.setIndex(ridx);
    this.road = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true, side: THREE.DoubleSide }),
    );
    this.road.frustumCulled = false;
    this.group.add(this.road);
  }

  /** Ground height at a local point, with the plain and the channel cut, in local units. Valid after fit(). */
  groundAt(x: number, z: number): number {
    const w = this.v.set(x, 0, z).applyQuaternion(this.quat).add(this.center);
    return (this.course ? riverGround(w.x, w.z, this.course) : duneHeight(w.x, w.z)) - this.center.y;
  }

  /**
   * Height of the Royal Road's surface at a local point on it: the deck over the river, ramps up to
   * it from either bank, and the ground (never below it) beyond. Valid after fit().
   */
  roadY(x: number, z: number): number {
    const t = Math.abs((x - this.bridgeAt.x) * RIVER_ROAD.deck.x + (z - this.bridgeAt.z) * RIVER_ROAD.deck.z);
    const top = this.levelLocal + DECK_Y + 1.5;
    if (t <= ABUTMENT) return top;
    const ground = this.groundAt(x, z) + 0.3;
    const ramp = top + (ground - top) * THREE.MathUtils.smoothstep(t, ABUTMENT, ABUTMENT + RAMP);
    return Math.max(ground, ramp);
  }

  /** The road's route through the bridge, from its back end to its front, for those who walk it. */
  roadRoute(): [number, number][] {
    return [RIVER_ROAD.point(ROAD_BACK), RIVER_ROAD.point(0), RIVER_ROAD.point(-ROAD_FRONT)];
  }

  private fitRoad(): void {
    const pos = this.road.geometry.attributes.position as THREE.BufferAttribute;
    const { deck, flow, at } = RIVER_ROAD;
    // Either side of the bridge: up from the ground, where the terrain has it painted, to the abutment.
    const runs: [number, number][] = [
      [ABUTMENT + RAMP, ABUTMENT - 2],
      [-(ABUTMENT + RAMP), -(ABUTMENT - 2)],
    ];
    runs.forEach(([t0, t1], k) => {
      for (let i = 0; i <= ROAD_STEPS; i++) {
        const t = t0 + ((t1 - t0) * i) / ROAD_STEPS;
        const cx = at.x + deck.x * t;
        const cz = at.z + deck.z * t;
        const v = (k * (ROAD_STEPS + 1) + i) * 4;
        for (const [j, side] of [
          [0, -1],
          [1, 1],
        ] as const) {
          const x = cx + flow.x * side * ROAD_HALF;
          const z = cz + flow.z * side * ROAD_HALF;
          const y = this.roadY(cx, cz);
          pos.setXYZ(v + j, x, y, z);
          pos.setXYZ(v + 2 + j, x, Math.min(this.groundAt(x, z), y) - 1.5, z);
        }
      }
    });
    pos.needsUpdate = true;
    this.road.geometry.computeVertexNormals();
    this.road.geometry.computeBoundingSphere();
  }

  /** Set the water level and the world course once the piece's place is known. */
  fit(center: THREE.Vector3, quat: THREE.Quaternion): void {
    // Layout runs every frame of a scale morph; only a real move needs the ground re-read.
    if (center.distanceTo(this.center) < 0.5 && quat.angleTo(this.quat) < 1e-4) return;
    this.center = center.clone();
    this.quat = quat.clone();
    // The water sits just under the lowest ground along the course, so it never floats.
    const p = new THREE.Vector3();
    let low = Infinity;
    for (let i = 0; i <= 120; i++) {
      this.curve.getPointAt(i / 120, p);
      p.applyQuaternion(quat).add(center);
      low = Math.min(low, duneHeight(p.x, p.z));
    }
    const level = low - 1.5;
    this.levelLocal = level - center.y;
    this.water.position.y = this.levelLocal - 3.6 * this.failing.value;

    const points: THREE.Vector2[] = [];
    for (let i = 0; i < RIVER_POINTS; i++) {
      this.curve.getPointAt(i / (RIVER_POINTS - 1), p);
      p.applyQuaternion(quat).add(center);
      points.push(new THREE.Vector2(p.x, p.z));
    }
    this.course = { points, halfWidth: HALF_WIDTH, bank: BANK, level };
    const end = ([x, z]: [number, number]) => {
      const w = new THREE.Vector3(x, 0, z).applyQuaternion(quat).add(center);
      return new THREE.Vector2(w.x, w.z);
    };
    this.roadEnds = [end(RIVER_ROAD.from), end(RIVER_ROAD.to)];
    this.fitRoad();

    // Bridge where the river runs toward the viewer, deck across it.
    this.bridge.position.set(this.bridgeAt.x, this.levelLocal, this.bridgeAt.z);
    // Deck (local X of the bridge) across the flow: rotation.y = θ sends +X to (cos θ, -sin θ),
    // which with θ = atan2(fx, fz) is (fz, -fx), perpendicular to the flow (fx, fz).
    this.bridge.rotation.y = Math.atan2(this.flow.x, this.flow.z);

    // His body from just below the bridge, face first, carried downstream: riding high in the
    // current so it reads from the path, the tail sinking and swung a little by the water.
    this.q.setFromUnitVectors(new THREE.Vector3(0, 0, 1), this.flow);
    this.body.lay(({ along, r }, i, at, way) => {
      at.copy(this.bridgeAt).addScaledVector(this.flow, 10 + LETO_LENGTH - along);
      // Swung by the water in proportion to his girth, and sinking toward the tail.
      at.x += Math.sin(i * 0.33) * r * 0.45;
      at.y = this.levelLocal + r * 0.12 - i * r * 0.03;
      way.copy(this.q);
    });
  }

  /** Before Leto II's death the bridge stands whole and the river is empty; after, it is cut. */
  setBroken(broken: boolean): void {
    this.broken = broken;
    this.whole.visible = !broken;
    this.cut.visible = broken;
    this.body.group.visible = broken && this.gone < 1;
    this.trout.visible = broken && this.gone < 1;
  }

  /** The river failing after his death: `drought` as the land has it, 0 to 1. By the Famine Times only pools are left. */
  setDrought(drought: number): void {
    const k = Math.min(drought / 0.6, 1);
    if (k === this.failing.value) return;
    this.failing.value = k;
    this.water.position.y = this.levelLocal - 3.6 * k;
    // What was left of him goes with the water.
    this.body.group.position.y = -16 * THREE.MathUtils.smoothstep(k, 0, 0.6);
    this.gone = THREE.MathUtils.smoothstep(k, 0, 0.5);
    this.setBroken(this.broken);
  }

  update(time: number): void {
    if (!this.group.visible) return;
    this.waterTime.value = time;
    if (!this.broken || this.gone === 1) return;
    const start = this.v.copy(this.bridgeAt).addScaledVector(this.flow, 20);
    for (let i = 0; i < TROUT; i++) {
      const s = this.troutSeed[i];
      const k = ((time + s.offset) % SPREAD) / SPREAD;
      // Out from the body and carried downstream, growing in then fading away.
      const reach = s.reach * k;
      const x = start.x + Math.cos(s.angle) * reach * 0.6 + this.flow.x * 40 * k;
      const z = start.z + Math.sin(s.angle) * reach * 0.6 + this.flow.z * 40 * k;
      const size = s.size * (1 - this.gone) * THREE.MathUtils.smoothstep(k, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(k, 0.75, 1));
      this.m.compose(
        new THREE.Vector3(x, this.levelLocal + 0.25, z),
        this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.angle + time * 0.3),
        new THREE.Vector3(size, size, size),
      );
      this.trout.setMatrixAt(i, this.m);
    }
    this.trout.instanceMatrix.needsUpdate = true;
  }
}
