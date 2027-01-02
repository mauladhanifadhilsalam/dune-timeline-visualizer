import * as THREE from 'three';
import type { Resolved } from '../../timeline/model';
import type { Placement } from '../../timeline/placement';
import { duneHeight, foremostPads, type Desert, type Pad } from '../desert';
import { droughtAt, polylineDistance, type Band } from '../ecology';
import type { Circle as Clearing, Sightline } from '../forest';
import { rng } from '../noise';
import { GoldenPath, makeFrame } from '../path';
import { eventLabelLift, eventLightHeight } from '../timeline';
import { Arrakeen } from './arrakeen';
import { bannerClock } from './banner';
import { SareerCitadel, buildKeep } from './citadels';
import { Exodus } from './exodus';
import { FamineTimes } from './famine';
import { Fleet } from './fleet';
import { HolyWar, WAR_SEEN } from './jihad';
import { BATTLE_SEEN, ShieldWallBreach } from './battle';
import { ImperialCamp } from './camp';
import { IdahoRiver } from './river';
import { CoriolisStorm } from './storm';
import { Thumper } from './thumper';
import { DesertWalk } from './walk';
import { Pilgrims } from './pilgrims';
import { buildOutcrops, type Outcrop, type OutcropKind } from './rocks';
import { Preacher } from './preacher';
import { RAID_SEEN, SietchRaid } from './raid';
import { ArrakeenFalls } from './fall';
import { RakisBurning } from './rakis';
import { SHEEANA_SEEN, SheeanaAndWorm } from './sheeana';
import { GammuKeep, MATRES_SEEN, MatresLand } from './gammu';
import { TEG_SEEN, TegAwakens } from './probe';
import { LAST_WORM_SEEN, LastWorm } from './lastworm';
import { CHAPTERHOUSE_SEEN, NewDesert, SAND } from './chapterhouse';
import { ORDERS_SEEN, OneOrder } from './orders';
import { ESCAPE_SEEN, NoShipEscape } from './escape';
import { GARDEN_SEEN, LastGarden } from './garden';
import { Grounds } from '../worlds';
import { SKIN_SEEN, SandtroutSkin } from './runner';
import { ACCESSION_SEEN, Accession } from './accession';
import { KeepGate } from './regency';
import { MARTYR_SEEN, PreacherFalls } from './martyr';
import { HaytWakes, WAKES_SEEN } from './waking';
import { AliasWindow, WINDOW_SEEN } from './window';
import { LazaTigers, TIGERS_SEEN } from './tigers';
import { ABOMINATION_SEEN, Abomination } from './abomination';
import { WeddingProcession } from './wedding';
import { HarvesterRescue, RESCUE_SEEN } from './rescue';
import { BIRTH_SEEN, BirthChamber } from './chamber';
import { Conspiracy } from './conspiracy';
import { COURT_SEEN, ThroneHall } from './court';
import { TempleRite } from './rite';
import { Banquet } from './banquet';
import { SHIELD_SEEN, ShieldDome } from './shield';
import { CROSSING_SEEN, FremenBand, OpenSandCrossing } from './crossing';
import { Sietch } from './sietch';
import { Harvester } from './harvester';
import { GodEmperor } from './godemperor';
import { Heighliner } from './heighliner';
import { Particles } from './particles';
import { buildCrysknife, buildWreckage } from './relics';
import { SET_PIECES, type Circle, type PieceKind, type SetPiece } from './catalog';
import { EventView } from './view';
import { STONE_BURNER_SEEN, VeteransQuarter } from './veterans';
import { Sandworm } from './sandworm';

/** A catalog entry brought to life: its object, and where placement and gating left it. */
interface Piece extends SetPiece {
  object?: THREE.Object3D;
  creature?: Sandworm;
  grounded: boolean;
  /** 0..1, eased toward whether the camera is in one of the piece's eras. */
  vis?: number;
  /** Solved offset from the anchor: along the path and into the background. */
  spot?: { along: number; lateral: number };
  /** For a moment: the stretch of path (in t) over which the camera is near enough to show it. */
  window?: [number, number];
  /** The stretch of path nearer its own event than any other. */
  own?: [number, number];
  /** For a landmark that outlasts its eras: how far along the path (t) it still stands. */
  lingersTo?: number;
  /** Resting transform from the last layout, before presence and visibility are applied. */
  base?: { center: THREE.Vector3; quat: THREE.Quaternion };
  /** Fits parts of the piece to the dunes once its place is known. */
  fit?: (center: THREE.Vector3, quat: THREE.Quaternion) => void;
  /** Its name over it in the scene; two of them, one at a time, when what it is called changes. */
  labelObjs?: THREE.Object3D[];
  /** For a scene a guided tour holds for: seconds from the camera's arrival until it has played out. */
  holdFor?: number;
}

/** Makes a scene label that the timeline's label culling manages; the caller positions it. */
export type Labeler = (title: string, sub: string | undefined, isOn: () => boolean) => THREE.Object3D;

/** How thick the spice hangs in each era (by era id). Leto's green Arrakis has almost none. */
const SPICE_BY_ERA: Record<string, number> = {
  'before-jihad': 0.08,
  jihad: 0.05,
  schools: 0.12,
  imperium: 0.55,
  muaddib: 1,
  'atreides-empire': 0.8,
  'god-emperor': 0,
  scattering: 0.2,
  return: 0.75,
};

const UP = new THREE.Vector3(0, 1, 0);
/** Ground left free around the path, so no piece stands on another era's stretch of it. */
const PATH_CLEARANCE = 26;
/**
 * The same on the camera's side of the path, where the camera rides about 60 out and can be
 * pulled back further: anything standing there keeps well clear of it.
 */
const CAMERA_CLEARANCE = 110;
/**
 * The frame an event opens on, as a range of along/lateral ratios: the camera stands about 60
 * units back across the path, a little behind the event, so it looks slightly ahead along it.
 */
const VIEW_BEHIND = 0.4;
const VIEW_AHEAD = 0.95;
const VIEW_BACK = 60;
/**
 * How much of a scene in clear view from its event, beside the card and out from under the labels,
 * is good enough: more earns a spot nothing.
 */
const GOOD_VIEW = 0.75;
/** What pushing a scene further back costs it, against the share of it in view: this far is all of it. */
const PUSH_BACK = 400;

/**
 * Points over the ground a footprint covers, five to a circle, lifted a little off the sand (or at
 * a fixed height, for something in the sky; or `raise` higher, for a scene on a foot of its own): what
 * checking a scene's view looks at.
 */
function samplePoints(circles: Circle[], y?: number, raise = 0): THREE.Vector3[] {
  return circles.flatMap((c) =>
    [[0, 0], [0.6, 0], [-0.6, 0], [0, 0.6], [0, -0.6]].map(([dx, dz]) => {
      const x = c.x + dx * c.r;
      const z = c.z + dz * c.r;
      return new THREE.Vector3(x, y ?? duneHeight(x, z) + 6 + raise, z);
    }),
  );
}

/** Everything solid throws a shadow and takes one; lamps, glows, glass and heighliners in the sky do not. */
function castShadows(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || o.userData.noShadow) return;
    const mat = o.material as THREE.Material;
    if (!(mat instanceof THREE.MeshStandardMaterial) || mat.transparent) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
}

