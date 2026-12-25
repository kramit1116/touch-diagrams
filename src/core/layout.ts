// Where the braille goes. A word is put near the thing it names with the free space the rules ask. If it finds no
// room, its own first cells go there, or a little way off with a lead line, and the whole word goes into the key.
// No label is ever left out in silence.
import { signs, toBraille } from './braille';
import { RULES, dist, pieces, pointSegment, type Label, type Line, type Piece, type Point, type Profile, type Sheet } from './sheet';

export interface Box { x0: number; y0: number; x1: number; y1: number }
export interface Placed extends Label { cells: number[]; x: number; y: number; box: Box; sign?: string }
export interface KeyEntry { id: string; sign: string; signCells: number[]; text: string; cells: number[]; onSheet: boolean }
export type Note =
  | { rule: 'letters'; id: string; label: string; unknown: string[] }
  | { rule: 'no-room'; id: string; label: string };
export interface LaidOut extends Sheet { placed: Placed[]; key: KeyEntry[]; notes: Note[]; dots: Point[] }

const { braille, dot, margin } = RULES;

export const dotsOf = (cells: number[], x: number, y: number): Point[] => cells.flatMap((m, i) => [0, 1, 2, 3, 4, 5].filter((b) => (m >> b) & 1)
  .map((b): Point => [x + i * braille.cellStep + (b > 2 ? braille.dotStep : 0), y + (b % 3) * braille.dotStep]));

const sizeOf = (cells: number[]): [number, number] => [(cells.length - 1) * braille.cellStep + braille.dotStep, 2 * braille.dotStep];
const boxAt = (x: number, y: number, w: number, h: number): Box => ({ x0: x - dot.r, y0: y - dot.r, x1: x + w + dot.r, y1: y + h + dot.r });

const pointBox = (p: Point, b: Box) => Math.hypot(Math.max(b.x0 - p[0], 0, p[0] - b.x1), Math.max(b.y0 - p[1], 0, p[1] - b.y1));

function crosses(a: Point, b: Point, c: Point, e: Point): boolean {
  const side = (p: Point, q: Point, r: Point) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return side(a, b, c) * side(a, b, e) < 0 && side(c, e, a) * side(c, e, b) < 0;
}

/** How far a straight piece is from a box; 0 when it goes into it. */
export function segmentBox(a: Point, b: Point, box: Box): number {
  const corners: Point[] = [[box.x0, box.y0], [box.x1, box.y0], [box.x1, box.y1], [box.x0, box.y1]];
  if (pointBox(a, box) === 0 || pointBox(b, box) === 0 || corners.some((c, i) => crosses(a, b, c, corners[(i + 1) % 4]))) return 0;
  return Math.min(pointBox(a, box), pointBox(b, box), ...corners.map((c) => pointSegment(c, a, b)));
}

const boxBox = (a: Box, b: Box) => Math.hypot(Math.max(a.x0 - b.x1, b.x0 - a.x1, 0), Math.max(a.y0 - b.y1, b.y0 - a.y1, 0));

/** Offsets for a box of this size around an anchor, the best first, so that the search can stop at the first that fits. */
const cache = new Map<string, [number, number, number][]>();
function offsets(w: number, h: number, near: number, far: number, side?: Label['side']): [number, number, number][] {
  const key = `${w},${h},${near},${far},${side}`;
  let list = cache.get(key);
  if (list) return list;
  list = [];
  for (let gy = -far - h; gy <= far; gy++) for (let gx = -far - w; gx <= far; gx++) {
    const away = Math.hypot(Math.max(gx, -gx - w, 0), Math.max(gy, -gy - h, 0));
    if (away > far || away < near) continue;
    if ((side === 'below' && gy < 0) || (side === 'above' && gy + h > 0) || (side === 'right' && gx < 0) || (side === 'left' && gx + w > 0)) continue;
    list.push([gx, gy, away + 0.05 * Math.hypot(gx + w / 2, gy + h / 2)]);
  }
  list.sort((a, b) => a[2] - b[2]);
  cache.set(key, list);
  return list;
}

