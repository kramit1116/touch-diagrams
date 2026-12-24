// Height above the plate on a grid, for the eye and for one fingertip.
import type { LaidOut } from './layout';
import { RULES, pieces, pointSegment, type Point } from './sheet';

export interface Field { z: Float32Array; W: number; H: number; res: number }

export function heights(sheet: LaidOut, res: number): Field {
  const W = Math.round(sheet.w / res), H = Math.round(sheet.h / res), z = new Float32Array(W * H);
  const stamp = (x0: number, y0: number, x1: number, y1: number, f: (p: Point) => number) => {
    for (let j = Math.max(0, Math.floor(y0 / res)); j < Math.min(H, y1 / res + 1); j++) {
      for (let i = Math.max(0, Math.floor(x0 / res)); i < Math.min(W, x1 / res + 1); i++) {
        const v = f([(i + 0.5) * res, (j + 0.5) * res]);
        if (v > z[j * W + i]) z[j * W + i] = v;
      }
    }
  };
  for (const { a, b, w, h } of pieces(sheet.lines).map((p) => (sheet.labels.length ? p : { ...p, w: 0.5, h: 0.5 }))) {
    const e = w / 2;
    stamp(Math.min(a[0], b[0]) - e, Math.min(a[1], b[1]) - e, Math.max(a[0], b[0]) + e, Math.max(a[1], b[1]) + e, (p) => {
      const t = pointSegment(p, a, b) / e;
      return t < 1 ? h * Math.min(1, (1 - t) * 3) : 0;
    });
  }
  const { r, h } = RULES.dot;
  for (const [cx, cy] of sheet.dots) {
    stamp(cx - r, cy - r, cx + r, cy + r, ([x, y]) => { const t = Math.hypot(x - cx, y - cy) / r; return t < 1 ? h * Math.sqrt(1 - t * t) : 0; });
  }
  return { z, W, H, res };
}

/**
 * What reaches the finger: skin does not follow fine detail. The blur is set so that a row of bars 1.25 mm wide and as
 * far apart keeps a fifth of its swing, because braille dots stand 2.5 mm apart and readers do tell them apart.
 * An estimate, not what a blind person feels.
 */
export const ACUITY = 1.25;

export function felt({ z, W, H, res }: Field, acuity = ACUITY): Field {
  const sigma = (2 * acuity * Math.sqrt(-Math.log(0.2) / (2 * Math.PI ** 2))) / res, R = Math.ceil(sigma * 3), k: number[] = [];
  for (let i = -R; i <= R; i++) k.push(Math.exp(-(i * i) / (2 * sigma * sigma)));
  const sum = k.reduce((a, b) => a + b);
  const pass = (src: Float32Array, dx: number, dy: number) => {
    const out = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = -R; i <= R; i++) {
        const X = x + i * dx, Y = y + i * dy;
        if (X >= 0 && Y >= 0 && X < W && Y < H) v += src[Y * W + X] * k[i + R];
      }
      out[y * W + x] = v / sum;
    }
    return out;
  };
  return { z: pass(pass(z, 1, 0), 0, 1), W, H, res };
}
