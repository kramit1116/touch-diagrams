// The sheet as plain shapes in millimetres (x right, y down), the layout of labels, and the height map. No screen, no files.
import { toBraille } from './braille.js';
export const RULE = { gap: 3, plate: 1.2, line: { w: 1.4, h: 1.0 }, thin: { w: 1.1, h: 0.7 }, dash: 7, dashGap: 4.4, dot: { r: 0.8, h: 0.7 },
  dotStep: 2.5, cellStep: 6, rowStep: 10, margin: 5 };

export const dotsOf = (cells, x, y) => cells.flatMap((m, i) => [0, 1, 2, 3, 4, 5].filter((b) => m >> b & 1)
  .map((b) => [x + i * RULE.cellStep + (b > 2 ? RULE.dotStep : 0), y + (b % 3) * RULE.dotStep]));
export const sizeOf = (cells) => [(cells.length - 1) * RULE.cellStep + RULE.dotStep, 2 * RULE.dotStep];
const segD = (px, py, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};
/** Cut a line into dashes that begin and end on a dash, so it meets what it touches. */
export function dashes([a, b]) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round((L + RULE.dashGap) / (RULE.dash + RULE.dashGap)));
  const dash = (L - (n - 1) * RULE.dashGap) / n, at = (s) => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L];
  return Array.from({ length: n }, (_, i) => [at(i * (dash + RULE.dashGap)), at(i * (dash + RULE.dashGap) + dash)]);
}
/** Every line as short straight pieces with a width and height. */
export const pieces = (sheet) => sheet.lines.flatMap((l) => {
  const segs = l.pts.slice(1).map((p, i) => [l.pts[i], p]);
  return (l.dashed ? segs.flatMap(dashes) : segs).map((s) => ({ s, w: l.w, h: l.h, id: l.id }));
});

/** Put each label near its anchor, RULE.gap clear of everything. If the word finds no room, a short sign goes there and the word into the key. */
export function layout(sheet) {
  const segs = pieces({ lines: sheet.lines.map((l) => ({ ...l, dashed: false })) }), placed = [], key = [], notes = [];
  const clear = (x, y, w, h) => {
    const r = RULE.dot.r, x0 = x - r, y0 = y - r, x1 = x + w + r, y1 = y + h + r;
    if (x0 < RULE.margin || y0 < RULE.margin || x1 > sheet.w - RULE.margin || y1 > sheet.h - RULE.margin) return -1;
    let m = 99; const nx = Math.ceil(x1 - x0), ny = Math.ceil(y1 - y0);   // one test point for each millimetre; stop at the first that is too close
    for (const { s, w: lw } of segs) for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) {
      m = Math.min(m, segD(x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny, ...s) - lw / 2);
      if (m < RULE.gap) return m; }
    for (const { s } of segs) for (const [px, py] of s) if (px > x0 && px < x1 && py > y0 && py < y1) m = -1;
    for (const p of placed) m = Math.min(m, Math.hypot(Math.max(p.x0 - x1, x0 - p.x1, 0), Math.max(p.y0 - y1, y0 - p.y1, 0)));
    return m;
  };
  const find = (cells, at, far, side) => {
    const [w, h] = sizeOf(cells); let best = null;
    for (let gy = -far; gy <= far; gy++) for (let gx = -far - w; gx <= far; gx++) {
      const x = at[0] + gx, y = at[1] + gy - h / 2, near = Math.hypot(Math.max(x - at[0], at[0] - x - w, 0), Math.max(y - at[1], at[1] - y - h, 0));
      if (near > far) continue;
      if (side === 'below' && y < at[1] || side === 'above' && y + h > at[1] || side === 'right' && x < at[0]) continue;
      if (clear(x, y, w, h) >= RULE.gap) { const cost = near + 0.05 * Math.hypot(x + w / 2 - at[0], y + h / 2 - at[1]); if (!best || cost < best.cost) best = { x, y, w, h, cost }; }
    }
    return best;
  };
  const put = (label, cells, b) => { const r = RULE.dot.r;
    placed.push({ ...label, cells, x: b.x, y: b.y, x0: b.x - r, y0: b.y - r, x1: b.x + b.w + r, y1: b.y + b.h + r }); };
  sheet.labels.forEach((label) => {
    const { cells, unknown } = toBraille(label.text);
    if (unknown.length) notes.push({ rule: 'letters', label: label.text, unknown });
    const spot = find(cells, label.at, label.far ?? 9, label.side);
    if (spot) return put(label, cells, spot);
    const sign = toBraille(String(key.length + 1)).cells, small = find(sign, label.at, 14, label.side);
    if (!small) return notes.push({ rule: 'no-room', label: label.text });
    put({ ...label, sign: key.length + 1 }, sign, small); key.push({ sign: key.length + 1, text: label.text, cells });
  });
  return { ...sheet, placed, key, notes, dots: placed.flatMap((p) => dotsOf(p.cells, p.x, p.y)) };
}

