import * as THREE from 'three';
import { CONTRADICTIONS, ERAS, EVENTS, LIFELINES, NOVELS } from './data';
import type { Category, Certainty, Mode, NovelId, Reckoning } from './data/types';
import { createDesert } from './scene/desert';
import { FOV, defaultEye, eventDistance, slideAside, viewHeading } from './scene/framing';
import { Pace } from './scene/pace';
import { SkyLight } from './scene/skies';
import { ArrakisMap } from './scene/map/arrakis-map';
import { PLACES } from './data/arrakis';
import { WorldProps } from './scene/props';
import { GoldenPath, PATH_HALF_X, createPathMesh, makeFrame, type PathFrame } from './scene/path';
import { TimelineLayer, type Layers } from './scene/timeline';
import { World } from './scene/world';
import { CATEGORY_GLYPH, CATEGORY_LABEL, CERTAINTY_LABEL, MODE_LABEL, NOVEL_COLOR, formatYear } from './timeline/format';
import { resolve, type Resolved, type ResolvedEvent } from './timeline/model';
import { blendPlacement, placementFrom, type Placement } from './timeline/placement';
import { invertScale, type Scale } from './timeline/scale';
import { $, h } from './ui/dom';
import { graphicsOf, type Drawing } from './ui/graphics';
import { renderAbout, renderIndex } from './ui/dialogs';
import { PRIMER } from './data/primer';
import { primerSections } from './ui/primer';
import { Panel } from './ui/panel';
import { Scrubber } from './ui/scrubber';
import { Threshold } from './ui/threshold';
import { THRESHOLDS, ideaOf } from './data/ideas';
import { Search } from './ui/search';
import { readingFrom, tourStaySeconds } from './tour';

type ScaleMode = 'story' | 'true';

interface State {
  scale: ScaleMode;
  reckoning: Reckoning;
  layers: Layers;
  glow: boolean;
  novels: Set<NovelId>;
  modes: Set<Mode>;
  certainty: Set<Certainty>;
  categories: Set<Category>;
  selected: string | null;
  hovered: string | null;
  touring: boolean;
}

const INPUT = { eras: ERAS, events: EVENTS, novels: NOVELS, lifelines: LIFELINES, contradictions: CONTRADICTIONS };
const UP = new THREE.Vector3(0, 1, 0);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
/**
 * The camera always watches from the same side of the path (the sunward view, looking into the
 * dusk), so stepping between events tracks along the path instead of swinging across it.
 */
const CAMERA_SIDE = -1;
const coarsePointer = window.matchMedia('(pointer: coarse)');
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

/** Alternating warm tones so era boundaries read on the path without spending a colour channel. */
const ERA_TONES = [new THREE.Color('#ffb04a'), new THREE.Color('#d9772e')];

