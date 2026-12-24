// Shape -> closed solid -> STL, then measured again from the finished mesh, and sliced to see how long it prints.
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import Module from 'manifold-3d';
import { layout, triangle, pieces, RULE } from './core.js';
const wasm = await Module(); wasm.setup(); const { Manifold, CrossSection } = wasm;
const sheet = layout(triangle()), top = RULE.plate, sink = 0.2;
const flip = ([x, y]) => [x, sheet.h - y];

const bar = ({ s, w, h }) => {                       // flat foot, sloping shoulders: two stacked hulls, no sharp edge under the finger
  const at = (r, z, t) => s.map((p) => Manifold.cylinder(t, r, r, 24).translate([...flip(p), z]));
  return Manifold.hull([...at(w / 2, top - sink, sink + h * 0.55), ...at(w / 2 - 0.3, top, h)]);
};
const { r, h } = RULE.dot, R = (r * r + h * h) / (2 * h);
const dome = Manifold.sphere(R, 32).translate([0, 0, h - R]).intersect(Manifold.cylinder(h + sink, r, r, 32).translate([0, 0, -sink]));
const plate = CrossSection.square([sheet.w - 6, sheet.h - 6]).offset(3, 'Round').translate([3, 3]).extrude(top);
const corner = Manifold.cube([12, 12, 9], true).rotate([0, 0, 45]).translate([0, sheet.h, 0]);   // top left corner cut off: which way is up
const solid = Manifold.union([plate, ...pieces(sheet).map(bar), ...sheet.dots.map((p) => dome.translate([...flip(p), top]))]).subtract(corner);

const m = solid.getMesh(), P = (i) => [0, 1, 2].map((k) => m.vertProperties[i * m.numProp + k]), T = m.triVerts;
const stl = Buffer.alloc(84 + T.length / 3 * 50); stl.writeUInt32LE(T.length / 3, 80);
for (let t = 0, o = 84; t < T.length; t += 3, o += 50) [0, 0, 0, ...P(T[t]), ...P(T[t + 1]), ...P(T[t + 2])].forEach((v, i) => stl.writeFloatLE(v, o + i * 4));
mkdirSync('out', { recursive: true }); writeFileSync('out/triangle.stl', stl);

// --- From here on only the file is used. ---
const f = readFileSync('out/triangle.stl'), n = f.readUInt32LE(80), tri = [];
for (let i = 0; i < n; i++) tri.push([0, 1, 2].map((v) => [0, 1, 2].map((k) => f.readFloatLE(84 + i * 50 + 12 + v * 12 + k * 4))));
const edges = new Map(), k = (p) => p.join();
for (const t of tri) for (let i = 0; i < 3; i++) { const a = k(t[i]), b = k(t[(i + 1) % 3]); if (a === b) continue;
  edges.set(`${a}|${b}`, (edges.get(`${a}|${b}`) || 0) + 1); }
