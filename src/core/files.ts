// Braille text as a .brf file, and a solid as .3mf.
import { toBraille } from './braille';
import type { LaidOut } from './layout';
import type { Mesh } from './solid';
import { together } from './together';
import { describe as list, type Lang } from './words';

/** North American ASCII braille, which embossers read: the character for each set of dots. */
const ASCII = ' A1B\'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=';

export const toBrfLine = (cells: number[]) => cells.map((m) => ASCII[m]).join('');

/** Lines of at most `wide` cells, broken between words. */
export function wrap(text: string, wide = 32, lang?: Lang): number[][] {
  return wrapCells(text.split(/\s+/).filter(Boolean).map((word) => toBraille(word, lang).cells), wide);
}

/** Words already in cells, a blank between them, into lines. A word is broken only if it is longer than a line. */
export function wrapCells(words: number[][], wide: number): number[][] {
  const out: number[][] = [];
  let line: number[] = [];
  for (let cells of words.filter((w) => w.length)) {
    if (line.length && line.length + 1 + cells.length > wide) { out.push(line); line = []; }
    if (line.length) line.push(0);
    while (cells.length > wide - line.length) { out.push([...line, ...cells.slice(0, wide - line.length)]); cells = cells.slice(wide - line.length); line = []; }
    line.push(...cells);
  }
  if (line.length) out.push(line);
  return out;
}

export function brf(sheet: LaidOut, lang: Lang): string {
  const paragraphs = [
    ...(sheet.key.length ? [lang === 'hi' ? 'कुंजी' : 'Key', ...sheet.key.map((k) => `${k.sign} ${k.text}`), ''] : []),
    ...list(sheet, lang).map((d) => d.text.replace(/[।.]$/, '')), '',
    ...together(lang),
  ];
  // A letter we have no cells for is never left out without a word.
  const unknown = [...new Set(sheet.placed.map((p) => p.text).concat(sheet.key.map((k) => k.text)).flatMap((x) => toBraille(x, lang).unknown))];
  if (unknown.length) paragraphs.unshift(lang === 'hi' ? 'ध्यान दें: कुछ चिह्नों की ब्रेल इस फ़ाइल में नहीं है, उन्हें पढ़कर सुनाइए।' : 'Note: some signs have no braille in this file. Please read them aloud.', '');
  const lines = paragraphs.flatMap((p) => (p ? wrap(p, 32, lang).map(toBrfLine) : ['']));
  const pages: string[] = [];
  for (let i = 0; i < lines.length; i += 25) pages.push(lines.slice(i, i + 25).join('\r\n'));
  return pages.join('\r\n\f') + '\r\n';
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
export function crc32(b: Uint8Array) { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

/** A zip with nothing compressed and no dates: enough for 3MF. */
export function zip(files: [string, Uint8Array][]): Uint8Array {
  const parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let at = 0;
  const head = (size: number, fill: (v: DataView) => void) => { const b = new Uint8Array(size); fill(new DataView(b.buffer)); return b; };
  for (const [name, data] of files) {
    const n = new TextEncoder().encode(name), crc = crc32(data);
    const common = (v: DataView, o: number) => { v.setUint16(o, 20, true); v.setUint16(o + 8, 0x21, true); v.setUint32(o + 10, crc, true); v.setUint32(o + 14, data.length, true); v.setUint32(o + 18, data.length, true); v.setUint16(o + 22, n.length, true); };
    const local = head(30, (v) => { v.setUint32(0, 0x04034b50, true); common(v, 4); });
    central.push(head(46, (v) => { v.setUint32(0, 0x02014b50, true); v.setUint16(4, 20, true); common(v, 6); v.setUint32(42, at, true); }), n);
    parts.push(local, n, data);
    at += local.length + n.length + data.length;
  }
  const size = central.reduce((s, b) => s + b.length, 0);
  const end = head(22, (v) => { v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, at, true); });
  const all = [...parts, ...central, end], out = new Uint8Array(at + size + 22);
  let o = 0;
  for (const p of all) { out.set(p, o); o += p.length; }
  return out;
}

export function threemf({ triangles }: Mesh): Uint8Array {
  const ids = new Map<string, number>(), vertices: string[] = [], faces: string[] = [];
  for (let t = 0; t < triangles.length; t += 9) {
    const v = [0, 1, 2].map((i) => {
      const key = `x="${triangles[t + i * 3]}" y="${triangles[t + i * 3 + 1]}" z="${triangles[t + i * 3 + 2]}"`;
      let id = ids.get(key);
      if (id === undefined) { id = vertices.length; ids.set(key, id); vertices.push(`<vertex ${key}/>`); }
      return id;
    });
    if (v[0] !== v[1] && v[1] !== v[2] && v[0] !== v[2]) faces.push(`<triangle v1="${v[0]}" v2="${v[1]}" v3="${v[2]}"/>`);
  }
  const text = (s: string) => new TextEncoder().encode(`<?xml version="1.0" encoding="UTF-8"?>\n${s}`);
  return zip([
    ['[Content_Types].xml', text('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>')],
    ['_rels/.rels', text('<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>')],
    ['3D/3dmodel.model', text(`<model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><resources><object id="1" type="model"><mesh><vertices>${vertices.join('')}</vertices><triangles>${faces.join('')}</triangles></mesh></object></resources><build><item objectid="1"/></build></model>`)],
  ]);
}