function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function createApp(): void {
  const intro = $('#intro');
  const drawable = webglAvailable();
  if (!drawable) {
    const err = $('#intro-error');
    err.textContent =
      'This browser cannot start WebGL, so the 3D path cannot be drawn. The Index below still lists every event.';
    err.hidden = false;
    $('#btn-enter').hidden = true;
  }

  const state: State = {
    scale: 'story',
    reckoning: 'battle',
    layers: { novels: true, lifelines: false, conflicts: true },
    glow: true,
    novels: new Set(NOVELS.map((n) => n.id)),
    modes: new Set<Mode>(['depicted', 'recalled']),
    certainty: new Set<Certainty>(['stated', 'derived', 'reckoned']),
    categories: new Set(Object.keys(CATEGORY_LABEL) as Category[]),
    selected: null,
    hovered: null,
    touring: false,
  };
  let res: Resolved = resolve(INPUT, state.reckoning);

  // ── Dialogs work even without WebGL ─────────────────────────────────────────────────────
  const aboutDlg = $('#about') as HTMLDialogElement;
  const indexDlg = $('#index') as HTMLDialogElement;
  const isVisible = (id: string) => {
    const e = res.byId.get(id);
    return (
      !!e &&
      state.novels.has(e.novel) &&
      state.modes.has(e.mode) &&
      state.certainty.has(e.certainty) &&
      state.categories.has(e.category)
    );
  };
  // Until the scene exists (or if it never can), picking from a dialog just closes it.
  let pick: (id: string) => void = () => {};
  let ask: (id: NovelId) => void = () => {};
  let drawn: () => Drawing | null = () => null;
  const openAbout = () => {
    renderAbout(aboutDlg, res, () => aboutDlg.close(), { event: (id) => pick(id), novel: (id) => ask(id) }, drawn());
    aboutDlg.showModal();
  };
  const openIndex = () => {
    renderIndex(indexDlg, res, isVisible, (id) => pick(id), () => indexDlg.close());
    indexDlg.showModal();
  };
  for (const dlg of [aboutDlg, indexDlg]) {
    dlg.addEventListener('click', (e) => {
      if (e.target === dlg) dlg.close(); // backdrop click
    });
  }
  $('#btn-about').addEventListener('click', openAbout);
  $('#btn-index').addEventListener('click', openIndex);

  if (!drawable) return;

  // ── Scene ─────────────────────────────────────────────────────────────────────────────────
  const stage = $('#stage');
  const world = new World(stage);
  const path = new GoldenPath();
  const pathMesh = createPathMesh(path);
  const desert = createDesert(path);
  // The props need the layer's labels, so they are built once the layer exists (below).
  world.scene.add(desert.group, pathMesh.mesh);
  const layer = new TimelineLayer(path, res, {
    onSelect: (id) => select(id),
    onHover: (id) => setHover(id),
  });
  world.scene.add(layer.group);
  const props = new WorldProps(path, desert, -CAMERA_SIDE, (title, sub, isOn) => layer.addLandmark(title, sub, isOn));
  world.scene.add(props.group);
  const skyLight = new SkyLight();
  // The browser tests' window into the scene: `?e2e` only, nothing else reads it.
  const watched = new URLSearchParams(location.search).has('e2e');
  if (watched) Object.assign(window, { __goldenPath: { world, props, layer, res } });

  const scaleOf = (r: Resolved, mode: ScaleMode): Scale => (mode === 'story' ? r.narrative : r.linear);
  let current: Placement = placementFrom(res, scaleOf(res, state.scale));
  let morph: { from: Placement; to: Placement; k: number; duration: number; w0: number; w1: number } | null = null;
  /**
   * The camera was on its way to the chosen event when the scale began sliding it elsewhere. The
   * flight would end where the event was, so it is dropped, the camera is carried along with the
   * event as one at rest is, and it finishes its approach once the slide is over.
   */
  let outrun = false;
  /** 1 = story scale, 0 = true scale; set pieces sink away as it falls. */
  let storyWeight = 1;

  // ── UI ────────────────────────────────────────────────────────────────────────────────────
  const panel = new Panel($('#panel'), {
    onClose: () => (mapOpen ? showPlace(null, false) : select(null)),
    onSelect: (id) => select(id),
    onResize: () => updateViewOffset(),
    onPlace: (id) => openMap(id),
    onNovel: (id) => openDoor(id),
    onLeaveMap: () => closeMap(),
    onMapOverview: () => showPlace(null),
  });
  const scrubber = new Scrubber($('#scrubber'), res, {
    onScrub: (t, final) => scrubTo(t, final),
    onSelect: (id) => select(id),
  });
  new Search($('#search') as HTMLInputElement, () => res.events, (id) => select(id));

  function applyPlacement(p: Placement): void {
    current = p;
    layer.layout(p);
    props.layout(p, res);
    skyLight.layout(p, res);
    scrubber.layout(p, res);
    pathMesh.setBands(p.eras.map((t, i) => ({ t: i === 0 ? 0 : t, color: ERA_TONES[i % 2] })));
    keepSceneClear();
  }
  /** Other events' labels stay off the chosen event's scene (on true scale there is none to see). */
  function keepSceneClear(): void {
    const id = state.selected;
    layer.setKeepClear(id && storyWeight > 0.5 ? props.sceneSamples(id).flatMap((s) => s.points) : []);
  }
  applyPlacement(current);

  function startMorph(): void {
    const to = placementFrom(res, scaleOf(res, state.scale));
    const w1 = state.scale === 'story' ? 1 : 0;
    if (reducedMotion.matches) {
      morph = null;
      storyWeight = w1;
      props.setStoryWeight(w1);
      applyPlacement(to);
      // Nothing slides, so nothing carries the camera along: cut to where the chosen event now is.
      if (state.selected) flyToEvent(state.selected);
      return;
    }
    outrun = false;
    morph = { from: current, to, k: 0, duration: 1.4, w0: storyWeight, w1 };
  }

  // ── Visible set & navigation ─────────────────────────────────────────────────────────────
  const visibleEvents = (): ResolvedEvent[] => res.events.filter((e) => isVisible(e.id));

  function neighbours(id: string | null): { prev: ResolvedEvent | null; next: ResolvedEvent | null } {
    const list = visibleEvents();
    if (!id) return { prev: null, next: list[0] ?? null };
    const i = list.findIndex((e) => e.id === id);
    if (i < 0) {
      const s = res.byId.get(id)?.s ?? -Infinity;
      const next = list.find((e) => e.s > s) ?? null;
      const prev = [...list].reverse().find((e) => e.s < s) ?? null;
      return { prev, next };
    }
    return { prev: list[i - 1] ?? null, next: list[i + 1] ?? null };
  }

  function applyFilters(): void {
    layer.setFilter((e) => isVisible(e.id));
    scrubber.setVisible(isVisible);
    if (state.selected && !isVisible(state.selected)) select(null);
    renderControls();
  }

  // ── Camera framing ───────────────────────────────────────────────────────────────────────
  const frame = makeFrame();
  const tmpA = new THREE.Vector3();
  const tmpB = new THREE.Vector3();

  const localFrame = makeFrame();

  /**
   * The viewer's angle (eye offset in the path's local frame) from before the camera turned round
   * to a scene on its own side of the path; the next event restores it.
   */
  let beforeTurn: Local | null = null;

  /**
   * The camera's focus has left the thread: it is out at a scene its event turned it to (the raid
   * on Sietch Tabr, five hundred units off), or riding there or back. The moment on the path it
   * belongs to is kept here, since the point of the path nearest the focus is then some other
   * moment altogether, and the era, the scenes in view and the timeline bar would follow that.
   */
  let held: { t: number; id: string; riding: boolean } | null = null;
  /** How far the viewer may pan from such a scene before the focus goes back to where they look. */
  const HOLD_REACH = 240;

  /** The moment on the path the camera is at. */
  function focusT(): number {
    if (held) {
      let ok: boolean;
      if (held.riding) ok = world.goal() === held.id;
      else {
        const scene = props.turnTarget(held.id);
        // (While the scale slides, and on true scale, the scene is not where it was, or not there.)
        ok = morph !== null || !scene || scene.at.distanceTo(world.controls.target) < HOLD_REACH;
      }
      if (ok) return held.t;
      held = null;
    }
    return path.nearestT(world.controls.target);
  }

  function eventPose(id: string): { eye: THREE.Vector3; target: THREE.Vector3 } | null {
    const pos = layer.eventPosition(id, new THREE.Vector3());
    const t = layer.eventT(id);
    const ev = res.byId.get(id);
    if (!pos || t === null || !ev) return null;
    path.frameAt(t, frame);
    const d = eventDistance(ev.importance, world.width / world.height);
    const target = pos.clone().addScaledVector(UP, -1);

    // A scene on the camera's own side of the path, too far off to show from the event's light:
    // go out to it. The camera stands before it, far enough back that the whole of it is in the
    // frame. The event stays the moment the timeline is at (`held`), so the era and the scrubber
    // do not change.
    const scene = props.turnTarget(id);
    if (scene) {
      if (!beforeTurn) {
        path.frameAt(focusT(), localFrame);
        beforeTurn = toLocal(tmpA.copy(world.camera.position).sub(world.controls.target), localFrame);
      }
      // Before the way it faces, but off the wind (which blows along +X, as the banners fly):
      // smoke from a fire there then leans across the view instead of into the lens.
      const from = tmpB.copy(scene.facing);
      from.x *= 0.3;
      from.normalize();
      const look = scene.at.clone().addScaledVector(UP, d * 0.25);
      // (A portrait screen stands further back from everything, but not out of sight of a fire.)
      const eye = look.clone().addScaledVector(from, Math.min(d * 2, 230)).addScaledVector(UP, d * 0.3);
      return { eye, target: look };
    }
    // Leaving such a scene: back to the angle from before the turn. If that was from far off (the
    // scene was picked from the overview), the default framing instead: restoring it would lift
    // the camera straight back out, and keeping the turned angle would leave it facing backwards.
    let turned = false;
    if (beforeTurn) {
      const back = fromLocal(beforeTurn, frame, tmpA);
      beforeTurn = null;
      if (back.length() < d * 2.6) return { eye: target.clone().add(back), target };
      turned = true;
    }

    // Keep the viewer's own angle: express the current eye offset in the path's local frame
    // (across, up, along) and carry it to the new spot. Only fall back to the default framing
    // from far away (the overview) or from an extreme angle.
    const offset = tmpA.copy(world.camera.position).sub(world.controls.target);
    const dist = offset.length();
    if (!turned && dist > d * 0.45 && dist < d * 2.6) {
      path.frameAt(focusT(), localFrame);
      const across = offset.dot(localFrame.side);
      const along = offset.dot(localFrame.tangent);
      const up = Math.max(offset.y, d * 0.12);
      const eye = target
        .clone()
        .addScaledVector(frame.side, across)
        .addScaledVector(UP, up)
        .addScaledVector(frame.tangent, along);
      return { eye, target };
    }
    const eye = defaultEye(target, tmpB.copy(frame.side).multiplyScalar(CAMERA_SIDE), frame.tangent, d);
    return { eye, target };
  }

  // ── Riding the thread ─────────────────────────────────────────────────────────────────
  // Positions relative to the path are kept as (across, up, along) in its local frame, so a
  // camera carried from one moment to another turns with every bend of the path.
  type Local = [number, number, number];
  const horizontal = (f: PathFrame) => new THREE.Vector3(f.tangent.x, 0, f.tangent.z).normalize();
  const toLocal = (v: THREE.Vector3, f: PathFrame): Local => [v.dot(f.side), v.y, v.dot(horizontal(f))];
  const fromLocal = (l: Local, f: PathFrame, out: THREE.Vector3) =>
    out
      .copy(f.side)
      .multiplyScalar(l[0])
      .addScaledVector(UP, l[1])
      .addScaledVector(horizontal(f), l[2]);
  const lerpLocal = (a: Local, b: Local, k: number): Local => [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
  ];
  /**
   * Blend two views (eye offsets from the target) as an orbit: bearing round the target, distance
   * and height each eased on their own. For two views at one bearing this is the same as a straight
   * blend; for a turn it swings round the target instead of cutting through it.
   */
  const lerpView = (a: Local, b: Local, k: number): Local => {
    const ra = Math.hypot(a[0], a[2]);
    const rb = Math.hypot(b[0], b[2]);
    const aa = Math.atan2(a[2], a[0]);
    let db = Math.atan2(b[2], b[0]) - aa;
    db = Math.atan2(Math.sin(db), Math.cos(db)); // the short way round
    const r = ra + (rb - ra) * k;
    const bearing = aa + db * k;
    return [Math.cos(bearing) * r, a[1] + (b[1] - a[1]) * k, Math.sin(bearing) * r];
  };

  /** Along the path's general run, which its bends wind about: the heading a long ride settles on. */
  const RUN = new THREE.Vector3(1, 0, 0);
  /** A ride this long (in units of path) keeps to the thread all the way; one of `CRUISE_FULL` leaves it entirely. */
  const CRUISE_FROM = 320;
  const CRUISE_FULL = 1100;
  /** Over this much path a ride leaves the thread for its cruise, and comes back to it. */
  const CRUISE_EDGE = 260;
  /**
   * How far from the path's middle line the camera cruises, and how much higher than its angle
   * alone would put it: out beyond the path's widest bends on its own side, so the thread never
   * swings through it, and above the rock and the set pieces standing there.
   */
  const CRUISE_DISTANCE = 300;
  const CRUISE_LIFT = 100;
  /** What a radian of turning the view costs a ride, in units of travel: a bend takes time to look round. */
  const TURN_COST = 200;

  /**
   * Travel along the golden path to moment t1, ending at the given target and eye. The camera
   * rides beside the thread at the same angle it had, through the bends in between, rather than
   * cutting across. A long ride cannot: at its pace every bend would whip the view round and back,
   * several times a second. It lifts off the thread instead, cruises straight above the path's
   * general run with the bends winding past below, and comes back down to the thread at its end.
   *
   * Pace follows what the viewer sees go by, not the length of path alone: the ground covered by
   * the eye or the focus, whichever is more, and the turning of the view, so a bend is taken
   * slowly and a straight quickly. A step to a neighbour takes about two seconds, a jump across
   * eras up to six. A ride that takes over from one still under way keeps its speed.
   */
  function rideTo(
    t1: number,
    endTarget: THREE.Vector3,
    endEye: THREE.Vector3,
    done?: () => void,
    /** Told the moment on the path the ride has reached, as it goes. */
    at?: (t: number) => void,
  ): void {
    if (reducedMotion.matches) {
      at?.(t1);
      world.flyTo(endEye, endTarget, 0, done);
      return;
    }
    const eye0 = world.camera.position.clone();
    const target0 = world.controls.target.clone();
    // From high above (the overview) there is no thread to ride yet: glide straight down to it.
    if (eye0.distanceTo(target0) > 300) {
      at?.(t1);
      world.flyTo(endEye, endTarget, 2.4, done);
      return;
    }
    const t0 = focusT();
    const f0 = path.frameAt(t0, makeFrame());
    const f1 = path.frameAt(t1, makeFrame());
    const aim0 = toLocal(target0.clone().sub(f0.pos), f0);
    const aim1 = toLocal(endTarget.clone().sub(f1.pos), f1);
    const view0 = toLocal(eye0.clone().sub(target0), f0);
    const view1 = toLocal(endEye.clone().sub(endTarget), f1);
    const distance = Math.abs(t1 - t0) * path.length;
    const pullBack = Math.min(distance / 1400, 1) * 0.55;
    // Out to a scene off the thread, or back from one: over the dunes between in a low arc,
    // rather than skimming them.
    const sideways = Math.hypot(aim1[0] - aim0[0], aim1[2] - aim0[2]);
    const hop = THREE.MathUtils.smoothstep(sideways, 120, 400) * 46;
    const cruise = THREE.MathUtils.smoothstep(distance, CRUISE_FROM, CRUISE_FULL);
    const edge = THREE.MathUtils.clamp(CRUISE_EDGE / Math.max(distance, 1), 0.2, 0.5);
    const ease = THREE.MathUtils.smootherstep;
    const f = makeFrame();
    const off = new THREE.Vector3();
    const straight = new THREE.Vector3();
    /** The ride's shape: where the eye and the focus are at k, from 0 at its start to 1 at its end. */
    const route = (k: number, eye: THREE.Vector3, target: THREE.Vector3): void => {
      path.frameAt(t0 + (t1 - t0) * k, f);
      // Off the thread: the frame the camera is carried in turns from the path's own, bend by
      // bend, to its general run, and its origin moves from the thread to the path's middle line.
      const up = ease(k, 0, edge);
      const down = ease(1 - k, 0, edge);
      const w = cruise * up * down;
      if (w > 0) {
        // Its heading comes round once, from the tangent the ride leaves on to the general run,
        // and once more onto the tangent it arrives on. Blending the thread's own tangent out
        // instead would let the bends under the climb swing the view one way and then back.
        straight.copy(k < 0.5 ? f0.tangent : f1.tangent).lerp(RUN, k < 0.5 ? up : down);
        f.tangent.lerp(straight.normalize(), cruise).normalize();
        f.side.crossVectors(UP, f.tangent).normalize();
        f.pos.z *= 1 - w;
      }
      fromLocal(lerpLocal(aim0, aim1, k), f, target).add(f.pos);
      if (hop > 0) target.y += hop * Math.sin(Math.PI * k) ** 2;
      const view = lerpView(view0, view1, k);
      const near = 1 + pullBack * Math.sin(Math.PI * k);
      const far = Math.max(near, CRUISE_DISTANCE / Math.max(Math.hypot(view[0], view[1], view[2]), 1));
      const s = near + (far - near) * w;
      eye.copy(target).add(fromLocal([view[0] * s, view[1] * s + CRUISE_LIFT * w, view[2] * s], f, off));
    };

    // What the viewer sees go by, summed along the ride; the clock then runs evenly over that
    // rather than over the length of path, which would rush every bend.
    const N = THREE.MathUtils.clamp(Math.ceil(distance / 8), 32, 640);
    const seen = new Float32Array(N + 1);
    const eyeA = new THREE.Vector3();
    const eyeB = new THREE.Vector3();
    const aimA = new THREE.Vector3();
    const aimB = new THREE.Vector3();
    const start = new THREE.Vector3();
    route(0, eyeA, aimA);
    let bearing = Math.atan2(aimA.z - eyeA.z, aimA.x - eyeA.x);
    for (let i = 1; i <= N; i++) {
      route(i / N, eyeB, aimB);
      if (i === 1) start.copy(eyeB).sub(eyeA);
      const b = Math.atan2(aimB.z - eyeB.z, aimB.x - eyeB.x);
      const turn = Math.abs(Math.atan2(Math.sin(b - bearing), Math.cos(b - bearing)));
      seen[i] = seen[i - 1] + Math.hypot(Math.max(eyeB.distanceTo(eyeA), aimB.distanceTo(aimA)), TURN_COST * turn);
      bearing = b;
      eyeA.copy(eyeB);
      aimA.copy(aimB);
    }
    const total = seen[N];
    if (!(total > 1e-3)) {
      // Nowhere to go: already there.
      at?.(t1);
      world.flyTo(endEye, endTarget, 0, done);
      return;
    }
    const duration = THREE.MathUtils.clamp(1.6 + total / 320, 1.8, 6);
    // Taking over from a flight still in the air, the ride starts at the speed the eye already
    // has along its first stretch, instead of stopping the camera dead to set off again.
    const along = start.lengthSq() > 1e-9 ? Math.max(world.velocity.dot(start.normalize()), 0) : 0;
    const lead = (along * duration) / total;
    let i = 0;
    world.flyAlong(
      (p, eye, target) => {
        // p is the share of all that seen so far; find where along the ride that is.
        const far = p * total;
        while (i < N - 1 && seen[i + 1] < far) i++;
        while (i > 0 && seen[i] > far) i--;
        const span = seen[i + 1] - seen[i];
        const k = (i + (span > 0 ? THREE.MathUtils.clamp((far - seen[i]) / span, 0, 1) : 0)) / N;
        route(k, eye, target);
        at?.(t0 + (t1 - t0) * k);
      },
      duration,
      done,
      lead,
    );
  }

  function flyToEvent(id: string, done?: () => void): void {
    const pose = eventPose(id);
    const t = layer.eventT(id);
    if (!pose || t === null) return;
    aim = { id, ...pose };
    // To a scene off the thread, or back from one: the ride says where on the path it is, since
    // the camera's focus cannot (see `held`).
    const out = props.turnTarget(id) !== null;
    const hold = out || held !== null;
    let reached = focusT();
    rideTo(
      t,
      pose.target,
      pose.eye,
      () => {
        if (held?.id === id && held.riding) held = out ? { t, id, riding: false } : null;
        done?.();
      },
      hold
        ? (now) => {
            reached = now;
            if (held?.id === id && held.riding) held.t = now;
          }
        : undefined,
    );
    world.setGoal(id);
    held = hold ? { t: reached, id, riding: true } : null;
  }

  function overviewPose(): { eye: THREE.Vector3; target: THREE.Vector3 } {
    const portrait = world.width / world.height < 1;
    // Framed for a path 2700 long; a longer one is seen from proportionally further off.
    const k = PATH_HALF_X / 1350;
    return portrait
      ? { eye: new THREE.Vector3(-2150, 1550, 300).multiplyScalar(k), target: new THREE.Vector3(80, 0, 0).multiplyScalar(k) }
      : { eye: new THREE.Vector3(0, 1250, 1600).multiplyScalar(k), target: new THREE.Vector3(0, 0, 40).multiplyScalar(k) };
  }

  function overview(): void {
    if (mapOpen) return showPlace(null);
    stopTour();
    const p = overviewPose();
    world.flyTo(p.eye, p.target, reducedMotion.matches ? 0 : 1.8);
  }

  function scrubTo(t: number, final: boolean): void {
    stopTour();
    path.frameAt(t, frame);
    const target = frame.pos;
    const offset = tmpA.copy(world.camera.position).sub(world.controls.target);
    // From far away, drop to a travelling height so scrubbing feels like walking the path.
    if (offset.length() > 260) {
      offset
        .copy(frame.side)
        .multiplyScalar(CAMERA_SIDE * 74)
        .addScaledVector(UP, 34)
        .addScaledVector(frame.tangent, -16);
      world.flyTo(tmpB.copy(target).add(offset), target, reducedMotion.matches ? 0 : 1.1);
      return;
    }
    if (final && !scrubber.isDragging && world.controls.target.distanceTo(target) > 40) {
      rideTo(t, target.clone(), target.clone().add(offset));
    } else {
      world.translate(tmpB.copy(target).sub(world.controls.target));
    }
  }

  // ── Selection & hover ────────────────────────────────────────────────────────────────────
  function select(id: string | null, opts: { fly?: boolean; done?: () => void; tour?: boolean } = {}): void {
    const { fly = true, done, tour = false } = opts;
    // Any choice but the tour's own ends the tour: from the card, the search, the index, the
    // timeline bar or a link. The tour would otherwise wait for ever on the flight this replaces.
    if (!tour) stopTour();
    closeDoor();
    // Choosing an event from anywhere (the map's own cards, search, the index) goes back to the path.
    if (id && mapOpen) leaveMap();
    if (id && !res.byId.has(id)) id = null;
    if (id && !isVisible(id)) {
      // Picked from search/index while filtered out: reveal rather than refuse.
      const e = res.byId.get(id)!;
      state.novels.add(e.novel);
      state.modes.add(e.mode);
      state.certainty.add(e.certainty);
      state.categories.add(e.category);
      applyFilters();
    }
    state.selected = id;
    layer.setSelected(id);
    keepSceneClear();
    scrubber.setSelected(id);
    if (id) {
      renderPanel();
      if (fly) flyToEvent(id, done);
      history.replaceState(null, '', `#${id}`);
    } else {
      panel.close();
      history.replaceState(null, '', location.pathname + location.search);
    }
    updateViewOffset();
  }

  function renderPanel(): void {
    if (!state.selected) return;
    const ev = res.byId.get(state.selected);
    if (!ev) return;
    const { prev, next } = neighbours(ev.id);
    panel.render(ev, res, prev, next);
  }

  function setHover(id: string | null): void {
    state.hovered = id;
    layer.setHovered(id);
    world.renderer.domElement.style.cursor = id ? 'pointer' : '';
  }

  /** Where the camera stands, or is on its way to, for the chosen event. */
  let aim: { id: string; eye: THREE.Vector3; target: THREE.Vector3 } | null = null;
  const aimCamera = new THREE.PerspectiveCamera(FOV, 1, 1, 20000);

  /**
   * How far to slide the view sideways, in pixels, for the chosen event's scene to be in a frame
   * too narrow for it: `width` pixels, with the event in the middle of them.
   */
  function besideTheLight(width: number): number {
    if (!aim || aim.id !== state.selected || mapOpen || storyWeight < 0.5) return 0;
    aimCamera.aspect = world.width / world.height;
    aimCamera.updateProjectionMatrix();
    aimCamera.position.copy(aim.eye);
    aimCamera.lookAt(aim.target);
    aimCamera.updateMatrixWorld();
    const scenes = props.sceneSamples(aim.id).map(({ points, plays }) => {
      const xs: number[] = [];
      for (const p of points) {
        tmpA.copy(p).project(aimCamera);
        if (tmpA.z < 1) xs.push(width / 2 + (tmpA.x * world.width) / 2);
      }
      return { xs, weight: plays ? 3 : 1 };
    });
    return slideAside(scenes, width / 2, width, world.height);
  }

  /**
   * Centre the focused object in the part of the screen the panel and top bar leave free; or, where
   * that is too narrow for the scene that goes with it, the two of them.
   */
  function updateViewOffset(): void {
    const snap = reducedMotion.matches;
    if (!panel.isOpen) {
      world.setViewOffset(0, 0, snap);
      return;
    }
    const stage = world.renderer.domElement.getBoundingClientRect();
    const p = $('#panel').getBoundingClientRect();
    const top = $('.topbar').getBoundingClientRect().bottom - stage.top;
    if (p.top - stage.top > top + 40 && p.left - stage.left < 40) {
      // Bottom sheet: free band between the top bar and the sheet.
      const free = (top + (p.top - stage.top)) / 2;
      world.setViewOffset(-besideTheLight(world.width), world.height / 2 - free, snap);
    } else {
      const free = p.left - stage.left;
      world.setViewOffset((world.width - free) / 2 - besideTheLight(free), 0, snap);
    }
  }
  new ResizeObserver(updateViewOffset).observe($('#panel'));
  window.addEventListener('resize', updateViewOffset);

  // ── The map of Arrakis ──────────────────────────────────────────────────────────────────
  /** Built the first time it is opened: a few hundred milliseconds no one should wait for at the start. */
  let arrakis: ArrakisMap | null = null;
  let mapOpen = false;
  let mapPlace: string | null = null;
  /** The timeline's camera and limits from before the map opened, to go back to. */
  let beforeMap: { eye: THREE.Vector3; target: THREE.Vector3; ground: (x: number, z: number) => number; max: number; polar: number } | null =
    null;
  const mapBtn = $('#btn-map');
  const eventsAt = (place: string) => res.events.filter((e) => e.places?.includes(place));

  function openMap(place: string | null = null): void {
    stopTour();
    closeDoor();
    arrakis ??= new ArrakisMap({ onPick: (id) => showPlace(id), eventsAt: (id) => eventsAt(id).length });
    if (!mapOpen) {
      mapOpen = true;
      const c = world.controls;
      beforeMap = { eye: world.camera.position.clone(), target: c.target.clone(), ground: world.groundAt, max: c.maxDistance, polar: c.maxPolarAngle };
      world.showScene(arrakis.scene);
      arrakis.light(true);
      if (!watched) world.prepare(true);
      world.groundAt = arrakis.groundAt;
      c.maxDistance = 6000;
      c.maxPolarAngle = Math.PI * 0.42;
      $('#app').classList.add('is-map');
      mapBtn.setAttribute('aria-pressed', 'true');
      setHover(null);
      if (!place) {
        flashHint(
          coarsePointer.matches
            ? 'Tap a name for what the book says of it. Tap the map button to go back.'
            : 'Choose a name for what the book says of it. M or Esc goes back to the timeline.',
          5500,
        );
      }
    }
    showPlace(place);
  }

  /** Show one place on the map, with its card, or the whole map; `fly` false keeps the camera. */
  function showPlace(place: string | null, fly = true): void {
    if (!arrakis) return;
    mapPlace = place;
    arrakis.select(place);
    const p = PLACES.find((x) => x.id === place);
    if (p) panel.renderPlace(p, eventsAt(p.id));
    else panel.close();
    if (fly) {
      const pose = arrakis.pose(place, world.width / world.height);
      world.flyTo(pose.eye, pose.target, reducedMotion.matches ? 0 : 1.6);
    }
    history.replaceState(null, '', `#map${place ? `/${place}` : ''}`);
    updateViewOffset();
  }

  /** Back to the timeline's scene, with the camera where it was. */
  function leaveMap(): void {
    if (!mapOpen || !beforeMap) return;
    mapOpen = false;
    mapPlace = null;
    world.showScene(world.scene);
    arrakis?.light(false);
    world.groundAt = beforeMap.ground;
    world.controls.maxDistance = beforeMap.max;
    world.controls.maxPolarAngle = beforeMap.polar;
    world.flyTo(beforeMap.eye, beforeMap.target, 0);
    $('#app').classList.remove('is-map');
    mapBtn.setAttribute('aria-pressed', 'false');
  }

  /** Close the map, back to whatever event was open before. */
  function closeMap(): void {
    leaveMap();
    if (state.selected) {
      renderPanel();
      history.replaceState(null, '', `#${state.selected}`);
    } else {
      panel.close();
      history.replaceState(null, '', location.pathname + location.search);
    }
    updateViewOffset();
  }
  mapBtn.addEventListener('click', () => (mapOpen ? closeMap() : openMap()));

  // ── Tour ────────────────────────────────────────────────────────────────────────────────
  /**
   * When the tour moves on, in the scene's own time (the frame loop's `elapsed`), not the wall
   * clock: on a slow device the scenes run slower too, and a timer would leave a battle halfway.
   */
  let tourAt: number | null = null;
  /** How long the tour stays at the current stop, which the Tour button's ring counts down. */
  let tourStay = 1;
  let tourShown = -1;
  /** When, at the current stop, the card is turned down to its reading, if it has one. */
  let readingAt: number | null = null;
  /** Whether the hint is saying what the tour waits for, so moving on takes it away. */
  let holding = false;
  /** The stop the tour is on its way to; it has arrived once the camera is at rest there. */
  let tourStop: string | null = null;
  const tourBtn = $('#btn-tour');
  /** The era a tour begins in when no moment is chosen: The Coming of Muad'Dib, Dune's own. */
  const TOUR_FROM = 'muaddib';
  function startTour(): void {
    state.touring = true;
    // Looking round does not end it: the ride there and the stay go on.
    world.fliesOn = true;
    tourBtn.setAttribute('aria-pressed', 'true');
    tourStep();
  }
  function stopTour(): void {
    if (!state.touring) return;
    state.touring = false;
    world.fliesOn = false;
    tourAt = null;
    tourStop = null;
    tourBtn.setAttribute('aria-pressed', 'false');
    tourProgress(0);
    endHold();
    closeDoor();
  }
  function tourStep(): void {
    if (!state.touring) return;
    readingAt = null;
    tourProgress(0);
    endHold();
    const list = visibleEvents().filter((e) => e.importance >= 2);
    const cur = state.selected ? res.byId.get(state.selected) : null;
    // From a chosen moment, on from there; from nothing, from the start of Dune: the history before
    // it is there to explore, but a tour that opens with ten thousand years of it loses newcomers.
    const next = cur
      ? list.find((e) => e.s > cur.s)
      : (list.find((e) => res.eras[e.eraIndex]?.id === TOUR_FROM) ?? list[0]);
    if (!next) {
      // Said, or the ring just empties and the tour seems to have stopped on its own.
      stopTour();
      flashHint('The tour ends here.');
      return;
    }
    // Into another novel by way of its door: what it asks, before what happens in it.
    if (next.novel !== cur?.novel && door !== next.novel) {
      const t = THRESHOLDS[next.novel];
      tourStay = tourStaySeconds({ title: t.question, summary: t.watch, quote: t.voice }, 0, reducedMotion.matches);
      tourAt = elapsed + tourStay;
      openDoor(next.novel);
      return;
    }
    tourStop = next.id;
    select(next.id, { tour: true });
  }

  // ── The doors of the novels ─────────────────────────────────────────────────────────────
  const threshold = new Threshold($('#threshold'), $('#app'));
  /** The novel at whose door we stand, if at one. */
  let door: NovelId | null = null;
  /** Something to say once the first of them is behind us. */
  let beyondDoor: (() => void) | null = null;
  function openDoor(id: NovelId): void {
    const k = res.novels.findIndex((n) => n.id === id);
    if (k < 0) return;
    if (mapOpen) leaveMap();
    door = id;
    threshold.open(res.novels[k], k, state.touring ? { label: 'Go on', go: tourOn } : { label: 'Back', go: closeDoor });
  }
  function closeDoor(): void {
    if (!door) return;
    door = null;
    threshold.close();
    beyondDoor?.();
    beyondDoor = null;
  }
  /** On to the tour's next stop without waiting out the stay. */
  function tourOn(): void {
    tourAt = null;
    tourStep();
  }
  /**
   * The camera has come to rest at a stop: the stay there begins. Watched for in the frame loop
   * rather than left to the flight to report, since a flight can be replaced by another on its way
   * (the scale changed under it, say) and would then never report.
   */
  function tourArrived(id: string): void {
    // Long enough to read the card, which depends on how much it says, or for the event's scene
    // to play through, whichever is longer; a scene that holds the tour says so, or the wait
    // looks like the tour has stalled.
    const hold = props.tourHold(id);
    const ev = res.byId.get(id);
    tourStay = ev ? tourStaySeconds({ ...ev, idea: ideaOf(id)?.text }, hold?.seconds ?? 0, reducedMotion.matches) : 6.5;
    tourAt = elapsed + tourStay;
    readingAt = ev && ideaOf(id) ? elapsed + readingFrom(ev) : null;
    if (hold) {
      showHint(`The tour stays here ${hold.what}.`);
      holding = true;
    }
  }
  /** Fill the ring round the Tour button, 0..1, as the stay at the current stop runs out. */
  function tourProgress(k: number): void {
    const q = Math.round(k * 200) / 200;
    if (q === tourShown) return;
    tourShown = q;
    tourBtn.style.setProperty('--tour-progress', String(q));
  }
  function endHold(): void {
    if (!holding) return;
    holding = false;
    hideHint();
  }
  tourBtn.addEventListener('click', () => (state.touring ? stopTour() : startTour()));

  // ── Controls: segmented toggles and the View popover ────────────────────────────────────
  const viewPop = $('#view-pop');
  const viewBtn = $('#btn-view');

  function setScale(mode: ScaleMode): void {
    if (state.scale === mode) return;
    state.scale = mode;
    startMorph();
    renderControls();
    if (mode === 'true') {
      const novels = res.novels.reduce((sum, n) => sum + (n.s1 - n.s0), 0) / (res.max - res.min);
      flashHint(
        `True scale: all six novels' stories together cover ${(novels * 100).toFixed(2)}% of this path. The rest is history Herbert summarises or skips.`,
        6000,
      );
    }
  }
  function setReckoning(r: Reckoning): void {
    if (state.reckoning === r) return;
    state.reckoning = r;
    res = resolve(INPUT, r);
    layer.setResolved(res);
    startMorph();
    renderPanel();
    renderControls();
    flashHint(
      r === 'almanak'
        ? 'Counting from the Almanak’s 10196 regency: every derived date after it moves three years later.'
        : 'Counting from the Battle of Arrakeen, 10193.',
    );
  }

  const chip = (label: string, on: boolean, toggle: () => void, color?: string, title?: string) =>
    h(
      'button',
      {
        type: 'button',
        class: `chip-toggle${color ? ' has-swatch' : ''}`,
        'aria-pressed': String(on),
        style: color ? `--c:${color}` : null,
        title: title ?? null,
        onclick: toggle,
      },
      color ? h('span', { class: 'swatch' }) : null,
      label,
    );

  function toggleIn<T>(set: Set<T>, v: T): void {
    if (set.has(v)) {
      if (set.size > 1) set.delete(v);
    } else set.add(v);
    applyFilters();
  }

  function renderViewPop(): void {
    const seg = (label: string, on: boolean, fn: () => void, title?: string) =>
      h('button', { type: 'button', 'aria-pressed': String(on), onclick: fn, title: title ?? null }, label);
    viewPop.replaceChildren(
      h(
        'section',
        null,
        h('h4', null, 'Time scale'),
        h(
          'div',
          { class: 'seg' },
          seg('Story scale', state.scale === 'story', () => setScale('story')),
          seg('True scale', state.scale === 'true', () => setScale('true')),
        ),
      ),
      h(
        'section',
        null,
        h('h4', null, "Count Paul's reign from"),
        h(
          'div',
          { class: 'seg' },
          seg('The battle · 10193', state.reckoning === 'battle', () => setReckoning('battle')),
          seg('The Almanak · 10196', state.reckoning === 'almanak', () => setReckoning('almanak')),
        ),
        h('p', { class: 'pop-hint' }, 'Herbert gives both. Every later derived date follows this choice.'),
      ),
      h(
        'section',
        null,
        h('h4', null, 'Layers'),
        h(
          'div',
          { class: 'chips' },
          chip('Novels', state.layers.novels, () => setLayer('novels')),
          chip('Lifespans', state.layers.lifelines, () => setLayer('lifelines')),
          chip('Contradictions', state.layers.conflicts, () => setLayer('conflicts')),
          chip('Glow', state.glow, () => {
            state.glow = !state.glow;
            world.setBloom(state.glow);
            renderControls();
          }),
        ),
      ),
      h(
        'section',
        null,
        h('h4', null, 'Novels'),
        h(
          'div',
          { class: 'chips' },
          ...NOVELS.map((n) =>
            chip(n.short, state.novels.has(n.id), () => toggleIn(state.novels, n.id), NOVEL_COLOR[n.id], `${n.title} (${n.published})`),
          ),
        ),
      ),
      h(
        'section',
        null,
        h('h4', null, 'Source'),
        h(
          'div',
          { class: 'chips' },
          ...(['depicted', 'recalled'] as Mode[]).map((m) => chip(MODE_LABEL[m], state.modes.has(m), () => toggleIn(state.modes, m))),
        ),
      ),
      h(
        'section',
        null,
        h('h4', null, 'How sure the date is'),
        h(
          'div',
          { class: 'chips' },
          ...(['stated', 'derived', 'reckoned'] as Certainty[]).map((c) =>
            chip(CERTAINTY_LABEL[c], state.certainty.has(c), () => toggleIn(state.certainty, c)),
          ),
        ),
      ),
      h(
        'section',
        null,
        h('h4', null, 'Kind'),
        h(
          'div',
          { class: 'chips' },
          ...(Object.keys(CATEGORY_LABEL) as Category[]).map((c) =>
            chip(`${CATEGORY_GLYPH[c]} ${CATEGORY_LABEL[c]}`, state.categories.has(c), () => toggleIn(state.categories, c)),
          ),
        ),
      ),
      h(
        'button',
        {
          type: 'button',
          class: 'link-btn',
          onclick: () => {
            NOVELS.forEach((n) => state.novels.add(n.id));
            state.modes = new Set<Mode>(['depicted', 'recalled']);
            state.certainty = new Set<Certainty>(['stated', 'derived', 'reckoned']);
            state.categories = new Set(Object.keys(CATEGORY_LABEL) as Category[]);
            applyFilters();
          },
        },
        'Show everything',
      ),
    );
  }

  function setLayer(k: keyof Layers): void {
    state.layers = { ...state.layers, [k]: !state.layers[k] };
    layer.setLayers(state.layers);
    renderControls();
  }

  function renderControls(): void {
    document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.scale === state.scale)),
    );
    document.querySelectorAll<HTMLButtonElement>('[data-reckoning]').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.reckoning === state.reckoning)),
    );
    if (!viewPop.hidden) renderViewPop();
  }
  document.querySelectorAll<HTMLButtonElement>('[data-scale]').forEach((b) =>
    b.addEventListener('click', () => setScale(b.dataset.scale as ScaleMode)),
  );
  document.querySelectorAll<HTMLButtonElement>('[data-reckoning]').forEach((b) =>
    b.addEventListener('click', () => setReckoning(b.dataset.reckoning as Reckoning)),
  );
  const setPop = (open: boolean) => {
    viewPop.hidden = !open;
    viewBtn.setAttribute('aria-expanded', String(open));
    if (open) renderViewPop();
  };
  viewBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setPop(viewPop.hidden);
  });
  document.addEventListener('pointerdown', (e) => {
    if (!viewPop.hidden && !viewPop.contains(e.target as Node) && e.target !== viewBtn) setPop(false);
  });
  $('#btn-overview').addEventListener('click', overview);
  renderControls();
  layer.setLayers(state.layers);

  // ── Hint toast ───────────────────────────────────────────────────────────────────────────
  const hint = $('#hint');
  let hintTimer = 0;
  // The hint is a status line screen readers follow, so it stays in the page and only fades; its
  // text is cleared once it has faded, so it is not read out again. Cleared when the fade ends, not
  // after a fixed time, which on a slow device can come before the fade has shown and leave an empty
  // box; the timer is for when there is no fade to end.
  const clearHint = () => {
    if (!hint.classList.contains('on')) hint.textContent = '';
  };
  hint.addEventListener('transitionend', clearHint);
  function showHint(text: string): void {
    window.clearTimeout(hintTimer);
    hint.textContent = text;
    hint.classList.add('on');
  }
  function hideHint(): void {
    window.clearTimeout(hintTimer);
    hint.classList.remove('on');
    hintTimer = window.setTimeout(clearHint, 2000);
  }
  function flashHint(text: string, ms = 4200): void {
    showHint(text);
    hintTimer = window.setTimeout(hideHint, ms);
  }

  // ── Pointer picking ──────────────────────────────────────────────────────────────────────
  const canvas = world.renderer.domElement;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let pointerDirty = false;
  let pointerInside = false;
  let down: { x: number; y: number; t: number } | null = null;
  const setNdc = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  };
  const pickAt = (): string | null => {
    raycaster.setFromCamera(ndc, world.camera);
    return layer.pick(raycaster);
  };
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    setNdc(e);
    pointerInside = true;
    pointerDirty = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointerInside = false;
    if (state.hovered) setHover(null);
  });
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, t: performance.now() };
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
    const quick = performance.now() - down.t < 450;
    down = null;
    if (moved > 6 || !quick || mapOpen) return;
    setNdc(e);
    const id = pickAt();
    if (id) select(id);
  });

  // ── Keyboard ────────────────────────────────────────────────────────────────────────────
  window.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (aboutDlg.open || indexDlg.open) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Nothing to step through or tour until the desert is entered.
    if (!entered) return;
    // Reading at a novel's door, off the tour: back is the only way.
    if (door && !state.touring) {
      if (e.key === 'Escape') closeDoor();
      return;
    }
    if (mapOpen) {
      if (e.key === 'Escape') {
        if (mapPlace) showPlace(null, false);
        else closeMap();
      } else if (e.key === 'm' || e.key === 'M') closeMap();
      else if (e.key === 'o' || e.key === 'O') showPlace(null);
      return;
    }
    switch (e.key) {
      case 'm':
      case 'M':
        openMap();
        break;
      case 'ArrowRight':
      case 'ArrowLeft': {
        if (t.closest('.scrub-track')) return;
        e.preventDefault();
        // On the tour, → moves on to its next stop without waiting out the stay: a stop lasts as
        // long as its card takes an unhurried reader.
        if (state.touring && e.key === 'ArrowRight') {
          tourOn();
          break;
        }
        stopTour();
        const { prev, next } = neighbours(state.selected);
        const target = e.key === 'ArrowRight' ? next : prev;
        if (target) select(target.id);
        break;
      }
      case ' ':
        if (t.closest('button')) return;
        e.preventDefault();
        if (state.touring) stopTour();
        else startTour();
        break;
      case 'Escape':
        if (!viewPop.hidden) setPop(false);
        else if (state.selected) select(null);
        stopTour();
        break;
      case '/':
        e.preventDefault();
        ($('#search') as HTMLInputElement).focus();
        break;
      case 'o':
      case 'O':
        overview();
        break;
      case 't':
      case 'T':
        setScale(state.scale === 'story' ? 'true' : 'story');
        break;
      case 'r':
      case 'R':
        setReckoning(state.reckoning === 'battle' ? 'almanak' : 'battle');
        break;
    }
  });

  pick = (id) => select(id);
  ask = (id) => openDoor(id);

  // ── Intro ───────────────────────────────────────────────────────────────────────────────
  const initial = location.hash.slice(1);
  const start = overviewPose();
  world.camera.position.copy(start.eye);
  world.controls.target.copy(start.target);
  world.controls.autoRotate = !reducedMotion.matches;
  world.controls.autoRotateSpeed = 0.25;
  // The scene's names would show through the title card and over its text: they wait until the
  // desert is entered.
  const labels = world.labelRenderer.domElement;
  labels.classList.add('is-muted');

  /** Where the desert opens when no link names a moment: the birth of Paul Atreides. */
  const START = 'paul-born';
  let entered = false;

  // The intro's second step: the world in brief for a newcomer, then a choice of how to go in.
  const titleCard = $('#intro-title-card');
  const primerCard = $('#intro-primer');
  $('#primer-body').replaceChildren(
    h('p', { class: 'intro-kicker' }, PRIMER.kicker),
    h('h2', { class: 'primer-title', id: 'primer-title' }, PRIMER.title),
    ...primerSections(),
  );
  function showPrimer(): void {
    titleCard.hidden = true;
    primerCard.hidden = false;
    $('#btn-start-tour').focus();
  }

  /**
   * Into the desert: at the moment a link names, on the guided tour from the beginning, or (by
   * default) at Paul's birth to explore from there.
   */
  function enter(choice: { at?: string; tour?: boolean; map?: string | null } = {}): void {
    if (entered) return;
    entered = true;
    // Focus would stay on the intro's button, now hidden, and the keyboard shortcuts ignore keys
    // aimed at buttons: Space would do nothing.
    if (intro.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
    labels.classList.remove('is-muted');
    intro.classList.add('is-gone');
    window.setTimeout(() => (intro.hidden = true), 700);
    world.controls.autoRotate = false;
    const hint = () =>
      flashHint(
        coarsePointer.matches
          ? 'Tap any light, or ▶ for a guided tour.'
          : 'Click any light, press → to step through time, or Space for a guided tour.',
        6500,
      );
    if (choice.map !== undefined) openMap(choice.map);
    else if (choice.at && res.byId.has(choice.at)) select(choice.at);
    else if (choice.tour) {
      beyondDoor = () =>
        state.touring &&
        flashHint(coarsePointer.matches ? 'Look around as you like: the tour goes on. Tap its button to stop it.' : 'Look around as you like: the tour goes on. → moves on sooner, Space stops it.', 6000);
      startTour();
    } else if (res.byId.has(START)) select(START, { done: hint });
    else hint();
  }
  $('#btn-enter').addEventListener('click', showPrimer);
  $('#btn-start-tour').addEventListener('click', () => enter({ tour: true }));
  $('#btn-explore').addEventListener('click', () => enter());
  /** `#map`, or `#map/arrakeen` for one place: null for the whole map, undefined for no map. */
  const mapLink = (hash: string): string | null | undefined => {
    if (hash !== 'map' && !hash.startsWith('map/')) return undefined;
    const place = hash.slice(4);
    return PLACES.some((p) => p.id === place) ? place : null;
  };
  // Deep links skip the intro.
  if (mapLink(initial) !== undefined) enter({ map: mapLink(initial) });
  else if (initial && res.byId.has(initial)) enter({ at: initial });
  window.addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    const map = mapLink(id);
    if (map !== undefined) {
      if (!entered) enter({ map });
      else if (!mapOpen || map !== mapPlace) openMap(map);
    } else if (id && id !== state.selected && res.byId.has(id)) {
      if (!entered) enter({ at: id });
      else select(id);
    }
  });

  // Screen areas labels must stay out of: anything opaque the user reads.
  const blockers = ['.topbar .brand', '.search', '.controls', '#panel', '#scrubber', '#view-pop', '#hint'].map((sel) =>
    $(sel),
  );
  const stageRect = () => world.renderer.domElement.getBoundingClientRect();
  function blockedRects(): number[] {
    const out: number[] = [];
    const o = stageRect();
    for (const el of blockers) {
      if (el.hidden || el.offsetParent === null || (el.id === 'hint' && !el.classList.contains('on'))) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.height) out.push(r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top);
    }
    return out;
  }

  // ── Loop ────────────────────────────────────────────────────────────────────────────────
  let last = performance.now();
  let elapsed = 0;
  const followPrev = new THREE.Vector3();
  const followNext = new THREE.Vector3();
  const lightFrame = path.frameAt(0);

  const syncMotion = () => {
    pathMesh.setFlow(!reducedMotion.matches);
    desert.setWind(!reducedMotion.matches);
    props.setMotion(!reducedMotion.matches);
  };
  syncMotion();
  reducedMotion.addEventListener('change', syncMotion);

  // On a machine that cannot keep up, give up some sharpness, then the shadows, for a smooth ride.
  // (Not for the browser tests, whose clock says nothing about how long a frame took to draw.)
  const pace = watched ? null : new Pace();
  document.addEventListener('visibilitychange', () => pace?.rest());
  const graphics = graphicsOf(world.renderer.getContext());
  drawn = () => {
    const { width, height } = world.renderer.domElement;
    return { ...graphics, width, height, rate: pace?.typical ? 1000 / pace.typical : 0 };
  };

  function frameLoop(): void {
    // performance.now() rather than the rAF timestamp: identical in browsers, and it lets a test
    // harness with a fake clock drive the animation deterministically.
    const now = performance.now();
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
    last = now;
    // While what is to be shown has its shaders built, the last picture stays and the story waits.
    if (!world.ready(now)) {
      pace?.rest();
      requestAnimationFrame(frameLoop);
      return;
    }
    stage.classList.add('is-drawn');
    const detail = pace?.frame(now);
    elapsed += dt;
    if (detail) {
      world.setResolution(detail.resolution);
      desert.setShadows(detail.shadows);
    }
    // (Not out of the hands of someone looking round: once they let go.)
    if (state.touring && tourAt !== null && elapsed >= tourAt && !world.held) {
      tourAt = null;
      tourStep();
    }
    if (state.touring && tourStop && !world.isFlying() && !morph) {
      const id = tourStop;
      tourStop = null;
      tourArrived(id);
    }
    if (state.touring && readingAt !== null && elapsed >= readingAt) {
      readingAt = null;
      panel.showReading(!reducedMotion.matches);
    }
    if (state.touring && tourAt !== null) tourProgress(1 - Math.max(tourAt - elapsed, 0) / tourStay);

    // On the map, nothing of the timeline needs moving: its scene is not even drawn.
    if (mapOpen && arrakis) {
      world.update(dt);
      if (!reducedMotion.matches) arrakis.tick(elapsed);
      arrakis.update(world.camera, world.controls.target, world.width, world.height, blockedRects());
      world.render();
      requestAnimationFrame(frameLoop);
      return;
    }

    if (morph) {
      // Keep the selected marker in frame while everything slides.
      const sel = state.selected;
      const had = sel ? layer.eventPosition(sel, followPrev) : null;
      morph.k = Math.min(morph.k + dt / morph.duration, 1);
      const e = easeInOut(morph.k);
      storyWeight = morph.w0 + (morph.w1 - morph.w0) * e;
      props.setStoryWeight(storyWeight);
      applyPlacement(blendPlacement(morph.from, morph.to, e));
      if (morph.k >= 1) morph = null;
      if (sel && had && layer.eventPosition(sel, followNext)) {
        if (world.goal() === sel) outrun = true;
        // (Carrying the camera ends its flight; any other flight, to the overview say, goes on.)
        if (outrun || !world.isFlying()) world.translate(followNext.sub(followPrev));
      }
      // Out at a scene the event turned the camera to, the scene has gone elsewhere too (or, on
      // true scale, under the sand): find the event's view again.
      if (!morph && sel && (outrun || beforeTurn || props.turnTarget(sel))) flyToEvent(sel);
      else if (!morph && !sel) held = null;
    }

    world.update(dt);

    if (pointerDirty && pointerInside && !world.isFlying()) {
      pointerDirty = false;
      const id = pickAt();
      if (id !== state.hovered) setHover(id);
    }

    const t = focusT();
    layer.setMuted(held !== null && !held.riding);
    layer.update(world.camera, elapsed, world.width, world.height, blockedRects(), t);
    props.update(elapsed, dt, t, world.height, world.pixelRatio, !world.isFlying());
    pathMesh.tick(elapsed);
    path.frameAt(t, lightFrame);
    // (At once for whoever asks for less motion, rather than sweeping the shadows round.)
    desert.turnLight(viewHeading(lightFrame.side.multiplyScalar(CAMERA_SIDE), lightFrame.tangent), reducedMotion.matches ? 1 : dt);
    desert.tick(elapsed, world.controls.target, world.camera.position, world.pixelRatio);
    if (skyLight.update(dt, t)) {
      desert.setSky(skyLight.current);
      world.setFogColor(skyLight.current.fog);
    }

    const scale = scaleOf(res, state.scale);
    const s = invertScale(scale, t, res.min, res.max);
    const era = res.eras.find((e) => s >= e.s0 && s < e.s1) ?? res.eras[res.eras.length - 1];
    scrubber.setHead(t, `≈ ${formatYear(Math.floor(s))} · ${era.numeral} · ${era.name}`);

    world.render();
    requestAnimationFrame(frameLoop);
  }
  // Its shaders first: what the title card stands before, or, where a link goes straight to one place
  // in it, everything on the way there. (The browser tests count frames, and wait for each instead.)
  if (!watched) world.prepare(entered);
  requestAnimationFrame(frameLoop);
}
