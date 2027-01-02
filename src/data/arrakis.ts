/**
 * Arrakis's north polar regions, after the map Dorothy de Fontaine drew for *Dune* and the book's
 * Cartographic Notes. The names, where they lie, the edges of the high ground and of the basins in
 * it, and every stated altitude are the book's; how the land stands within those edges (where a
 * range runs, how a basin slopes, everything the map does not say) is this project's own reading.
 *
 * Positions are on the book's polar projection: the north pole at the origin, `u` to the right and
 * `v` up the page, in units of the radius of its 60° line. Up the page is away from the pole, so
 * south: Arrakeen and the Shield Wall lie up and to the right, the Great Flat to the left.
 */

export type PlaceKind =
  | 'city'
  | 'village'
  | 'sietch'
  | 'cave'
  | 'shrine'
  | 'peak'
  | 'ridge'
  | 'rock'
  | 'pass'
  | 'basin'
  | 'depression'
  | 'region'
  | 'pole'
  | 'line'
  | 'pointer';

export interface Place {
  id: string;
  name: string;
  kind: PlaceKind;
  at: [number, number];
  /** Other points along something long, or by something crowded, where its name may stand when it cannot at `at`, best first. */
  along?: [number, number][];
  /** Metres above the Great Bled, as the map or the Cartographic Notes give it. */
  alt?: number;
  /** Shown with the altitude when the book gives a bound rather than a height. */
  altNote?: string;
  /** What the book says of it, in brief. */
  note?: string;
}

