// One test for each thing the review found wrong that a test can hold.
import Module from 'manifold-3d';
import { beforeAll, describe, expect, it } from 'vitest';
import { DIAGRAMS } from '../src/core/diagrams';
import { apply, fresh } from '../src/core/edits';
import { brf, toBrfLine } from '../src/core/files';
import { keyPlate } from '../src/core/keyplate';
import { layout, segmentBox } from '../src/core/layout';
import { measure } from '../src/core/measure';
import { conePaper, swellPaper, type Print } from '../src/core/paper';
import { RULES, pieces, pointSegment, type Point } from '../src/core/sheet';
import { readStl, solid, stl } from '../src/core/solid';
import { triangle } from '../src/core/templates';
import { describe as list, messages } from '../src/core/words';
import { toBraille } from '../src/core/braille';

let wasm: Awaited<ReturnType<typeof Module>>;
beforeAll(async () => { wasm = await Module(); wasm.setup(); });
const print: Print = (text, size, wide) => ({ width: 8, height: 8, ink: new Uint8Array(64).fill(1), mm: { w: Math.min(wide, text.length * size * 0.5), h: size } });
const LANGS = ['hi', 'en'] as const;

describe('names on a sheet (finding 2)', () => {
  it('are whole words, so that the tool makes the sign and the key itself', () => {
    const letters = new Set(['क', 'ख', 'ग', 'ल', 'म', '१', '२', '०', '१०', 'a', 'b', 'c', 'l', 'm', '1', '2', '0', '10']);
    for (const d of DIAGRAMS) for (const lang of LANGS) {
      for (const l of d.make(lang).labels) if (!letters.has(l.text)) expect(l.text.length, `${d.id} ${lang} ${l.text}`).toBeGreaterThanOrEqual(2);
    }
    for (const lang of LANGS) {
      for (const l of DIAGRAMS.find((d) => d.id === 'cell')!.make(lang).labels.slice(1)) expect(l.text).toBe(l.name[lang]);
      expect(DIAGRAMS.find((d) => d.id === 'eye')!.make(lang).labels.find((l) => l.id === 'nerve')!.text).toBe(lang === 'hi' ? 'तंत्रिका' : 'nerve');
    }
  });
});

describe('the key as a second plate (finding 3)', () => {
  it('is a closed solid with the whole words, apart from each other', () => {
    for (const lang of LANGS) {
      const sheet = layout(DIAGRAMS.find((d) => d.id === 'cell')!.make(lang));
      expect(sheet.key.length).toBeGreaterThan(0);
      const plate = keyPlate(sheet, lang)!;
      const m = measure(readStl(stl(solid(wasm, plate))), plate);
      expect(m.openEdges).toBe(0);
      expect(m.dots).toBe(plate.dots.length);
      expect(plate.dots.length).toBeGreaterThan(sheet.key.reduce((n, k) => n + k.cells.length, 0));
      expect(m.gaps.words).toBeGreaterThanOrEqual(RULES.gap);
      for (const [x, y] of plate.dots) expect(x > 3 && y > 3 && x < plate.w - 3 && y < plate.h - 3).toBe(true);
    }
    expect(keyPlate(layout(triangle()), 'hi')).toBeNull();
  }, 60_000);
});

describe('spoken lines (finding 5)', () => {
  it('are short for every diagram, and never say one place twice running', () => {
    for (const d of DIAGRAMS) for (const lang of LANGS) {
      for (const s of list(layout(d.make(lang)), lang)) {
        expect(s.text.length, `${d.id} ${lang}: ${s.text}`).toBeLessThanOrEqual(120);
        const said = s.text.replace(/^[^:]*: /, '').split(/, | से | होकर | तक|from | by way of | to (?=top|bottom|left|right|middle)/).filter(Boolean);
        said.forEach((p, i) => expect(i && p === said[i - 1] ? p : '', s.text).toBe(''));
      }
    }
    const circle = list(layout(DIAGRAMS.find((d) => d.id === 'circle')!.make('en')), 'en')[0].text;
    expect(circle).toBe('circle: round, middle, 7.2 cm across.');
  });
});

describe('awkward triangles (finding 6)', () => {
  const cases: [string, Point][] = [['obtuse, to the left', [20, 20]], ['obtuse, to the right', [144, 30]], ['below the base', [58, 104]], ['below and outside', [12, 104]], ['very flat', [58, 74]]];
  for (const [what, C] of cases) {
    it(`draws the height and its mark rightly: ${what}`, () => {
      const A: Point = what === 'below the base' || what === 'below and outside' ? [22, 30] : [60, 82], B: Point = [132, A[1]];
      for (const lang of LANGS) {
        const s = triangle({ A, B, C, lang }), by = (id: string) => s.lines.find((l) => l.id === id)!;
        const top = by('height').pts[0], F = by('foot').pts[1], mark = by('right-angle').pts;
        // The height runs from the third corner toward the base and stops at it, never past either end.
        for (const p of by('height').pts.concat(by('foot').pts)) expect((p[1] - F[1]) * (p[1] - top[1])).toBeLessThanOrEqual(0.01);
        // The mark stands on a line that is there: the base, or the base carried on.
        const floor = s.lines.filter((l) => l.id === 'base' || l.id.startsWith('onward'));
        const on = (p: Point) => floor.some((l) => pointSegment(p, l.pts[0], l.pts[1]) < 0.1);
        expect(on(F)).toBe(true);
        expect(on(mark[0]) || Math.abs(mark[0][0] - F[0]) <= RULES.markSide, what).toBe(true);
        // It opens toward the third corner.
        expect(Math.sign(mark[1][1] - F[1])).toBe(Math.sign(top[1] - F[1]));
        const outside = F[0] < Math.min(A[0], B[0]) || F[0] > Math.max(A[0], B[0]);
        expect(!!by('onward')).toBe(outside);
        if (Math.abs(C[1] - A[1]) < RULES.markSide + 9) {
          expect(s.asks).toContain('flat');
          expect(messages(layout(s), lang)[0].decide).toBe(true);
        }
      }
    });
  }
});

