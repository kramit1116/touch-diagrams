// Every rule, checked again on the finished mesh and not on the intentions: the solid is cut just above the plate,
// the separate islands of the cut are found, and the gaps between them measured.
import type { LaidOut } from './layout';
import type { Mesh } from './solid';
import { RULES } from './sheet';

/** How many edges are not shared by exactly two triangles running opposite ways. 0 for a closed solid. */
export function openEdges({ triangles }: Mesh): number {
  const edges = new Map<string, number>();
  const key = (i: number) => `${triangles[i]},${triangles[i + 1]},${triangles[i + 2]}`;
  for (let t = 0; t < triangles.length; t += 9) for (let i = 0; i < 3; i++) {
    const a = key(t + i * 3), b = key(t + ((i + 1) % 3) * 3);
    if (a !== b) edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) ?? 0) + 1);
  }
  let open = 0;
  for (const [e, c] of edges) {
    const [a, b] = e.split('|');
    if ((edges.get(`${b}|${a}`) ?? 0) !== c) open++;
  }
  return open;
}

export interface Island { area: number; cx: number; cy: number; rim: [number, number][] }

/** The separate things a finger meets at height z, on a grid of `res` mm. y runs down, as on the sheet. */
export function islands({ triangles }: Mesh, w: number, h: number, z: number, res = 0.1): Island[] {
  const W = Math.round(w / res), H = Math.round(h / res);
  const rows: number[][] = Array.from({ length: H }, () => []);
  for (let t = 0; t < triangles.length; t += 9) {
    const cut: [number, number][] = [];
    for (let i = 0; i < 3; i++) {
      const a = t + i * 3, b = t + ((i + 1) % 3) * 3;
      if (triangles[a + 2] < z !== triangles[b + 2] < z) {
        const s = (z - triangles[a + 2]) / (triangles[b + 2] - triangles[a + 2]);
        cut.push([triangles[a] + s * (triangles[b] - triangles[a]), h - (triangles[a + 1] + s * (triangles[b + 1] - triangles[a + 1]))]);
      }
    }
    if (cut.length < 2) continue;
    const [a, b] = cut[0][1] < cut[1][1] ? cut : [cut[1], cut[0]];
    for (let j = Math.max(0, Math.ceil(a[1] / res - 0.5)); (j + 0.5) * res < b[1] && j < H; j++) rows[j].push(a[0] + (((j + 0.5) * res - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
  }
  const grid = new Int32Array(W * H).fill(-1);
  rows.forEach((x, j) => {
    x.sort((a, b) => a - b);
    for (let i = 0; i + 1 < x.length; i += 2) for (let u = Math.ceil(x[i] / res - 0.5); (u + 0.5) * res < x[i + 1]; u++) grid[j * W + u] = 0;
  });
  const out: Island[] = [];
  for (let start = 0; start < grid.length; start++) {
    if (grid[start] !== 0) continue;
    const id = out.length + 1, queue = [start], rim: [number, number][] = [];
    grid[start] = id;
    let n = 0, sx = 0, sy = 0;
    while (queue.length) {
      const p = queue.pop()!;
      n++; sx += p % W; sy += Math.floor(p / W);
      let edge = false;
      for (const o of [1, -1, W, -W]) {
        if (grid[p + o] === 0) { grid[p + o] = id; queue.push(p + o); }
        else if (grid[p + o] === -1) edge = true;
      }
      if (edge) rim.push([((p % W) + 0.5) * res, (Math.floor(p / W) + 0.5) * res]);
    }
    out.push({ area: n * res * res, cx: (sx / n + 0.5) * res, cy: (sy / n + 0.5) * res, rim });
  }
  return out;
}

const between = (a: Island, b: Island) => {
  let m = Infinity;
  for (const [x, y] of a.rim) for (const [u, v] of b.rim) m = Math.min(m, (x - u) ** 2 + (y - v) ** 2);
  return Math.sqrt(m);
};

export interface Measured {
  openEdges: number;
  highest: number;
  lineIslands: number;
  dots: number;
  /** Smallest free space, in mm: between two lines, between braille and a line, between two words. */
  gaps: { lines: number; brailleToLines: number; words: number };
}

export function measure(mesh: Mesh, sheet: LaidOut): Measured {
  const all = islands(mesh, sheet.w, sheet.h, RULES.plate + 0.3);
  const isDot = (i: Island) => i.area < 2.2;
  const lines = all.filter((i) => !isDot(i)), dots = all.filter(isDot);
  const word = (d: Island) => sheet.placed.findIndex((p) => d.cx >= p.box.x0 && d.cx <= p.box.x1 && d.cy >= p.box.y0 && d.cy <= p.box.y1);
  const gaps = { lines: Infinity, brailleToLines: Infinity, words: Infinity };
  lines.forEach((a, i) => {
    for (const b of lines.slice(i + 1)) gaps.lines = Math.min(gaps.lines, between(a, b));
    for (const d of dots) gaps.brailleToLines = Math.min(gaps.brailleToLines, between(a, d));
  });
  dots.forEach((a, i) => { for (const b of dots.slice(i + 1)) if (word(a) !== word(b)) gaps.words = Math.min(gaps.words, between(a, b)); });
  let highest = 0;
  for (let i = 2; i < mesh.triangles.length; i += 3) highest = Math.max(highest, mesh.triangles[i]);
  return { openEdges: openEdges(mesh), highest: highest - RULES.plate, lineIslands: lines.length, dots: dots.length, gaps };
}