/** Height above the plate on a grid, for the eye and for the fingertip. */
export function heights(sheet, res) {
  const W = Math.round(sheet.w / res), H = Math.round(sheet.h / res), z = new Float32Array(W * H);
  const stamp = (x0, y0, x1, y1, f) => { for (let j = Math.max(0, y0 / res | 0); j < Math.min(H, y1 / res + 1); j++)
    for (let i = Math.max(0, x0 / res | 0); i < Math.min(W, x1 / res + 1); i++) { const v = f((i + .5) * res, (j + .5) * res); if (v > z[j * W + i]) z[j * W + i] = v; } };
  for (const { s, w, h } of pieces(sheet)) { const e = w / 2, [a, b] = s;
    stamp(Math.min(a[0], b[0]) - e, Math.min(a[1], b[1]) - e, Math.max(a[0], b[0]) + e, Math.max(a[1], b[1]) + e, (x, y) => { const t = segD(x, y, a, b) / e; return t < 1 ? h * Math.min(1, (1 - t) * 3) : 0; }); }
  for (const [cx, cy] of sheet.dots || []) { const { r, h } = RULE.dot; stamp(cx - r, cy - r, cx + r, cy + r, (x, y) => { const t = Math.hypot(x - cx, y - cy) / r; return t < 1 ? h * Math.sqrt(1 - t * t) : 0; }); }
  return { z, W, H, res };
}

/** What reaches the finger: skin does not follow fine detail. sigma is set so that a row of bars `acuity` mm wide and as far apart keeps a fifth of its swing.
 *  1.25 mm is the anchor used here: braille dots stand 2.5 mm apart, and readers do tell them apart. */
export function felt({ z, W, H, res }, acuity) {
  const sigma = 2 * acuity * Math.sqrt(-Math.log(0.2) / (2 * Math.PI ** 2)) / res, R = Math.ceil(sigma * 3), k = [];
  for (let i = -R; i <= R; i++) k.push(Math.exp(-i * i / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b), pass = (src, dx, dy) => { const o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = 0; for (let i = -R; i <= R; i++) { const X = x + i * dx, Y = y + i * dy; if (X >= 0 && Y >= 0 && X < W && Y < H) v += src[Y * W + X] * k[i + R]; } o[y * W + x] = v / sum; } return o; };
  return { z: pass(pass(z, 1, 0), 0, 1), W, H, res };
}

const { line, thin } = RULE;
/** A triangle with an altitude: solid sides, a lower dashed altitude, and one large right-angle mark on the roomier side. */
export function triangle({ A = [22, 82], B = [132, 82], C = [58, 20], top = 'शीर्ष', base = 'आधार', height = 'ऊँचाई' } = {}) {
  const F = [C[0], A[1]], q = 9, side = Math.sign(B[0] - F[0]) * (Math.abs(B[0] - F[0]) > Math.abs(F[0] - A[0]) ? 1 : -1);
  return { w: 150, h: 108, lines: [
    { id: 'sides', pts: [A, B, C, A], ...line }, { id: 'altitude', pts: [C, [F[0], F[1] - q - 6]], ...thin, dashed: true },
    { id: 'foot', pts: [[F[0], F[1] - q - 1.6], F], ...thin },   // whole beside the mark, so that no dash ends next to it
    { id: 'right-angle', pts: [[F[0] + side * q, F[1]], [F[0] + side * q, F[1] - q], [F[0], F[1] - q]], ...thin }],
    labels: [{ text: top, at: C, side: 'above' }, { text: base, at: [(A[0] + B[0]) / 2, A[1]], side: 'below' }, { text: height, at: [F[0], (C[1] + 2 * A[1]) / 3 - 8], side: 'right' }] };
}
/** The same figure as a printed textbook draws it, raised without any thought: thin lines, a tiny mark, words that touch. Not made with layout(). */
export function asPrinted() {
  const t = triangle(), l = { w: 0.5, h: 0.5 }, [A, B, C] = [[22, 82], [132, 82], [58, 20]];
  const word = (s, x, y) => dotsOf(toBraille(s).cells, x, y);
  return { ...t, placed: [], key: [], notes: [], lines: [{ id: 'sides', pts: [A, B, C, A], ...l }, { id: 'altitude', pts: [C, [58, 82]], ...l }, { id: 'right-angle', pts: [[61, 82], [61, 79], [58, 79]], ...l },
    ...Array.from({ length: 34 }, (_, i) => ({ id: 'hatch', pts: [[60 + i * 2, 81], [60 + i * 2, 22 + i * 1.72]], w: 0.4, h: 0.4 })).filter((x) => x.pts[1][1] < 80)],
    dots: [...word('शीर्ष', 55, 13), ...word('आधार', 66, 84), ...word('ऊँचाई', 59.5, 52)] };
}
