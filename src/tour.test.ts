import { describe, expect, it } from 'vitest';
import { EVENTS } from './data/events';
import { cardWords, tourStaySeconds } from './tour';

const card = (words: number, extra: Partial<{ dateNote: string; via: string }> = {}) => ({
  title: 'One two',
  summary: Array.from({ length: words - 2 }, () => 'word').join(' '),
  ...extra,
});

describe('tour stays', () => {
  it('counts every text the card prints', () => {
    expect(cardWords(card(40))).toBe(40);
    expect(cardWords(card(40, { dateNote: 'three more words', via: ' two  more ' }))).toBe(45);
  });

  it('gives a longer card a longer stay, at about four words a second', () => {
    expect(tourStaySeconds(card(40))).toBeCloseTo(12.5);
    expect(tourStaySeconds(card(60))).toBeCloseTo(17.5);
  });

  it('never rushes a short card nor waits for ever on a long one', () => {
    expect(tourStaySeconds(card(5))).toBe(6.5);
    expect(tourStaySeconds(card(5), 0, true)).toBe(9);
    expect(tourStaySeconds(card(400))).toBe(22);
  });

  it('stays for a scene that takes longer than the card', () => {
    expect(tourStaySeconds(card(40), 20)).toBe(20);
    expect(tourStaySeconds(card(400), 23.3)).toBe(23.3);
    expect(tourStaySeconds(card(60), 8)).toBeCloseTo(17.5);
  });

  it('gives the real cards ten to seventeen seconds a stop on average', () => {
    const stops = EVENTS.filter((e) => e.importance >= 2);
    const total = stops.reduce((s, e) => s + tourStaySeconds(e), 0);
    expect(total / stops.length).toBeGreaterThan(10);
    expect(total / stops.length).toBeLessThan(17);
  });
});
