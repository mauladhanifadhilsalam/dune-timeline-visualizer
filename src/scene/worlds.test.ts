import { describe, expect, it } from 'vitest';
import { CONTRADICTIONS, ERAS, EVENTS, LIFELINES, NOVELS } from '../data';
import { resolve } from '../timeline/model';
import { placementFrom } from '../timeline/placement';
import { SKY_CHANGES } from './skies';
import { GROUNDS, Grounds } from './worlds';

const input = { eras: ERAS, events: EVENTS, novels: NOVELS, lifelines: LIFELINES, contradictions: CONTRADICTIONS };

describe('the ground of other worlds', () => {
  it('is Arrakis’s own until Heretics leaves it, comes back to it for Rakis, and is a garden at the last', () => {
    for (const reckoning of ['battle', 'almanak'] as const) {
      const res = resolve(input, reckoning);
      for (const scale of [res.narrative, res.linear]) {
        const p = placementFrom(res, scale);
        const grounds = new Grounds();
        grounds.layout(p, res);
        const green = (id: string) => grounds.at(p.events.get(id)!.t).green;
        for (const id of ['butlerian-jihad', 'battle-of-arrakeen', 'god-emperor-reign', 'leto-death', 'famine-times', 'scattering', 'sheeana', 'rakis-destroyed']) expect(green(id), id).toBe(0);
        for (const id of ['heretics-ghola', 'honored-matres', 'teg-awakens', 'chapterhouse-desert', 'murbella-unites', 'no-ship-escape', 'daniel-and-marty']) expect(green(id), id).toBeGreaterThan(0.5);
        // Chapterhouse goes on drying from the one event there to the other.
        const dry = (id: string) => grounds.at(p.events.get(id)!.t).dry;
        expect(dry('no-ship-escape')).toBeGreaterThan(dry('chapterhouse-desert') + 0.5);
        expect(dry('daniel-and-marty')).toBe(0);
      }
    }
  });

  it('has a sky of its own over it: none of them lies under Arrakis’s dusk', () => {
    const changes = SKY_CHANGES.flatMap(({ from }) => ('event' in from ? [from.event] : []));
    for (const event of ['heretics-ghola', 'rakis-destroyed', 'chapterhouse-desert', 'daniel-and-marty']) {
      expect(changes).toContain(event);
      expect(GROUNDS.map((g) => ('event' in g.from ? g.from.event : ''))).toContain(event);
    }
  });
});
