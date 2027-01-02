import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FOG_COLOR, duneHeight } from './desert';
import { FOV } from './framing';
import { PATH_HALF_X } from './path';
import { Warmup } from './warm';

const easeInOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
/** Zero velocity and zero acceleration at both ends: the gentlest start and landing. */
const smootherstep = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
/** The steepest start `flyAlong` takes: beyond it the curve below would overshoot its end. */
const MAX_LEAD = 2.4;
/**
 * The same landing, but already under way at the start: `lead` is its speed there, as a multiple of
 * the flight's average speed (0 gives `smootherstep`). For a flight that takes over from one still
 * in the air, so the camera keeps its pace instead of stopping dead and setting off again.
 */
const leadIn = (lead: number) => (x: number) =>
  x * (lead + x * x * (10 - 6 * lead + x * (8 * lead - 15 + x * (6 - 3 * lead))));

/** Writes the eye and target for progress k in [0, 1] along a route. */
export type RouteSampler = (k: number, eye: THREE.Vector3, target: THREE.Vector3) => void;

interface Flight {
  /** When set, the flight follows this route instead of a straight line between the ends. */
  sample?: RouteSampler;
  fromEye: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toEye: THREE.Vector3;
  toTarget: THREE.Vector3;
  t: number;
  duration: number;
  arc: number;
  ease: (x: number) => number;
  done?: () => void;
  /** What it is headed for, when the caller has said. */
  goal?: string;
}

/** Hops shorter than this are quick ease-out glides; longer ones accelerate, lift and settle. */
const LONG_HOP = 420;

/**
 * Renderer, camera, controls and post-processing. Knows nothing about Dune;
 * the timeline and desert are added to `scene` from outside.
 */
export class World {
  readonly scene = new THREE.Scene();
  /** What is drawn: the timeline's scene, or another (the map of Arrakis) shown in its place. */
  private shown: THREE.Scene = this.scene;
  private renderPass!: RenderPass;
  /** Height of the ground under a point, which the camera never sinks below. */
  groundAt: (x: number, z: number) => number = duneHeight;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly labelRenderer: CSS2DRenderer;
  readonly controls: OrbitControls;
  private readonly composer: EffectComposer;
  private readonly warmup: Warmup;
  private readonly bloom: UnrealBloomPass;
  private readonly fog: THREE.FogExp2;
  private flight: Flight | null = null;
  /** How fast the eye is being flown, in units a second; zero when no flight is moving it. */
  readonly velocity = new THREE.Vector3();
  private readonly eyeBefore = new THREE.Vector3();
  private resolution = 1;
  private readonly viewOffset = new THREE.Vector2();
  private readonly viewOffsetTarget = new THREE.Vector2();
  width = 1;
  height = 1;
  /**
   * Whether a flight goes on when the user takes hold of the camera: they look round from it as it
   * goes, as on the guided tour. Otherwise it yields to them where it is.
   */
  fliesOn = false;
  /** Whether the user has hold of the camera right now. */
  held = false;
  /** How far they have turned (radians) and drawn in or back (a factor) from the flight under way; null if they have not. */
  private look: { theta: number; phi: number; reach: number } | null = null;
  private readonly from = new THREE.Vector3();
  private readonly seen = new THREE.Spherical();
  private readonly turned = new THREE.Spherical();

  constructor(private readonly container: HTMLElement) {
    // (Without smoothing of its own: all that is drawn straight onto it is the finished picture, one
    // sheet with no edges in it, and smoothing that costs four times the memory for nothing.)
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.className = 'gl';
    container.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.domElement.className = 'labels';
    container.appendChild(this.labelRenderer.domElement);

    this.camera = new THREE.PerspectiveCamera(FOV, 1, 1, 9000);
    this.camera.position.set(0, 900, 1150);

    this.fog = new THREE.FogExp2(FOG_COLOR.getHex(), 0.0016);
    this.scene.fog = this.fog;
    this.scene.background = FOG_COLOR.clone();

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.screenSpacePanning = false;
    this.controls.minDistance = 10;
    // Far enough back to take in the whole path, whatever its length.
    this.controls.maxDistance = 3200 * (PATH_HALF_X / 1350);
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.zoomSpeed = 0.9;
    this.controls.zoomToCursor = true;
    this.controls.target.set(0, 0, 0);
    this.controls.addEventListener('start', () => {
      this.held = true;
      if (!this.fliesOn) this.flight = null;
      else if (this.flight) this.look ??= { theta: 0, phi: 0, reach: 1 };
    });
    this.controls.addEventListener('end', () => (this.held = false));

    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.6, 0.45, 0.96);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.warmup = new Warmup(this.renderer, this.camera);

    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  get pixelRatio(): number {
    return this.renderer.getPixelRatio();
  }

