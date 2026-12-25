// The two paper ways: the cone (a normal printer, a tube of glue, a needle) and swell paper.
import { toBraille } from './braille';
import { wrapCells } from './files';
import { dotsOf, segmentBox, type LaidOut } from './layout';
import { A4, BLACK, type Colour, type Mark, type Picture } from './pdf';
import { RULES, dist, pieces, pointSegment, type Line, type Point } from './sheet';
import { together } from './together';
import type { Lang } from './words';

/** Draws a line of print as a picture, `size` mm high, no wider than `wide` mm a line. The page does this with its own type. */
export type Print = (text: string, size: number, wide: number) => Picture;

const GREY: Colour = [0.55, 0.55, 0.55];
const PALE_BLUE: Colour = [0.55, 0.72, 0.92];
const LEFT = (w: number) => (A4.w - w) / 2;

/** Lines in the order to glue them: from the middle outwards, so that the hand does not smear what is done. */
export function order(sheet: LaidOut): Line[] {
  const centre: Point = [sheet.w / 2, sheet.h / 2];
  const middle = (l: Line): Point => [l.pts.reduce((n, p) => n + p[0], 0) / l.pts.length, l.pts.reduce((n, p) => n + p[1], 0) / l.pts.length];
  return [...sheet.lines].sort((a, b) => dist(middle(a), centre) - dist(middle(b), centre));
}

function writer(marks: Mark[], print: Print) {
  return (page: number, text: string, x: number, y: number, size: number, wide = 180, colour: Colour = BLACK) => {
    const picture = print(text, size, wide);
    marks.push({ kind: 'picture', page, at: [x, y], picture, colour });
    return y + picture.mm.h;
  };
}

/** The sheet's edge with the corner cut off, at (ox, oy). */
function edge(marks: Mark[], page: number, sheet: LaidOut, ox: number, oy: number, colour: Colour, width: number) {
  const c = 8.5;
  marks.push({ kind: 'line', page, width, colour, tag: 'edge', pts: [[ox + c, oy], [ox + sheet.w, oy], [ox + sheet.w, oy + sheet.h], [ox, oy + sheet.h], [ox, oy + c], [ox + c, oy]] });
}

/** A line 10 cm long, to see that the printer has not shrunk the page. */
function ruler(marks: Mark[], write: ReturnType<typeof writer>, page: number, y: number, lang: Lang, colour: Colour = BLACK) {
  const x = LEFT(100);
  marks.push({ kind: 'line', page, width: 0.4, colour: BLACK, tag: 'ruler', pts: [[x, y], [x + 100, y]] });
  for (let i = 0; i <= 10; i++) marks.push({ kind: 'line', page, width: 0.3, colour: BLACK, pts: [[x + i * 10, y], [x + i * 10, y - (i % 5 ? 2 : 4)]] });
  write(page, lang === 'hi' ? 'पहले यह रेखा नापिए: ठीक 10 सेमी होनी चाहिए। न हो तो “असली आकार” (100%) पर फिर छापिए।' : 'Measure this line first: it must be exactly 10 cm. If not, print again at “actual size” (100%).', x - 20, y + 2, 3.6, 150, colour);
}

/** What each label becomes on a strip: its own cells, or the sign that stands for it. */
// Roman numbers, so that a strip is never mistaken for a letter or a figure that is itself a name on the sheet.
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
const strips = (sheet: LaidOut) => sheet.placed.map((p, i) => {
  const pad = RULES.cone.pad;
  // The box drawn on the sheet and the strip that goes into it are one size.
  return { n: ROMAN[i] ?? String(i + 1), word: p.sign ?? p.text, p, box: { x0: p.box.x0 - pad, y0: p.box.y0 - pad, x1: p.box.x1 + pad, y1: p.box.y1 + pad } };
});

