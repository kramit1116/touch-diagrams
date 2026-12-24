import Module from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { DIAGRAMS } from '../src/core/diagrams';
import { layout } from '../src/core/layout';
import { measure } from '../src/core/measure';
import { RULES, narrowAngles, tooClose } from '../src/core/sheet';
import { testSheet } from '../src/core/testsheet';
import { readStl, solid, stl } from '../src/core/solid';

let wasm: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => { wasm = await Module(); wasm.setup(); });

describe('the twelve diagrams', () => {
  it('are twelve, with no more than seven names each', () => {
    expect(DIAGRAMS.length).toBe(12);
    for (const d of DIAGRAMS) expect(d.make('hi').labels.length).toBeLessThanOrEqual(RULES.maxLabels);
  });

  it('says when something added by hand stands too near', () => {
    const s = DIAGRAMS.find((d) => d.id === 'circle')!.make('en');
    s.lines.push({ id: 'new', name: { hi: 'रेखा', en: 'line' }, pts: [[20, 93], [120, 93]], weight: 'definite' });
    // The circle and its tangent are one thing to a finger, so it is said once.
    expect(tooClose(s.lines).map((c) => [c.second, c.mm])).toEqual([['new', expect.any(Number)]]);
  });

  it('has a test sheet that is a closed solid with three heights', () => {
    for (const lang of ['hi', 'en'] as const) {
      const sheet = testSheet(lang), mesh = readStl(stl(solid(wasm, sheet)));
      expect(measure(mesh, sheet).openEdges).toBe(0);
      expect(measure(mesh, sheet).highest).toBeCloseTo(1, 1);
    }
  }, 60_000);

  for (const d of DIAGRAMS) {
    for (const lang of ['hi', 'en'] as const) {
      it(`${d.id} in ${lang}: every name placed, closed, and the gaps kept in the finished mesh`, () => {
        const sheet = d.make(lang), laid = layout(sheet);
        expect(laid.notes).toEqual([]);
        expect(tooClose(laid.lines)).toEqual([]);
        const m = measure(readStl(stl(solid(wasm, laid))), laid);
        expect(m.openEdges).toBe(0);
        expect(m.dots).toBe(laid.dots.length);
        expect(m.gaps.lines, 'between lines').toBeGreaterThanOrEqual(RULES.gap);
        expect(m.gaps.brailleToLines, 'between braille and lines').toBeGreaterThanOrEqual(RULES.gap);
        expect(m.gaps.words, 'between words').toBeGreaterThanOrEqual(RULES.gap);
        expect(narrowAngles(sheet).map((a) => `${a.first} ${a.second} ${a.degrees}`)).toEqual([]);
      }, 60_000);
    }
  }
});
