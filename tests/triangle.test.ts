import Module from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { layout, segmentBox, type LaidOut } from '../src/core/layout';
import { measure, openEdges } from '../src/core/measure';
import { RULES, narrowAngles, pieces } from '../src/core/sheet';
import { readStl, solid, stl } from '../src/core/solid';
import { triangle } from '../src/core/templates';

let wasm: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => { wasm = await Module(); wasm.setup(); });

const WORDS = ['क', 'आधार', 'ऊँचाई', 'शीर्षलंब', 'त्रिभुज की ऊँचाई', 'altitude', 'h'];
function awkward(n: number) {
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = () => WORDS[Math.floor(rnd() * WORDS.length)];
  return Array.from({ length: n }, () => {
    const x0 = 12 + rnd() * 50, x1 = x0 + 45 + rnd() * 40, y = 60 + rnd() * 30;
    return triangle({ A: [x0, y], B: [x1, y], C: [x0 + rnd() * (x1 - x0), y - 30 - rnd() * 25], top: pick(), base: pick(), height: pick() });
  });
}

/** The smallest free space round the braille, from the layout. */
function room(s: LaidOut) {
  let least = Infinity;
  for (const p of pieces(s.lines)) for (const q of s.placed) least = Math.min(least, segmentBox(p.a, p.b, q.box) - p.w / 2);
  s.placed.forEach((a, i) => s.placed.slice(i + 1).forEach((b) => {
    least = Math.min(least, Math.hypot(Math.max(a.box.x0 - b.box.x1, b.box.x0 - a.box.x1, 0), Math.max(a.box.y0 - b.box.y1, b.box.y0 - a.box.y1, 0)));
  }));
  return least;
}

describe('the triangle', () => {
  it('has its three words on the sheet', () => {
    const s = layout(triangle());
    expect(s.placed.map((p) => p.text)).toEqual(['शीर्ष', 'आधार', 'ऊँचाई']);
    expect(s.key).toEqual([]);
    expect(s.notes).toEqual([]);
  });

  it('keeps 3 mm round every word, on 300 awkward triangles, and leaves none out', () => {
    const tally = { onSheet: 0, inKey: 0, leads: 0, noRoom: 0, larger: 0 };
    for (const sheet of awkward(300)) {
      const s = layout(sheet);
      expect(room(s)).toBeGreaterThanOrEqual(RULES.gap - 1e-6);
      for (const l of sheet.labels) expect(s.placed.some((p) => p.id === l.id && !p.sign) || s.key.some((k) => k.id === l.id)).toBe(true);
      tally.onSheet += s.placed.filter((p) => !p.sign).length;
      tally.inKey += s.key.length;
      tally.leads += s.lines.length - sheet.lines.length;
      tally.noRoom += s.notes.filter((n) => n.rule === 'no-room').length;
      tally.larger += s.w > sheet.w ? 1 : 0;
      expect(new Set(s.key.filter((k) => k.onSheet).map((k) => k.signCells.join())).size).toBe(s.key.filter((k) => k.onSheet).length);
    }
    console.log('300 triangles', tally);
    expect(tally.noRoom).toBeLessThanOrEqual(3);
  }, 60_000);

  it('asks about two lines that would feel like one', () => {
    expect(narrowAngles(triangle())).toEqual([]);
    expect(narrowAngles(triangle({ A: [10, 82], B: [140, 82], C: [130, 60] })).length).toBeGreaterThan(0);
  });

  it('is a closed solid whose finished mesh keeps the gaps, for 30 awkward ones', () => {
    const results = [triangle(), ...awkward(30)].map((sheet) => {
      const s = layout(sheet);
      const file = stl(solid(wasm, s));
      const m = measure(readStl(file), s);
      expect(m.openEdges).toBe(0);
      expect(m.highest).toBeCloseTo(RULES.definite.h, 1);
      expect(m.dots).toBe(s.dots.length);
      return m;
    });
    const least = (k: keyof (typeof results)[number]['gaps']) => Math.min(...results.map((r) => r.gaps[k]));
    console.log('mesh gaps', { lines: least('lines'), braille: least('brailleToLines'), words: least('words') });
    expect(least('lines')).toBeGreaterThanOrEqual(RULES.gap);
    expect(least('brailleToLines')).toBeGreaterThanOrEqual(RULES.gap);
    expect(least('words')).toBeGreaterThanOrEqual(RULES.gap);
  }, 200_000);

  it('gives lines without a plate that are closed too', () => {
    expect(openEdges(solid(wasm, layout(triangle()), false))).toBe(0);
  });
});
