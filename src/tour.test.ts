import { describe, expect, it } from 'vitest';
import { EVENTS } from './data/events';
import { ideaOf } from './data/ideas';
import { cardWords, readingFrom, tourStaySeconds } from './tour';

const card = (words: number, extra: Partial<{ dateNote: string; via: string; quote: { text: string }; idea: string }> = {}) => ({
  title: 'One two',
  summary: Array.from({ length: words - 2 }, () => 'word').join(' '),
  ...extra,
});

describe('tour stays', () => {
  it('counts every text the card prints', () => {
    expect(cardWords(card(40))).toBe(40);
    expect(cardWords(card(40, { dateNote: 'three more words', via: ' two  more ' }))).toBe(45);
    expect(cardWords(card(40, { quote: { text: 'a line' }, idea: 'what it means' }))).toBe(45);
  });

  it('gives a longer card a longer stay, at about four words a second', () => {
    expect(tourStaySeconds(card(40))).toBeCloseTo(12.5);
    expect(tourStaySeconds(card(60))).toBeCloseTo(17.5);
  });

  it('never rushes a short card nor waits for ever on a long one', () => {
    expect(tourStaySeconds(card(5))).toBe(6.5);
    expect(tourStaySeconds(card(5), 0, true)).toBe(9);
    expect(tourStaySeconds(card(400))).toBe(30);
  });

  it('stays for a scene that takes longer than the card', () => {
    expect(tourStaySeconds(card(40), 20)).toBe(20);
    expect(tourStaySeconds(card(400), 33.3)).toBe(33.3);
    expect(tourStaySeconds(card(60), 8)).toBeCloseTo(17.5);
  });

  it('gives the real cards ten to twenty seconds a stop on average, readings and all', () => {
    const stops = EVENTS.filter((e) => e.importance >= 2);
    const total = stops.reduce((s, e) => s + tourStaySeconds({ ...e, idea: ideaOf(e.id)?.text }), 0);
    expect(total / stops.length).toBeGreaterThan(10);
    expect(total / stops.length).toBeLessThan(20);
  });

  it('has time for every card to be read through to its reading, and turns to that when the rest is read', () => {
    for (const e of EVENTS) {
      const idea = ideaOf(e.id)?.text;
      if (!idea) continue;
      const from = readingFrom(e);
      expect(from, e.id).toBeGreaterThan(5);
      expect(from + idea.split(/\s+/).length / 4, e.id).toBeLessThanOrEqual(tourStaySeconds({ ...e, idea }));
    }
  });
});
