// Print as pictures, drawn by the browser: it shapes Hindi properly, which a PDF writer of our own would not.
import type { Picture } from '../core/pdf';

const PER_MM = 12; // about 300 dots to the inch

export function printed(text: string, size: number, wide: number): Picture {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true })!;
  const font = `${size * PER_MM}px "Anek Devanagari", sans-serif`;
  c.font = font;
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (line && c.measureText(next).width > wide * PER_MM) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  const step = Math.round(size * PER_MM * 1.45);
  canvas.width = Math.max(1, Math.ceil(Math.max(...lines.map((l) => c.measureText(l).width))) + 4);
  canvas.height = step * lines.length;
  c.font = font;
  c.textBaseline = 'middle';
  lines.forEach((l, i) => c.fillText(l, 2, step * (i + 0.5)));
  const data = c.getImageData(0, 0, canvas.width, canvas.height).data;
  const ink = new Uint8Array(canvas.width * canvas.height);
  for (let i = 0; i < ink.length; i++) ink[i] = data[i * 4 + 3] > 110 ? 1 : 0;
  return { width: canvas.width, height: canvas.height, ink, mm: { w: canvas.width / PER_MM, h: canvas.height / PER_MM } };
}
