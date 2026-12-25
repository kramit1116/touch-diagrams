// What the recheck found, held by tests.
import { describe, expect, it } from 'vitest';
import { DIAGRAMS } from '../src/core/diagrams';
import { layout } from '../src/core/layout';
import { conePaper, type Print } from '../src/core/paper';
import { RULES, dist, pieces, pointSegment, type Point, type Sheet } from '../src/core/sheet';
import { triangle } from '../src/core/templates';

const LANGS = ['hi', 'en'] as const;
const OBTUSE: [Point, Point, Point][] = [
  [[60, 82], [132, 82], [20, 20]], [[22, 82], [90, 82], [140, 20]], [[36, 82], [132, 82], [20, 24]], [[60, 40], [132, 40], [24, 96]],
];
const everySheet = (): [string, Sheet][] => LANGS.flatMap((lang) => [
  ...DIAGRAMS.map((d): [string, Sheet] => [`${d.id} ${lang}`, d.make(lang)]),
  ...OBTUSE.map((c, i): [string, Sheet] => [`obtuse ${i} ${lang}`, triangle({ lang, A: c[0], B: c[1], C: c[2] })]),
]);

describe('the right-angle mark of an obtuse triangle (finding 22)', () => {
  it('has an unbroken floor, on the plate and on the cone', () => {
    for (const [A, B, C] of OBTUSE) for (const rules of [RULES, RULES.cone]) {
      const sheet = triangle({ A, B, C });
      const [corner, , top] = sheet.lines.find((l) => l.id === 'right-angle')!.pts, foot: Point = [top[0], corner[1]];
      const all = pieces(sheet.lines, rules);
      for (let k = 0; k <= 1; k += 0.01) {
        const p: Point = [foot[0] + (corner[0] - foot[0]) * k, foot[1]];
        expect(Math.min(...all.map((s) => pointSegment(p, s.a, s.b))), `${C} at ${p}`).toBeLessThan(0.05);
      }
    }
  });
});

describe('the cone sheet (finding 23)', () => {
  const print: Print = (text, size) => ({ width: 1, height: 1, ink: new Uint8Array(1), mm: { w: text.length * size * 0.55, h: size }, text }) as ReturnType<Print>;

  it('writes every number once, and no two on each other', () => {
    for (const [name, sheet] of everySheet()) {
      const numbers = conePaper(layout(sheet, RULES.cone), sheet.lang ?? 'hi', print)
        .flatMap((m) => (m.kind === 'picture' && m.page === 0 && /^\d+$/.test((m.picture as { text?: string }).text ?? '') ? [{ n: Number((m.picture as unknown as { text: string }).text), at: m.at }] : []));
      const whole = sheet.lines.filter((l) => !sheet.lines.some((o) => o.id === l.partOf));
      expect(numbers.map((x) => x.n).sort((a, b) => a - b), name).toEqual(whole.map((_, i) => i + 1));
      numbers.forEach((a, i) => numbers.slice(i + 1).forEach((b) => expect(dist(a.at, b.at), `${name}: ${a.n} and ${b.n}`).toBeGreaterThanOrEqual(4.9)));
    }
  });

  it('has no dash too short to be more than a dot of glue', () => {
    for (const [name, sheet] of everySheet()) for (const rules of [RULES, RULES.cone]) {
      const dashed = sheet.lines.filter((l) => l.dashed);
      const all = pieces(sheet.lines, rules);
      for (const l of dashed) {
        const whole = l.pts.slice(1).reduce((n, p, i) => n + dist(l.pts[i], p), 0);
        if (whole < 5 * l.pts.length) continue;
        for (const s of all.filter((p) => p.id === l.id)) expect(dist(s.a, s.b), `${name} ${l.id}`).toBeGreaterThanOrEqual(4.99);
      }
    }
  });
});
