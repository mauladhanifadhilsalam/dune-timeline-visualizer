/** What of an event the card prints as running text: what there is to read at a tour stop. */
export interface CardText {
  title: string;
  summary: string;
  dateNote?: string;
  via?: string;
  quote?: { text: string };
  /** The reading of it the card adds, if it has one. */
  idea?: string;
}

/** Words a second a card is read at: 240 a minute, an unhurried silent reading pace. */
const READING_RATE = 4;
/** Seconds to take in the scene before starting on the card. */
const FIRST_LOOK = 2.5;
/** The shortest stay at any stop, and the shortest once flights are cuts and give no time to look. */
const SHORTEST = 6.5;
const SHORTEST_REDUCED_MOTION = 9;
/** The longest a card alone keeps the tour: past this a reader is waiting, not reading. */
const LONGEST_READ = 30;

export function cardWords(card: CardText): number {
  return [card.title, card.summary, card.dateNote, card.via, card.quote?.text, card.idea].reduce<number>(
    (n, text) => n + (text ? text.trim().split(/\s+/).filter(Boolean).length : 0),
    0,
  );
}

/** Seconds into a stay by which what stands above the card's reading has been read. */
export function readingFrom(card: CardText): number {
  return FIRST_LOOK + cardWords({ title: card.title, summary: card.summary, quote: card.quote }) / READING_RATE;
}

/**
 * How long the guided tour stays at a stop, in seconds: long enough to read its card, or for its
 * scene to play through (`sceneSeconds`), whichever is longer.
 */
export function tourStaySeconds(card: CardText, sceneSeconds = 0, reducedMotion = false): number {
  const shortest = reducedMotion ? SHORTEST_REDUCED_MOTION : SHORTEST;
  const reading = Math.min(Math.max(FIRST_LOOK + cardWords(card) / READING_RATE, shortest), LONGEST_READ);
  return Math.max(reading, sceneSeconds);
}