/**
 * Everything in the world that belongs to a moment: heighliners, Arrakeen, the Emperor's camp,
 * a harvester, worms, a crysknife, Jihad wreckage, a spice blow, storms, the Shield Wall breach,
 * the Idaho River, and the ground's own ecology.
 * Each piece is pinned to an event, so it moves with the story/true scale and the reckoning like
 * the lights do. That also keeps the world honest to the books: no worms in Leto II's green
 * Arrakis, and they come back with Rakis.
 *
 * The path snakes, so "behind the event" can be on top of another era's stretch of it. Each piece
 * therefore declares a footprint, and a small search slides it along and away from its event
 * until it clears the whole path and every piece placed before it.
 */
export class WorldProps {
  readonly group = new THREE.Group();
  private readonly pieces: Piece[] = [];
  private readonly heighliners: Heighliner[] = [];
  private readonly city = new Arrakeen();
  private readonly harvester = new Harvester();
  private readonly war = new HolyWar();
  private warPiece: Piece | null = null;
  private readonly citadel = new SareerCitadel();
  private citadelPiece: Piece | null = null;
  private readonly storm = new CoriolisStorm();
  private readonly camp = new ImperialCamp();
  private readonly breach = new ShieldWallBreach(this.camp);
  private breachPiece: Piece | null = null;
  private campPiece: Piece | null = null;
  private readonly thumper = new Thumper();
  private readonly walk = new DesertWalk();
  private readonly river = new IdahoRiver();
  private riverPiece: Piece | null = null;
  private readonly smugglers = new Harvester({ carryall: false, paint: '#7b5434' });
  private readonly sietch = new Sietch();
  private readonly pilgrims = new Pilgrims();
  private readonly famine = new FamineTimes((x, z) => this.river.groundAt(x, z));
  private readonly scattering = new Exodus();
  /** Three frigates onto Arrakeen's field, which is about 58 across, flags round its rim. */
  private readonly arrival = new Fleet({
    banners: true,
    landing: true,
    gantries: false,
    slots: [
      [-26, -20],
      [26, -6],
      [-6, 30],
    ],
    poles: [
      [-44, 44],
      [44, 44],
      [-58, -14],
      [58, -14],
    ],
  });
  private readonly preacher = new Preacher();
  private readonly falls = new ArrakeenFalls();
  private readonly rescue = new HarvesterRescue();
  private rescuePiece: Piece | null = null;
  private readonly banquet = new Banquet();
  private readonly shield = new ShieldDome();
  private shieldPiece: Piece | null = null;
  private readonly crossing = new OpenSandCrossing();
  private crossingPiece: Piece | null = null;
  private readonly band = new FremenBand();
  private fallsPiece: Piece | null = null;
  private arrivalPiece: Piece | null = null;
  private readonly raid = new SietchRaid();
  private raidPiece: Piece | null = null;
  private readonly veterans = new VeteransQuarter();
  private veteransPiece: Piece | null = null;
  private readonly plot = new Conspiracy();
  private readonly court = new ThroneHall();
  private courtPiece: Piece | null = null;
  private readonly rite = new TempleRite();
  private readonly chamber = new BirthChamber();
  private chamberPiece: Piece | null = null;
  private readonly wakes = new HaytWakes();
  private wakesPiece: Piece | null = null;
  private readonly gate = new KeepGate();
  private readonly dark = new Abomination();
  private readonly tigers = new LazaTigers();
  private readonly skin = new SandtroutSkin();
  private readonly martyr = new PreacherFalls();
  private readonly aerie = new AliasWindow();
  private readonly accession = new Accession();
  private readonly wedding = new WeddingProcession({
    route: () => this.river.roadRoute(),
    heightAt: (x, z) => this.river.roadY(x, z),
  });
  private readonly godEmperor = new GodEmperor();
  private readonly rakis = new RakisBurning();
  private readonly sheeana = new SheeanaAndWorm();
  private readonly gammu = new GammuKeep();
  private readonly matres = new MatresLand();
  private readonly teg = new TegAwakens();
  private readonly lastWorm = new LastWorm();
  private readonly newDesert = new NewDesert();
  private readonly orders = new OneOrder();
  private readonly escape = new NoShipEscape();
  private readonly garden = new LastGarden();
  /** What is underfoot where the last novels leave Arrakis. */
  private readonly grounds = new Grounds();
  /** Where on the path the river's bridge is cut: halfway from the event before Leto's death. */
  private riverBreakT = Infinity;
  /** Pieces whose parts sit inside a wrapper: their own groups never go invisible. */
  private readonly wrapped = new Map<THREE.Object3D, THREE.Object3D>();
  /** Every piece's footprint, all eras: the open desert's rock keeps clear of all of them. */
  private footprints: Circle[] = [];
  /** Lift-engine exhaust: hot, blue-white, short-lived. */
  private readonly exhaust = new Particles({
    capacity: 1600,
    color: '#a9cfff',
    intensity: 1.5,
    additive: true,
    gravity: -4,
    drag: 2.2,
  });
  private readonly dust = new Particles({ capacity: 2600, color: '#dcb48a', gravity: 2.2, drag: 0.55 });
  /** Smoke from fires: dark, rising (negative gravity), slow to clear. */
  private readonly smoke = new Particles({ capacity: 1600, color: '#4a3c33', gravity: -1.6, drag: 0.3 });
  private readonly spice = new Particles({
    capacity: 2200,
    color: '#ff7426',
    intensity: 1.25,
    additive: true,
    gravity: 2.8,
    drag: 0.35,
  });
  private readonly blow: Piece;
  private readonly blowAt = new THREE.Vector3();
  private blowClock = 3;
  private readonly frame = makeFrame();
  private readonly pathXZ: Float32Array;
  private presence = 1;
  /** Where on the path the camera is looking, as of the last frame. */
  private focusT = 0;
  private placement: Placement | null = null;
  private res: Resolved | null = null;
  private solved = false;
  private forestPlanted = false;