export const PLACES: Place[] = [
  // ── The Arrakeen side of the Shield Wall ──────────────────────────────────────────────
  {
    id: 'arrakeen',
    name: 'Arrakeen',
    kind: 'city',
    at: [0.43, 0.82],
    along: [[0.4, 0.72]],
    note: "The Atreides seat on Arrakis, under the Shield Wall; later Muad'Dib's capital.",
  },
  { id: 'carthag', name: 'Carthag', kind: 'city', at: [0.2, 0.78], note: 'About 200 km north-east of Arrakeen.' },
  { id: 'arsunt', name: 'Arsunt', kind: 'village', at: [0.11, 0.755] },
  { id: 'tsimpo', name: 'Tsimpo', kind: 'village', at: [0.11, 0.825] },
  { id: 'imperial-basin', name: 'Imperial Basin', kind: 'region', at: [0.37, 0.61] },
  { id: 'hagga-basin', name: 'Hagga Basin', kind: 'basin', at: [0.02, 0.66], alt: 200 },
  {
    id: 'observatory-mt',
    name: 'Observatory Mt.',
    kind: 'peak',
    at: [0, 0.93],
    alt: 8110,
    note: 'The meridian through it is the zero of longitude.',
  },
  { id: 'broken-land', name: 'Broken Land', kind: 'region', at: [0.13, 0.91], alt: 4600 },
  {
    id: 'old-gap',
    name: 'Old Gap',
    kind: 'pass',
    at: [0.44, 0.88],
    alt: 2240,
    altNote: 'down to',
    note: "A crevasse in the Arrakeen Shield Wall, blasted out by Paul Muad'Dib.",
  },
  {
    id: 'rimwall-west',
    name: 'Rimwall West',
    kind: 'ridge',
    at: [0.475, 0.815],
    alt: 4600,
    note: 'A high scarp rising out of the Arrakeen Shield Wall. The height is from the Cartographic Notes; the map itself says 6,240 m.',
  },
  {
    id: 'shield-wall',
    name: 'Shield Wall',
    kind: 'ridge',
    at: [0.66, 0.42],
    along: [[0.56, 0.755], [0.25, 0.905], [0.8, 0.6]],
    alt: 4500,
    altNote: 'up to',
  },
  { id: 'hole-in-the-rock', name: 'Hole-in-the-Rock', kind: 'rock', at: [0.36, 0.3] },
  { id: 'sihaya-ridge', name: 'Sihaya Ridge', kind: 'ridge', at: [1.09, 0.731], alt: 234 },
  { id: 'gara-kulon', name: 'Gara Kulon', kind: 'village', at: [1.335, 0.33] },
  { id: 'red-chasm', name: 'Red Chasm', kind: 'depression', at: [1.1, 0.204], alt: -1582 },

  { id: 'basin', name: 'Basin', kind: 'basin', at: [0.62, 0.785], note: 'The map gives it no other name.' },

  // ── Round the pole ─────────────────────────────────────────────────────────────────────
  { id: 'polar-sink', name: 'Polar Sink', kind: 'depression', at: [0.01, 0.04], alt: -500 },
  { id: 'north-pole', name: 'N. Pole', kind: 'pole', at: [0, 0] },
  {
    id: 'worm-line',
    name: 'Worm Line',
    kind: 'line',
    at: [0.05, -0.345],
    along: [[0.2, 0.03], [-0.2, -0.2], [0.07, 0.145]],
    note: 'Drawn round the pole on the map, which does not explain it. Most likely no worm goes inside it, since water kills them and the cap is water.',
  },
  { id: 'wind-pass', name: 'Wind Pass', kind: 'pass', at: [-0.34, 0.075], note: 'Cliff-walled; it opens into the sink villages.' },
  { id: 'minor-erg', name: 'The Minor Erg', kind: 'region', at: [0.6, 0.03] },
  { id: 'pasty-mesa', name: 'Pasty Mesa', kind: 'rock', at: [0.96, 0.01] },
  { id: 'false-wall-e', name: 'False Wall-E', kind: 'ridge', at: [0.42, -0.075] },
  { id: 'harg-pass', name: 'Harg Pass', kind: 'pass', at: [0.29, -0.28], note: "The shrine of Duke Leto's skull overlooks it." },
  { id: 'shrine', name: "Shrine of Leto's skull", kind: 'shrine', at: [0.31, -0.303] },
  { id: 'chin-rock', name: 'Chin Rock', kind: 'rock', at: [0.5, -0.37] },
  { id: 'smugglers', name: 'Smuggler Communities', kind: 'village', at: [0.81, -0.245] },
  { id: 'tueks-sietch', name: "Tuek's Sietch", kind: 'sietch', at: [0.84, -0.34] },
  { id: 'false-wall-s', name: 'False Wall-S', kind: 'ridge', at: [0.62, -0.5] },
  { id: 'cielago', name: 'Cielago Depression', kind: 'depression', at: [-0.01, -0.66], alt: -200 },

  // ── West of the pole: Sietch Tabr and the open desert ──────────────────────────────────
  {
    id: 'sietch-tabr',
    name: 'Sietch Tabr',
    kind: 'sietch',
    at: [-0.63, 0.81],
    note: "Stilgar's sietch, where Paul and Jessica are taken in among the Fremen.",
  },
  { id: 'cave-of-riches', name: 'Cave of Riches', kind: 'cave', at: [-0.55, 0.91] },
  { id: 'tuono-basin', name: 'Tuono Basin', kind: 'basin', at: [-0.57, 0.825] },
  { id: 'shield-wall-west', name: 'Shield Wall', kind: 'ridge', at: [-0.46, 0.87], along: [[-0.29, 0.75], [-0.3, 0.45]], alt: 4800, altNote: 'up to' },
  { id: 'bight', name: 'Bight of the Cliff', kind: 'rock', at: [-0.74, 0.66] },
  { id: 'mt-idaho', name: 'Mt. Idaho', kind: 'peak', at: [-0.47, 0.64], alt: 7400 },
  { id: 'plastic-basin', name: 'Plastic Basin', kind: 'basin', at: [-0.2, 1.06] },
  { id: 'splintered-rock', name: 'Splintered Rock', kind: 'rock', at: [-0.215, 0.74] },
  { id: 'rock-outcroppings', name: 'Rock Outcroppings', kind: 'rock', at: [-0.63, 1.007] },
  { id: 'funeral-plain', name: 'The Funeral Plain', kind: 'region', at: [-1.2, 1.03], note: 'Open erg.' },
  {
    id: 'great-flat',
    name: 'The Great Flat',
    kind: 'region',
    at: [-1.36, 0.31],
    alt: 100,
    note: 'Open rock blending into erg, about 100 m above the Bled, with outcroppings to 200 m. Somewhere in it is the salt pan Pardot Kynes discovered.',
  },
  { id: 'habbanya-erg', name: 'Habbanya Erg', kind: 'region', at: [-1.03, -0.28] },
  { id: 'habbanya-ridge', name: 'Habbanya Ridge', kind: 'ridge', at: [-1.2, -0.53] },
  { id: 'cave-of-birds', name: 'Cave of Birds', kind: 'cave', at: [-1.13, -0.612], note: 'In Habbanya Ridge.' },
  { id: 'false-wall-w', name: 'False Wall-W', kind: 'ridge', at: [-0.61, -0.3], alt: 1200, altNote: 'up to' },
  {
    id: 'palmaries',
    name: 'Palmaries of the South',
    kind: 'pointer',
    at: [-1.62, -0.1],
    note: 'Off this map, at about 40° south. The map marks the way there as twenty thumpers.',
  },
];

