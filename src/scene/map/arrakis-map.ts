import * as THREE from 'three';
import { CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { MAP_CENTER, PLACES, type Place, type PlaceKind } from '../../data/arrakis';
import { air, setAir } from '../air';
import { createCelestial } from '../desert';
import { haloTexture } from '../halo';
import { SKIES } from '../skies';
import { MAP_SUN, SCALE, buildGround, surveyLand, type Land } from './ground';
import { buildSites } from './sites';

const [CU, CV] = MAP_CENTER;

/** A great worm crosses the open desert now and then: where it goes under and comes out, in map units. */
const WORMS: [number, number, number, number][] = [
  [-1.62, 0.86, -0.86, 1.2],
  [-0.8, -0.44, -1.5, -0.2],
  [0.5, 0.16, 0.66, -0.26],
];
/** How fast (world units a second), and how long the sand lies still between them (seconds). */
const WORM_PACE = 15;
const WORM_REST = 6;

const PRIORITY: Record<PlaceKind, number> = {
  city: 1000,
  peak: 760,
  region: 700,
  sietch: 650,
  pass: 560,
  shrine: 540,
  depression: 520,
  basin: 480,
  ridge: 470,
  cave: 440,
  village: 400,
  rock: 360,
  pointer: 330,
  pole: 320,
  line: 310,
};
/** How far off the camera can be and still show a name, by kind. */
const RANGE: Record<PlaceKind, number> = {
  city: 7000,
  peak: 6000,
  region: 9000,
  sietch: 4800,
  pass: 4200,
  shrine: 3800,
  depression: 4800,
  basin: 4000,
  ridge: 4800,
  cave: 3400,
  village: 3400,
  rock: 3200,
  pointer: 9000,
  pole: 4500,
  line: 3600,
};

/** Names that stand higher over their place than their kind does: Arrakeen's clear of its keep, and the gap's behind it clear of Arrakeen's. */
const LIFT: Record<string, number> = { arrakeen: 48, 'old-gap': 38 };

/** How long a name takes to fade (ms), before it can come up somewhere else. */
const FADE = 250;

interface MapLabel {
  place: Place;
  obj: CSS2DObject;
  /** Where the name can stand, best first, which of them it is at, and when it last went out. */
  spots: THREE.Vector3[];
  spot: number;
  hidAt: number;
  el: HTMLElement;
  w: number;
  h: number;
  shown: boolean;
}

function formatAlt(p: Place): string | null {
  if (p.alt === undefined) return null;
  const n = Math.abs(p.alt).toLocaleString('en');
  return `${p.altNote ? `${p.altNote} ` : ''}${p.alt < 0 ? '−' : ''}${n} m`;
}

export interface ArrakisMapOptions {
  /** A place's name was chosen. */
  onPick: (id: string) => void;
  /** How many of the timeline's events happen at a place. */
  eventsAt: (id: string) => number;
}

/**
 * Arrakis's north polar regions from high in the air at dusk, after the map in *Dune*: the Shield
 * Wall round the Imperial Basin, Arrakeen at its rim, the Polar Sink, the false walls and the open
 * erg, with every place the book names. Its own scene, shown in place of the timeline's, under the
 * same sky.
 */
export class ArrakisMap {
  readonly scene = new THREE.Scene();
  private readonly labels: MapLabel[] = [];
  private readonly land: Land = surveyLand();
  private readonly fog = new THREE.FogExp2(SKIES.dusk.fog.getHex(), 0.0001);
  private readonly celestial = createCelestial();
  private readonly worm: ReturnType<typeof buildGround>['worm'];
  private readonly marker = new THREE.Group();
  private readonly ring: THREE.Mesh;
  /** The timeline's own air, while the map's is in its place. */
  private kept: { [k in keyof typeof air]?: THREE.Color | THREE.Vector3 } | null = null;
  /** How wide the ring round the chosen place is. */
  private around = 1;
  private selected: string | null = null;
  private frame = 0;
  private readonly v = new THREE.Vector3();

  constructor(private readonly o: ArrakisMapOptions) {
    const { hemiSky, hemiGround } = SKIES.dusk;
    this.scene.fog = this.fog;
    const light = new THREE.DirectionalLight('#ffcb9c', 5);
    light.position.copy(MAP_SUN).multiplyScalar(4000);
    this.scene.add(new THREE.HemisphereLight(hemiSky, hemiGround, 1.9), light, this.celestial);
    const ground = buildGround(this.land);
    this.worm = ground.worm;
    this.scene.add(ground.group, buildSites(this.land).group);

    // A ring on the ground and a beam of light stand at the chosen place, as an event's light does on the path.
    const gold = new THREE.Color('#ffcf7a');
    this.ring = new THREE.Mesh(
      new THREE.RingGeometry(33.6, 35, 96).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: gold.clone().multiplyScalar(1.15), transparent: true, opacity: 0.85, depthTest: false, side: THREE.DoubleSide, fog: false }),
    );
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.7, 0.7, 150, 8, 12, true).translate(0, 75, 0),
      new THREE.MeshBasicMaterial({ color: gold.clone().multiplyScalar(0.9), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    const up = beam.geometry.attributes.position;
    beam.geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: up.count * 3 }, (_, i) => (1 - up.getY(Math.floor(i / 3)) / 150) ** 1.6), 3));
    const pool = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTexture(), color: gold.clone().multiplyScalar(0.12), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    pool.scale.setScalar(80);
    this.marker.add(this.ring, beam, pool);
    this.marker.visible = false;
    this.scene.add(this.marker);

    for (const place of PLACES) this.addLabel(place);
  }

  /** Bring the map's own dusk into the air everything shares, or give the timeline its own back. */
  light(on: boolean): void {
    if (on === (this.kept !== null)) return;
    const shared = Object.entries(air).filter(([, u]) => u.value instanceof THREE.Color || u.value instanceof THREE.Vector3) as [keyof typeof air, { value: THREE.Color & THREE.Vector3 }][];
    if (on) {
      this.kept = Object.fromEntries(shared.map(([k, u]) => [k, u.value.clone()]));
      setAir(SKIES.dusk);
      air.uSunDir.value.copy(MAP_SUN);
    } else {
      for (const [k, u] of shared) u.value.copy(this.kept![k] as THREE.Color & THREE.Vector3);
      this.kept = null;
    }
  }

  /** Where a place is, on the ground. */
  private spot([u, v]: [number, number], out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(u * SCALE, this.land.at(u * SCALE, -v * SCALE), -v * SCALE);
  }

  private addLabel(place: Place): void {
    const el = document.createElement('div');
    el.className = `map-lbl kind-${place.kind}`;
    const name = document.createElement('span');
    name.className = 'map-lbl-name';
    name.textContent = place.name;
    el.append(name);
    const events = this.o.eventsAt(place.id);
    const sub = [formatAlt(place), events ? `${events} event${events > 1 ? 's' : ''}` : null].filter(Boolean).join(' · ');
    if (sub) {
      const s = document.createElement('span');
      s.className = 'map-lbl-sub';
      s.textContent = sub;
      el.append(s);
    }
    el.dataset.place = place.id;
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      this.o.onPick(place.id);
    });
    const obj = new CSS2DObject(el);
    const region = place.kind === 'region' || place.kind === 'pointer';
    obj.center.set(0.5, region ? 0.5 : 1);
    const lift = LIFT[place.id] ?? (region ? 4 : place.kind === 'city' || place.kind === 'sietch' || place.kind === 'shrine' ? 20 : 13);
    const spots = [place.at, ...(place.along ?? [])].map((at) => this.spot(at));
    for (const p of spots) p.y += lift;
    obj.position.copy(spots[0]);
    this.scene.add(obj);
    this.labels.push({ place, obj, spots, spot: 0, hidAt: -Infinity, el, w: 0, h: 0, shown: false });
  }

  /** Height of the ground under a point, for keeping the camera above it. */
  groundAt = (x: number, z: number): number => this.land.at(x, z);

  /** Mark a place (or none) with the ring and beam, and keep its name showing. */
  select(id: string | null): void {
    this.selected = id;
    const p = PLACES.find((x) => x.id === id);
    this.marker.visible = !!p;
    if (!p) return;
    this.spot(p.at, this.marker.position);
    this.around = p.kind === 'city' ? 1.4 : 1;
    this.ring.scale.setScalar(this.around);
  }

  /** How many times further back the camera stands on a portrait screen, whose view is narrow. */
  private back(aspect: number): number {
    return aspect < 1 ? Math.min(1 / aspect, 2.2) : 1;
  }

  /**
   * Where the camera stands to see the whole model, or one place up close.
   */
  pose(id: string | null, aspect: number): { eye: THREE.Vector3; target: THREE.Vector3 } {
    const k = this.back(aspect);
    const p = PLACES.find((x) => x.id === id);
    if (!p) {
      const target = new THREE.Vector3(CU * SCALE, 0, -CV * SCALE);
      return { target, eye: target.clone().add(new THREE.Vector3(0, 2480, 1720).multiplyScalar(k)) };
    }
    const target = this.spot(p.at);
    return { target, eye: target.clone().add(new THREE.Vector3(0, 400, 560).multiplyScalar(k)) };
  }

  /** What moves: dust on the wind, a worm under the sand, the ring round the chosen place. `time` in seconds; it stands still for who wants no motion. */
  tick(time: number): void {
    air.uAirTime.value = time;
    this.ring.scale.setScalar(this.around * (1 + 0.05 * Math.sin(time * 1.8)));
    let t = time + 4;
    const long = WORMS.map(([a, b, c, d]) => (Math.hypot(c - a, d - b) * SCALE) / WORM_PACE);
    t %= long.reduce((n, l) => n + l + WORM_REST, 0);
    let i = 0;
    while (t > long[i] + WORM_REST) t -= long[i++] + WORM_REST;
    const [a, b, c, d] = WORMS[i];
    const k = Math.min(t / long[i], 1);
    const run = Math.hypot(c - a, d - b);
    this.worm.at.set((a + (c - a) * k) * SCALE, -(b + (d - b) * k) * SCALE, (c - a) / run, -(d - b) / run);
    this.worm.up.value = Math.min(t / 3, (long[i] - t) / 4, 1) > 0 ? Math.min(t / 3, (long[i] - t) / 4, 1) : 0;
  }

  /**
   * Show the names that fit, most important first, never one over another or under the page's
   * panels (`blocked`, screen rects [x0, y0, x1, y1]).
   */
  update(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, width: number, height: number, blocked: number[]): void {
    this.celestial.position.copy(camera.position);
    // The nearer the view, the nearer the haze: a thin veil over what lies beyond the middle of it.
    this.fog.density = 0.17 / Math.max(camera.position.distanceTo(focus), 300);
    if (this.frame++ % 2) return;
    const placed = [...blocked];
    // (Seen from that much further back, names are shown from that much further off.)
    const back = this.back(width / height);
    const now = performance.now();
    const cands: { l: MapLabel; pri: number; at: { i: number; x: number; y: number }[] }[] = [];
    for (const l of this.labels) {
      const chosen = l.place.id === this.selected;
      const at: { i: number; x: number; y: number }[] = [];
      let near = Infinity;
      l.spots.forEach((p, i) => {
        // The chosen place is named where its light stands.
        if (chosen && i) return;
        const d = p.distanceTo(camera.position) / back;
        const v = this.v.copy(p).project(camera);
        if ((!chosen && d > RANGE[l.place.kind]) || v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) return;
        near = Math.min(near, d);
        // It does not jump: it stays where it is until it must go out, and comes up elsewhere once it has.
        if (i === l.spot || (!l.shown && now - l.hidAt > FADE)) at.push({ i, x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height });
      });
      if (!at.length) {
        this.show(l, false);
        continue;
      }
      const pri = chosen ? 1e6 : PRIORITY[l.place.kind] + (this.o.eventsAt(l.place.id) ? 150 : 0) - near * 0.05;
      cands.push({ l, pri, at });
    }
    cands.sort((a, b) => b.pri - a.pri);
    for (const { l, at } of cands) {
      if (!l.w && l.el.isConnected && l.el.offsetWidth) {
        l.w = l.el.offsetWidth;
        l.h = l.el.offsetHeight;
      }
      const w = l.w || 120;
      const h = l.h || 28;
      const clear = at.find(({ x, y }) => {
        const x0 = x - w * l.obj.center.x - 3;
        const y0 = y - h * l.obj.center.y - 3;
        const x1 = x0 + w + 6;
        const y1 = y0 + h + 6;
        if (x0 < 4 || y0 < 4 || x1 > width - 4 || y1 > height - 4) return false;
        for (let i = 0; i < placed.length; i += 4) {
          if (x0 < placed[i + 2] && x1 > placed[i] && y0 < placed[i + 3] && y1 > placed[i + 1]) return false;
        }
        placed.push(x0, y0, x1, y1);
        return true;
      });
      if (clear) l.obj.position.copy(l.spots[(l.spot = clear.i)]);
      this.show(l, !!clear);
      // No other name lies over the chosen place.
      if (l.place.id === this.selected) {
        const c = this.v.copy(this.marker.position).project(camera);
        const [x, y] = [(c.x * 0.5 + 0.5) * width, (-c.y * 0.5 + 0.5) * height];
        const r = ((35 * this.around) / this.marker.position.distanceTo(camera.position)) * camera.projectionMatrix.elements[5] * height * 0.5;
        placed.push(x - r * 0.75, y - r * 0.45, x + r * 0.75, y + r * 0.45);
      }
    }
  }

  private show(l: MapLabel, on: boolean): void {
    if (l.shown === on) return;
    l.shown = on;
    if (!on) l.hidAt = performance.now();
    l.el.classList.toggle('on', on);
  }
}
