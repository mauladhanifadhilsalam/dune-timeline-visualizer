import { THRESHOLDS } from '../data/ideas';
import type { NovelId } from '../data/types';
import { NOVEL_COLOR } from '../timeline/format';
import { h } from './dom';

const ORDINAL = ['first', 'second', 'third', 'fourth', 'fifth', 'last'];

/**
 * What stands at the door of a novel: the question it asks, what to watch for, and one line of
 * someone else's. Over the scene, which waits dimmed behind it. The guided tour stops at each on
 * its way into a book; a card's novel leads back to it.
 */
export class Threshold {
  constructor(
    private readonly root: HTMLElement,
    private readonly app: HTMLElement,
  ) {}

  get isOpen(): boolean {
    return !this.root.hidden;
  }

  open(novel: { id: NovelId; title: string; published: number }, index: number, leave: { label: string; go: () => void }): void {
    const t = THRESHOLDS[novel.id];
    this.root.style.setProperty('--c', NOVEL_COLOR[novel.id]);
    this.root.replaceChildren(
      h(
        'div',
        { class: 'threshold-inner' },
        h('p', { class: 'intro-kicker' }, `The ${ORDINAL[index] ?? 'next'} novel · ${novel.published}`),
        h('h2', { class: 'threshold-title' }, novel.title),
        h('p', { class: 'threshold-question' }, t.question),
        h('p', { class: 'threshold-watch' }, t.watch),
        h('figure', { class: 'threshold-voice' }, h('blockquote', null, `“${t.voice.text}”`), h('figcaption', null, t.voice.by)),
        h('button', { type: 'button', class: 'btn btn-quiet', onclick: leave.go }, leave.label),
      ),
    );
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.app.classList.add('is-threshold');
  }

  close(): void {
    if (!this.isOpen) return;
    this.root.hidden = true;
    this.root.replaceChildren();
    this.app.classList.remove('is-threshold');
  }
}