  constructor(
    private readonly path: GoldenPath,
    private readonly desert: Desert,
    /** +1 or -1: which side of the path (in its local frame) is the background. */
    private readonly background: number,
    labeler?: Labeler,
  ) {
    let blow: Piece | null = null;
    for (const spec of SET_PIECES) {
      const piece: Piece = { ...spec, grounded: spec.kind !== 'heighliner' };
      switch (spec.kind) {
        case 'heighliner': {
          const h = new Heighliner();
          this.heighliners.push(h);
          piece.object = h.group;
          break;
        }
        case 'arrakeen':
          piece.object = this.city.group;
          break;
        case 'imperial-camp':
          piece.object = this.camp.group;
          this.campPiece = piece;
          break;
        case 'harvester':
          piece.object = this.harvester.group;
          break;
        case 'wreckage':
          piece.object = buildWreckage();
          break;
        case 'crysknife':
          piece.object = buildCrysknife();
          break;
        case 'spice-blow':
          blow = piece;
          break;
        case 'worm':
          piece.creature = new Sandworm(spec.worm!);
          this.group.add(piece.creature.group);
          break;
        case 'jihad-fleet':
          piece.object = this.war.group;
          piece.holdFor = WAR_SEEN;
          this.warPiece = piece;
          break;
        case 'keep':
          piece.object = buildKeep();
          break;
        case 'sareer-citadel':
          piece.object = this.citadel.group;
          piece.fit = (c, q) => this.citadel.fit(c, q);
          this.citadelPiece = piece;
          break;
        case 'storm':
          piece.object = this.storm.group;
          break;
        case 'shield-breach':
          piece.object = this.breach.group;
          piece.fit = (c, q) => this.breach.fit(c, q);
          piece.holdFor = BATTLE_SEEN;
          this.breachPiece = piece;
          break;
        case 'thumper':
          // The thumper stands at the near edge of the loop the maker it called is swimming.
          piece.object = new THREE.Group().add(this.thumper.group);
          this.wrapped.set(this.thumper.group, piece.object);
          this.thumper.group.position.z = (spec.worm?.loopAcross ?? 0) + 22;
          piece.creature = new Sandworm(spec.worm!);
          this.group.add(piece.creature.group);
          break;
        case 'desert-walk':
          piece.object = this.walk.group;
          piece.fit = (c, q) => this.walk.fit(c, q);
          break;
        case 'idaho-river':
          piece.object = this.river.group;
          piece.fit = (c, q) => this.river.fit(c, q);
          this.riverPiece = piece;
          break;
        case 'smuggler-crawler':
          // A smaller crawler than the Harkonnens', on a smaller field.
          piece.object = new THREE.Group().add(this.smugglers.group);
          this.smugglers.group.scale.setScalar(0.7);
          this.wrapped.set(this.smugglers.group, piece.object);
          break;
        case 'sietch':
          piece.object = this.sietch.group;
          piece.fit = (c, q) => this.sietch.fit(c, q);
          break;
        case 'pilgrims':
          piece.object = this.pilgrims.group;
          piece.fit = (c, q) => this.pilgrims.fit(c, q);
          break;
        case 'no-ship':
          piece.object = this.escape.group;
          piece.holdFor = ESCAPE_SEEN;
          break;
        case 'famine-times':
          piece.object = this.famine.group;
          piece.fit = (c) => this.famine.fit(c);
          break;
        case 'scattering-fleet':
          piece.object = this.scattering.group;
          break;
        case 'atreides-landing':
          piece.object = this.arrival.group;
          piece.holdFor = this.arrival.landingTime;
          this.arrivalPiece = piece;
          break;
        case 'preacher':
          piece.object = this.preacher.group;
          break;
        case 'harvester-rescue':
          piece.object = this.rescue.group;
          piece.fit = (c, q) => this.rescue.fit(c, q);
          piece.holdFor = RESCUE_SEEN;
          this.rescuePiece = piece;
          break;
        case 'banquet':
          piece.object = this.banquet.group;
          break;
        case 'shield-dome':
          piece.object = this.shield.group;
          piece.holdFor = SHIELD_SEEN;
          this.shieldPiece = piece;
          break;
        case 'desert-crossing':
          piece.object = this.crossing.group;
          piece.fit = (c, q) => this.crossing.fit(c, q);
          piece.holdFor = CROSSING_SEEN;
          this.crossingPiece = piece;
          break;
        case 'fremen-band':
          piece.object = this.band.group;
          piece.fit = (c, q) => this.band.fit(c, q);
          break;
        case 'arrakeen-falls':
          piece.object = this.falls.group;
          piece.holdFor = this.falls.landingTime;
          this.fallsPiece = piece;
          break;
        case 'sietch-raid':
          piece.object = this.raid.group;
          piece.holdFor = RAID_SEEN;
          this.raidPiece = piece;
          break;
        case 'stone-burner':
          piece.object = this.veterans.group;
          piece.holdFor = STONE_BURNER_SEEN;
          this.veteransPiece = piece;
          break;
        case 'conspiracy':
          piece.object = this.plot.group;
          break;
        case 'throne-hall':
          piece.object = this.court.group;
          piece.holdFor = COURT_SEEN;
          this.courtPiece = piece;
          break;
        case 'temple-rite':
          piece.object = this.rite.group;
          break;
        case 'birth-chamber':
          piece.object = this.chamber.group;
          piece.holdFor = BIRTH_SEEN;
          this.chamberPiece = piece;
          break;
        case 'hayt-wakes':
          piece.object = this.wakes.group;
          piece.holdFor = WAKES_SEEN;
          this.wakesPiece = piece;
          break;
        case 'keep-gate':
          piece.object = this.gate.group;
          break;
        case 'abomination':
          piece.object = this.dark.group;
          piece.holdFor = ABOMINATION_SEEN;
          break;
        case 'laza-tigers':
          piece.object = this.tigers.group;
          piece.fit = (c, q) => this.tigers.fit(c, q);
          piece.holdFor = TIGERS_SEEN;
          break;
        case 'sandtrout-skin':
          piece.object = this.skin.group;
          piece.fit = (c, q) => this.skin.fit(c, q);
          piece.holdFor = SKIN_SEEN;
          break;
        case 'preacher-falls':
          piece.object = this.martyr.group;
          piece.holdFor = MARTYR_SEEN;
          break;
        case 'alias-window':
          piece.object = this.aerie.group;
          piece.holdFor = WINDOW_SEEN;
          break;
        case 'accession':
          piece.object = this.accession.group;
          piece.holdFor = ACCESSION_SEEN;
          break;
        case 'wedding':
          piece.object = this.wedding.group;
          // In the river's frame (a site in it), which is laid out first.
          piece.fit = (c, q) => this.wedding.fit(c, q);
          break;
        case 'god-emperor':
          piece.object = this.godEmperor.group;
          break;
        case 'rakis-burning':
          piece.object = this.rakis.group;
          break;
        case 'sheeana-dances':
          piece.object = this.sheeana.group;
          piece.holdFor = SHEEANA_SEEN;
          break;
        case 'gammu-keep':
          piece.object = this.gammu.group;
          break;
        case 'matres-landing':
          piece.object = this.matres.group;
          piece.holdFor = MATRES_SEEN;
          break;
        case 't-probe':
          piece.object = this.teg.group;
          piece.holdFor = TEG_SEEN;
          break;
        case 'last-worm':
          piece.object = this.lastWorm.group;
          piece.holdFor = LAST_WORM_SEEN;
          break;
        case 'new-desert':
          piece.object = this.newDesert.group;
          piece.holdFor = CHAPTERHOUSE_SEEN;
          break;
        case 'one-order':
          piece.object = this.orders.group;
          piece.holdFor = ORDERS_SEEN;
          break;
        case 'last-garden':
          piece.object = this.garden.group;
          piece.holdFor = GARDEN_SEEN;
          break;
      }
      if (spec.label && labeler) {
        const { title, sub, before, after } = spec.label;
        const early = () => this.focusT < (piece.own?.[0] ?? -Infinity);
        const late = () => !!after && piece === this.warPiece && this.war.over;
        piece.labelObjs = [labeler(title, sub, () => this.amount(piece) > 0.6 && !(before && early()) && !late())];
        if (after) piece.labelObjs.push(labeler(after.title, after.sub, () => this.amount(piece) > 0.6 && late()));
        if (before) piece.labelObjs.push(labeler(title, before, () => this.amount(piece) > 0.6 && early()));
      }
      if (piece.hold && !piece.holdFor) throw new Error(`${spec.kind} holds the tour but does not say for how long`);
      this.pieces.push(piece);
      if (piece.object) this.group.add(piece.object);
    }
    if (!blow) throw new Error('SET_PIECES needs a spice-blow');
    this.blow = blow;

    castShadows(this.group);
    this.group.add(this.dust.points, this.smoke.points, this.spice.points, this.exhaust.points);

    // Path outline for clearance tests.
    const N = 500;
    this.pathXZ = new Float32Array((N + 1) * 2);
    for (let i = 0; i <= N; i++) {
      const f = this.path.frameAt(i / N, this.frame);
      this.pathXZ[i * 2] = f.pos.x;
      this.pathXZ[i * 2 + 1] = f.pos.z;
    }
  }

