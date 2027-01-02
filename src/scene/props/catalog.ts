import { DARK_RAISE } from './abomination';
import { GATE_RAISE } from './regency';
import { CAMP_PAD } from './camp';
import { CHAMBER_RAISE } from './chamber';
import { CROSSING_ROCK } from './crossing';
import { FAMINE_SITE } from './famine';
import { COURT_RAISE } from './hall';
import { RIVER_FOOTPRINT } from './river';
import { RAID_FOOTPRINT, RAID_PAD } from './raid';
import { SIETCH_MOUTH } from './sietch';
import { TIGERS_PAD } from './tigers';
import { PROBE_RAISE } from './probe';
import type { WormOptions } from './sandworm';
import { SKIN_PAD } from './runner';
import { QUARTER_PAD } from './veterans';
import { WAKING_RAISE } from './waking';
import { AERIE_RAISE } from './window';

/** A circle of ground a piece occupies, in its local frame (x along the path, -z away from it). */
export interface Circle {
  x: number;
  z: number;
  r: number;
}

export type PieceKind =
  | 'heighliner'
  | 'arrakeen'
  | 'imperial-camp'
  | 'harvester'
  | 'wreckage'
  | 'crysknife'
  | 'spice-blow'
  | 'worm'
  | 'jihad-fleet'
  | 'keep'
  | 'sareer-citadel'
  | 'storm'
  | 'shield-breach'
  | 'thumper'
  | 'desert-walk'
  | 'idaho-river'
  | 'smuggler-crawler'
  | 'sietch'
  | 'pilgrims'
  | 'no-ship'
  | 'famine-times'
  | 'scattering-fleet'
  | 'atreides-landing'
  | 'preacher'
  | 'arrakeen-falls'
  | 'sietch-raid'
  | 'sandtrout-skin'
  | 'keep-gate'
  | 'abomination'
  | 'laza-tigers'
  | 'preacher-falls'
  | 'alias-window'
  | 'accession'
  | 'wedding'
  | 'god-emperor'
  | 'rakis-burning'
  | 'harvester-rescue'
  | 'banquet'
  | 'shield-dome'
  | 'desert-crossing'
  | 'fremen-band'
  | 'stone-burner'
  | 'conspiracy'
  | 'throne-hall'
  | 'temple-rite'
  | 'birth-chamber'
  | 'hayt-wakes'
  | 'sheeana-dances'
  | 'gammu-keep'
  | 'matres-landing'
  | 't-probe'
  | 'last-worm'
  | 'new-desert'
  | 'one-order'
  | 'last-garden';

export interface SetPiece {
  kind: PieceKind;
  /** Event the piece belongs to; it stands beside that event's light. */
  event: string;
  /**
   * Eras (by id) during which the piece is there. The path snakes, so another era's pieces would
   * otherwise stand on the horizon; outside these eras it sinks into the sand (or, in the sky,
   * climbs away) as the camera moves on.
   */
  eras: string[];
  /**
   * A scene rather than a landmark: shown only while the camera is within this many events of its
   * own (inside its eras), so the many scenes of a crowded novel need not all fit at once.
   */
  moment?: number;
  /**
   * A landmark that outlasts its eras: it still stands, as time has left it, through this later event.
   * Nothing that shows at that event may need its ground, since placement does not keep it clear.
   */
  lingers?: string;
  /**
   * Stands inside another piece rather than on ground of its own: in the frame of the first piece
   * of this kind, at this offset, and is not placed. Its footprint is the ground it uses there.
   */
  site?: { in: PieceKind; x: number; y?: number; z: number };
  /**
   * The camera turns to face it when its event is chosen, for a scene the event's usual view
   * would have behind it (one on the camera's side of the path). The next event turns back.
   */
  turn?: boolean;
  /**
   * A scene that plays out from the viewer's arrival, which a guided tour stays at its event to see
   * through rather than leave halfway: what it waits for, completing "The tour stays here …". The
   * scene itself says how long that takes.
   */
  hold?: string;
  /** Preferred distance into the background; placement may push it further or slide it along. */
  lateral: number;
  /**
   * 'near': on the camera's side of the path instead, out beyond where the camera rides, so it
   * fills the other half of the map: seen from the overview or when looking round, not in the
   * frame an event opens on. `lateral` is then the distance out on that side.
   */
  side?: 'near';
  /**
   * Preferred slide along the path from the event; positive is ahead, which is the right of the
   * frame the event opens on. Placement searches around it.
   */
  along?: number;
  /** For things in the sky: height above the path. */
  lift?: number;
  footprint: Circle[];
  /** How far over the ground what is to be seen of it stands, when it has a foot of its own to stand on. */
  raise?: number;
  /** A flattened, tinted disc of ground under it (city, spice field). */
  pad?: { tint: string; amount: number };
  /** Radius of that pad, when it differs from the first footprint circle. */
  padRadius?: number;
  /** Survives true scale, where everything grounded would pile into one spot. */
  keepInTrueScale?: boolean;
  worm?: WormOptions;
  /** A name shown on the piece in the scene, `height` units above its base. */
  label?: {
    title: string;
    sub?: string;
    height: number;
    /** What is written under the title until the camera comes to the piece's own event, if not `sub`. */
    before?: string;
    /** What it is called once its scene has played out, if that changes what it is. */
    after?: { title: string; sub: string };
  };
  /** Why it is here, in the books' terms. */
  note: string;
}