  /** Draw at a share of the screen's resolution, on a machine that cannot keep up at all of it. */
  setResolution(share: number): void {
    this.resolution = share;
    this.resize();
  }

  resize(): void {
    const w = Math.max(this.container.clientWidth, 1);
    const h = Math.max(this.container.clientHeight, 1);
    this.width = w;
    this.height = h;
    // Bloom is fill-rate heavy; cap the ratio on small/high-density screens.
    const pr = Math.min(window.devicePixelRatio || 1, w < 800 ? 1.5 : 2) * this.resolution;
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
    // The glow is all blur: worked out at the page's own size it looks the same on a screen with more
    // pixels than that, for a fraction of the work, and is as wide on one screen as on another.
    const glow = Math.min(pr, 1);
    this.bloom.setSize(w * glow, h * glow);
    this.labelRenderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.applyViewOffset();
  }

  /**
   * Shift the projection centre so the focused object sits in the middle of the area the
   * info panel leaves free, instead of hiding behind it.
   */
  setViewOffset(x: number, y: number, snap = false): void {
    this.viewOffsetTarget.set(x, y);
    if (snap) {
      this.viewOffset.copy(this.viewOffsetTarget);
      this.applyViewOffset();
    }
  }

  private applyViewOffset(): void {
    const o = this.viewOffset;
    if (Math.abs(o.x) < 0.5 && Math.abs(o.y) < 0.5) this.camera.clearViewOffset();
    else this.camera.setViewOffset(this.width, this.height, o.x, o.y, this.width, this.height);
    this.camera.updateProjectionMatrix();
  }

  /**
   * Draw another scene with the same camera and controls, or the timeline's again. The names in the
   * scene left behind are hidden, as the label renderer only looks after the scene it draws.
   */
  showScene(scene: THREE.Scene): void {
    if (scene === this.shown) return;
    this.shown.traverse((o) => {
      if (o instanceof CSS2DObject) o.element.style.display = 'none';
    });
    this.shown = scene;
    this.renderPass.scene = scene;
  }

  /** Have the shaders of what is shown built ahead: what is in view, then the rest; or `all` of it first. */
  prepare(all: boolean): void {
    this.warmup.start(this.shown, this.composer.readBuffer, all);
  }

  /** Whether the scene can be drawn without the page standing still while shaders are built. Ask once a frame. */
  ready(now: number): boolean {
    return this.warmup.ready(now);
  }

  /** The haze the distance fades into, which is also the backdrop behind everything. */
  setFogColor(c: THREE.Color): void {
    this.fog.color.copy(c);
    (this.scene.background as THREE.Color).copy(c);
  }

  setBloom(on: boolean): void {
    this.bloom.enabled = on;
  }

  isFlying(): boolean {
    return this.flight !== null;
  }

  /** Say what the flight just begun is headed for, so it can be told apart from any other. */
  setGoal(goal: string): void {
    if (this.flight) this.flight.goal = goal;
  }

  /** What the flight under way is headed for, if it was said; null at rest. */
  goal(): string | null {
    return this.flight?.goal ?? null;
  }

  /**
   * Move eye and target together. Neighbouring events are a short glide that starts at speed and
   * settles; only a jump across eras lifts the camera a little so it doesn't plough through dunes.
   * Duration defaults to one that scales with distance; pass 0 to cut.
   */
  flyTo(toEye: THREE.Vector3, toTarget: THREE.Vector3, duration?: number, done?: () => void): void {
    const fromEye = this.camera.position.clone();
    const fromTarget = this.controls.target.clone();
    const dist = Math.max(fromTarget.distanceTo(toTarget), fromEye.distanceTo(toEye));
    const long = dist > LONG_HOP;
    this.look = null;
    this.flight = {
      fromEye,
      fromTarget,
      toEye: toEye.clone(),
      toTarget: toTarget.clone(),
      t: 0,
      duration: Math.max(duration ?? THREE.MathUtils.clamp(0.45 + dist / 900, 0.5, 1.5), 0.001),
      arc: long ? Math.min((dist - LONG_HOP) * 0.08, 120) : 0,
      ease: long ? easeInOutCubic : easeOutCubic,
      done,
    };
  }

