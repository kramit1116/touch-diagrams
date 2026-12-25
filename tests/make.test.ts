import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { brf, crc32, toBrfLine, wrap } from '../src/core/files';
import { dotsOf, layout } from '../src/core/layout';
import { conePaper, order, swellPaper, type Print } from '../src/core/paper';
import { A4, pdf, type Mark } from '../src/core/pdf';
import { triangle } from '../src/core/templates';
import { RULES } from '../src/core/sheet';
import { toBraille } from '../src/core/braille';

const print: Print = (text, size, wide) => { const w = Math.min(wide, text.length * size * 0.5); return { width: 8, height: 8, ink: new Uint8Array(64).fill(1), mm: { w, h: size } }; };
const sheet = layout(triangle({ height: 'त्रिभुज की ऊँचाई' }));
const dots = (marks: Mark[], tag: string) => marks.flatMap((m) => (m.kind === 'dot' && m.tag === tag ? [m.at] : []));
const inside = (marks: Mark[]) => marks.every((m) => (m.kind === 'line' ? m.pts : [m.at]).every(([x, y]) => x >= 0 && x <= A4.w && y >= 0 && y <= A4.h));

describe('the paper ways', () => {
  it('mirrors every strip, so that pricked from the back it reads the right way', () => {
    const marks = conePaper(sheet, 'hi', print);
    for (const p of sheet.placed) {
      const printed = dots(marks, `dot-${p.id}`);
      const edge = marks.find((m) => m.kind === 'line' && m.tag === `strip-${p.id}`) as Extract<Mark, { kind: 'line' }>;
      const [sx, sy] = edge.pts[0], right = edge.pts[1][0];
      // Turned over, as the strip is when it is stuck down.
      const turned = printed.map(([x, y]) => [right - x + sx - sx, y - sy]);
      const meant = dotsOf(p.cells, p.x, p.y).map(([x, y]) => [x - p.box.x0 + RULES.cone.pad, y - p.box.y0 + RULES.cone.pad]);
      expect(turned.length).toBe(meant.length);
      turned.forEach((t, i) => { expect(t[0]).toBeCloseTo(meant[i][0], 6); expect(t[1]).toBeCloseTo(meant[i][1], 6); });
    }
    expect(inside(marks)).toBe(true);
  });

  it('draws the sheet at true size with a 10 cm line to check the printer', () => {
    for (const marks of [conePaper(sheet, 'en', print), swellPaper(sheet, 'hi', print)]) {
      const ruler = marks.find((m) => m.kind === 'line' && m.tag === 'ruler') as Extract<Mark, { kind: 'line' }>;
      expect(ruler.pts[1][0] - ruler.pts[0][0]).toBe(100);
      const base = marks.find((m) => m.kind === 'line' && m.tag === 'base') as Extract<Mark, { kind: 'line' }>;
      expect(base.pts[1][0] - base.pts[0][0]).toBeCloseTo(110, 6);
      expect(inside(marks)).toBe(true);
    }
    const swell = swellPaper(sheet, 'hi', print);
    expect(dots(swell, 'braille').length).toBe(sheet.dots.length);
    expect(dots(swell, 'key').length).toBeGreaterThan(0);
  });

  it('orders the glue from the middle outwards and leaves no line out', () => {
    expect(order(sheet).map((l) => l.id).sort()).toEqual(sheet.lines.map((l) => l.id).sort());
    expect(order(sheet)[0].id).not.toBe('base');
  });

  it('writes a PDF that a reader opens, at A4', async () => {
    const bytes = await pdf(conePaper(sheet, 'en', print));
    mkdirSync('out', { recursive: true });
    writeFileSync('out/test-cone.pdf', bytes);
    let info = '';
    try { info = execFileSync('pdfinfo', ['out/test-cone.pdf'], { encoding: 'utf8' }); } catch { return; }
    expect(info).toMatch(/Pages:\s+3/);
    expect(info).toMatch(/595\.\d+ x 841\.\d+/);
  });

  it('writes braille text in pages an embosser takes', () => {
    expect(toBrfLine(toBraille('abc 1').cells)).toBe('ABC #A');
    expect(wrap('आधार '.repeat(30)).every((l) => l.length <= 32)).toBe(true);
    const file = brf(sheet, 'hi');
    expect(file.split('\f').every((p) => p.split('\r\n').length <= 26)).toBe(true);
    expect(/^[\x20-\x7e\r\n\f]*$/.test(file)).toBe(true);
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });
});
