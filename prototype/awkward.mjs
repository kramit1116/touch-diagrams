// Does the layout keep its promises on 300 made-up triangles with short and long words?
import { layout, triangle, pieces, RULE } from './core.js';
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, words = ['क', 'आधार', 'ऊँचाई', 'शीर्षलंब', 'त्रिभुज की ऊँचाई', 'altitude', 'h'], pick = () => words[rnd() * words.length | 0];
const n = { onSheet: 0, inKey: 0, noRoom: 0, tooClose: 0 }; const N = 300;
for (let i = 0; i < N; i++) { const x0 = 12 + rnd() * 50, x1 = x0 + 45 + rnd() * 40, y = 60 + rnd() * 30;
  const r = layout(triangle({ A: [x0, y], B: [x1, y], C: [x0 + rnd() * (x1 - x0), y - 30 - rnd() * 25], top: pick(), base: pick(), height: pick() }));
  n.onSheet += r.placed.filter((p) => !p.sign).length; n.inKey += r.key.length; n.noRoom += r.notes.length;
  for (const [x, y2] of r.dots) for (const { s: [a, b], w } of pieces(r)) { const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y2 - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    if (Math.hypot(x - a[0] - u * dx, y2 - a[1] - u * dy) - w / 2 - RULE.dot.r < RULE.gap - 0.05) { n.tooClose++; break; } } }
console.log(N, 'triangles,', N * 3, 'labels', n);