type Pt = [number, number];

/**
 * The relief, as shapes laid over the open desert (the Great Bled, altitude 0). Heights are in
 * metres; `rough` is how far a ridge's crest dips below its stated height (0: it holds it), and
 * `edge` how far in from its outline high ground reaches its height, or a hollow its floor.
 */
export type Relief =
  | { kind: 'highland'; outline: Pt[]; alt: number; edge: number; rough: number }
  | { kind: 'hollow'; outline: Pt[]; alt: number; edge: number }
  | { kind: 'peak'; at: Pt; alt: number; radius: number }
  | { kind: 'ridge'; path: Pt[]; alt: number; width: number; rough: number }
  | { kind: 'plateau'; at: Pt; radius: number; alt: number; rough: number }
  | { kind: 'basin'; at: Pt; radius: Pt; alt: number }
  | { kind: 'notch'; at: Pt; radius: number; alt: number }
  | { kind: 'chasm'; path: Pt[]; width: number; alt: number }
  | { kind: 'flat'; at: Pt; radius: Pt; alt: number; outcrops: number }
  | { kind: 'erg'; at: Pt; radius: Pt };

/** The line the map draws round the pole. */
export const WORM_LINE: Pt[] = [
  [-0.12, 0.136], [0.005, 0.15], [0.15, 0.144], [0.158, 0.098], [0.21, 0.022], [0.229, -0.033], [0.161, -0.142], [0.174, -0.223], [0.155, -0.251],
  [0.114, -0.223], [0.054, -0.243], [0.046, -0.351], [-0.131, -0.338], [-0.237, -0.3], [-0.232, -0.237], [-0.185, -0.161], [-0.172, -0.033], [-0.16, 0.08],
];

