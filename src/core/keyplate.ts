// When a word had no room and a sign stands for it, the printed ways need the key as a thing too: a second small
// plate, each sign followed by its whole word.
import { toBraille } from './braille';
import { wrapCells } from './files';
import { dotsOf, type LaidOut, type Placed } from './layout';
import { RULES } from './sheet';
import type { Lang } from './words';

const W = RULES.sheet.w, EDGE = 9;

export function keyPlate(sheet: LaidOut, lang: Lang): LaidOut | null {
  if (!sheet.key.length) return null;
  const { cellStep, rowStep, dotStep } = RULES.braille, wide = Math.floor((W - 2 * EDGE) / cellStep);
  const placed: Placed[] = [];
  let row = 0;
  for (const k of sheet.key) {
    const words = [k.signCells, ...k.text.split(/\s+/).map((w) => toBraille(w, lang).cells)];
    for (const [i, cells] of wrapCells(words, wide).entries()) {
      const x = EDGE + (i ? cellStep : 0), y = EDGE + row++ * rowStep;
      placed.push({ id: `${k.id}-${i}`, name: { hi: 'कुंजी', en: 'key' }, text: k.text, at: [x, y], cells, x, y, box: { x0: x - 1, y0: y - 1, x1: x + cells.length * cellStep, y1: y + 2 * dotStep + 1 } });
    }
  }
  const h = 2 * EDGE + (row - 1) * rowStep + 2 * dotStep;
  return { w: W, h, lang, lines: [], labels: [], placed, key: [], notes: [], dots: placed.flatMap((p) => dotsOf(p.cells, p.x, p.y)) };
}
