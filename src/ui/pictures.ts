// Small pictures for the sighted teacher: the diagrams to choose from, each page as it will print, and the glue work.
import { A4, type Mark, type Picture } from '../core/pdf';
import type { Sheet } from '../core/sheet';

/** A diagram as a few strokes, to choose it by looking. */
export function thumbnail(sheet: Sheet): string {
  const lines = sheet.lines.map((l) => `<polyline points="${l.pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(',')).join(' ')}"${l.dashed ? ' stroke-dasharray="5 4"' : ''}/>`);
  return `<svg viewBox="0 0 ${sheet.w} ${sheet.h}" aria-hidden="true">${lines.join('')}</svg>`;
}

function stamp({ width, height, ink }: Picture, colour: number[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width; c.height = height;
  const img = new ImageData(width, height);
  for (let i = 0; i < ink.length; i++) if (ink[i]) img.data.set([colour[0] * 255, colour[1] * 255, colour[2] * 255, 255], i * 4);
  c.getContext('2d')!.putImageData(img, 0, 0);
  return c;
}

/** The first page, from the same marks the PDF is written from. */
export function preview(canvas: HTMLCanvasElement, marks: Mark[]) {
  const k = 2.6; // pixels to the millimetre: sharp at twice the size it is shown
  canvas.width = Math.round(A4.w * k); canvas.height = Math.round(A4.h * k);
  const c = canvas.getContext('2d')!;
  c.scale(k, k);
  c.lineCap = c.lineJoin = 'round';
  const css = (colour: number[]) => `rgb(${colour.map((v) => Math.round(v * 255)).join(' ')})`;
  for (const m of marks) {
    if (m.page !== 0) continue;
    if (m.kind === 'line') {
      c.strokeStyle = css(m.colour); c.lineWidth = Math.max(m.width, 0.5); c.setLineDash(m.dash ?? []);
      c.beginPath(); m.pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke();
    } else if (m.kind === 'dot') {
      c.fillStyle = css(m.colour); c.beginPath(); c.arc(m.at[0], m.at[1], m.r, 0, 7); c.fill();
    } else c.drawImage(stamp(m.picture, m.colour), m.at[0], m.at[1], m.picture.mm.w, m.picture.mm.h);
  }
}

/** Gluing: the cone squeezed along a grey line, the wet bead behind it, and a strip going into its dashed box. */
export function handDrawing(says: string): string {
  return `<svg class="hand" viewBox="0 0 190 150" role="img" aria-label="${says}" fill="none" stroke="#20271a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
<rect x="4" y="30" width="182" height="116" fill="#f4f5ee" stroke="none"/>
<path d="M22 126 H168" stroke="#8a8d86" stroke-width="3"/>
<path d="M22 126 H86" stroke="#20271a" stroke-width="9"/><path d="M22 126 H86" stroke="#fff" stroke-width="5"/>
<path d="M88 122 L112 62 L140 74 Z" fill="#e9dcc0"/>
<path d="M112 62 C112 46 140 42 148 58 C152 66 148 74 140 74" fill="#e9dcc0"/>
<path d="M186 34 C168 36 152 44 146 54 C136 50 122 56 120 66 C118 74 126 76 134 72 C130 80 114 82 110 90 C108 98 118 100 128 94 C142 92 162 82 186 70" fill="#d9a77f"/>
<rect x="24" y="52" width="46" height="24" stroke-dasharray="4 4"/>
<g transform="rotate(-8 50 36)"><rect x="28" y="24" width="46" height="24" fill="#fff"/><path d="M38 31h0M38 36h0M45 31h0M54 31h0M54 41h0M61 36h0" stroke-width="4"/></g>
<path d="M48 54 v8 m-4 -4 l4 4 l4 -4" stroke="#8f3214"/></svg>`;
}
