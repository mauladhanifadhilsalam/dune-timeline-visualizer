import { describe, expect, it } from 'vitest';
import { CONTRADICTIONS, ERAS, EVENTS, LIFELINES, NOVELS } from '../../data';
import { resolve } from '../../timeline/model';
import { SET_PIECES } from './catalog';

const eventIds = new Set(EVENTS.map((e) => e.id));
const eraIds = new Set(ERAS.map((e) => e.id));

describe('set pieces', () => {
  it('stand beside real events and appear in real eras', () => {
    for (const p of SET_PIECES) {
      expect(eventIds.has(p.event), `${p.kind} → ${p.event}`).toBe(true);
      expect(p.eras.length, p.kind).toBeGreaterThan(0);
      for (const e of p.eras) expect(eraIds.has(e), `${p.kind}: era ${e}`).toBe(true);
    }
  });

  it('are shown in the era of the event they belong to', () => {
    // Otherwise a piece would never be visible while its own light is in view.
    const input = { eras: ERAS, events: EVENTS, novels: NOVELS, lifelines: LIFELINES, contradictions: CONTRADICTIONS };
    for (const reckoning of ['battle', 'almanak'] as const) {
      const res = resolve(input, reckoning);
      for (const p of SET_PIECES) {
        const era = res.eras[res.byId.get(p.event)!.eraIndex].id;
        expect(p.eras, `${p.kind} at ${p.event} (${reckoning})`).toContain(era);
      }
    }
  });

  it('keep the books’ ecology: no sandworm in Leto II’s reign, when he is the last one', () => {
    for (const p of SET_PIECES.filter((x) => x.kind === 'worm')) expect(p.eras).not.toContain('god-emperor');
  });

  it('declare a footprint so placement can keep them off the path', () => {
    for (const p of SET_PIECES) {
      expect(p.footprint.length, p.kind).toBeGreaterThan(0);
      for (const c of p.footprint) expect(c.r).toBeGreaterThan(0);
    }
  });

  it('stand clear of the camera when on its side of the path', () => {
    // The camera rides about 60 to 90 out on that side; a piece there must start well beyond it.
    for (const p of SET_PIECES.filter((x) => x.side === 'near')) {
      const reach = Math.max(...p.footprint.map((c) => Math.max(c.z, 0) + c.r));
      expect(p.lateral - reach, p.kind).toBeGreaterThan(120);
    }
  });

  it('turn the camera only for scenes on its own side of the path', () => {
    // Anywhere else the event's usual view already faces the scene, and turning would face away.
    for (const p of SET_PIECES.filter((x) => x.turn)) {
      const host = p.site ? SET_PIECES.find((h) => h.kind === p.site!.in) : p;
      expect(host?.side, p.kind).toBe('near');
    }
  });

  it('hold a guided tour only for scenes that play from the viewer’s arrival', () => {
    // A scene shown all era long is already playing when the tour comes; only a moment starts then.
    for (const p of SET_PIECES.filter((x) => x.hold)) {
      expect(p.moment, p.kind).toBeDefined();
      expect(p.hold, p.kind).toMatch(/^until /);
    }
  });

  it('last, when they do, from their own event through a later one of the same era', () => {
    const ids = EVENTS.map((e) => e.id);
    for (const p of SET_PIECES.filter((x) => x.through)) {
      expect(p.moment, p.kind).toBeDefined();
      expect(ids.indexOf(p.through!), p.kind).toBeGreaterThan(ids.indexOf(p.event));
    }
  });

  it('linger, when they do, only into the era after their own', () => {
    const at = (id: string) => EVENTS.findIndex((e) => e.id === id);
    const res = resolve({ eras: ERAS, events: EVENTS, novels: NOVELS, lifelines: LIFELINES, contradictions: CONTRADICTIONS }, 'battle');
    const era = (id: string) => res.byId.get(id)!.eraIndex;
    const lingering = SET_PIECES.filter((x) => x.lingers);
    expect(lingering.map((p) => p.kind)).toContain('idaho-river');
    for (const p of lingering) {
      expect(at(p.lingers!), p.kind).toBeGreaterThan(at(p.event));
      expect(era(p.lingers!) - era(p.event), p.kind).toBe(1);
      expect(p.eras, p.kind).not.toContain(res.eras[era(p.lingers!)].id);
    }
  });

  it('give the Famine Times and the Scattering a scene each', () => {
    // They stand twenty steps apart on the path, and once shared one.
    for (const id of ['famine-times', 'scattering']) {
      expect(SET_PIECES.filter((p) => p.event === id && p.moment === 0), id).toHaveLength(1);
    }
  });

  it('show something at every moment of Dune Messiah told on the page', () => {
    // The peak of Paul's reign once stood empty between the stone burner and his walk into the desert.
    const told = EVENTS.filter((e) => e.novel === 'messiah' && e.mode === 'depicted');
    expect(told.length).toBeGreaterThan(6);
    for (const e of told) expect(SET_PIECES.some((p) => p.event === e.id), e.id).toBe(true);
  });

  it('show something at every moment of Children of Dune told on the page', () => {
    // Of its eight events, three shared one temple and two had nothing at all.
    const told = EVENTS.filter((e) => e.novel === 'children' && e.mode === 'depicted');
    expect(told.length).toBeGreaterThan(7);
    for (const e of told) expect(SET_PIECES.some((p) => p.event === e.id && p.moment === 0), e.id).toBe(true);
  });

  it('give every worm its swimming parameters', () => {
    for (const p of SET_PIECES.filter((x) => x.kind === 'worm')) expect(p.worm).toBeDefined();
  });
});
