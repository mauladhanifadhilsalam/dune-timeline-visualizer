import type { Resolved } from '../timeline/model';
import type { Placement } from '../timeline/placement';
import { placed, type From } from './skies';

/** The ground of a world that is not Arrakis: how much grows on it, and how far that has dried out (0..1 each). */
export interface Ground {
  green: number;
  dry: number;
}

/** Arrakis, whatever it is by then: its own ground, by its own eras. */
const ARRAKIS: Ground = { green: 0, dry: 0 };

/**
 * The last two novels leave Arrakis, and so does the ground beside the path: rough grass on Gammu,
 * which the Harkonnens had when it was Giedi Prime; Chapterhouse, whose green the Bene Gesserit let
 * die a little more at each event; and the lawns of a garden that is nowhere in particular.
 */
export const GROUNDS: { from: From; ground: Ground }[] = [
  { from: { event: 'heretics-ghola' }, ground: { green: 0.92, dry: 0.12 } },
  { from: { event: 'honored-matres' }, ground: { green: 0.8, dry: 0.34 } },
  { from: { event: 'teg-awakens' }, ground: { green: 0.92, dry: 0.16 } },
  { from: { event: 'rakis-destroyed' }, ground: ARRAKIS },
  { from: { event: 'chapterhouse-desert' }, ground: { green: 1, dry: 0.12 } },
  { from: { event: 'murbella-unites' }, ground: { green: 0.85, dry: 0.42 } },
  { from: { event: 'no-ship-escape' }, ground: { green: 1, dry: 0.8 } },
  { from: { event: 'daniel-and-marty' }, ground: { green: 1, dry: 0 } },
];

/** What is underfoot on each stretch of the path. */
export class Grounds {
  private stops: { t: number; ground: Ground }[] = [];

  layout(p: Placement, res: Resolved): void {
    this.stops = placed(GROUNDS, p, res);
  }

  /** The ground at path position `t`. */
  at(t: number): Ground {
    let ground = ARRAKIS;
    for (const s of this.stops) if (t >= s.t) ground = s.ground;
    return ground;
  }
}
