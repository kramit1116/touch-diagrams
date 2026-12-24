// One sheet to put into a braille reader's hands for ten minutes. Every number in rules.json is a guess from
// documents until somebody has felt this: three heights of line, an open square against a filled one, three
// textures, and three words. It breaks the rules on purpose.
import { toBraille } from './braille';
import { dotsOf, type LaidOut, type Placed } from './layout';
import { RULES, type Line, type Point } from './sheet';
import type { Lang } from './words';

export function testSheet(lang: Lang): LaidOut {
  const lines: Line[] = [];
  const add = (id: string, pts: Point[], w: number, h: number) => lines.push({ id, name: { hi: id, en: id }, pts, weight: 'definite', size: { w, h } });
  // Three heights, top to bottom.
  [0.5, 0.7, 1.0].forEach((h, i) => add(`height-${h}`, [[14, 12 + i * 9], [70, 12 + i * 9]], 1.2, h));
  // An open square and a filled one.
  const square = (x: number, y: number): Point[] => [[x, y], [x + 9, y], [x + 9, y + 9], [x, y + 9], [x, y]];
  add('open', square(90, 14), 1.1, 0.7);
  add('filled', square(112, 14), 1.1, 0.7);
  for (let i = 1; i < 9; i++) add(`fill-${i}`, [[112, 14 + i], [121, 14 + i]], 1.1, 0.7);
  // Three textures: close lines, wide lines, spots.
  for (let i = 0; i < 9; i++) add(`close-${i}`, [[14 + i * 2.5, 48], [14 + i * 2.5, 68]], 1, 0.6);
  for (let i = 0; i < 5; i++) add(`wide-${i}`, [[52 + i * 5, 48], [52 + i * 5, 68]], 1, 0.6);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) add(`spot-${i}-${j}`, [[92 + i * 5, 48 + j * 5], [92.2 + i * 5, 48 + j * 5]], 1.6, 0.6);
  const words = lang === 'hi' ? ['आधार', 'शीर्ष', 'कोण'] : ['base', 'vertex', 'angle'];
  const placed: Placed[] = words.map((text, i) => {
    const cells = toBraille(text).cells, x = 14 + i * 45, y = 84;
    return { id: `word-${i}`, name: { hi: text, en: text }, text, at: [x, y], cells, x, y, box: { x0: x - RULES.dot.r, y0: y - RULES.dot.r, x1: x + cells.length * RULES.braille.cellStep, y1: y + 6 } };
  });
  return { w: RULES.sheet.w, h: RULES.sheet.h, lines, labels: [], placed, key: [], notes: [], dots: placed.flatMap((p) => dotsOf(p.cells, p.x, p.y)) };
}