/** A place for a line's number, clear of every line, strip box and number already written. */
function numberAt(l: Line, sheet: LaidOut, taken: Point[]): Point | null {
  const all = pieces(sheet.lines, RULES.cone), boxes = strips(sheet).map((s) => s.box);
  for (const off of [3.5, 6, 8.5]) for (const f of [0.5, 0.3, 0.7, 0.15, 0.85, 0.02, 0.98]) for (const side of [1, -1]) {
    const i = Math.min(l.pts.length - 2, Math.floor(f * (l.pts.length - 1))), a = l.pts[i], b = l.pts[i + 1];
    const t = l.pts.length > 2 ? 0.5 : f, len = dist(a, b) || 1;
    const c: Point = [a[0] + (b[0] - a[0]) * t + (side * off * (b[1] - a[1])) / len, a[1] + (b[1] - a[1]) * t - (side * off * (b[0] - a[0])) / len];
    const clear = c[0] > 2 && c[1] > 2 && c[0] < sheet.w - 2 && c[1] < sheet.h - 2 && all.every((p) => pointSegment(c, p.a, p.b) > 2.6)
      && boxes.every((q) => c[0] < q.x0 - 1.5 || c[0] > q.x1 + 1.5 || c[1] < q.y0 - 1.5 || c[1] > q.y1 + 1.5)
      && taken.every((o) => dist(c, o) >= 5);
    if (clear) return c;
  }
  return null;
}

/** `sheet` must be laid out for the cone's thick bead: `layout(x, RULES.cone)`. */
export function conePaper(sheet: LaidOut, lang: Lang, print: Print): Mark[] {
  const marks: Mark[] = [];
  const write = writer(marks, print);
  const hi = lang === 'hi';
  let y = write(0, hi ? 'कोन और गोंद से' : 'With a cone of glue', 15, 10, 7);
  y = write(0, hi ? '1. सलेटी रेखाओं पर गोंद की मोटी धार रखिए, 3 मिमी से चौड़ी नहीं, अंकों के क्रम से: पहले 1, फिर 2। मोटी रेखाओं की गीली गोंद में धागा दबाइए; पतली पर सिर्फ़ गोंद।'
    : '1. Lay a thick bead of glue, no thicker than 3 mm, along the grey lines, in the order of the numbers: 1 first, then 2. Press thread into the wet glue of the thick lines; leave glue alone on the thin ones.', 15, y + 1, 4);
  y = write(0, hi ? '2. सूखने दीजिए। फिर दूसरे पन्ने की पट्टियाँ पीछे से चुभाकर काटिए और उसी रोमन अंक वाले खाने में चिपकाइए।' : '2. Let it dry. Then prick the strips on the next page from the back, cut them out, and stick each in the box with its Roman number.', 15, y + 1, 4);
  const ox = LEFT(sheet.w), oy = Math.max(y + 6, 55);
  edge(marks, 0, sheet, ox, oy, GREY, 0.3);
  const all = pieces(sheet.lines, RULES.cone);
  // A part of a line (the foot of the height, an arrow's head) is glued with it, under its one number.
  const lines = order(sheet), whole = lines.filter((l) => !lines.some((o) => o.id === l.partOf));
  const taken: Point[] = [];
  lines.forEach((l) => {
    for (const s of all.filter((p) => p.id === l.id)) marks.push({ kind: 'line', page: 0, width: l.weight === 'definite' ? 0.8 : 0.4, colour: GREY, tag: l.id, pts: [[ox + s.a[0], oy + s.a[1]], [ox + s.b[0], oy + s.b[1]]] });
    const n = whole.indexOf(l) + 1, at = n ? numberAt(l, sheet, taken) : null;
    if (at) { taken.push(at); write(0, String(n), ox + at[0] - 1, oy + at[1] - 2.3, 3.5, 10, GREY); }
  });
  for (const s of strips(sheet)) {
    const { x0, y0, x1, y1 } = s.box;
    marks.push({ kind: 'line', page: 0, width: 0.25, colour: GREY, dash: [1.5, 1.5], tag: `box-${s.p.id}`, pts: [[ox + x0, oy + y0], [ox + x1, oy + y0], [ox + x1, oy + y1], [ox + x0, oy + y1], [ox + x0, oy + y0]] });
    write(0, s.n, ox + x0 + 0.8, oy + y0 + 0.4, 3.6, 12, GREY);
  }
  ruler(marks, write, 0, oy + sheet.h + 14, lang);

  // The strips, mirrored: pricked from this side, they read the right way on the other.
  let sy = write(1, hi ? 'पट्टियाँ: इस ओर से चुभाइए' : 'Strips: prick from this side', 15, 10, 6) + 4;
  for (const s of strips(sheet)) {
    const { x0, y0, x1, y1 } = s.box, w = x1 - x0, h = y1 - y0, sx = 20;
    if (sy + h + 14 > A4.h - 15) sy = 20;
    sy = write(1, `${s.n}. ${s.word}`, sx, sy, 4.5) + 1;
    marks.push({ kind: 'line', page: 1, width: 0.25, colour: GREY, tag: `strip-${s.p.id}`, pts: [[sx, sy], [sx + w, sy], [sx + w, sy + h], [sx, sy + h], [sx, sy]] });
    for (const [dx, dy] of dotsOf(s.p.cells, s.p.x, s.p.y)) marks.push({ kind: 'dot', page: 1, r: 0.5, colour: BLACK, tag: `dot-${s.p.id}`, at: [sx + (x1 - dx), sy + (dy - y0)] });
    sy += h + 6;
  }
  keyPages(marks, write, sheet, lang, 2);
  return marks;
}

