import { describe, expect, it } from 'vitest';
import { EVENTS } from './events';
import { IDEAS, THREADS, THRESHOLDS, ideaOf } from './ideas';
import { NOVELS } from './novels';

const words = (s: string) => s.trim().split(/\s+/).length;

describe('readings', () => {
  it('stand at real events, one to a card, in story order', () => {
    const order = EVENTS.map((e) => e.id);
    const at = IDEAS.map((i) => order.indexOf(i.event));
    expect(at.every((k) => k >= 0)).toBe(true);
    expect(at).toEqual([...new Set(at)].sort((a, b) => a - b));
  });

  it('leave most cards alone: this is a timeline, not a lecture', () => {
    expect(IDEAS.length).toBeLessThan(EVENTS.length * 0.4);
    for (const i of IDEAS) expect(words(i.text), i.event).toBeLessThanOrEqual(60);
  });

  it('make a thread of each idea, which leads from its first card to its last', () => {
    for (const thread of Object.keys(THREADS)) {
      const on = IDEAS.filter((i) => i.thread === thread);
      expect(on.length, thread).toBeGreaterThanOrEqual(3);
      const walked: string[] = [];
      for (let id: string | null = on[0].event; id; id = ideaOf(id)!.next) walked.push(id);
      expect(walked).toEqual(on.map((i) => i.event));
      expect(ideaOf(on[1].event)).toMatchObject({ nth: 2, of: on.length });
    }
  });

  it('are not there where there is none', () => {
    expect(ideaOf('shaddam-dies')).toBeNull();
  });
});

describe('the doors of the novels', () => {
  it('ask one thing of each book, and say whose the borrowed line is', () => {
    for (const n of NOVELS) {
      const t = THRESHOLDS[n.id];
      expect(t.question.endsWith('?'), n.id).toBe(true);
      expect(words(t.watch), n.id).toBeLessThanOrEqual(60);
      expect(words(t.voice.text), n.id).toBeLessThanOrEqual(25);
      // Herbert himself, with the year he said it, or the novel it stands in.
      expect(t.voice.by, n.id).toMatch(/Frank Herbert.*\d{4}|Heretics of Dune|Chapterhouse: Dune/);
    }
  });
});