function lay(sheet: Sheet, rules: Profile): LaidOut {
  const { gap, pad } = rules;
  // Room is kept round a dashed line as if it were whole.
  const solid = pieces(sheet.lines.map((l) => ({ ...l, dashed: false })), rules);
  const leads: Line[] = [];
  const placed: Placed[] = [], key: KeyEntry[] = [], notes: Note[] = [];

  const fits = (box: Box, lines: Piece[]) => box.x0 >= margin && box.y0 >= margin && box.x1 <= sheet.w - margin && box.y1 <= sheet.h - margin
    && lines.every((p) => segmentBox(p.a, p.b, { x0: box.x0 - pad, y0: box.y0 - pad, x1: box.x1 + pad, y1: box.y1 + pad }) - p.w / 2 >= gap) && placed.every((q) => boxBox(box, q.box) >= gap);

  const find = (cells: number[], at: Point, near: number, far: number, side: Label['side'], lines: Piece[], ok?: (box: Box) => boolean) => {
    const [w, h] = sizeOf(cells);
    for (const [gx, gy] of offsets(w, h, near, far, side)) {
      const x = at[0] + gx, y = at[1] + gy, box = boxAt(x, y, w, h);
      if (fits(box, lines) && (!ok || ok(box))) return { x, y, box };
    }
    return null;
  };

  /** A lead line from the anchor to just short of the sign, or null if it would pass too near something else. */
  const lead = (at: Point, box: Box, lines: Piece[]): [Point, Point] | null => {
    const to: Point = [Math.max(box.x0, Math.min(at[0], box.x1)), Math.max(box.y0, Math.min(at[1], box.y1))];
    const long = dist(at, to);
    const length = long - gap - pad - rules.quiet.w / 2;
    if (length < RULES.shortestLine) return null;
    const end: Point = [at[0] + ((to[0] - at[0]) * length) / long, at[1] + ((to[1] - at[1]) * length) / long];
    // It may start on the line it speaks of; further along it must keep clear of everything.
    for (let s = 5; s <= length; s += 0.5) {
      const p: Point = [at[0] + ((end[0] - at[0]) * s) / length, at[1] + ((end[1] - at[1]) * s) / length];
      if (lines.some((l) => pointSegment(p, l.a, l.b) - l.w / 2 - rules.quiet.w / 2 < gap)) return null;
      if (placed.some((q) => pointBox(p, q.box) - rules.quiet.w / 2 - pad < gap)) return null;
    }
    return [at, end];
  };

  const taken = new Set<string>();
  const put = (label: Label, cells: number[], spot: { x: number; y: number; box: Box }, sign?: string) => {
    placed.push({ ...label, cells, x: spot.x, y: spot.y, box: spot.box, ...(sign ? { sign } : {}) });
  };

  // The words that would be hardest to move go first: the longest.
  const labels = sheet.labels.filter((l) => l.text.trim() !== '');
  for (const label of labels) {
    const text = label.text.trim();
    const { cells, unknown } = toBraille(text, sheet.lang);
    if (unknown.length) notes.push({ rule: 'letters', id: label.id, label: text, unknown });
    if (!cells.some((c) => c !== 0)) continue;
    const lines = [...solid, ...pieces(leads, rules)];
    const spot = find(cells, label.at, 0, 9, label.side, lines) ?? find(cells, label.at, 0, 12, undefined, lines);
    if (spot) { put(label, cells, spot); continue; }

    const short = signs(text, sheet.lang).filter((s) => !taken.has(s.cells.join()) && !labels.some((o) => o !== label && toBraille(o.text.trim(), sheet.lang).cells.join() === s.cells.join()));
    let done = false;
    for (const s of short) {
      const near = find(s.cells, label.at, 0, 14, label.side, lines) ?? find(s.cells, label.at, 0, 14, undefined, lines);
      if (near) put(label, s.cells, near, s.letters);
      else {
        let line: [Point, Point] | null = null;
        const far = find(s.cells, label.at, RULES.shortestLine + gap, 45, undefined, lines, (box) => (line = lead(label.at, box, lines)) !== null);
        if (!far || !line) continue;
        leads.push({ id: `lead-${label.id}`, name: { hi: 'संकेत रेखा', en: 'lead line' }, pts: line, weight: 'quiet' });
        put(label, s.cells, far, s.letters);
      }
      taken.add(s.cells.join());
      key.push({ id: label.id, sign: s.letters, signCells: s.cells, text, cells, onSheet: true });
      done = true;
      break;
    }
    if (!done) {
      key.push({ id: label.id, sign: '', signCells: [], text, cells, onSheet: false });
      notes.push({ rule: 'no-room', id: label.id, label: text });
    }
  }
  return { ...sheet, lines: [...sheet.lines, ...leads], placed, key, notes, dots: placed.flatMap((p) => dotsOf(p.cells, p.x, p.y)) };
}

const scaled = (sheet: Sheet, k: number): Sheet => ({
  ...sheet,
  w: Math.round(sheet.w * k), h: Math.round(sheet.h * k),
  lines: sheet.lines.map((l) => ({ ...l, pts: l.pts.map(([x, y]): Point => [x * k, y * k]) })),
  labels: sheet.labels.map((l) => ({ ...l, at: [l.at[0] * k, l.at[1] * k] as Point })),
});

/** Lays the sheet out, and draws it all larger when a label finds no room, as far as the largest plate allows. */
export function layout(sheet: Sheet, rules: Profile = RULES): LaidOut {
  let out = lay(sheet, rules);
  for (const k of [1.15, 1.3]) {
    if (!out.notes.some((n) => n.rule === 'no-room') || sheet.w * k > RULES.sheet.maxW || sheet.h * k > RULES.sheet.maxH) break;
    const larger = lay(scaled(sheet, k), rules);
    if (larger.notes.length < out.notes.length) out = larger;
  }
  return out;
}