  /** Anchor frame: horizontal along-path axis and the background direction at the event. */
  private axes(t: number): { pos: THREE.Vector3; along: THREE.Vector3; away: THREE.Vector3 } {
    const f = this.path.frameAt(t, this.frame);
    return {
      pos: f.pos.clone(),
      along: new THREE.Vector3(f.tangent.x, 0, f.tangent.z).normalize(),
      away: f.side.clone().multiplyScalar(this.background),
    };
  }

  private worldCircles(center: THREE.Vector3, along: THREE.Vector3, away: THREE.Vector3, fp: Circle[]): Circle[] {
    // Local -z is "away", so a circle at local (x, z) sits at center + along*x - away*z.
    return fp.map((c) => ({
      x: center.x + along.x * c.x - away.x * c.z,
      z: center.z + along.z * c.x - away.z * c.z,
      r: c.r,
    }));
  }

  /** Which side of the nearest stretch of path a point is on: 1 the background, -1 the camera's. */
  private sideOf(p: THREE.Vector3): number {
    const f = this.path.frameAt(this.nearestPathT(p.x, p.z), this.frame);
    const dx = p.x - f.pos.x;
    const dz = p.z - f.pos.z;
    return Math.sign(dx * f.side.x + dz * f.side.z) * this.background >= 0 ? 1 : -1;
  }

  /**
   * What a guided tour should stay at this event to see, and for how many seconds from arriving:
   * the longest of its scenes that play out from the viewer's arrival, if it has any.
   */
  tourHold(eventId: string): { what: string; seconds: number } | null {
    // On true scale the scenes are sunk out of sight: nothing plays, so there is nothing to wait for.
    if (this.presence < 0.5) return null;
    let hold: { what: string; seconds: number } | null = null;
    for (const p of this.pieces) {
      if (p.event === eventId && p.hold && (!hold || p.holdFor! > hold.seconds)) hold = { what: p.hold, seconds: p.holdFor! };
    }
    return hold;
  }

  /**
   * Points over the ground each of an event's scenes stands on, a few per footprint circle, for
   * checking what its camera actually sees. Leaves out what is meant to be out of frame: pieces
   * on the camera's side that the camera does not turn to. `plays`: it is a scene that plays out,
   * and the others are what stands round it.
   */
  sceneSamples(eventId: string): { kind: string; plays: boolean; points: THREE.Vector3[] }[] {
    return this.pieces
      .filter((p) => p.event === eventId && p.base && (p.side !== 'near' || p.turn))
      .map((p) => {
        const { center, quat } = p.base!;
        const circles = p.footprint.map((c) => {
          const v = new THREE.Vector3(c.x, 0, c.z).applyQuaternion(quat).add(center);
          return { x: v.x, z: v.z, r: c.r };
        });
        return { kind: p.kind, plays: p.hold !== undefined, points: samplePoints(circles, p.grounded ? undefined : center.y, p.raise) };
      });
  }

  /**
   * Where the camera should go to look when this event is chosen, if a scene asks for it: the
   * scene's place and the way it faces (its +X, levelled). None on true scale, where the scenes
   * are under the sand.
   */
  turnTarget(eventId: string): { at: THREE.Vector3; facing: THREE.Vector3 } | null {
    if (this.presence < 0.5) return null;
    const piece = this.pieces.find((p) => p.event === eventId && p.turn && p.base);
    if (!piece?.base) return null;
    const at = piece.base.center.clone();
    const facing = new THREE.Vector3(1, 0, 0).applyQuaternion(piece.base.quat).setY(0).normalize();
    return { at, facing };
  }

