import * as THREE from 'three';

type Drawn = THREE.Object3D & { material: THREE.Material | THREE.Material[] };
/** (Three's types leave out that a program can say whether it is built.) */
type Program = THREE.WebGLProgram & { isReady(): boolean };

/** Asked for at a time, and the longest (ms) a frame goes on asking for shaders nothing waits for. */
const BATCH = 16;
const BUDGET = 7;
/** The picture is not kept back longer than this (ms), however long its shaders take. */
const PATIENCE = 12_000;

/**
 * Has the shaders of a scene built before they are needed. A browser builds them in the background
 * when asked ahead, but stops everything to do it when something has to be drawn with one that is
 * not there yet. On Windows, where each goes through Direct3D's own compiler, that can take a good
 * part of a second, and a ride past a few new scenes needs a dozen.
 */
export class Warmup {
  /** What is not asked for yet: nothing in view needs it. */
  private later: Drawn[] = [];
  /** What the picture waits for. */
  private readonly awaited = new Set<Program>();
  private since = NaN;
  private scene: THREE.Scene | null = null;
  private target: THREE.WebGLRenderTarget | null = null;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly camera: THREE.Camera,
  ) {}

  /**
   * Ask for what `scene` shows from where the camera is, and then, a little each frame, for the
   * rest; or for `all` of it at once, when the camera is about to go a long way. `target` is what it
   * is drawn into, which its shaders depend on.
   */
  start(scene: THREE.Scene, target: THREE.WebGLRenderTarget, all: boolean): void {
    this.finish();
    this.scene = scene;
    this.target = target;
    scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    const view = new THREE.Frustum().setFromProjectionMatrix(
      new THREE.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse),
    );
    const now: Drawn[] = [];
    const sort = (o: THREE.Object3D, shown: boolean) => {
      shown &&= o.visible;
      if ('material' in o && o.material) {
        const near = shown && (!o.frustumCulled || !('geometry' in o) || view.intersectsObject(o));
        (all || near ? now : this.later).push(o as Drawn);
      }
      for (const c of o.children) sort(c, shown);
    };
    sort(scene, true);
    for (const p of this.ask(now)) this.awaited.add(p);
  }

  /** Whether the picture can be drawn without waiting. Call it once a frame: it asks for the rest meanwhile. */
  ready(now: number): boolean {
    if (this.awaited.size) {
      if (Number.isNaN(this.since)) this.since = now;
      for (const p of this.awaited) if (p.isReady()) this.awaited.delete(p);
      if (this.awaited.size && now - this.since < PATIENCE) return false;
      this.awaited.clear();
      this.since = NaN;
    }
    const until = performance.now() + BUDGET;
    while (this.later.length && performance.now() < until) this.ask(this.later.splice(0, BATCH));
    return true;
  }

  /** Ask for whatever is left to ask for: another scene is to be got ready. */
  private finish(): void {
    if (this.later.length) this.ask(this.later.splice(0));
  }

  /** Have the shaders of these built, and say which those are that were not there before. */
  private ask(things: Drawn[]): Program[] {
    if (!this.scene || !things.length) return [];
    const known = new Set(this.renderer.info.programs);
    const before = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.target);
    // All `compile` does with what it is given is go through it; the lights and the haze are the scene's.
    const group = { traverse: (f: (o: THREE.Object3D) => void) => things.forEach(f), traverseVisible: () => {} };
    this.renderer.compile(group as unknown as THREE.Object3D, this.camera, this.scene);
    this.renderer.setRenderTarget(before);
    return (this.renderer.info.programs ?? []).filter((p): p is Program => !known.has(p));
  }
}
