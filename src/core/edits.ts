// What a teacher has changed about a diagram, kept apart from the diagram itself: so that the other language keeps it,
// and so that the whole of it is a small file that can be given to another teacher.
import { DIAGRAMS } from './diagrams';
import { RULES, type Line, type Point, type Sheet } from './sheet';
import { triangle } from './templates';
import type { Lang } from './words';

export interface Edits {
  diagram: string;
  words: Record<string, string>;
  /** Only the triangle: its three corners. */
  corners: Point[];
  moved: Record<string, Point>;
  removed: string[];
  added: { id: string; kind: 'line' | 'dashed' | 'circle' | 'name'; at: number[]; text?: string }[];
}

export const fresh = (diagram = 'triangle'): Edits => ({ diagram, words: {}, corners: [[22, 82], [132, 82], [58, 20]], moved: {}, removed: [], added: [] });

const KINDS = { line: ['रेखा', 'line'], dashed: ['टूटी रेखा', 'dashed line'], circle: ['वृत्त', 'circle'], name: ['नाम', 'name'] } as const;
export const kindName = (k: keyof typeof KINDS, lang: Lang) => KINDS[k][lang === 'hi' ? 0 : 1];

const inX = (v: number) => Math.max(6, Math.min(RULES.sheet.w - 6, v));
const inY = (v: number) => Math.max(6, Math.min(RULES.sheet.h - 6, v));

export function apply(e: Edits, lang: Lang): Sheet {
  const d = DIAGRAMS.find((x) => x.id === e.diagram) ?? DIAGRAMS[0];
  const base = d.id === 'triangle' ? triangle({ lang, A: e.corners[0], B: e.corners[1], C: e.corners[2] }) : d.make(lang);
  const shift = (id: string, p: Point): Point => (e.moved[id] ? [inX(p[0] + e.moved[id][0]), inY(p[1] + e.moved[id][1])] : p);
  const gone = new Set(e.removed);
  const lines: Line[] = base.lines.filter((l) => !gone.has(l.id) && !(l.partOf && gone.has(l.partOf))).map((l) => ({ ...l, pts: l.pts.map((p) => shift(l.partOf ?? l.id, p)) }));
  const labels = base.labels.filter((l) => !gone.has(`label:${l.id}`)).map((l) => ({ ...l, text: e.words[l.id] ?? l.text }));
  for (const a of e.added) {
    const name = { hi: kindName(a.kind, 'hi'), en: kindName(a.kind, 'en') };
    const [x = 20, y = 20, u = 60, v = 20] = a.at;
    if (a.kind === 'name') labels.push({ id: a.id, name, text: e.words[a.id] ?? a.text ?? '', at: [inX(x), inY(y)] });
    else if (a.kind === 'circle') {
      const r = Math.max(5, Math.min(45, u));
      lines.push({ id: a.id, name, weight: 'definite', pts: Array.from({ length: 65 }, (_, i): Point => [inX(x + r * Math.cos((i * Math.PI) / 32)), inY(y + r * Math.sin((i * Math.PI) / 32))]) });
    } else lines.push({ id: a.id, name, weight: a.kind === 'dashed' ? 'quiet' : 'definite', dashed: a.kind === 'dashed', pts: [[inX(x), inY(y)], [inX(u), inY(v)]] });
  }
  return { ...base, lines, labels };
}

/** Reads a saved sheet; anything that is not one is refused. */
export function readEdits(text: string): Edits {
  const raw = JSON.parse(text) as Partial<Edits> & { format?: string };
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  const point = (p: unknown): p is Point => Array.isArray(p) && p.length === 2 && p.every(num);
  const id = (s: unknown): s is string => typeof s === 'string' && /^[a-z0-9:-]{1,40}$/.test(s);
  if (raw?.format !== 'touch-diagrams 1' || !DIAGRAMS.some((d) => d.id === raw.diagram)) throw new Error('not a saved sheet');
  const e = fresh(raw.diagram);
  if (Array.isArray(raw.corners) && raw.corners.length === 3 && raw.corners.every(point)) e.corners = raw.corners.map(([x, y]) => [inX(x), inY(y)]);
  for (const [k, v] of Object.entries(raw.words ?? {})) if (id(k) && typeof v === 'string') e.words[k] = v.slice(0, 40);
  for (const [k, v] of Object.entries(raw.moved ?? {})) if (id(k) && point(v)) e.moved[k] = v;
  e.removed = (raw.removed ?? []).filter(id).slice(0, 100);
  for (const a of (raw.added ?? []).slice(0, 40)) {
    if (a && id(a.id) && a.kind in KINDS && Array.isArray(a.at) && a.at.every(num)) e.added.push({ id: a.id, kind: a.kind, at: a.at.slice(0, 4), ...(typeof a.text === 'string' ? { text: a.text.slice(0, 40) } : {}) });
  }
  return e;
}

export const writeEdits = (e: Edits) => JSON.stringify({ format: 'touch-diagrams 1', ...e }, null, 1);
