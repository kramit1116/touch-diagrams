import Module from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { DIAGRAMS } from '../src/core/diagrams';
import { layout } from '../src/core/layout';
import { measure } from '../src/core/measure';
import { RULES, narrowAngles } from '../src/core/sheet';
import { readStl, solid, stl } from '../src/core/solid';

let wasm: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => { wasm = await Module(); wasm.setup(); });

describe('the twelve diagrams', () => {
  it('are twelve, with no more than seven names each', () => {
    expect(DIAGRAMS.length).toBe(12);
    for (const d of DIAGRAMS) expect(d.make('hi').labels.length).toBeLessThanOrEqual(RULES.maxLabels);
  });

  for (const d of DIAGRAMS) {
    for (const lang of ['hi', 'en'] as const) {
      it(`${d.id} in ${lang}: every name placed, closed, and the gaps kept in the finished mesh`, () => {
        const sheet = d.make(lang), laid = layout(sheet);
        expect(laid.notes).toEqual([]);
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
