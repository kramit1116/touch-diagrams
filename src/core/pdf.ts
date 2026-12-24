// A very small PDF writer: A4 pages in millimetres from the top left, lines, dots and one-colour pictures of words.
// Everything is drawn at true size, which is the whole point.

export interface Picture { width: number; height: number; /** One byte for each pixel, row by row: 1 where there is ink. */ ink: Uint8Array; mm: { w: number; h: number } }
export type Colour = [number, number, number];
export const BLACK: Colour = [0, 0, 0];

export type Mark =
  | { kind: 'line'; page: number; pts: [number, number][]; width: number; colour: Colour; dash?: [number, number]; tag?: string }
  | { kind: 'dot'; page: number; at: [number, number]; r: number; colour: Colour; hollow?: boolean; tag?: string }
  | { kind: 'picture'; page: number; at: [number, number]; picture: Picture; colour: Colour };

export const A4 = { w: 210, h: 297 };
const PT = 72 / 25.4;
const n = (v: number) => (Math.round(v * 1000) / 1000).toString();

async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Eight pixels to a byte, rows padded; a 0 bit is painted, as a PDF stencil wants. */
function stencil({ width, height, ink }: Picture): Uint8Array {
  const stride = Math.ceil(width / 8), out = new Uint8Array(stride * height).fill(255);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (ink[y * width + x]) out[y * stride + (x >> 3)] &= ~(0x80 >> (x & 7));
  return out;
}

export async function pdf(marks: Mark[]): Promise<Uint8Array> {
  const pages = Math.max(1, ...marks.map((m) => m.page + 1));
  const bodies: (string | { dict: string; stream: Uint8Array })[] = [];
  const add = (body: string | { dict: string; stream: Uint8Array }) => bodies.push(body);
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // the page list, once the pages are known
  const kids: number[] = [];
  for (let p = 0; p < pages; p++) {
    const ops: string[] = ['1 J 1 j'], images: string[] = [];
    const xy = ([x, y]: [number, number]) => `${n(x * PT)} ${n((A4.h - y) * PT)}`;
    for (const m of marks.filter((q) => q.page === p)) {
      if (m.kind === 'line') {
        ops.push(`${m.colour.join(' ')} RG ${n(m.width * PT)} w [${m.dash ? `${n(m.dash[0] * PT)} ${n(m.dash[1] * PT)}` : ''}] 0 d`);
        ops.push(`${xy(m.pts[0])} m ${m.pts.slice(1).map((q) => `${xy(q)} l`).join(' ')} S`);
      } else if (m.kind === 'dot') {
        const [x, y] = m.at, r = m.r, k = 0.5523 * r;
        const path = `${xy([x + r, y])} m ${xy([x + r, y + k])} ${xy([x + k, y + r])} ${xy([x, y + r])} c ${xy([x - k, y + r])} ${xy([x - r, y + k])} ${xy([x - r, y])} c ${xy([x - r, y - k])} ${xy([x - k, y - r])} ${xy([x, y - r])} c ${xy([x + k, y - r])} ${xy([x + r, y - k])} ${xy([x + r, y])} c`;
        ops.push(m.hollow ? `${m.colour.join(' ')} RG ${n(0.2 * PT)} w [] 0 d ${path} S` : `${m.colour.join(' ')} rg ${path} f`);
      } else {
        const { w, h } = m.picture.mm, data = await deflate(stencil(m.picture));
        const id = add({ dict: `/Type /XObject /Subtype /Image /ImageMask true /Width ${m.picture.width} /Height ${m.picture.height} /BitsPerComponent 1 /Filter /FlateDecode`, stream: data });
        images.push(`/I${id} ${id} 0 R`);
        ops.push(`q ${m.colour.join(' ')} rg ${n(w * PT)} 0 0 ${n(h * PT)} ${xy([m.at[0], m.at[1] + h])} cm /I${id} Do Q`);
      }
    }
    const content = add({ dict: '/Filter /FlateDecode', stream: await deflate(new TextEncoder().encode(ops.join('\n'))) });
    kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(A4.w * PT)} ${n(A4.h * PT)}] /Resources << /XObject << ${images.join(' ')} >> >> /Contents ${content} 0 R >>`));
  }
  bodies[1] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] >>`;

  const parts: Uint8Array[] = [], offsets: number[] = [];
  let at = 0;
  const put = (x: string | Uint8Array) => { const b = typeof x === 'string' ? new TextEncoder().encode(x) : x; parts.push(b); at += b.length; };
  put('%PDF-1.5\n%\u00e2\u00e3\u00cf\u00d3\n');
  bodies.forEach((body, i) => {
    offsets.push(at);
    if (typeof body === 'string') put(`${i + 1} 0 obj\n${body}\nendobj\n`);
    else { put(`${i + 1} 0 obj\n<< ${body.dict} /Length ${body.stream.length} >>\nstream\n`); put(body.stream); put('\nendstream\nendobj\n'); }
  });
  const xref = at;
  put(`xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(at);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