  /**
   * Follow a route (e.g. along the timeline's path) over `duration` seconds, eased so it leaves
   * and arrives with no jolt. The route owns the shape; this only drives the clock. `lead` is the
   * speed it starts at, as a multiple of its average speed: zero from rest, more when it takes over
   * from a flight still in the air.
   */
  flyAlong(sample: RouteSampler, duration: number, done?: () => void, lead = 0): void {
    this.look = null;
    this.flight = {
      sample,
      fromEye: this.camera.position.clone(),
      fromTarget: this.controls.target.clone(),
      toEye: new THREE.Vector3(),
      toTarget: new THREE.Vector3(),
      t: 0,
      duration: Math.max(duration, 0.001),
      arc: 0,
      ease: lead > 0 ? leadIn(Math.min(lead, MAX_LEAD)) : smootherstep,
      done,
    };
  }

  cancelFlight(): void {
    this.flight = null;
  }

  /** Move target and eye together by a delta (scrubbing along the path). */
  translate(delta: THREE.Vector3): void {
    this.flight = null;
    this.controls.target.add(delta);
    this.camera.position.add(delta);
  }

  update(dt: number): void {
    const f = this.flight;
    this.eyeBefore.copy(this.camera.position);
    if (f) {
      f.t = Math.min(f.t + dt / f.duration, 1);
      const k = f.ease(f.t);
      if (f.sample) {
        f.sample(k, this.camera.position, this.controls.target);
      } else {
        this.controls.target.lerpVectors(f.fromTarget, f.toTarget, k);
        this.camera.position.lerpVectors(f.fromEye, f.toEye, k);
        this.camera.position.y += Math.sin(Math.PI * k) * f.arc;
      }
      this.lookRound();
      if (f.t >= 1) {
        this.flight = null;
        f.done?.();
      }
    }
    if (f && dt > 0) this.velocity.copy(this.camera.position).sub(this.eyeBefore).divideScalar(dt);
    else this.velocity.set(0, 0, 0);
    this.view(this.seen);
    this.controls.update(dt);
    if (f && this.look) {
      // What they did this frame, to be carried on into the next, which the flight places afresh.
      this.view(this.turned);
      this.look.theta += this.turned.theta - this.seen.theta;
      this.look.phi += this.turned.phi - this.seen.phi;
      this.look.reach *= this.turned.radius / this.seen.radius;
    }

    // Never under the sand.
    const ground = this.groundAt(this.camera.position.x, this.camera.position.z) + 3;
    if (this.camera.position.y < ground) this.camera.position.y = ground;

    // Thin the haze as the camera climbs, so the overview can see the whole path.
    const reach = PATH_HALF_X / 1350;
    const k = THREE.MathUtils.smoothstep(this.camera.position.y, 40, 900 * reach);
    this.fog.density = THREE.MathUtils.lerp(0.0021, 0.0003 / reach, k);

    if (this.viewOffset.distanceTo(this.viewOffsetTarget) > 0.5) {
      this.viewOffset.lerp(this.viewOffsetTarget, Math.min(dt * 6, 1));
      this.applyViewOffset();
    } else if (!this.viewOffset.equals(this.viewOffsetTarget)) {
      this.viewOffset.copy(this.viewOffsetTarget);
      this.applyViewOffset();
    }
  }

  /** Where the eye is about what it looks at. */
  private view(out: THREE.Spherical): THREE.Spherical {
    return out.setFromVector3(this.from.copy(this.camera.position).sub(this.controls.target));
  }

  /** Turn the flight's own view by as much as the user has turned from it. */
  private lookRound(): void {
    if (!this.look) return;
    const c = this.controls;
    const v = this.view(this.seen);
    v.theta += this.look.theta;
    v.phi = THREE.MathUtils.clamp(v.phi + this.look.phi, 0.05, c.maxPolarAngle);
    v.radius = THREE.MathUtils.clamp(v.radius * this.look.reach, c.minDistance, c.maxDistance);
    this.camera.position.setFromSpherical(v).add(c.target);
  }

  render(): void {
    this.composer.render();
    this.labelRenderer.render(this.shown, this.camera);
  }
}