let open = 0; for (const [e, c] of edges) { const [a, b] = e.split('|'); if ((edges.get(`${b}|${a}`) || 0) !== c) open++; }
// Cut the mesh at a height, paint the cut on a 0.1 mm grid, find separate islands and the gaps between them.
const res = 0.1, W = sheet.w / res, H = sheet.h / res;
function islands(z) {
  const rows = Array.from({ length: H }, () => []);
  for (const t of tri) { const c = []; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3]; if ((a[2] < z) !== (b[2] < z)) { const s = (z - a[2]) / (b[2] - a[2]); c.push([a[0] + s * (b[0] - a[0]), a[1] + s * (b[1] - a[1])]); } }
    if (c.length < 2) continue; const [a, b] = c[0][1] < c[1][1] ? c : [c[1], c[0]];
    for (let j = Math.max(0, Math.ceil(a[1] / res - .5)); (j + .5) * res < b[1] && j < H; j++) rows[j].push(a[0] + ((j + .5) * res - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
  const g = new Int32Array(W * H).fill(-1);
  rows.forEach((x, j) => { x.sort((a, b) => a - b); for (let i = 0; i + 1 < x.length; i += 2) for (let u = Math.ceil(x[i] / res - .5); (u + .5) * res < x[i + 1]; u++) g[j * W + u] = 0; });
  const list = []; for (let s = 0; s < g.length; s++) if (g[s] === 0) { const id = list.length + 1, q = [s], edge = []; g[s] = id; let area = 0;
    while (q.length) { const p = q.pop(); area++; let rim = false; for (const o of [1, -1, W, -W]) { if (g[p + o] === 0) { g[p + o] = id; q.push(p + o); } else if (g[p + o] === -1) rim = true; } if (rim) edge.push([p % W, p / W | 0]); }
    list.push({ area: area * res * res, edge }); }
  return list;
}
const cut = islands(top + 0.3), isDot = (i) => i.area < 2.2, near = (a, b) => { let m = 1e9; for (const p of a.edge) for (const q of b.edge) m = Math.min(m, (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2); return Math.sqrt(m) * res; };
const bars = cut.filter((i) => !isDot(i)), dots = cut.filter(isDot); let barGap = 99, dotGap = 99;
bars.forEach((a, i) => { bars.slice(i + 1).forEach((b) => barGap = Math.min(barGap, near(a, b))); dots.forEach((b) => dotGap = Math.min(dotGap, near(a, b))); });

const slice = (file, extra = []) => { execFileSync('prusa-slicer', ['-g', file, '-o', 'out/t.gcode', '--layer-height', '0.2', '--first-layer-height', '0.2', '--fill-density', '20%', '--fill-pattern', 'rectilinear', '--nozzle-diameter', '0.4', '--filament-diameter', '1.75', '--bed-shape', '0x0,220x0,220x220,0x220', '--center', '110,110', '--skirts', '0', '--gcode-flavor', 'marlin2',
  '--perimeter-speed', '120', '--external-perimeter-speed', '60', '--infill-speed', '150', '--solid-infill-speed', '150', '--top-solid-infill-speed', '80', '--first-layer-speed', '40', '--filament-density', '1.24', ...extra], { stdio: 'pipe' });
  const g = readFileSync('out/t.gcode', 'utf8'); return { time: /normal mode\) = (.*)/.exec(g)?.[1], grams: +/filament used \[g\] = ([\d.]+)/.exec(g)?.[1] }; };
const result = { labels: sheet.placed.map((p) => p.sign ? `${p.sign}: ${p.text}` : p.text), key: sheet.key.map((x) => x.text), notes: sheet.notes, triangles: n, openEdges: open, manifoldStatus: solid.status(), volume_cm3: +(solid.volume() / 1000).toFixed(1),
  highest_mm: +(Math.max(...tri.flat().map((p) => p[2])) - top).toFixed(2), islands: { bars: bars.length, dots: dots.length, expectedDots: sheet.dots.length }, smallestGap_mm: { bars: +barGap.toFixed(1), dotsToLines: +dotGap.toFixed(1) }, print: slice('out/triangle.stl'),
  quick: slice('out/triangle.stl', ['--layer-height', '0.3', '--first-layer-height', '0.3', '--perimeter-speed', '200', '--external-perimeter-speed', '120', '--infill-speed', '250', '--solid-infill-speed', '250', '--top-solid-infill-speed', '150', '--first-layer-speed', '60', '--extrusion-width', '0.55', '--default-acceleration', '3000', '--machine-max-acceleration-extruding', '5000', '--machine-max-feedrate-x', '300', '--machine-max-feedrate-y', '300', '--top-solid-layers', '1', '--bottom-solid-layers', '1', '--scale', '1']) };
result.standing = slice('out/triangle.stl', ['--rotate-x', '75', '--brim-width', '6']);   // leaning back 15 degrees, for smoother braille
// The same lines without a plate, cut off flat, to print straight onto a sheet of paper.
const loose = solid.trimByPlane([0, 0, 1], top), lm = loose.getMesh(), LP = (i) => [0, 1, 2].map((q) => lm.vertProperties[i * lm.numProp + q] - (q === 2 ? top : 0)), L = lm.triVerts, lb = Buffer.alloc(84 + L.length / 3 * 50);
lb.writeUInt32LE(L.length / 3, 80); for (let t = 0, o = 84; t < L.length; t += 3, o += 50) [0, 0, 0, ...LP(L[t]), ...LP(L[t + 1]), ...LP(L[t + 2])].forEach((v, i) => lb.writeFloatLE(v, o + i * 4));
writeFileSync('out/triangle-on-paper.stl', lb); result.onPaper = slice('out/triangle-on-paper.stl');
writeFileSync('out/result.json', JSON.stringify(result, null, 1)); console.log(result);