/**
 * Every set piece in the world, in the order placement solves them: pieces that belong close to
 * their own event first, far-off and flexible ones (the storm, the worms) last. Each is pinned to
 * an event and shown only in the eras the books put it in.
 */
export const SET_PIECES: SetPiece[] = [
  {
    kind: 'arrakeen',
    // Pinned to the middle of what happens in it: the Residency's shield failing and the attack
    // after it both stand inside it, in frame from their events. It stands a little ahead along the
    // path, leaving the ground before it to the dinner at the Residency.
    event: 'shields-down',
    along: 130,
    eras: ['muaddib', 'atreides-empire'],
    lateral: 210,
    footprint: [
      { x: 0, z: 0, r: 155 },
      { x: -180, z: -235, r: 80 },
      { x: 0, z: -235, r: 80 },
      { x: 180, z: -235, r: 80 },
    ],
    pad: { tint: '#8d7a66', amount: 0.55 },
    label: { title: 'Arrakeen', sub: 'and the Shield Wall', height: 70 },
    note: "Arrakeen and the Shield Wall: the Atreides seat, later Muad'Dib's capital.",
  },
  {
    kind: 'idaho-river',
    event: 'leto-death',
    eras: ['god-emperor'],
    // Drying up, and the bridge as it was left.
    lingers: 'famine-times',
    // Its bend about 150 behind the event, across a plain the camera can see over; slid along so
    // the bridge stands left of the event's light, in the part of the view its card leaves free.
    along: 70,
    lateral: 245,
    footprint: RIVER_FOOTPRINT,
    label: { title: 'The Idaho River', sub: 'where the God Emperor fell', height: 34 },
    note: "The Idaho River, where Leto II's wedding procession is ambushed: the bridge is cut, he falls into the water, and his body breaks apart into sandtrout.",
  },
  {
    kind: 'sareer-citadel',
    event: 'arrakis-green',
    eras: ['god-emperor'],
    // Deep behind the path, leaving the ground in front to the river: a walled desert with a
    // tower in it reads from far off.
    lateral: 560,
    // The walled Sareer plus a margin for the wall towers.
    footprint: [{ x: 0, z: 0, r: 200 }],
    pad: { tint: '#b98a5a', amount: 0.15 },
    padRadius: 66,
    label: { title: "Leto II's Citadel", sub: 'the Sareer · his journals later dug up at Dar-es-Balat', height: 95 },
    note: "Leto II's Citadel in the Sareer, the walled desert he kept on a green Arrakis. The journals the novel is built around are excavated at Dar-es-Balat on Rakis some 1,500 years later.",
  },
  {
    kind: 'god-emperor',
    event: 'god-emperor-reign',
    eras: ['god-emperor'],
    moment: 0,
    // Close, a little left of the event's light, for his face to be seen.
    along: -18,
    lateral: 76,
    footprint: [{ x: 0, z: 0, r: 40 }],
    pad: { tint: '#a98a62', amount: 0.55 },
    padRadius: 48,
    note: 'Leto II, God Emperor, on his Royal Cart before his people: the body of a worm in the making, seven metres of it, and at its front in a cowl of sandtrout skin the pink human face and the hands that are all that is left of him; his Fish Speakers drawn up on either side, and petitioners at his feet.',
  },
  {
    kind: 'harvester-rescue',
    event: 'harvester-rescue',
    eras: ['muaddib'],
    moment: 0,
    hold: 'until the worm has taken the harvester',
    lateral: 200,
    footprint: [
      { x: 0, z: 0, r: 60 },
      { x: 0, z: 48, r: 44 },
      { x: -40, z: -200, r: 60 },
    ],
    pad: { tint: '#b3431a', amount: 0.5 },
    padRadius: 100,
    note: "Duke Leto's inspection flight: a worm comes for a spice harvester, the carryall that should lift it never arrives, and the Duke brings his ornithopters down to take off the crew, letting the machine and its spice go.",
  },
  {
    kind: 'banquet',
    event: 'residency-dinner',
    eras: ['muaddib'],
    moment: 0,
    // To the left of its event, so the Duke at the head of the table is clear of the event's label.
    along: -45,
    lateral: 110,
    footprint: [{ x: 0, z: 0, r: 45 }],
    pad: { tint: '#8d7a66', amount: 0.6 },
    padRadius: 48,
    note: "The dinner at the Residency: the great hall cut away to show the long table under glowglobes, the guests down both sides, the Duke at its head and Jessica at its foot, and the date palms in their tubs.",
  },
  {
    kind: 'desert-crossing',
    event: 'desert-crossing',
    eras: ['muaddib'],
    // Also round Stilgar's coming, whose troop waits on its rock.
    moment: 1,
    hold: 'until they reach the rock',
    lateral: 140,
    footprint: [
      { x: CROSSING_ROCK.x, z: CROSSING_ROCK.z, r: CROSSING_ROCK.r + 8 },
      { x: -20, z: 6, r: 56 },
      { x: -100, z: -170, r: 50 },
    ],
    note: 'Paul and Jessica crossing open sand to the rocks, a thumper from their Fremkit drumming behind them to draw the worms away, drum sand booming under them, and the worm that comes and takes the thumper.',
  },
  {
    kind: 'jihad-fleet',
    event: 'muaddib-jihad',
    eras: ['atreides-empire'],
    // The Jihad setting out, and what it leaves: gone by the time of Dune Messiah, which needs the ground.
    moment: 2,
    hold: 'until the last of the ninety worlds is dark',
    lateral: 190,
    footprint: [
      { x: -70, z: -10, r: 85 },
      { x: 70, z: -10, r: 85 },
    ],
    pad: { tint: '#4b443d', amount: 0.6 },
    padRadius: 150,
    label: {
      title: 'The Jihad sets out',
      sub: 'under the green and black',
      after: { title: 'Ninety worlds', sub: 'sterilized in his name' },
      height: 60,
    },
    note: "Atreides ships leaving under the green and black banner Paul sees at the head of his jihad's legions in Dune, and not coming back; and over the empty field one world for each of the ninety planets he counts as sterilized in Dune Messiah, alive until the fire goes round it. The number is Herbert's. That they hang in one sky is not.",
  },
  {
    kind: 'keep',
    event: 'alia-regency',
    eras: ['atreides-empire'],
    lateral: 380,
    footprint: [{ x: 0, z: 0, r: 85 }],
    pad: { tint: '#7d6a55', amount: 0.4 },
    padRadius: 82,
    // Names on tall buildings sit partway up, where the camera can see them, not on the spire.
    label: { title: 'The Keep', sub: "seat of Alia's regency", before: "Muad'Dib's seat in Arrakeen", height: 70 },
    note: "The Keep in Arrakeen, Muad'Dib's fortress while he reigns, from which Alia then rules as regent for the twins.",
  },
  {
    kind: 'preacher',
    event: 'preacher-arrives',
    eras: ['atreides-empire'],
    moment: 0,
    lateral: 150,
    // The temple and its dome behind, the plaza and the throng (out to about 46 in front) before it.
    footprint: [
      { x: 0, z: -45, r: 55 },
      { x: 0, z: 12, r: 62 },
    ],
    pad: { tint: '#b09a78', amount: 0.8 },
    padRadius: 80,
    label: { title: 'The Preacher', sub: "in the plaza before Alia's temple", height: 52 },
    note: "The Preacher: blind Paul come back out of the desert, led by a boy, preaching against the priesthood raised in his own name to a throng in the plaza before Alia's temple in Arrakeen, on whose steps he is killed.",
  },
  {
    kind: 'desert-walk',
    event: 'paul-walks-desert',
    eras: ['atreides-empire'],
    // Only around its own event, so it never shares the screen, or the ground, with the Preacher.
    moment: 0,
    // On the open right of the frame, away from the Jihad's fleet on the left, and clear of
    // where the path turns back on itself just beyond.
    along: 90,
    lateral: 75,
    // His line of footprints, from near the path out toward the horizon.
    footprint: [0, 0.25, 0.5, 0.75, 1].map((k) => ({ x: 12 - 20 * k, z: 35 - 70 * k, r: 14 })),
    note: 'Paul, blind, walking alone into the deep desert as Fremen custom asks of the blind, his footprints filling with sand behind him.',
  },
  {
    kind: 'thumper',
    event: 'first-worm-ride',
    eras: ['muaddib'],
    moment: 1,
    lateral: 150,
    // The maker's loop (130 along by 70 across, plus its body); the thumper stands at its near edge.
    footprint: [-85, 0, 85].map((x) => ({ x, z: 0, r: 95 })),
    worm: { scale: 1.1, loopAlong: 130, loopAcross: 70, speed: 24, phase: 120, ridden: true },
    note: "A thumper drumming to call a maker for Paul's sandrider test, and the maker it called: a rider stands on its back behind maker hooks, which hold it at the surface.",
  },
  {
    kind: 'shield-breach',
    event: 'battle-of-arrakeen',
    eras: ['muaddib'],
    moment: 1,
    hold: "until the Fremen have broken the Emperor's camp",
    lateral: 360,
    footprint: [-200, -100, 0, 100, 200].map((x) => ({ x, z: 0, r: 70 })),
    label: { title: 'The Shield Wall', sub: 'breached by family atomics', height: 70 },
    note: "The Shield Wall, opened with the Atreides family atomics for the Battle of Arrakeen: the wall comes down, the great storm pours through, and the Fremen ride in behind it on maker-back to fall on the Emperor's camp. More come on foot, and the Sardaukar run out of their ranks to meet them hand to hand.",
  },
  {
    kind: 'imperial-camp',
    event: 'battle-of-arrakeen',
    eras: ['muaddib'],
    moment: 1,
    lateral: 130,
    footprint: [{ x: 0, z: 0, r: 85 }],
    // Level ground for the frigates to stand on, and for the fight round them.
    pad: { tint: '#7d4a30', amount: 0.18 },
    padRadius: CAMP_PAD,
    label: { title: "The Emperor's camp", height: 26 },
    note: "The Emperor's frigates and metal hut on the plain, where the Fremen strike under the storm: one frigate after another is hit, loses its footing and goes over, to lie burning, half buried in the sand.",
  },
  {
    kind: 'harvester',
    event: 'harkonnens-take-arrakis',
    // The Harkonnen years only: in Dune's own stretch its ground is Arrakeen's.
    eras: ['imperium'],
    lateral: 140,
    footprint: [{ x: 0, z: 0, r: 105 }],
    pad: { tint: '#b3431a', amount: 0.75 },
    label: { title: 'Spice harvester', sub: 'and carryall', height: 76 },
    note: 'A spice harvester and its carryall on a spice field: eighty years of Harkonnen mining.',
  },
  {
    kind: 'wreckage',
    event: 'butlerian-jihad',
    eras: ['before-jihad', 'jihad', 'schools'],
    lateral: 100,
    footprint: [
      { x: -100, z: -40, r: 60 },
      { x: 0, z: -40, r: 60 },
      { x: 100, z: -40, r: 60 },
    ],
    note: 'Thinking-machine wreckage: what the Great Revolt left in the sand.',
  },
  {
    kind: 'crysknife',
    event: 'jamis-duel',
    eras: ['muaddib'],
    // The knife of the duel, so it shows around the duel, not through all of Dune.
    moment: 1,
    lateral: 85,
    footprint: [{ x: 0, z: 0, r: 16 }],
    note: "A crysknife, the Fremen blade made from a sandworm's tooth, as in Paul's duel with Jamis.",
  },
  {
    kind: 'spice-blow',
    event: 'kynes-dies',
    eras: ['muaddib'],
    lateral: 90,
    footprint: [{ x: 0, z: 0, r: 24 }],
    note: 'A spice blow, the eruption that swallows the dying Liet-Kynes.',
  },
  {
    kind: 'storm',
    event: 'stilltent-awakening',
    eras: ['muaddib'],
    moment: 1,
    // Far out on the horizon: it is hundreds of kilometres across in the book.
    lateral: 900,
    footprint: [{ x: 0, z: 0, r: 340 }],
    label: { title: 'Coriolis storm', height: 90 },
    note: 'A Coriolis storm, one of the great sandstorms of Arrakis. Escaping the Harkonnens, Paul flies their ornithopter into one to shake off pursuit.',
  },

  // The last two novels: a scene for each of their events, near it. First, so they have the best ground.
  {
    kind: 'sheeana-dances',
    event: 'sheeana',
    eras: ['return'],
    moment: 0,
    hold: 'until the worm has lain down before her',
    along: 0,
    lateral: 86,
    footprint: [
      { x: -34, z: 8, r: 24 },
      { x: 36, z: 12, r: 20 },
      { x: 10, z: -38, r: 26 },
    ],
    pad: { tint: '#b9733d', amount: 0.12 },
    padRadius: 96,
    note: "Sheeana before a worm of Rakis, beside what it has left of her village: she dances, its head goes where she goes, and it lies down in front of her. The priests of the Divided God, who will take her for holy, see it from beside their ornithopter.",
  },
  {
    kind: 'gammu-keep',
    event: 'heretics-ghola',
    eras: ['return'],
    moment: 0,
    along: 32,
    lateral: 84,
    footprint: [
      { x: -14, z: 0, r: 20 },
      { x: 14, z: 0, r: 20 },
      { x: 6, z: -52, r: 34 },
    ],
    pad: { tint: '#5a6b3c', amount: 0 },
    padRadius: 104,
    label: { title: 'The Keep on Gammu', sub: "once the Harkonnens' Giedi Prime", height: 48 },
    note: "The Bene Gesserit Keep on Gammu, once Giedi Prime: in a lawn shut in by white walls the twelfth Duncan Idaho ghola, a boy, is trained by the old Bashar Miles Teg, under the eyes of two Reverend Mothers on the parapet.",
  },
  {
    kind: 'matres-landing',
    event: 'honored-matres',
    eras: ['return'],
    moment: 0,
    hold: 'until they have gone by',
    along: 0,
    lateral: 88,
    footprint: [
      { x: -34, z: 14, r: 28 },
      { x: 34, z: -20, r: 30 },
    ],
    pad: { tint: '#4c4b46', amount: 0.85 },
    padRadius: 104,
    note: "The Honored Matres, back from the Scattering, come down on Gammu: a wedge of women in red under dark blue capes walks out of a ship like a blade, and the crowd bows as they pass. One man does not.",
  },
  {
    kind: 't-probe',
    event: 'teg-awakens',
    eras: ['return'],
    moment: 0,
    hold: 'until Teg has walked out',
    along: 0,
    lateral: 92,
    raise: PROBE_RAISE,
    footprint: [
      { x: -14, z: 0, r: 20 },
      { x: 14, z: 0, r: 20 },
    ],
    pad: { tint: '#4c4b46', amount: 0.5 },
    padRadius: 60,
    note: "Miles Teg under the T-probe on Gammu: the pain wakes something in him, and he moves faster than the eye can follow. The room all but stops; he goes round it as a streak, from one of his captors to the next; and when time goes on they fall.",
  },
  {
    kind: 'last-worm',
    event: 'rakis-destroyed',
    eras: ['return'],
    moment: 0,
    hold: 'until the last worm is away',
    along: -10,
    lateral: 112,
    footprint: [
      { x: 88, z: -28, r: 36 },
      { x: -34, z: 22, r: 22 },
      { x: 24, z: 6, r: 20 },
    ],
    // Level sand, and no more: or a dune hides the ramp the worm goes up.
    pad: { tint: '#1d1512', amount: 0 },
    padRadius: 118,
    note: "The last worm of Arrakis: as the Honored Matres burn the planet, Odrade and Sheeana bring the worm they are riding into the hold of a no-ship, which lifts and goes from sight as fire falls on the ground where it stood.",
  },
  {
    kind: 'new-desert',
    event: 'chapterhouse-desert',
    eras: ['return'],
    moment: 0,
    hold: 'until the sand has the orchard',
    along: 8,
    lateral: 100,
    footprint: [
      { x: -38, z: 0, r: 34 },
      { x: 34, z: 0, r: 40 },
      { x: -10, z: -118, r: 60 },
    ],
    pad: { tint: '#5a6b3c', amount: 0 },
    padRadius: 170,
    label: { title: 'Central', sub: "the Bene Gesserit's own house", height: 44 },
    note: "Chapterhouse turned to desert: the Bene Gesserit let the sand in over the orchards of their own world so as to have worms, and spice. The trees die as it reaches them, young worms swim where the grass was, and Odrade and Sheeana, who ordered it, watch.",
  },
  {
    kind: 'one-order',
    event: 'murbella-unites',
    eras: ['return'],
    moment: 0,
    hold: 'until the two orders are one',
    along: -27,
    lateral: 98,
    footprint: [
      { x: -24, z: 4, r: 26 },
      { x: 24, z: 4, r: 26 },
      { x: 0, z: -56, r: 34 },
    ],
    pad: { tint: '#6d6a60', amount: 0.7 },
    padRadius: 128,
    label: { title: 'Junction', sub: 'held by the Honored Matres', height: 42 },
    note: "At Junction, Logno, who has made herself Great Honored Matre, attacks Murbella and is dead before the blow lands. The Honored Matres kneel to whoever is faster, and the red and the black walk in among each other until they are one order.",
  },
  {
    kind: 'last-garden',
    event: 'daniel-and-marty',
    eras: ['return'],
    moment: 0,
    hold: 'until the ship is through the net',
    along: 0,
    lateral: 78,
    footprint: [
      { x: -16, z: 4, r: 34 },
      { x: -46, z: -30, r: 18 },
    ],
    pad: { tint: '#5a6b3c', amount: 0 },
    padRadius: 120,
    note: "The last pages of Chapterhouse: Dune: an old man and an old woman at work in a flower garden, and over them the net of light that Duncan Idaho saw about his ship. A point of light goes through it and is gone; they look at the place, and at one another.",
  },

  // Life on the other half of the map, and in the empty ground of the late eras. Placed last, so
  // they take what room is left.
  {
    kind: 'rakis-burning',
    event: 'rakis-destroyed',
    eras: ['return'],
    // Its own event only: before it the story is on Gammu, and after it on Chapterhouse.
    moment: 0,
    lateral: 290,
    footprint: [{ x: 0, z: 0, r: 120 }],
    pad: { tint: '#1d1512', amount: 0.9 },
    padRadius: 140,
    label: { title: 'Rakis burning', sub: 'the Honored Matres destroy it', height: 40 },
    note: 'Rakis destroyed by the Honored Matres: the city of Keen in ruins and burning, their attack ships passing low over it, and the planet left fused glass.',
  },
  {
    kind: 'heighliner',
    event: 'guild-monopoly',
    eras: ['schools', 'imperium'],
    lateral: 320,
    lift: 34,
    footprint: [-220, -110, 0, 110, 220].map((x) => ({ x, z: 0, r: 60 })),
    keepInTrueScale: true,
    label: { title: 'Guild heighliner', height: 40 },
    note: 'The Spacing Guild monopoly, year zero of the calendar: no ship moves without a heighliner.',
  },
  {
    kind: 'worm',
    event: 'harkonnens-take-arrakis',
    eras: ['imperium'],
    lateral: 260,
    footprint: [{ x: 0, z: 0, r: 118 }],
    worm: { scale: 0.8, loopAlong: 110, loopAcross: 60, speed: 18, phase: 0 },
    note: 'Worm sign near the harvester.',
  },
  {
    kind: 'worm',
    event: 'sheeana',
    // None in Leto II's reign: he is the last worm. They return on Rakis, and are only there.
    eras: ['scattering', 'return'],
    moment: 0,
    lateral: 300,
    footprint: [{ x: 0, z: 0, r: 118 }],
    worm: { scale: 0.9, loopAlong: 110, loopAcross: 60, speed: 20, phase: 200 },
    note: "The worms of Rakis, each carrying a pearl of Leto II's awareness, which Sheeana can walk among.",
  },
  {
    kind: 'smuggler-crawler',
    event: 'water-of-life',
    // Smugglers worked Arrakis for generations under the Harkonnens before Gurney joined them.
    eras: ['imperium', 'muaddib'],
    side: 'near',
    lateral: 300,
    footprint: [{ x: 0, z: 0, r: 60 }],
    pad: { tint: '#a8471f', amount: 0.6 },
    padRadius: 52,
    note: "Smugglers working a spice field on the quiet, with no carryall to spare: the free traders who have run spice under the Harkonnens' noses for generations, whom Gurney Halleck falls in with after the fall of House Atreides, and whose crawler Paul's Fremen fall on before he drinks the Water of Life, finding Gurney again.",
  },
  {
    kind: 'sietch',
    event: 'jamis-duel',
    eras: ['muaddib', 'atreides-empire'],
    side: 'near',
    lateral: 300,
    footprint: [
      { x: 0, z: 0, r: 84 },
      { x: 165, z: 30, r: 40 },
      { x: 270, z: 90, r: 34 },
    ],
    label: { title: 'Sietch Tabr', sub: "Stilgar's cave-warren", height: 50 },
    note: "Sietch Tabr, Stilgar's cave-warren in the rock, where Paul and Jessica are taken in after the duel with Jamis. A band of Fremen comes in off the sand in the sandwalk, stepping without rhythm so no worm hears them.",
  },
  {
    kind: 'worm',
    event: 'preacher-arrives',
    eras: ['atreides-empire'],
    side: 'near',
    lateral: 320,
    footprint: [{ x: 0, z: 0, r: 118 }],
    worm: { scale: 0.9, loopAlong: 110, loopAcross: 60, speed: 20, phase: 80, reverse: true },
    note: 'A wild maker in the deep desert of Children of Dune, where the blind Preacher wanders.',
  },
  {
    kind: 'famine-times',
    event: 'famine-times',
    eras: ['scattering'],
    moment: 0,
    // On the near bank of the failing river, over its bend.
    site: { in: 'idaho-river', ...FAMINE_SITE },
    lateral: 0,
    footprint: [
      { x: 56, z: 0, r: 24 },
      { x: 0, z: 13, r: 14 },
      { x: -70, z: 12, r: 24 },
    ],
    note: "The Famine Times: a line at the door of Leto II's emptied storehouse, each turned away in turn, and others digging in the bed of the Idaho River for the last of its water. The books only name the famine; the scene is our own.",
  },
  {
    kind: 'scattering-fleet',
    event: 'scattering',
    eras: ['scattering'],
    // Only at its own event: at the one before, the river still runs where the field will be.
    moment: 0,
    along: 40,
    lateral: 170,
    footprint: [
      { x: -72, z: -6, r: 88 },
      { x: 72, z: -6, r: 88 },
    ],
    pad: { tint: '#5d4a3a', amount: 0.55 },
    padRadius: 190,
    note: "The Scattering: after Leto II's death, humanity flees outward into the unknown universe, beyond the reach of any one prescience. Whatever would fly comes down, fills and goes; one is a no-ship, which goes from sight as it climbs; and more go up all along the horizon.",
  },
  {
    kind: 'pilgrims',
    event: 'sheeana',
    eras: ['return'],
    moment: 0,
    side: 'near',
    lateral: 280,
    footprint: [-120, 0, 120].map((x) => ({ x, z: 0, r: 70 })),
    note: "Pilgrims crossing the sand to Keen to worship Leto II as the Divided God, with one of the Rakian Priesthood's ornithopters overhead: Rakis in Heretics of Dune.",
  },
  {
    kind: 'no-ship',
    event: 'no-ship-escape',
    eras: ['return'],
    moment: 0,
    hold: 'until the no-ship has gone from sight',
    along: 20,
    lateral: 150,
    footprint: [
      { x: -44, z: -16, r: 50 },
      { x: 52, z: -36, r: 50 },
    ],
    pad: { tint: '#6d6a60', amount: 0.75 },
    padRadius: 132,
    label: { title: 'The no-ship', sub: "Duncan Idaho's prison, and his way out", height: 66 },
    note: "The end of Chapterhouse: Dune: the no-ship on the Bene Gesserit's landing field, long Duncan Idaho's prison, takes aboard him, Sheeana, the ghola of Miles Teg, the Tleilaxu Master Scytale, a band of refugees and some of the young worms; lifts; and is gone from sight, with Murbella running for it too late.",
  },
  {
    kind: 'atreides-landing',
    event: 'atreides-arrive',
    eras: ['muaddib'],
    moment: 1,
    hold: 'until the Atreides frigates are down and their banners up',
    lateral: 150,
    footprint: [{ x: 0, z: 0, r: 64 }],
    pad: { tint: '#5d544b', amount: 0.85 },
    padRadius: 68,
    note: "House Atreides comes down to Arrakeen to take the fief from the Harkonnens: its frigates landing one after another on the city's field, and the Atreides banners run up the poles once the first is down.",
  },
  {
    kind: 'arrakeen-falls',
    event: 'fall-of-arrakeen',
    eras: ['muaddib'],
    // Its own event only: the city must not already be burning while the shield is still up.
    moment: 0,
    hold: "until the Harkonnen frigates are down on the city's field",
    // In the city itself.
    site: { in: 'arrakeen', x: 0, z: 0 },
    lateral: 0,
    footprint: [{ x: 0, z: 0, r: 150 }],
    note: "The fall of House Atreides: Harkonnen troops and the Emperor's Sardaukar take Arrakeen in the night, fires burning through the city as their frigates come down on its field.",
  },
  {
    kind: 'sietch-raid',
    event: 'sietch-tabr-raid',
    eras: ['muaddib'],
    moment: 1,
    // At the mouth of Sietch Tabr, on the camera's side of the path: the camera turns round to it.
    site: { in: 'sietch', x: SIETCH_MOUTH.x, y: SIETCH_MOUTH.y, z: SIETCH_MOUTH.z },
    turn: true,
    hold: 'until the last of the raiders have got away',
    lateral: 0,
    footprint: RAID_FOOTPRINT,
    // Level sand before the mouth, for the carriers to stand on.
    pad: { tint: '#7d4a30', amount: 0.14 },
    padRadius: RAID_PAD,
    note: "The Sardaukar raid on Sietch Tabr while its fighters are away: smoke pouring from the cave-mouth, and Paul's first son among the dead. The raiders are getting the worst of it from the old people, women and children left there, and run for the Emperor's troop carriers with Alia their prisoner; the carriers burn off those who come after them with their jets, and only one gets away.",
  },
  {
    kind: 'shield-dome',
    event: 'shields-down',
    eras: ['muaddib'],
    moment: 0,
    hold: 'until the shield over the Residency is down',
    site: { in: 'arrakeen', x: 0, z: 0 },
    lateral: 0,
    footprint: [{ x: 0, z: 0, r: 48 }],
    note: "The house shield over the Residency, flickering out as Yueh brings it down.",
  },
  {
    kind: 'fremen-band',
    event: 'stilgar-finds-them',
    eras: ['muaddib'],
    moment: 0,
    site: { in: 'desert-crossing', x: CROSSING_ROCK.x, z: CROSSING_ROCK.z },
    lateral: 0,
    footprint: [{ x: 0, z: 0, r: 40 }],
    note: "Stilgar's troop, on and below the rock where Paul and Jessica come in off the sand.",
  },
  {
    kind: 'stone-burner',
    event: 'stone-burner',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the stone burner has burned itself out',
    lateral: 100,
    footprint: [
      { x: 0, z: 6, r: 34 },
      { x: -28, z: -14, r: 38 },
      { x: 28, z: -14, r: 38 },
    ],
    pad: { tint: '#8d7a66', amount: 0.6 },
    padRadius: QUARTER_PAD,
    label: { title: "The veterans' quarter", sub: 'a suburb of Arrakeen', height: 22 },
    note: "The stone burner of Dune Messiah: Paul comes away from Otheym's house, in the suburb of Arrakeen where the Fremen veterans of his Jihad are quartered, and a forbidden atomic goes off in it, a pillar of white fire that burns down into the rock and takes the eyes of everyone near it. The others are left feeling their way about the square; he walks out of it.",
  },
  {
    kind: 'conspiracy',
    event: 'messiah-conspiracy',
    eras: ['atreides-empire'],
    moment: 0,
    // Up on the dune, over its event's own label.
    along: -5,
    lateral: 115,
    footprint: [{ x: 0, z: 0, r: 30 }],
    pad: { tint: '#6d6258', amount: 0.6 },
    padRadius: 44,
    label: { title: 'Wallach IX', sub: 'four who want an Emperor dead', height: 39 },
    note: "The conspiracy that opens Dune Messiah, in a bare vault on the Bene Gesserit's world: the Reverend Mother Mohiam, the Princess Irulan, the Tleilaxu Face Dancer Scytale, who wears one face after another, and the Guild Navigator Edric in his tank of orange gas, whose presence hides them from Paul's prescience and whose tank is all the light there is.",
  },
  {
    kind: 'throne-hall',
    event: 'court-of-muaddib',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the gift has been given',
    along: 16,
    lateral: 112,
    raise: COURT_RAISE,
    footprint: [
      { x: 0, z: 0, r: 28 },
      { x: -28, z: 0, r: 28 },
      { x: 28, z: 0, r: 28 },
    ],
    pad: { tint: '#8d7a66', amount: 0.6 },
    padRadius: 78,
    label: { title: "The court of Muad'Dib", sub: 'in the Keep at Arrakeen', height: 52 },
    note: "Paul enthroned in the great hall of his Keep, on a throne of emerald green, with Chani, Irulan, Stilgar and the priest Korba about him, as the Guild's ambassador Edric brings him a gift: the ghola Hayt, in the flesh of the dead Duncan Idaho. Alia watches from a spyhole in the wall.",
  },
  {
    kind: 'temple-rite',
    event: 'alias-temple',
    eras: ['atreides-empire'],
    moment: 0,
    lateral: 150,
    // The same temple the Preacher will speak from, and the same plaza.
    footprint: [
      { x: 0, z: -45, r: 55 },
      { x: 0, z: 12, r: 62 },
    ],
    pad: { tint: '#b09a78', amount: 0.8 },
    padRadius: 80,
    label: { title: "Alia's temple", sub: "and the pilgrims of Muad'Dib", height: 52 },
    note: "The pilgrims of Muad'Dib in the plaza before Alia's temple in Arrakeen, bowing to his sister as she leads the rite, while he looks down on them from a gallery. Nine years on he will stand on the same steps, as the Preacher, and speak against it.",
  },
  {
    kind: 'birth-chamber',
    event: 'twins-born',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until both children have been born',
    along: 2,
    lateral: 66,
    raise: CHAMBER_RAISE,
    footprint: [
      { x: -25, z: -16, r: 29 },
      { x: 25, z: -16, r: 29 },
    ],
    pad: { tint: '#a87a55', amount: 0.3 },
    padRadius: 70,
    label: { title: 'Inside Sietch Tabr', height: 56 },
    note: "A room in Sietch Tabr, cut open: Chani dead of the birth, the lamp over her gone down, and a light over each of two cradles where Paul, blind and seeing only by his visions, had foreseen one.",
  },
  {
    kind: 'hayt-wakes',
    event: 'hayt-remembers',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until Duncan Idaho has come back to himself',
    along: 2,
    lateral: 78,
    raise: WAKING_RAISE,
    footprint: [
      { x: 0, z: -8, r: 26 },
      { x: -28, z: -22, r: 24 },
      { x: 22, z: -20, r: 22 },
    ],
    pad: { tint: '#a87a55', amount: 0.3 },
    padRadius: 56,
    label: { title: 'Outside Sietch Tabr', height: 46 },
    note: "The ghola Hayt behind Paul with a knife, as the Tleilaxu made him to be, unable to bring it down: the conflict breaks him open, and he is Duncan Idaho again.",
  },
  {
    kind: 'keep-gate',
    event: 'alia-regency',
    eras: ['atreides-empire'],
    moment: 0,
    // Before the Keep, which stands up behind it.
    along: 2,
    lateral: 104,
    raise: GATE_RAISE,
    footprint: [
      { x: -34, z: 0, r: 34 },
      { x: 0, z: 0, r: 36 },
      { x: 34, z: 0, r: 34 },
    ],
    pad: { tint: '#a68a68', amount: 0.7 },
    padRadius: 84,
    // No name of its own: the Keep behind it has one, and says whose it is now.
    note: "Alia's regency at the gate of the Keep: petitioners in a long folded line, two priests of Muad'Dib's religion at the head of it who send most of them away, and over the gate Alia herself with Duncan Idaho, her husband.",
  },
  {
    kind: 'abomination',
    event: 'alia-abomination',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the Baron has come',
    along: 0,
    lateral: 86,
    raise: DARK_RAISE,
    footprint: [
      { x: -14, z: 0, r: 22 },
      { x: 14, z: 0, r: 22 },
    ],
    pad: { tint: '#7d6552', amount: 0.6 },
    padRadius: 56,
    label: { title: 'Abomination', sub: 'Alia, and those she was born remembering', height: 43 },
    note: "Alia's fall, in a dark room of the Keep: the lives she was born remembering crowd round her to be heard, and the one who pushes the rest aside is her grandfather, Baron Harkonnen, whose shadow is on the wall where hers should be. When he lifts his hand, she lifts hers.",
  },
  {
    kind: 'laza-tigers',
    event: 'laza-tigers',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until Leto has gone off alone',
    along: 0,
    lateral: 84,
    footprint: [
      { x: -28, z: 2, r: 22 },
      { x: 18, z: -12, r: 26 },
      { x: 44, z: -26, r: 28 },
    ],
    pad: { tint: '#a8643c', amount: 0.25 },
    padRadius: TIGERS_PAD,
    label: { title: 'The Laza tigers', sub: 'at the rocks outside Sietch Tabr', height: 46 },
    note: "The Laza tigers of House Corrino at the rocks near Sietch Tabr: one stalking the twins across the sand and one along the ledge over them, the cleft Leto and Ghanima back into with their knives, and Leto going off alone into the desert afterwards, to be thought dead.",
  },
  {
    kind: 'sandtrout-skin',
    event: 'sandtrout-skin',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until he has run',
    // Clear of the event's own light, to the left of it.
    along: -22,
    lateral: 74,
    // Where he stands, and the start of his run to the right.
    footprint: [
      { x: 0, z: 0, r: 22 },
      { x: 34, z: -4, r: 16 },
    ],
    pad: { tint: '#9c5a38', amount: 0.3 },
    padRadius: SKIN_PAD,
    label: { title: 'Leto II', sub: 'and the sandtrout', height: 36 },
    note: 'Leto II takes the sandtrout skin: they come to him across the wet sand and up over his arms and body, each lying down against the next until they are one living skin and only his face is bare; and then he runs, faster than any animal, over the open desert.',
  },
  {
    kind: 'preacher-falls',
    event: 'preacher-killed',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the plaza has emptied',
    lateral: 116,
    // The same temple he spoke from before, and the same plaza.
    footprint: [
      { x: 0, z: -45, r: 55 },
      { x: 0, z: 12, r: 62 },
    ],
    pad: { tint: '#b09a78', amount: 0.8 },
    padRadius: 88,
    label: { title: 'The Preacher', sub: "on the steps of Alia's temple", height: 52 },
    note: "The Preacher's death on the steps of Alia's temple: a priest comes up out of the crowd with a knife, and the crowd breaks and runs, all but two who stand where they are, Leto II in the sandtrout skin and Ghanima, his children. Alia watches from a window.",
  },
  {
    kind: 'alias-window',
    event: 'alia-dies',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the window is empty',
    along: -4,
    lateral: 80,
    raise: AERIE_RAISE,
    footprint: [
      { x: -14, z: 0, r: 20 },
      { x: 16, z: 0, r: 20 },
    ],
    pad: { tint: '#a08a6a', amount: 0.6 },
    padRadius: 82,
    label: { title: "Alia's window", sub: 'at the top of her temple', height: 62 },
    note: "Alia's room at the top of her temple: Leto II come for her, the Baron's shadow on the wall behind her, and the one moment in which she is her own again and goes to the window. The curtain blows across it, and then it is empty.",
  },
  {
    kind: 'accession',
    event: 'leto-ascends',
    eras: ['atreides-empire'],
    moment: 0,
    hold: 'until the hall is on its knees',
    // Left of the names of the eras to come, which hang over the bend of the path ahead.
    along: -6,
    lateral: 112,
    raise: COURT_RAISE,
    footprint: [
      { x: 0, z: 0, r: 28 },
      { x: -28, z: 0, r: 28 },
      { x: 28, z: 0, r: 28 },
    ],
    // The first grass.
    pad: { tint: '#7d9446', amount: 0.85 },
    padRadius: 84,
    label: { title: 'Leto II enthroned', sub: "in his father's hall at Arrakeen", height: 52 },
    note: "Leto II takes the throne in the great hall of the Keep, a child of nine in the grey sandtrout skin, with Ghanima beside him and Farad'n Corrino writing it down as his scribe. The hall kneels, and the light from the doors lies along the floor to the throne, a golden path. Outside is the first green on Arrakis.",
  },
  {
    kind: 'wedding',
    event: 'hwi-noree',
    eras: ['god-emperor'],
    // Only around its own event: by Leto II's death the bridge is cut.
    moment: 0,
    // On the Royal Road through the river's bridge.
    site: { in: 'idaho-river', x: 0, z: 0 },
    lateral: 0,
    footprint: [{ x: 0, z: 0, r: 30 }],
    note: "The wedding procession of Leto II and Hwi Noree: the Royal Cart at its head and his Fish Speakers behind, on the road to the bridge over the Idaho River, where it will be ambushed.",
  },
];