export function swellPaper(sheet: LaidOut, lang: Lang, print: Print): Mark[] {
  const marks: Mark[] = [];
  const write = writer(marks, print);
  const ox = LEFT(sheet.w), oy = 30;
  edge(marks, 0, sheet, ox, oy, BLACK, 0.8);
  for (const s of pieces(sheet.lines)) marks.push({ kind: 'line', page: 0, width: s.w >= RULES.definite.w ? 1.4 : 1.0, colour: BLACK, tag: s.id, pts: [[ox + s.a[0], oy + s.a[1]], [ox + s.b[0], oy + s.b[1]]] });
  for (const p of sheet.placed) {
    // Print for those with some sight, pale so that the machine does not raise it: the same as the braille says,
    // and smaller or on more lines until it lies clear. If it never does, the braille and the key have the word.
    for (const [size, wide] of [[6.4, 100], [5, 40], [4, 26]]) {
      const picture = print(p.sign ?? p.text, size, wide), { w, h } = picture.mm, b = p.box;
      const places: Point[] = [[b.x0, b.y1 + 0.5], [b.x0, b.y0 - h - 0.5], [b.x1 + 2, b.y0 - 1], [b.x0 - w - 2, b.y0 - 1]];
      const clear = ([x, y]: Point) => x >= 0 && y >= 0 && x + w <= sheet.w && y + h <= sheet.h && pieces(sheet.lines).every((l) => segmentBox(l.a, l.b, { x0: x, y0: y, x1: x + w, y1: y + h }) > l.w / 2);
      const spot = places.find(clear);
      if (!spot) continue;
      marks.push({ kind: 'picture', page: 0, at: [ox + spot[0], oy + spot[1]], picture, colour: PALE_BLUE });
      break;
    }
  }
  for (const [x, y] of sheet.dots) marks.push({ kind: 'dot', page: 0, r: 0.75, colour: BLACK, tag: 'braille', at: [ox + x, oy + y] });
  ruler(marks, write, 0, oy + sheet.h + 24, lang, PALE_BLUE);
  keyPages(marks, write, sheet, lang, 1, PALE_BLUE);
  return marks;
}

/** The key, if there is one, and how to read the sheet together. */
function keyPages(marks: Mark[], write: ReturnType<typeof writer>, sheet: LaidOut, lang: Lang, page: number, ink: Colour = BLACK) {
  const hi = lang === 'hi';
  let y = 12;
  if (sheet.key.length) {
    y = write(page, hi ? 'कुंजी' : 'Key', 15, y, 7, 180, ink) + 3;
    for (const k of sheet.key) {
      y = write(page, k.onSheet ? `${k.sign} = ${k.text}` : k.text, 15, y, 6.4, 180, ink) + 2;
      for (const cells of wrapCells([k.signCells, ...k.text.split(/\s+/).map((w) => toBraille(w, lang).cells)], 29)) {
        for (const [dx, dy] of dotsOf(cells, 16, y)) marks.push({ kind: 'dot', page, r: 0.75, colour: BLACK, tag: 'key', at: [dx, dy] });
        y += RULES.braille.rowStep;
      }
      y += 4;
    }
  }
  y = write(page, hi ? 'साथ बैठकर पढ़िए' : 'Read it together', 15, y + 4, 6, 180, ink) + 2;
  for (const line of together(lang)) y = write(page, line, 15, y, 4.5, 180, ink) + 2;
}

/** The label's braille, for tests and for the page. */
export const cellsOf = (text: string) => toBraille(text).cells;
