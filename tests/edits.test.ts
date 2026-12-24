import { describe, expect, it } from 'vitest';
import { apply, fresh, readEdits, writeEdits } from '../src/core/edits';
import { layout } from '../src/core/layout';

describe('what the teacher changes', () => {
  it('stays when the language changes and when saved and read again', () => {
    const e = fresh('circle');
    e.words.radius = 'त्रि';
    e.moved.tangent = [0, 4];
    e.removed.push('chord', 'label:chord');
    e.added.push({ id: 'new-1', kind: 'dashed', at: [20, 20, 40, 20] }, { id: 'new-2', kind: 'name', at: [100, 20], text: 'क' });
    for (const lang of ['hi', 'en'] as const) {
      const s = apply(readEdits(writeEdits(e)), lang);
      expect(s).toEqual(apply(e, lang));
      expect(s.lines.map((l) => l.id)).toContain('new-1');
      expect(s.lines.map((l) => l.id)).not.toContain('chord');
      expect(s.labels.find((l) => l.id === 'radius')!.text).toBe('त्रि');
      expect(s.lines.find((l) => l.id === 'tangent')!.pts[0]).toEqual([20, 94]);
      expect(layout(s).placed.some((p) => p.id === 'new-2')).toBe(true);
    }
  });

  it('refuses a file that is not a saved sheet, and nothing in one can leave the sheet', () => {
    for (const bad of ['', '{}', '[1]', '{"format":"touch-diagrams 1","diagram":"nope"}']) expect(() => readEdits(bad)).toThrow();
    const s = apply(readEdits('{"format":"touch-diagrams 1","diagram":"circle","moved":{"circle":[9999,-9999]},"added":[{"id":"<x>","kind":"line","at":[1]},{"id":"a","kind":"line","at":[-50,900,1e9,0]}]}'), 'en');
    expect(s.lines.flatMap((l) => l.pts).every(([x, y]) => x >= 0 && x <= 150 && y >= 0 && y <= 108)).toBe(true);
    expect(s.lines.some((l) => l.id === '<x>')).toBe(false);
  });
});
