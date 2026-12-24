// Diagrams made as sheets and not as pictures.
import { RULES, type Point, type Sheet } from './sheet';

export interface TriangleWords { top?: string; base?: string; height?: string; lang?: 'hi' | 'en' }

/** A triangle with its height: solid sides, a quieter dashed height, and one large right-angle mark on the roomier side. */
export function triangle({ A = [22, 82] as Point, B = [132, 82] as Point, C = [58, 20] as Point, lang = 'hi' as const, ...words }: TriangleWords & { A?: Point; B?: Point; C?: Point } = {}): Sheet {
  const w = lang === 'hi' ? { top: 'शीर्ष', base: 'आधार', height: 'ऊँचाई' } : { top: 'vertex', base: 'base', height: 'height' };
  const F: Point = [C[0], A[1]], q = RULES.markSide, side = B[0] - F[0] >= F[0] - A[0] ? 1 : -1;
  return {
    w: RULES.sheet.w, h: RULES.sheet.h,
    lines: [
      { id: 'base', name: { hi: 'आधार', en: 'base' }, pts: [A, B], weight: 'definite' },
      { id: 'sides', name: { hi: 'दो भुजाएँ', en: 'the other two sides' }, pts: [B, C, A], weight: 'definite' },
      { id: 'height', name: { hi: 'ऊँचाई, टूटी रेखा', en: 'height, dashed' }, pts: [C, [F[0], F[1] - q - 6]], weight: 'quiet', dashed: true },
      // Whole beside the mark, so that no dash ends next to it.
      { id: 'foot', name: { hi: 'ऊँचाई का निचला सिरा', en: 'foot of the height' }, pts: [[F[0], F[1] - q - 1.6], F], weight: 'quiet', mark: true },
      { id: 'right-angle', name: { hi: 'समकोण का निशान', en: 'right-angle mark' }, pts: [[F[0] + side * q, F[1]], [F[0] + side * q, F[1] - q], [F[0], F[1] - q]], weight: 'quiet', mark: true },
    ],
    labels: [
      { id: 'top', name: { hi: 'शीर्ष का नाम', en: 'name of the vertex' }, text: words.top ?? w.top, at: C, side: 'above' },
      { id: 'base', name: { hi: 'आधार का नाम', en: 'name of the base' }, text: words.base ?? w.base, at: [(A[0] + B[0]) / 2, A[1]], side: 'below' },
      { id: 'height', name: { hi: 'ऊँचाई का नाम', en: 'name of the height' }, text: words.height ?? w.height, at: [F[0], (C[1] + 2 * A[1]) / 3 - 8], side: side === 1 ? 'right' : 'left' },
    ],
  };
}