  /** The path's parameter at its nearest point to (x, z), as the camera's focus would find it. */
  private nearestPathT(x: number, z: number): number {
    const P = this.pathXZ;
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < P.length; i += 2) {
      const d = (P[i] - x) ** 2 + (P[i + 1] - z) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i / 2;
      }
    }
    return best / (P.length / 2 - 1);
  }

  /** How badly a set of circles intrudes on the path or on pieces already placed (0 = clear). */
  private intrusion(circles: Circle[], placed: readonly Circle[], clearance = PATH_CLEARANCE): number {
    let worst = 0;
    const P = this.pathXZ;
    for (const c of circles) {
      const need = c.r + clearance;
      for (let i = 0; i < P.length; i += 2) {
        const d = Math.hypot(P[i] - c.x, P[i + 1] - c.z);
        if (d < need) worst = Math.max(worst, need - d);
      }
      for (const o of placed) {
        const d = Math.hypot(o.x - c.x, o.z - c.z);
        const need2 = c.r + o.r + 16;
        if (d < need2) worst = Math.max(worst, need2 - d);
      }
    }
    return worst;
  }

  /** Each event's view as placement sees it, made when first asked for. */
  private eventViews(p: Placement, res: Resolved): (id: string) => EventView | null {
    const views = new Map<string, EventView | null>();
    const anchors = res.events.flatMap((e) => {
      const t = p.events.get(e.id)?.t;
      if (t === undefined) return [];
      const at = this.path.frameAt(t, this.frame).pos.clone().addScaledVector(UP, eventLabelLift(e.importance));
      return [{ e, at }];
    });
    return (id) => {
      if (views.has(id)) return views.get(id)!;
      const ev = res.byId.get(id);
      const t = p.events.get(id)?.t;
      let view: EventView | null = null;
      if (ev && t !== undefined) {
        const f = this.path.frameAt(t, this.frame);
        const target = f.pos.clone().addScaledVector(UP, eventLightHeight(ev.importance) - 1);
        view = new EventView(target, f.side.clone().multiplyScalar(-this.background), f.tangent.clone(), ev.importance);
        for (const { e, at } of anchors) view.addLabel(at, e.title, e.importance);
      }
      views.set(id, view);
      return view;
    };
  }

  /**
   * Slide each grounded piece along the path and further into the background until its footprint
   * is clear. Of the clear spots, it takes the one its event's camera sees best, beside the card
   * and the labels, for the least pushed back; off-frame spots are a last resort.
   */
  private solve(p: Placement, res: Resolved): void {
    // Pieces only need to keep clear of pieces they can be on screen with: those sharing an era,
    // unless both are moments whose stretches of path do not meet.
    const placed: { circles: Circle[]; eras: string[]; window?: [number, number] }[] = [];
    const meet = (a?: [number, number], b?: [number, number]) => !a || !b || (a[0] < b[1] && b[0] < a[1]);
    const alongs = [0, 40, -40, 80, -80, 130, -130, 180, -180, 240, -240, 320, -320, 400, -400];
    const extras = [0, 40, 80, 130, 190, 260, 340, 440];
    const viewOf = this.eventViews(p, res);
    for (const piece of this.pieces) {
      const t = p.events.get(piece.event)?.t;
      if (t === undefined || piece.site) continue;
      const { pos, along, away } = this.axes(t);
      const rivals = placed
        .filter((o) => o.eras.some((e) => piece.eras.includes(e)) && meet(o.window, piece.window))
        .flatMap((o) => o.circles);
      // A piece on the camera's side stands out of every event's frame, and well clear of the camera.
      const side = piece.side === 'near' ? -1 : 1;
      const clearance = side < 0 ? CAMERA_CLEARANCE : PATH_CLEARANCE;
      // Scenes standing inside this piece, each seen from its own event.
      const guests = side > 0 ? this.pieces.filter((g) => g.site?.in === piece.kind) : [];
      // How much of the piece, and of every scene inside it, is in clear view when its event is
      // chosen with the card open: on screen, beside the card and out from under the labels.
      const inView = (center: THREE.Vector3, circles: Circle[]): number => {
        let q = viewOf(piece.event)?.share(samplePoints(circles, piece.grounded ? undefined : pos.y + (piece.lift ?? 0), piece.raise)) ?? 1;
        for (const g of guests) {
          const at = center.clone().addScaledVector(along, g.site!.x).addScaledVector(away, -g.site!.z);
          q = Math.min(q, viewOf(g.event)?.share(samplePoints(this.worldCircles(at, along, away, g.footprint), undefined, g.raise)) ?? 1);
        }
        return q;
      };
      // Of the clear spots, the one with most of the scene in view for the least pushed back (the
      // further back, the smaller on screen), where more in view than is good enough earns nothing;
      // on a tie, the nearest the event. If nowhere is clear at all, the least crowded spot. First
      // only the best ground, then anywhere. The best ground, for a piece behind the path, is inside
      // the frame its event opens on. For one on the camera's side it is ground nearest a stretch of
      // path in one of its eras: the path can bend back nearer there than its own stretch, and
      // looking at it brings the nearest stretch's era into view.
      let best = { along: piece.along ?? 0, lateral: side * piece.lateral, bad: Infinity, score: -Infinity };
      for (const strict of [true, false]) {
        for (const extra of extras) {
          const lateral = side * (piece.lateral + extra);
          for (const slide of alongs) {
            const a = (piece.along ?? 0) + slide;
            if (strict && side > 0 && (a < -VIEW_BEHIND * (lateral + VIEW_BACK) || a > VIEW_AHEAD * (lateral + VIEW_BACK))) continue;
            const center = pos.clone().addScaledVector(along, a).addScaledVector(away, lateral);
            // Sliding along a straight line from the event can carry a piece over a bend of the
            // path to its other side; it must stay on its own side of the nearest stretch.
            if (this.sideOf(center) !== side) continue;
            if (strict && side < 0 && !piece.eras.includes(this.focusEra(this.nearestPathT(center.x, center.z)) ?? '')) continue;
            const circles = this.worldCircles(center, along, away, piece.footprint);
            const bad = this.intrusion(circles, rivals, clearance);
            if (bad > 0) {
              if (best.score === -Infinity && bad < best.bad) best = { along: a, lateral, bad, score: -Infinity };
              continue;
            }
            const q = side > 0 ? inView(center, circles) : 1;
            const score = Math.min(q, GOOD_VIEW) - extra / PUSH_BACK;
            if (score > best.score) best = { along: a, lateral, bad, score };
          }
        }
        if (best.score > -Infinity) break;
      }
      piece.spot = { along: best.along, lateral: best.lateral };
      const center = pos.clone().addScaledVector(along, best.along).addScaledVector(away, best.lateral);
      placed.push({ circles: this.worldCircles(center, along, away, piece.footprint), eras: piece.eras, window: piece.window });
    }
    this.footprints = placed.flatMap((o) => o.circles);
    this.scatterRock();
  }

  /**
   * The open desert's rock: mesas, buttes and spines of stone on both sides of the path, in
   * whatever ground no piece of any era uses. Rock outlasts every era, so it is always there,
   * which also gives the far half of the map something to see. On the background side it keeps
   * to the horizon, behind the dioramas rather than in front of them; on the camera's side it
   * stands out beyond where the camera goes. Seeded, so the landscape is the same every visit.
   */
  private scatterRock(): void {
    const rand = rng(1965);
    const kinds: OutcropKind[] = ['mesa', 'mesa', 'butte', 'spine'];
    const rocks: Outcrop[] = [];
    const taken: Circle[] = [...this.footprints];
    const P = this.pathXZ;
    // One stretch of rock about every 24 units of path.
    const STEPS = Math.round(this.path.length / 24);
    for (let i = 0; i < STEPS; i++) {
      const { pos, along, away } = this.axes((i + rand()) / STEPS);
      // The camera's side is the emptier half of the map, so it gets two tries to the far side's one.
      for (const side of [1, -1, -1]) {
        if (rand() < 0.25) continue;
        const kind = kinds[Math.floor(rand() * kinds.length)];
        // Mesas are table-lands, wide and low; buttes stand tall on a small foot.
        const r = kind === 'butte' ? 20 + rand() * 12 : kind === 'spine' ? 14 + rand() * 9 : 45 + rand() * 45;
        // A spine runs 2.4 times as long as it is wide.
        const reach = kind === 'spine' ? r * 2.4 : r;
        const lateral = side > 0 ? 560 + rand() * 280 : 200 + reach + rand() * 600;
        const c = pos.clone().addScaledVector(along, (rand() - 0.5) * 140).addScaledVector(away, side * lateral);
        let clear = true;
        for (let k = 0; k < P.length && clear; k += 2) clear = Math.hypot(P[k] - c.x, P[k + 1] - c.z) >= reach + 140;
        for (let k = 0; k < taken.length && clear; k++) clear = Math.hypot(taken[k].x - c.x, taken[k].z - c.z) >= taken[k].r + reach + 24;
        if (!clear) continue;
        const height = kind === 'butte' ? 40 + rand() * 26 : kind === 'spine' ? 18 + rand() * 14 : 18 + rand() * 20;
        rocks.push({ x: c.x, z: c.z, r, height, kind, angle: rand() * Math.PI, seed: rand() * 100 });
        taken.push({ x: c.x, z: c.z, r: reach });
      }
    }
    if (!rocks.length) return;
    const rock = buildOutcrops(rocks, duneHeight);
    castShadows(rock);
    this.group.add(rock);
  }

  /**
   * A moment shows while the camera is nearer to its event, or to one within `moment` events of
   * it, than to any event further off: from halfway to the next event out on either side.
   */
  private moments(p: Placement): void {
    const ts = [...p.events.values()].map((e) => e.t).sort((a, b) => a - b);
    const around = (k: number, n: number): [number, number] => [
      k - n > 0 ? (ts[k - n - 1] + ts[k - n]) / 2 : -Infinity,
      k + n < ts.length - 1 ? (ts[k + n] + ts[k + n + 1]) / 2 : Infinity,
    ];
    for (const piece of this.pieces) {
      const t = p.events.get(piece.event)?.t;
      if (t === undefined) continue;
      const k = ts.indexOf(t);
      piece.own = around(k, 0);
      if (piece.moment !== undefined) piece.window = around(k, piece.moment);
      const lingers = piece.lingers === undefined ? undefined : p.events.get(piece.lingers)?.t;
      piece.lingersTo = lingers === undefined ? undefined : around(ts.indexOf(lingers), 0)[1];
    }
  }

  /**
   * A strip from each event's point on the path out to its scene, when it has one (a moment, which
   * plays out in front of the camera), about half as wide as the scene where it reaches it.
   * Landmarks that stand all era long keep the forest round them.
   */
  private sightlines(p: Placement): Sightline[] {
    const out: Sightline[] = [];
    const death = p.events.get('leto-death')?.t;
    for (const piece of this.pieces) {
      const t = p.events.get(piece.event)?.t;
      const base = piece.base;
      if (t === undefined || !base || piece.moment === undefined || piece.side === 'near' || !piece.grounded) continue;
      // What comes after his death is seen among dead wood, and has no way cut to it through the living.
      if (death !== undefined && t > death) continue;
      const from = this.path.frameAt(t, this.frame).pos;
      const extent = Math.max(...piece.footprint.map((c) => Math.hypot(c.x, c.z) + c.r));
      out.push({
        from: new THREE.Vector2(from.x, from.z),
        to: new THREE.Vector2(base.center.x, base.center.z),
        near: 18,
        far: Math.min(extent * 0.5, 60),
      });
    }
    return out;
  }

  /**
   * Leto II's forest goes in once everything that stands in it has its place: off the ground of his
   * court and the road, out of the river and the Sareer, and out of the way between each event and
   * its scenes, so that they can be seen.
   */
  private plantForest(p: Placement): void {
    const x = (id: string) => this.path.frameAt(p.events.get(id)?.t ?? 1, this.frame).pos.x;
    const wall = this.citadelPiece?.base?.center;
    const clearings: Clearing[] = [];
    for (const piece of this.pieces) {
      const { base } = piece;
      if (!base || piece.site || !piece.grounded || piece.moment === undefined || !piece.eras.includes('god-emperor')) continue;
      for (const c of piece.footprint) {
        const at = new THREE.Vector3(c.x, 0, c.z).applyQuaternion(base.quat).add(base.center);
        clearings.push({ x: at.x, z: at.z, r: c.r + 8 });
      }
    }
    // And out of the way of the bridge, which everything after his long peace leads to.
    const views = this.sightlines(p);
    const { course, roadEnds } = this.river;
    if (course && roadEnds) {
      const bridge = Array.from({ length: 60 }, (_, i) => roadEnds[0].clone().lerp(roadEnds[1], i / 59)).reduce((a, b) =>
        polylineDistance(b.x, b.y, course.points) < polylineDistance(a.x, a.y, course.points) ? b : a,
      );
      for (const id of ['arrakis-green', 'siona', 'hwi-noree', 'leto-death']) {
        const t = p.events.get(id)?.t;
        if (t === undefined) continue;
        const { pos } = this.path.frameAt(t, this.frame);
        views.push({ from: new THREE.Vector2(pos.x, pos.z), to: bridge, near: 16, far: 46 });
      }
    }
    this.desert.plantForest({
      reign: [x('god-emperor-reign'), x('leto-death')],
      river: this.river.course,
      road: this.river.roadEnds,
      sareer: wall ? { x: wall.x, z: wall.z, r: SareerCitadel.RADIUS + 10 } : null,
      clearings,
      sightlines: views,
    });
  }

  private pieceOf(kind: PieceKind): Piece | null {
    return this.pieces.find((p) => p.kind === kind) ?? null;
  }

  /** Whether the camera has come to rest on this piece's own event. */
  private arrivedAt(piece: Piece | null, focusT: number, settled: boolean): boolean {
    const own = piece?.own;
    return settled && !!own && focusT >= own[0] && focusT <= own[1];
  }

  layout(p: Placement, res: Resolved): void {
    this.placement = p;
    this.res = res;
    this.moments(p);
    this.grounds.layout(p, res);
    // Spots are solved once, on the story-scale layout the app starts with. Story-scale positions
    // of every anchor here are the same under both reckonings, and on true scale the pieces are
    // sunk out of sight, so there is nothing to re-solve and nothing hops around mid-morph.
    if (!this.solved && this.presence > 0.999) {
      this.solve(p, res);
      this.solved = true;
    }
    const basis = new THREE.Matrix4();
    for (const piece of this.pieces) {
      if (piece.site) {
        // Stands inside its host, on the host's ground and in its frame.
        const host = this.pieces.find((h) => h.kind === piece.site!.in)?.base;
        if (!host) continue;
        const center = new THREE.Vector3(piece.site.x, piece.site.y ?? 0, piece.site.z).applyQuaternion(host.quat).add(host.center);
        piece.base = { center, quat: host.quat.clone() };
        piece.fit?.(center, piece.base.quat);
        continue;
      }
      const t = p.events.get(piece.event)?.t;
      if (t === undefined || !piece.spot) continue;
      const { pos, along, away } = this.axes(t);
      const center = pos.addScaledVector(along, piece.spot.along).addScaledVector(away, piece.spot.lateral);
      // Local -Z points into the background, +X along the path, +Y up; right-handed.
      const z = away.clone().negate();
      const x = new THREE.Vector3().crossVectors(UP, z).normalize();
      const quat = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(x, UP, z));
      if (piece.creature) piece.creature.place(center, along, away);
      if (piece.grounded) {
        // Rest on the mean height of the sand under the footprint; a pad flattens it to match.
        const r = piece.footprint[0]?.r ?? 20;
        let sum = 0;
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++) sum += duneHeight(center.x + (i * r) / 4, center.z + (j * r) / 4);
        center.y = sum / 25;
      } else {
        center.y += piece.lift ?? 0;
      }
      piece.base = { center, quat };
      piece.fit?.(center, quat);
      if (piece === this.blow) this.blowAt.copy(center);
    }
    if (this.riverPiece) {
      const ts = [...p.events.values()].map((e) => e.t).sort((a, b) => a - b);
      const t = p.events.get(this.riverPiece.event)?.t;
      const k = t === undefined ? -1 : ts.indexOf(t);
      this.riverBreakT = k > 0 ? (ts[k - 1] + ts[k]) / 2 : -Infinity;
    }
    if (!this.forestPlanted && this.solved) {
      this.forestPlanted = true;
      this.plantForest(p);
    }
    // The Fremen ride from the breach at the Emperor's camp, wherever placement put the two.
    if (this.breachPiece?.base && this.campPiece?.base) this.breach.aim(this.campPiece.base.center);
    this.apply();
    this.desert.setEcology(this.greenBand(p, res), this.scorchBand(p));
  }

  /** How present a piece is right now: the scale's presence times its era visibility. */
  private amount(piece: Piece): number {
    return (piece.keepInTrueScale ? 1 : this.presence) * (piece.vis ?? 0);
  }

  /** Put every piece where its base, presence and era visibility say; cheap enough per frame. */
  private apply(): void {
    const pads: (Pad & { shown: number })[] = [];
    for (const piece of this.pieces) {
      if (!piece.base) continue;
      const k = this.amount(piece);
      if (piece.creature) piece.creature.setPresence(k);
      if (piece.pad && k > 0.001) {
        pads.push({
          shown: k,
          x: piece.base.center.x,
          z: piece.base.center.z,
          radius: (piece.padRadius ?? piece.footprint[0]?.r ?? 20) * k,
          y: piece.base.center.y,
          tint: new THREE.Color(piece.pad.tint),
          amount: piece.pad.amount * k,
        });
      }
      const o = piece.object;
      if (!o) continue;
      o.position.copy(piece.base.center);
      o.quaternion.copy(piece.base.quat);
      if (piece.grounded) {
        // Rises out of the sand as its era arrives, sinks back as it goes.
        o.position.y -= (1 - k) * 90;
        o.scale.setScalar(Math.max(k, 0.001));
      } else {
        // Climbs away into orbit and dwindles.
        o.position.y += (1 - k) * 420;
        o.scale.setScalar(0.25 + 0.75 * k);
      }
      o.visible = k > 0.01;
      if (piece.label) for (const l of piece.labelObjs ?? []) l.position.copy(o.position).y += piece.label.height * o.scale.y;
    }
    this.desert.setPads(foremostPads(pads));
    const cp = this.citadelPiece;
    const ck = cp?.base ? this.amount(cp) : 0;
    // The other patch of sand in a green country is the one the Bene Gesserit let into their orchards.
    const dp = this.pieceOf('new-desert');
    const dk = dp?.base ? this.amount(dp) : 0;
    if (dp?.base && dk > 0.001) {
      const at = new THREE.Vector3(SAND.x, 0, SAND.z).applyQuaternion(dp.base.quat).add(dp.base.center);
      this.desert.setDesertPatch({ x: at.x, z: at.z, radius: this.newDesert.reach * dk, amount: 1 });
    } else
      this.desert.setDesertPatch(
        cp?.base && ck > 0.001
          ? { x: cp.base.center.x, z: cp.base.center.z, radius: (SareerCitadel.RADIUS + 10) * ck, amount: ck }
          : null,
      );
    // The river's channel is cut only while it is in view: Rakis, later, is desert again.
    const rk = this.riverPiece ? this.amount(this.riverPiece) : 0;
    this.desert.setRiver(this.river.course && rk > 0.001 ? { ...this.river.course, amount: rk } : null);
    this.desert.setRoad(this.river.roadEnds, rk);
  }

  /**
   * How visible Leto II's green is from where the camera is in time: none during Dune (so the
   * horizon behind the Battle of Arrakeen stays desert), rising through Children of Dune, when the
   * transformation is already under way, full in his reign, gone again after Rakis.
   */
  private greenVisibility(focusT: number): number {
    if (!this.placement || !this.res) return 0;
    const idx = (id: string) => this.res!.eras.findIndex((e) => e.id === id);
    const eras = this.placement.eras;
    const vi = eras[idx('atreides-empire')];
    const vii = eras[idx('god-emperor')];
    const ix = eras[idx('return')];
    if (vi === undefined || vii === undefined || ix === undefined) return 0;
    const ramp = (a: number, b: number, x: number) => THREE.MathUtils.clamp((x - a) / Math.max(b - a, 1e-6), 0, 1);
    return ramp(vi, vii, focusT) * (1 - ramp(ix, ix + (ix - vii) * 0.3, focusT));
  }

  /**
   * How far the green spreads before and after its own stretch of the path. From inside his reign it
   * goes to the horizon every way one looks, and the Sareer is the last of the sand; before and
   * after, it keeps to its own time.
   */
  private greenReach(focusT: number): [number, number] {
    const t = (id: string) => this.placement?.events.get(id)?.t;
    const [before, first, last, scattering, after] = [t('leto-ascends'), t('god-emperor-reign'), t('leto-death'), t('scattering'), t('sheeana')];
    if (before === undefined || first === undefined || last === undefined || scattering === undefined || after === undefined) return [0, 0];
    const ramp = THREE.MathUtils.smoothstep;
    const k = this.presence * ramp(focusT, before, first);
    const over = 1 - ramp(focusT, last, scattering);
    // What is dead of it still lies about at the Scattering, a little way on from there.
    return [0.14 * k * over, k * (0.03 + 0.06 * over) * (1 - ramp(focusT, scattering, after))];
  }

  /** How far the desert has taken the green back by now: from Leto II's death on, all the way by Heretics of Dune. */
  private drought(focusT: number): number {
    const t = (id: string) => this.placement?.events.get(id)?.t;
    const [death, famine, scattering, after] = [t('leto-death'), t('famine-times'), t('scattering'), t('sheeana')];
    if (death === undefined || famine === undefined || scattering === undefined || after === undefined) return 0;
    return droughtAt(focusT, { death, famine, scattering, after });
  }

  /** Green from the start of Leto II's reign, full by the novel's time, fading in the Famine Times. */
  private greenBand(p: Placement, res: Resolved): Band | null {
    const ge = res.eras.findIndex((e) => e.id === 'god-emperor');
    const green = p.events.get('arrakis-green')?.t;
    const death = p.events.get('leto-death')?.t;
    if (ge < 0 || green === undefined || death === undefined) return null;
    const start = p.eras[ge];
    const next = p.eras[ge + 2] ?? 1;
    return [start, Math.max(green, start + 1e-4), death, death + Math.max((next - death) * 0.35, 1e-4)];
  }

  /** Scorched glass where the Honored Matres burned Rakis, up to Chapterhouse's new desert. */
  private scorchBand(p: Placement): Band | null {
    const r = p.events.get('rakis-destroyed')?.t;
    const ch = p.events.get('chapterhouse-desert')?.t;
    if (r === undefined || ch === undefined) return null;
    const gap = Math.max(ch - r, 1e-4);
    return [r, r + gap * 0.15, r + gap * 0.6, ch];
  }

  /** 1 on story scale, 0 on true scale; grounded pieces sink away in between. */
  setStoryWeight(w: number): void {
    this.presence = THREE.MathUtils.smoothstep(w, 0.25, 0.95);
  }

  /** Id of the era the camera is looking at. */
  private focusEra(focusT: number): string | null {
    if (!this.placement || !this.res) return null;
    const eras = this.placement.eras;
    let i = eras.length - 1;
    while (i > 0 && eras[i] > focusT) i--;
    return this.res.eras[i]?.id ?? null;
  }

  /** Whether scenes may flash and lurch: not for whoever has asked their machine for less motion. */
  setMotion(full: boolean): void {
    this.veterans.gentle = !full;
  }

  /** `settled`: the camera is at rest (not riding to an event), so scenes that play from the viewer's arrival can begin. */
  update(time: number, dt: number, focusT: number, viewportHeight: number, pixelRatio: number, settled = true): void {
    this.focusT = focusT;
    const era = this.focusEra(focusT);
    const slow = Math.min(dt * 1.4, 1);
    // A moment's scene has only the back half of the ride to its event to come up in, under a
    // second on a step from a neighbour, and plays from the camera's arrival: at an era's pace it
    // would start a quarter sunk in the sand and still growing.
    const quick = Math.min(dt * 3.2, 1);
    for (const piece of this.pieces) {
      const w = piece.window;
      const near = !w || (focusT >= w[0] && focusT <= w[1]);
      const late = piece.lingersTo !== undefined && focusT > piece.own![0] && focusT <= piece.lingersTo;
      const target = (era !== null && piece.eras.includes(era) && near) || late ? 1 : 0;
      const ease = w ? quick : slow;
      piece.vis = (piece.vis ?? 0) + (target - (piece.vis ?? 0)) * ease;
      if (Math.abs(target - piece.vis) < 1e-3) piece.vis = target;
    }
    this.apply();

    bannerClock.value = time;
    for (const h of this.heighliners) h.update(time);
    if (this.city.group.visible) this.city.update(time);
    this.harvester.update(time, dt, this.dust, this.spice);
    this.war.update(time, dt, this.dust, this.exhaust, this.arrivedAt(this.warPiece, focusT, settled));
    this.storm.update(time, dt, this.dust);
    this.breach.update(time, dt, this.dust, this.spice, this.smoke, this.arrivedAt(this.breachPiece, focusT, settled));
    if (this.wrapped.get(this.thumper.group)?.visible) this.thumper.update(time, this.dust);
    this.walk.update(time);
    this.river.update(time);
    if (this.wrapped.get(this.smugglers.group)?.visible) this.smugglers.update(time + 40, dt, this.dust, this.spice);
    this.sietch.update(time);
    this.pilgrims.update(time);
    this.famine.update(time, dt, this.smoke, this.spice);
    this.scattering.update(time, dt, this.dust, this.exhaust);
    this.arrival.update(time, dt, this.dust, this.exhaust, this.arrivedAt(this.arrivalPiece, focusT, settled));
    this.preacher.update(time);
    this.falls.update(time, dt, this.smoke, this.spice, this.dust, this.exhaust, this.arrivedAt(this.fallsPiece, focusT, settled));
    this.rescue.update(time, dt, this.dust, this.arrivedAt(this.rescuePiece, focusT, settled));
    this.banquet.update(time);
    this.shield.update(time, dt, this.arrivedAt(this.shieldPiece, focusT, settled));
    this.crossing.update(time, dt, this.dust, this.arrivedAt(this.crossingPiece, focusT, settled));
    this.band.update(time);
    this.raid.update(time, dt, this.smoke, this.spice, this.dust, this.exhaust, this.arrivedAt(this.raidPiece, focusT, settled));
    // The band of Fremen is not coming home while the sietch burns.
    this.sietch.band.group.visible = !this.raidPiece || this.amount(this.raidPiece) < 0.5;
    this.veterans.update(time, dt, this.dust, this.smoke, this.exhaust, this.arrivedAt(this.veteransPiece, focusT, settled));
    this.plot.update(time);
    this.court.update(time, dt, this.arrivedAt(this.courtPiece, focusT, settled));
    this.rite.update(time);
    // The two scenes at the sietch share the rock: once Paul is out on the ledge he is not in the room.
    this.chamber.update(time, dt, this.arrivedAt(this.chamberPiece, focusT, settled));
    this.wakes.update(time, dt, this.arrivedAt(this.wakesPiece, focusT, settled));
    this.wedding.update(time);
    this.godEmperor.update(time);
    this.rakis.update(time, dt, this.smoke, this.spice, this.exhaust);
    const come = (kind: PieceKind) => this.arrivedAt(this.pieceOf(kind), focusT, settled);
    this.gate.update(time);
    this.dark.update(time, dt, come('abomination'));
    this.tigers.update(time, dt, this.dust, come('laza-tigers'));
    this.skin.update(time, dt, this.dust, come('sandtrout-skin'));
    this.martyr.update(time, dt, this.dust, come('preacher-falls'));
    this.aerie.update(time, dt, come('alias-window'));
    this.accession.update(time, dt, come('accession'));
    this.sheeana.update(time, dt, this.dust, come('sheeana-dances'));
    this.gammu.update(time);
    this.matres.update(time, dt, this.dust, come('matres-landing'));
    this.teg.update(dt, come('t-probe'));
    this.lastWorm.update(time, dt, this.dust, this.smoke, this.spice, this.exhaust, come('last-worm'));
    this.newDesert.update(time, dt, this.dust, come('new-desert'));
    this.orders.update(time, dt, come('one-order'));
    this.escape.update(time, dt, this.dust, this.exhaust, come('no-ship'));
    this.garden.update(time, dt, come('last-garden'));
    this.river.setBroken(focusT >= this.riverBreakT);
    for (const piece of this.pieces) piece.creature?.update(dt, duneHeight, this.dust);

    // A spice blow where Liet-Kynes died: a pre-spice mass erupting from deep sand, every so often.
    if (this.amount(this.blow) > 0.5) {
      this.blowClock += dt;
      if (this.blowClock > 11) this.blowClock = 0;
      if (this.blowClock < 1.8) this.spiceBlow(dt);
    }

    for (const ps of [this.dust, this.smoke, this.spice, this.exhaust]) {
      ps.setViewportHeight(viewportHeight, pixelRatio);
      ps.update(dt);
    }

    // Rakis is only scorched once the camera has reached its burning.
    const burnt = this.placement?.events.get('rakis-destroyed')?.t;
    const before = this.placement?.events.get('teg-awakens')?.t;
    const scorchVis =
      burnt === undefined || before === undefined ? 0 : THREE.MathUtils.clamp((focusT - before) / Math.max(burnt - before, 1e-6), 0, 1);
    const drought = this.drought(focusT);
    this.desert.setEcologyVisibility(this.greenVisibility(focusT), scorchVis, this.greenReach(focusT), drought);
    this.river.setDrought(drought);
    const ground = this.grounds.at(focusT);
    this.desert.setElsewhere(ground.green * this.presence, ground.dry);

    // Spice in the air follows the era the camera is looking at; and there is none but on Arrakis.
    if (era !== null) {
      let level = SPICE_BY_ERA[era] ?? 0.2;
      const scorched = this.placement?.events.get('rakis-destroyed')?.t;
      if (scorched !== undefined && era === 'return' && focusT > scorched) level = 0.25;
      if (ground.green > 0) level = 0;
      this.desert.setSpice(level * (0.35 + 0.65 * this.presence));
    }
  }

  private spiceBlow(dt: number): void {
    const b = this.blowAt;
    const n = Math.round(dt * 90);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 6;
      this.spice.emit(
        b.x + Math.cos(a) * r,
        b.y + 1,
        b.z + Math.sin(a) * r,
        Math.cos(a) * (2 + Math.random() * 6),
        22 + Math.random() * 30,
        Math.sin(a) * (2 + Math.random() * 6),
        3.5 + Math.random() * 2,
        3 + Math.random() * 4,
      );
      if (i % 4 === 0) {
        this.dust.emit(b.x + Math.cos(a) * r * 2, b.y + 1, b.z + Math.sin(a) * r * 2, Math.cos(a) * 8, 7 + Math.random() * 10, Math.sin(a) * 8, 4, 12 + Math.random() * 8);
      }
    }
  }
}