export const RELIEF: Relief[] = [
  // The open desert regions first, then what stands on them, then what is cut into them.
  { kind: 'flat', at: [-1.35, 0.28], radius: [0.5, 0.45], alt: 100, outcrops: 100 },
  { kind: 'erg', at: [-1.15, 1.05], radius: [0.5, 0.36] },
  { kind: 'erg', at: [-1.05, -0.3], radius: [0.44, 0.28] },
  { kind: 'erg', at: [0.6, 0.03], radius: [0.2, 0.22] },

  // ── The Shield Wall: one broad highland, from Sietch Tabr across the top of the map to Gara Kulon ──
  {
    kind: 'highland',
    outline: [
      [-0.635, 0.807], [-0.599, 0.853], [-0.518, 0.861], [-0.422, 0.954], [-0.313, 1.063], [-0.232, 1.112], [-0.18, 1.155], [-0.134, 1.07], [-0.044, 1.016],
      [0.114, 1.011], [0.245, 0.97], [0.387, 0.945], [0.46, 0.91], [0.535, 0.82], [0.583, 0.738], [0.646, 0.676], [0.768, 0.629], [0.932, 0.561], [0.951, 0.48],
      [0.967, 0.39], [1, 0.348], [1.12, 0.34], [1.095, 0.265], [1.035, 0.205], [0.959, 0.196], [0.959, 0.104], [0.796, 0.104], [0.804, 0.267], [0.785, 0.345],
      [0.687, 0.335], [0.605, 0.305], [0.414, 0.286], [0.428, 0.24], [0.387, 0.199], [0.346, 0.24], [0.297, 0.308], [0.297, 0.376], [0.128, 0.362],
      [-0.071, 0.281], [-0.084, 0.234], [-0.183, 0.204], [-0.327, 0.213], [-0.368, 0.322], [-0.403, 0.409], [-0.49, 0.417], [-0.627, 0.458], [-0.817, 0.51],
      [-0.823, 0.54], [-0.796, 0.627], [-0.763, 0.67], [-0.703, 0.632], [-0.725, 0.692], [-0.695, 0.752],
    ],
    alt: 2300,
    edge: 0.045,
    rough: 0.55,
  },
  // Its ranges, along the edges that face the open desert, and on either side of the basins.
  { kind: 'ridge', path: [[-0.73, 0.6], [-0.66, 0.72], [-0.6, 0.8], [-0.53, 0.825], [-0.46, 0.87], [-0.37, 0.95], [-0.28, 1.03], [-0.2, 1.0]], alt: 4800, width: 0.085, rough: 0.35 },
  { kind: 'ridge', path: [[-0.2, 1.0], [-0.23, 0.9], [-0.29, 0.75], [-0.32, 0.6], [-0.3, 0.45], [-0.26, 0.28]], alt: 4800, width: 0.08, rough: 0.4 },
  { kind: 'ridge', path: [[-0.2, 1.05], [-0.1, 0.99], [0.02, 0.96], [0.13, 0.94], [0.25, 0.905], [0.36, 0.915], [0.43, 0.888], [0.49, 0.83], [0.56, 0.755], [0.61, 0.66]], alt: 4500, width: 0.07, rough: 0.3 },
  { kind: 'ridge', path: [[0.54, 0.76], [0.61, 0.66], [0.7, 0.62], [0.8, 0.6], [0.88, 0.53], [0.92, 0.44], [0.95, 0.35], [0.9, 0.24]], alt: 4500, width: 0.085, rough: 0.35 },
  { kind: 'ridge', path: [[0.38, 0.29], [0.46, 0.35], [0.56, 0.41], [0.66, 0.42], [0.77, 0.4], [0.87, 0.3]], alt: 4500, width: 0.085, rough: 0.35 },
  { kind: 'ridge', path: [[-0.76, 0.54], [-0.6, 0.5], [-0.45, 0.46], [-0.35, 0.34]], alt: 3200, width: 0.06, rough: 0.45 },
  { kind: 'ridge', path: [[-0.03, 0.34], [0.06, 0.45], [0.16, 0.5], [0.22, 0.43]], alt: 3200, width: 0.07, rough: 0.5 },
  { kind: 'plateau', at: [0.13, 0.91], radius: 0.07, alt: 4600, rough: 0.12 },
  { kind: 'peak', at: [-0.47, 0.64], alt: 7400, radius: 0.07 },
  { kind: 'peak', at: [0, 0.93], alt: 8110, radius: 0.065 },
  // The way out to Gara Kulon, and the thin walls that run from Hole-in-the-Rock toward the pole and back.
  { kind: 'ridge', path: [[1.0, 0.33], [1.12, 0.325], [1.24, 0.333], [1.35, 0.33]], alt: 1100, width: 0.03, rough: 0.3 },
  { kind: 'ridge', path: [[0.36, 0.25], [0.41, 0.22], [0.37, 0.135], [0.27, 0.11], [0.19, 0.095], [0.24, 0.05], [0.32, -0.03], [0.4, -0.05]], alt: 800, width: 0.024, rough: 0.3 },
  { kind: 'ridge', path: [[0.2, -0.12], [0.26, -0.13], [0.32, -0.16]], alt: 600, width: 0.022, rough: 0.3 },

  // ── What is joined to it, lower: Pasty Mesa, and the false walls ──
  {
    kind: 'highland',
    outline: [
      [0.809, 0.281], [0.823, 0.191], [0.801, 0.153], [0.774, 0.049], [0.757, -0.06], [0.785, -0.142], [0.8, -0.237], [0.825, -0.338], [0.967, -0.338],
      [0.986, -0.251], [1.014, -0.183], [1.06, -0.101], [1.136, -0.065], [1.229, -0.027], [1.172, 0.049], [1.199, 0.104], [1.218, 0.18], [1.123, 0.163],
      [1.041, 0.136], [0.965, 0.153], [0.954, 0.267],
    ],
    alt: 1500,
    edge: 0.022,
    rough: 0.16,
  },
  {
    kind: 'highland',
    outline: [
      [0.785, -0.24], [0.779, -0.297], [0.823, -0.318], [0.84, -0.365], [0.809, -0.395], [0.755, -0.373], [0.659, -0.35], [0.49, -0.352], [0.49, -0.385], [0.55, -0.4],
      [0.632, -0.406], [0.482, -0.458], [0.414, -0.463], [0.346, -0.499], [0.302, -0.441], [0.322, -0.338], [0.318, -0.29], [0.285, -0.3], [0.264, -0.401],
      [0.255, -0.474], [0.3, -0.529], [0.327, -0.578], [0.414, -0.613], [0.51, -0.61], [0.687, -0.55], [0.837, -0.545], [0.918, -0.441], [0.967, -0.373], [0.986, -0.245],
    ],
    alt: 1150,
    edge: 0.03,
    rough: 0.35,
  },
  {
    kind: 'highland',
    outline: [[0.34, -0.03], [0.44, -0.022], [0.525, -0.025], [0.441, -0.1], [0.37, -0.172], [0.36, -0.24], [0.285, -0.27], [0.25, -0.25], [0.29, -0.147], [0.34, -0.14], [0.37, -0.09]],
    alt: 1050,
    edge: 0.03,
    rough: 0.35,
  },
  {
    kind: 'highland',
    outline: [
      [-0.49, 0.063], [-0.474, -0.005], [-0.477, -0.074], [-0.469, -0.155], [-0.531, -0.21], [-0.54, -0.278], [-0.627, -0.401], [-0.616, -0.55], [-0.531, -0.591],
      [-0.45, -0.725], [-0.518, -0.695], [-0.572, -0.665], [-0.64, -0.578], [-0.714, -0.559], [-0.708, -0.501], [-0.69, -0.414], [-0.708, -0.373], [-0.654, -0.278],
      [-0.586, -0.155], [-0.572, -0.101], [-0.518, -0.046], [-0.507, 0.008],
    ],
    alt: 1000,
    edge: 0.035,
    rough: 0.35,
  },
  { kind: 'peak', at: [-0.66, -0.414], alt: 1200, radius: 0.03 },

  // ── The basins sunk in the Shield Wall ──
  {
    kind: 'hollow',
    outline: [
      [0.414, 0.885], [0.445, 0.855], [0.452, 0.798], [0.48, 0.752], [0.537, 0.698], [0.531, 0.621], [0.501, 0.54], [0.501, 0.48], [0.428, 0.417], [0.401, 0.335],
      [0.346, 0.3], [0.305, 0.316], [0.311, 0.39], [0.272, 0.458], [0.229, 0.548], [0.245, 0.608], [0.158, 0.616], [0.174, 0.689], [0.2, 0.717], [0.13, 0.735],
      [0.13, 0.84], [0.251, 0.845], [0.346, 0.875],
    ],
    alt: 150,
    edge: 0.032,
  },
  {
    kind: 'hollow',
    outline: [
      [-0.12, 0.96], [-0.098, 0.88], [-0.033, 0.845], [0.033, 0.85], [0.142, 0.86], [0.251, 0.845], [0.237, 0.744], [0.142, 0.735], [0.114, 0.715], [0.101, 0.608],
      [-0.022, 0.561], [-0.114, 0.512], [-0.125, 0.431], [-0.12, 0.17], [-0.215, 0.17], [-0.223, 0.39], [-0.251, 0.471], [-0.264, 0.567], [-0.24, 0.725], [-0.183, 0.828],
    ],
    alt: 200,
    edge: 0.032,
  },
  // Ground for the towns, level where they stand.
  { kind: 'basin', at: [0.413, 0.806], radius: [0.075, 0.06], alt: 250 },
  { kind: 'basin', at: [0.2, 0.78], radius: [0.07, 0.055], alt: 250 },
  { kind: 'basin', at: [0.11, 0.755], radius: [0.035, 0.035], alt: 250 },
  { kind: 'basin', at: [0.11, 0.822], radius: [0.035, 0.03], alt: 250 },
  { kind: 'basin', at: [-0.57, 0.825], radius: [0.035, 0.03], alt: 900 },
  { kind: 'basin', at: [-0.2, 1.06], radius: [0.05, 0.045], alt: 800 },
  { kind: 'ridge', path: [[0.462, 0.865], [0.475, 0.815], [0.482, 0.765]], alt: 4600, width: 0.03, rough: 0 },
  // The wall on either side of the Old Gap.
  { kind: 'peak', at: [0.398, 0.905], alt: 4300, radius: 0.034 },
  { kind: 'peak', at: [0.482, 0.89], alt: 4300, radius: 0.034 },
  { kind: 'peak', at: [-0.215, 0.74], alt: 1500, radius: 0.026 },
  { kind: 'peak', at: [0.36, 0.3], alt: 1100, radius: 0.025 },

  // ── Rocks in the open desert ──
  { kind: 'ridge', path: [[1.165, 0.84], [1.115, 0.765], [1.06, 0.69], [1.02, 0.6]], alt: 234, width: 0.02, rough: 0 },
  { kind: 'ridge', path: [[-1.2, -0.485], [-1.205, -0.56], [-1.17, -0.585], [-1.125, -0.615]], alt: 700, width: 0.022, rough: 0.2 },
  { kind: 'ridge', path: [[-0.315, 0.15], [-0.325, 0.095]], alt: 600, width: 0.018, rough: 0.2 },
  { kind: 'ridge', path: [[-0.36, 0.055], [-0.43, -0.01]], alt: 600, width: 0.018, rough: 0.2 },
  // The outcroppings that lead away from Sietch Tabr, in a line, and the cave by the near end of it.
  ...Array.from({ length: 9 }, (_, i): Relief => ({ kind: 'peak', at: [-0.676 + i * 0.01225, 1.112 - i * 0.028], alt: 200, radius: 0.013 })),
  { kind: 'peak', at: [-0.69, 1.165], alt: 200, radius: 0.022 },
  { kind: 'peak', at: [-0.55, 0.91], alt: 300, radius: 0.018 },
  // Those the map draws and does not name.
  { kind: 'ridge', path: [[-0.565, 1.14], [-0.52, 1.155], [-0.48, 1.205]], alt: 220, width: 0.018, rough: 0.3 },
  { kind: 'ridge', path: [[0.225, 1.11], [0.262, 1.139], [0.305, 1.139]], alt: 220, width: 0.018, rough: 0.3 },
  { kind: 'ridge', path: [[0.905, 0.94], [0.955, 1.0], [1.01, 1.06]], alt: 220, width: 0.018, rough: 0.3 },
  { kind: 'ridge', path: [[1.22, 1.13], [1.24, 1.057], [1.205, 0.97]], alt: 220, width: 0.018, rough: 0.3 },
  { kind: 'ridge', path: [[0.97, -0.42], [1.0, -0.49], [1.02, -0.57]], alt: 220, width: 0.018, rough: 0.3 },
  { kind: 'ridge', path: [[1.0, -0.49], [1.06, -0.455]], alt: 220, width: 0.016, rough: 0.3 },

  // ── Passes, then what lies below the Bled ──
  // (The Old Gap: a slot blasted right through the wall, which stands high on either side of it.)
  { kind: 'chasm', path: [[0.436, 0.985], [0.442, 0.93], [0.44, 0.88], [0.432, 0.84]], width: 0.022, alt: 2240 },
  { kind: 'notch', at: [0.29, -0.28], radius: 0.026, alt: 300 },
  { kind: 'peak', at: [0.31, -0.303], alt: 600, radius: 0.022 },
  {
    kind: 'hollow',
    outline: [[-0.098, 0.06], [-0.063, 0.09], [-0.022, 0.104], [0.019, 0.095], [0.1, 0.098], [0.075, 0.049], [0.071, -0.046], [0.005, -0.076], [-0.063, -0.065], [-0.098, -0.005]],
    alt: -500,
    edge: 0.05,
  },
  {
    kind: 'hollow',
    outline: [[-0.286, -0.583], [-0.131, -0.561], [0.114, -0.572], [0.174, -0.583], [0.237, -0.692], [0.196, -0.755], [-0.022, -0.741], [-0.267, -0.757], [-0.292, -0.646]],
    alt: -200,
    edge: 0.05,
  },
  {
    kind: 'hollow',
    outline: [[0.559, 0.826], [0.605, 0.839], [0.646, 0.812], [0.681, 0.798], [0.687, 0.73], [0.632, 0.752], [0.583, 0.744], [0.55, 0.798]],
    alt: -150,
    edge: 0.022,
  },
  { kind: 'chasm', path: [[0.99, 0.175], [1.05, 0.187], [1.1, 0.204], [1.16, 0.212], [1.22, 0.235]], width: 0.022, alt: -1582 },
];

/**
 * The model's extent: a disc round where the book's places are, which is mostly south and west of
 * the pole (the map's pages are blank below the false walls).
 */
export const MAP_CENTER: [number, number] = [-0.15, 0.25];
export const MAP_RADIUS = 1.6;
