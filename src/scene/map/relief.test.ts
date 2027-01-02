import { describe, expect, it } from 'vitest';
import { EVENTS } from '../../data';
import { MAP_CENTER, MAP_RADIUS, PLACES, RELIEF } from '../../data/arrakis';
import { altitudeAt, openness, sunlit, weathered, type Heights } from './relief';

const place = (id: string) => PLACES.find((p) => p.id === id)!;
const at = (id: string) => altitudeAt(...place(id).at);

describe('the map of Arrakis', () => {
  it('names each place once, all of them on the model', () => {
    const ids = PLACES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of PLACES) expect(Math.hypot(p.at[0] - MAP_CENTER[0], p.at[1] - MAP_CENTER[1]), p.id).toBeLessThan(MAP_RADIUS);
  });

  it('places events only where the places exist', () => {
    const ids = new Set(PLACES.map((p) => p.id));
    for (const e of EVENTS) for (const id of e.places ?? []) expect(ids.has(id), `${e.id} → ${id}`).toBe(true);
  });

  it('stands at the heights the book gives', () => {
    // Peaks and floors exactly; Broken Land is broken, so within a tenth.
    expect(at('mt-idaho')).toBeCloseTo(7400, -1);
    expect(at('observatory-mt')).toBeCloseTo(8110, -1);
    expect(at('rimwall-west')).toBeGreaterThan(4600 * 0.97);
    expect(at('rimwall-west')).toBeLessThanOrEqual(4600);
    expect(Math.abs(at('broken-land') - 4600)).toBeLessThan(460);
    expect(at('hagga-basin')).toBeCloseTo(200, -1);
    expect(at('sihaya-ridge')).toBeGreaterThan(180);
    expect(at('sihaya-ridge')).toBeLessThanOrEqual(234);
    expect(altitudeAt(-0.66, -0.414)).toBeCloseTo(1200, -1);
    expect(at('polar-sink')).toBeCloseTo(-500, -1);
    expect(at('cielago')).toBeCloseTo(-200, -1);
    expect(at('red-chasm')).toBeLessThan(-1500);
    // The Great Flat: about 100 m above the Bled, outcroppings to 200.
    const flat = place('great-flat').at;
    for (let i = 0; i < 40; i++) {
      const h = altitudeAt(flat[0] + Math.cos(i) * 0.2, flat[1] + Math.sin(i * 1.7) * 0.15);
      expect(h).toBeGreaterThan(80);
      expect(h).toBeLessThanOrEqual(205);
    }
  });

  it('cuts the Old Gap down to 2240 m through a higher wall', () => {
    const [u, v] = place('old-gap').at;
    expect(altitudeAt(u, v)).toBeLessThanOrEqual(2240);
    expect(altitudeAt(u, v)).toBeGreaterThan(2000);
    // Either side along the wall stands higher than the gap's floor.
    expect(Math.max(altitudeAt(u - 0.06, v + 0.02), altitudeAt(u + 0.06, v - 0.02))).toBeGreaterThan(2500);
  });

  it.each([4500, 4800])('keeps the Shield Wall up to %i m, away from its named peaks', (limit) => {
    const walls = RELIEF.filter((f) => f.kind === 'ridge' && f.alt === limit);
    const peaks = PLACES.filter((p) => p.kind === 'peak' || p.id === 'broken-land' || p.id === 'rimwall-west');
    let highest = 0;
    for (const w of walls) {
      if (w.kind !== 'ridge') continue;
      for (let i = 1; i < w.path.length; i++) {
        for (let k = 0; k <= 10; k++) {
          const u = w.path[i - 1][0] + (w.path[i][0] - w.path[i - 1][0]) * (k / 10);
          const v = w.path[i - 1][1] + (w.path[i][1] - w.path[i - 1][1]) * (k / 10);
          if (peaks.some((p) => Math.hypot(p.at[0] - u, p.at[1] - v) < 0.14)) continue;
          highest = Math.max(highest, altitudeAt(u, v));
        }
      }
    }
    expect(highest).toBeLessThanOrEqual(limit);
    expect(highest).toBeGreaterThan(3500);
  });

  it('is one broad highland from Sietch Tabr round to False Wall-South, as the map draws it', () => {
    const way = [[-0.6, 0.79], [-0.4, 0.93], [-0.24, 1.02], [0, 0.96], [0.25, 0.905], [0.42, 0.9], [0.5, 0.82], [0.62, 0.66], [0.8, 0.6], [0.92, 0.45], [0.93, 0.25], [0.9, 0.05], [0.88, -0.2], [0.9, -0.36], [0.72, -0.48], [0.45, -0.545], [0.34, -0.545], [0.322, -0.514], [0.279, -0.458]];
    for (let i = 1; i < way.length; i++) {
      for (let k = 0; k <= 12; k++) {
        const [u, v] = [0, 1].map((a) => way[i - 1][a] + (way[i][a] - way[i - 1][a]) * (k / 12));
        expect(altitudeAt(u, v), `${u.toFixed(2)}, ${v.toFixed(2)}`).toBeGreaterThan(500);
      }
    }
    // The basins lie in it, walled off from the open desert; the country between them is high.
    for (const [u, v] of [[0.37, 0.61], [0.4, 0.49], [0.02, 0.66], [-0.17, 0.4]]) expect(altitudeAt(u, v), `${u}, ${v}`).toBeLessThan(260);
    for (const [u, v] of [[0.08, 0.45], [-0.55, 0.58], [0.66, 0.5]]) expect(altitudeAt(u, v), `${u}, ${v}`).toBeGreaterThan(800);
  });

  it('builds its towns on level ground', () => {
    for (const id of ['arrakeen', 'carthag', 'arsunt', 'tsimpo']) {
      const [u, v] = place(id).at;
      for (let a = 0; a < 6; a++) expect(Math.abs(altitudeAt(u + Math.cos(a) * 0.014, v + Math.sin(a) * 0.014) - at(id)), id).toBeLessThan(160);
    }
  });

  it('names a long wall only where the wall stands', () => {
    const long = PLACES.filter((p) => p.kind === 'ridge' && p.along);
    expect(long.map((p) => p.id)).toContain('shield-wall');
    for (const p of long) for (const q of [p.at, ...p.along!]) expect(altitudeAt(...q), `${p.id} at ${q}`).toBeGreaterThan(2000);
  });

  it('wears its rock into gullies and ledges, and leaves the stated heights as they are', () => {
    for (const p of PLACES) if (p.alt !== undefined && !p.altNote) expect(weathered(...p.at), p.id).toBeCloseTo(at(p.id), 5);
    let worn = 0;
    for (let i = 0; i < 4000; i++) {
      const u = MAP_CENTER[0] + Math.cos(i * 2.4) * MAP_RADIUS * Math.sqrt(i / 4000);
      const v = MAP_CENTER[1] + Math.sin(i * 2.4) * MAP_RADIUS * Math.sqrt(i / 4000);
      const h = altitudeAt(u, v);
      const w = weathered(u, v);
      // Only ever down, by a third at most, and only where there is rock.
      expect(w).toBeLessThanOrEqual(h + 1e-6);
      if (h > 260) expect(w).toBeGreaterThanOrEqual(h * 0.67 - 1e-6);
      else expect(w).toBe(h);
      if (w < h - 50) worn++;
    }
    expect(worn).toBeGreaterThan(200);
  });

  it('throws the shadow of a wall away from the sun, as long as it is high', () => {
    const n = 64;
    const land: Heights = { n, cell: 2, y: new Float32Array(n * n) };
    for (let r = 0; r < n; r++) land.y[r * n + 20] = 10;
    const lit = sunlit(land, 0, 0.5, 0.5);
    const row = (c: number) => lit[32 * n + c];
    // Sun from the left, half as high as it is far: a wall ten high shades twenty, which is ten points.
    expect(row(10)).toBe(1);
    expect(row(20)).toBe(1);
    expect(row(22)).toBe(0);
    expect(row(28)).toBe(0);
    expect(row(32)).toBe(1);
    // And its foot sees less of the sky than the open ground does.
    const open = openness(land, 3, 10);
    expect(open[32 * n + 21]).toBeLessThan(open[32 * n + 45]);
    expect(open[32 * n + 45]).toBe(1);
  });
});
