import { describe, expect, it } from 'vitest';
import { CONTRADICTIONS, ERAS, EVENTS, LIFELINES, NOVELS } from '../data';
import type { Reckoning } from '../data/types';
import { resolve } from '../timeline/model';
import { GoldenPath, PATH_HALF_X, landX, pathZ } from './path';

const path = new GoldenPath();
/** How far along the path each event stands. */
const along = (reckoning: Reckoning) => {
  const res = resolve({ eras: ERAS, events: EVENTS, novels: NOVELS, lifelines: LIFELINES, contradictions: CONTRADICTIONS }, reckoning);
  return new Map(res.events.map((e) => [e.id, res.narrative(e.s) * path.length]));
};

describe('the land let in along Children of Dune', () => {
  it('gives its events as much room as those of Dune have, under either reckoning', () => {
    const kids = EVENTS.filter((e) => e.novel === 'children').map((e) => e.id);
    for (const reckoning of ['battle', 'almanak'] as const) {
      const at = along(reckoning);
      const step = at.get('jamis-duel')! - at.get('stilgar-finds-them')!;
      kids.slice(1).forEach((id, i) => expect(at.get(id)! - at.get(kids[i])!, `${kids[i]} → ${id}`).toBeGreaterThan(step - 1));
    }
  });

  it('takes it from nobody: the path before and after keeps its ground, bend for bend', () => {
    const at = along('battle');
    // How far a few of the others stood from the near end of the path, or from the far one, before any was.
    const before = { 'battle-of-arrakeen': 2891, 'paul-walks-desert': 3409 };
    const after = { 'god-emperor-reign': 1118, 'leto-death': 752, 'daniel-and-marty': 42 };
    for (const [id, was] of Object.entries(before)) expect(Math.abs(at.get(id)! - was), id).toBeLessThan(1.5);
    for (const [id, was] of Object.entries(after)) expect(Math.abs(path.length - at.get(id)! - was), id).toBeLessThan(1.5);
  });

  it('is let in without a kink or a fold', () => {
    let rate = 1;
    for (let x = -PATH_HALF_X; x < PATH_HALF_X; x += 5) {
      const next = (landX(x + 5) - landX(x)) / 5;
      expect(next).toBeGreaterThan(0.2);
      expect(next).toBeLessThan(1.001);
      expect(Math.abs(next - rate)).toBeLessThan(0.05);
      rate = next;
      expect(Math.abs(pathZ(x + 5) - pathZ(x))).toBeLessThan(8);
    }
    expect(landX(-PATH_HALF_X)).toBeCloseTo(-2000);
    expect(landX(PATH_HALF_X)).toBeCloseTo(2000);
  });
});
