// Print as pictures, drawn by the browser: it shapes Hindi properly, which a PDF writer of our own would not.
import type { Picture } from '../core/pdf';

const PER_MM = 12; // about 300 dots to the inch

export function printed(text: string, size: number, wide: number): Picture {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = `${size * PER_MM}px "Anek Devanagari", sans-serif`;
  c.font = font;
  const max = wide * PER_MM, fits = (s: string) => c.measureText(s).width <= max;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (fits(next)) { line = next; continue; }
    if (line) lines.push(line);
    line = '';
    // A word longer than a line is broken between letters, never through one.
    for (const { segment } of new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(word)) {
      if (line && !fits(line + segment)) { lines.push(line); line = ''; }
      line += segment;
    }
  }
  lines.push(line);
  // Each line is as tall as its own ink: Hindi's upper and lower signs reach further than the letters' box.
  const inks = lines.map((l) => c.measureText(l));
  const up = inks.map((m) => Math.ceil(Math.max(m.actualBoundingBoxAscent, size * PER_MM * 0.8)) + 3);
  const down = inks.map((m) => Math.ceil(Math.max(m.actualBoundingBoxDescent, size * PER_MM * 0.3)) + 3);
  const left = Math.ceil(Math.max(0, ...inks.map((m) => m.actualBoundingBoxLeft))) + 3;
  canvas.width = Math.max(1, Math.ceil(Math.max(...inks.map((m) => Math.max(m.width, m.actualBoundingBoxRight)))) + left + 3);
  canvas.height = up.reduce((s, v, i) => s + v + down[i], 0);
  c.font = font;
  c.textBaseline = 'alphabetic';
  let y = 0;
  lines.forEach((l, i) => { c.fillText(l, left, y + up[i]); y += up[i] + down[i]; });
  const data = c.getImageData(0, 0, canvas.width, canvas.height).data;
  const ink = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < ink.length; i++) ink[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  return { width: canvas.width, height: canvas.height, ink, mm: { w: canvas.width / PER_MM, h: canvas.height / PER_MM } };
}
