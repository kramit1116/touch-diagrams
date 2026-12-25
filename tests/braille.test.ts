import { describe, expect, it } from 'vitest';
import { asUnicode, signs, toBraille } from '../src/core/braille';
import rows from './fixtures/braille.json';

describe('braille', () => {
  it('is what liblouis writes, for 200 Hindi and 60 English words', () => {
    const count = (lang: string) => (rows as string[][]).filter((r) => r[0] === lang).length;
    expect(count('hi')).toBeGreaterThanOrEqual(200);
    expect(count('en')).toBeGreaterThanOrEqual(60);
    const wrong = (rows as string[][]).map(([lang, word, ref]) => ({ lang, word, ref, ours: asUnicode(toBraille(word, lang as 'hi').cells), unknown: toBraille(word, lang as 'hi').unknown }))
      .filter((r) => r.ref !== r.ours || r.unknown.length);
    expect(wrong).toEqual([]);
  });

  it('never drops a letter in silence', () => {
    expect(toBraille('a@b').unknown).toEqual(['@']);
  });

  it('takes a sign from the first cells of the word, never ending on a cell that only announces the next', () => {
    expect(signs('शीर्षलंब')[0].letters).toBe('श');
    expect(signs('त्रिभुज')[0].cells.length).toBe(2); // the halant cell cannot stand alone
    expect(signs('5 सेमी')[0].cells.length).toBe(2);
    expect(signs('Delhi')[0].cells.length).toBe(2);
  });
});