describe('moving a part (finding 7)', () => {
  it('takes its name with it, and says what came apart', () => {
    const e = fresh('circle');
    const before = apply(e, 'en');
    e.moved['radius'] = [20, 0];
    const after = apply(e, 'en');
    const at = (s: typeof after) => s.labels.find((l) => l.id === 'radius')!.at[0];
    expect(at(after) - at(before)).toBe(20);
    expect(after.apart?.some(([a, b]) => [a.en, b.en].includes('radius'))).toBe(true);
    expect(messages(layout(after), 'en').some((m) => m.decide && m.text.includes('no longer meet'))).toBe(true);
    expect(before.apart).toBeUndefined();
  });

  it('takes the name away with a part that is removed', () => {
    const e = fresh('circle');
    e.removed.push('chord');
    expect(apply(e, 'hi').labels.map((l) => l.id)).not.toContain('chord');
  });
});

describe('swell paper (finding 11)', () => {
  it('prints in black only what must rise, and no name beyond the sheet', () => {
    const long = layout(triangle({ height: 'त्रिभुज के शीर्ष से आधार तक की लंबवत ऊँचाई' }));
    const marks = swellPaper(long, 'hi', print);
    for (const m of marks) if (m.kind === 'picture') expect(m.colour, 'print must be pale').not.toEqual([0, 0, 0]);
    const ox = (210 - long.w) / 2;
    for (const m of marks) if (m.kind === 'picture' && m.page === 0 && m.at[1] < 30 + long.h) expect(m.at[0] + m.picture.mm.w).toBeLessThanOrEqual(ox + long.w + 0.01);
  });
});

describe('the cone sheet, worked out for a 3 mm bead (finding 12)', () => {
  it('leaves 3 mm clear beside every bead and between dashes, with boxes the size of their strips', () => {
    for (const d of DIAGRAMS) for (const lang of LANGS) {
      const sheet = layout(d.make(lang), RULES.cone);
      expect(sheet.notes, `${d.id} ${lang}`).toEqual([]);
      const marks = conePaper(sheet, lang, print);
      const bits = pieces(sheet.lines, RULES.cone);
      const dashed = new Set(sheet.lines.filter((l) => l.dashed).map((l) => l.id));
      for (const p of bits.filter((b) => dashed.has(b.id))) for (const q of bits.filter((b) => b.id === p.id && b !== p)) {
        const clear = Math.min(pointSegment(p.a, q.a, q.b), pointSegment(p.b, q.a, q.b)) - p.w;
        if (clear > 0.01) expect(clear, `${d.id} dashes`).toBeGreaterThanOrEqual(3);
      }
      for (const p of sheet.placed) {
        const box = marks.find((m) => m.kind === 'line' && m.tag === `box-${p.id}`), strip = marks.find((m) => m.kind === 'line' && m.tag === `strip-${p.id}`);
        if (box?.kind !== 'line' || strip?.kind !== 'line') throw new Error('no box or strip');
        const size = (pts: [number, number][]) => [pts[1][0] - pts[0][0], pts[2][1] - pts[1][1]];
        expect(size(strip.pts)[0]).toBeCloseTo(size(box.pts)[0], 6);
        expect(size(strip.pts)[1]).toBeCloseTo(size(box.pts)[1], 6);
        const pad = RULES.cone.pad, padded = { x0: p.box.x0 - pad, y0: p.box.y0 - pad, x1: p.box.x1 + pad, y1: p.box.y1 + pad };
        for (const b of bits) expect(segmentBox(b.a, b.b, padded) - b.w / 2, `${d.id} ${lang} ${p.text} beside ${b.id}`).toBeGreaterThanOrEqual(3 - 0.01);
      }
    }
  }, 60_000);
});

describe('a braille file (finding 13)', () => {
  it('writes the signs it knows and says so when it does not know one', () => {
    expect(toBraille('(a)', 'en').unknown).toEqual([]);
    expect(toBraille('30%', 'hi').unknown).toEqual([]);
    const sheet = layout(triangle({ height: 'h ₹', lang: 'en' as 'hi' }));
    expect(brf(sheet, 'en').startsWith(toBrfLine(toBraille('Note:', 'en').cells))).toBe(true);
  });
});

describe('lines only, onto paper (finding 15)', () => {
  it('are 1.2 mm wide and 0.5 high', () => {
    const sheet = layout(triangle()), m = measure(readStl(stl(solid(wasm, sheet, false, RULES.paper))), sheet);
    expect(m.openEdges).toBe(0);
    expect(m.highest + RULES.plate).toBeCloseTo(RULES.dot.h, 1);
  }, 60_000);
});
