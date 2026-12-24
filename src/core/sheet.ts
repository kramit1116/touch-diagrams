// A sheet is a list of things that mean something, in millimetres (x to the right, y down). The tool decides how
// thick and how far apart; whoever makes the diagram only says what is in it.
import rules from './rules.json';

export const RULES = rules;
export type Point = [number, number];
export type Weight = 'definite' | 'quiet';
export interface Name { hi: string; en: string }

export interface Line {
  id: string;
  /** What it is, said aloud: "base", "height". */
  name: Name;
  pts: Point[];
  weight: Weight;
  dashed?: boolean;
  /** A right-angle mark is a symbol, and may be shorter than a line. */
  mark?: boolean;
  /** The id of the line this is the end of: drawn apart, spoken of as one. */
  partOf?: string;
}

export interface Label {
  id: string;
  name: Name;
  text: string;
  /** The place it belongs to. */
  at: Point;
  side?: 'above' | 'below' | 'left' | 'right';
}

export interface Sheet { w: number; h: number; lines: Line[]; labels: Label[] }

export const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function pointSegment(p: Point, a: Point, b: Point): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/** Dashes that begin and end on a dash, so that a dashed line meets what it touches. */
export function dashes(a: Point, b: Point): [Point, Point][] {
  const L = dist(a, b);
  const { on, off } = RULES.dash;
  const n = Math.max(1, Math.round((L + off) / (on + off)));
  if (n === 1) return [[a, b]];
  const dash = (L - (n - 1) * off) / n;
  const at = (s: number): Point => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
  return Array.from({ length: n }, (_, i) => [at(i * (dash + off)), at(i * (dash + off) + dash)] as [Point, Point]);
}

export interface Piece { a: Point; b: Point; w: number; h: number; id: string }

/**
 * A dashed line that leaves a corner at a slant stays close to the line it left for a while: there its dashes would
 * stand less than a finger's gap from it. So it is drawn whole until it is clear, and dashed from there.
 */
function broken(a: Point, b: Point, w: number, others: Piece[]): [Point, Point][] {
  const L = dist(a, b);
  const at = (s: number): Point => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
  const near = (s: number) => others.some((o) => pointSegment(at(s), o.a, o.b) - (o.w + w) / 2 < RULES.gap);
  let from = 0, to = L;
  while (from < L && near(from)) from += 0.25;
  while (to > from && near(to)) to -= 0.25;
  const head = from > 0 ? from + RULES.dash.off : 0, tail = to < L ? to - RULES.dash.off : L;
  if (tail - head < RULES.dash.on) return [[a, b]];
  return [
    ...(from > 0 ? [[a, at(from)] as [Point, Point]] : []),
    ...dashes(at(head), at(tail)),
    ...(to < L ? [[at(to), b] as [Point, Point]] : []),
  ];
}

/** Every line as straight raised pieces. */
export function pieces(lines: Line[]): Piece[] {
  const make = (l: Line, [a, b]: [Point, Point]): Piece => ({ a, b, ...RULES[l.weight], id: l.id });
  const segments = (l: Line) => l.pts.slice(1).map((p, i): [Point, Point] => [l.pts[i], p]);
  const whole = lines.filter((l) => !l.dashed).flatMap((l) => segments(l).map((s) => make(l, s)));
  return [...whole, ...lines.filter((l) => l.dashed).flatMap((l) => segments(l).flatMap(([a, b]) => broken(a, b, RULES[l.weight].w, whole).map((s) => make(l, s))))];
}

export interface Narrow { first: string; second: string; at: Point; degrees: number }

/** Two lines that leave a point at a narrow angle feel like one thick line. The tool asks; it does not move them. */
export function narrowAngles(sheet: Sheet): Narrow[] {
  const arms: { id: string; from: Point; angle: number }[] = [];
  for (const l of sheet.lines) l.pts.slice(1).forEach((p, i) => {
    const q = l.pts[i];
    if (dist(p, q) < 0.01) return;
    arms.push({ id: l.id, from: q, angle: Math.atan2(p[1] - q[1], p[0] - q[0]) }, { id: l.id, from: p, angle: Math.atan2(q[1] - p[1], q[0] - p[0]) });
  });
  const out: Narrow[] = [];
  for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) {
    const a = arms[i], b = arms[j];
    if (dist(a.from, b.from) > 0.5) continue;
    let degrees = (Math.abs(a.angle - b.angle) * 180) / Math.PI;
    if (degrees > 180) degrees = 360 - degrees;
    if (degrees < RULES.narrowAngle && !out.some((n) => dist(n.at, a.from) < 0.5)) out.push({ first: a.id, second: b.id, at: a.from, degrees: Math.round(degrees) });
  }
  return out;
}
