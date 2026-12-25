// Text to braille cells. A cell is a set of dots 1-6 as a bit mask: dot n is bit n-1.
// Hindi follows Bharati Braille 2.1 (NIEPVD draft for review, January 2026). English is UEB, uncontracted.

const d = (dots: number) => [...String(dots)].reduce((m, c) => (c === '0' ? m : m | (1 << (Number(c) - 1))), 0);
const CONS: Record<string, number> = { क: 13, ख: 46, ग: 1245, घ: 126, ङ: 346, च: 14, छ: 16, ज: 245, झ: 356, ञ: 25, ट: 23456, ठ: 2456, ड: 1246, ढ: 123456, ण: 3456, त: 2345, थ: 1456, द: 145, ध: 2346, न: 1345, प: 1234, फ: 124, ब: 12, भ: 45, म: 134, य: 13456, र: 1235, ल: 123, ळ: 456, व: 1236, श: 146, ष: 12346, स: 234, ह: 125 };
const VOWEL: Record<string, number[]> = { अ: [1], आ: [345], इ: [24], ई: [35], उ: [136], ऊ: [1256], ऋ: [5, 1235], ए: [15], ऐ: [34], ऑ: [1346], ओ: [135], औ: [246] };
const SIGN: Record<string, number[]> = { 'ा': [345], 'ि': [24], 'ी': [35], 'ु': [136], 'ू': [1256], 'ृ': [5, 1235], 'े': [15], 'ै': [34], 'ॉ': [1346], 'ो': [135], 'ौ': [246], 'ँ': [3], 'ं': [56], 'ः': [6] };
const LATIN = [1, 12, 14, 145, 15, 124, 1245, 125, 24, 245, 13, 123, 134, 1345, 135, 1234, 12345, 1235, 234, 2345, 136, 1236, 2456, 1346, 13456, 1356];
const PUNCT: Record<string, number> = { ' ': 0, '-': 36, ',': 2, '.': 256, '।': 256, '?': 236, ':': 25 };
/** Signs, as liblouis writes them in each language: [after a number or letter as much as alone]. */
const SIGNS: Record<'hi' | 'en', Record<string, number[]>> = {
  hi: { '(': [2356], ')': [2356], '+': [4, 346], '=': [46, 13], '%': [4, 25, 1234], '°': [56, 145, 1245], '/': [456, 34] },
  en: { '(': [5, 126], ')': [5, 345], '+': [5, 235], '=': [5, 2356], '%': [46, 356], '°': [45, 245], "'": [3], '/': [456, 34] },
};
const NUMBER = 3456, NUKTA = '\u093c', HALANT = '\u094d';

export interface Braille {
  cells: number[];
  /** Letters we have no cells for. Never dropped in silence: the page says so. */
  unknown: string[];
  /** For each cell, how many letters of the text had been read when it was complete. */
  reads: number[];
}

/** Which braille a text is in, when nobody says: Devanagari letters mean Bharati braille. */
export const langOf = (text: string): 'hi' | 'en' => (/[\u0900-\u097f]/.test(text) ? 'hi' : 'en');

export function toBraille(text: string, lang: 'hi' | 'en' = langOf(text)): Braille {
  const s = [...text.normalize('NFD').replace(/[\u200c\u200d]/g, '')];
  const cells: number[] = [], unknown: string[] = [], reads: number[] = [];
  let i = 0;
  const put = (...n: number[]) => { for (const x of n) { cells.push(d(x)); reads.push(i + 1); } };
  let number = false;
  const digitOf = (c = '') => (/[0-9]/.test(c) ? Number(c) : /[०-९]/.test(c) ? c.charCodeAt(0) - 0x966 : -1);
  for (; i < s.length; i++) {
    const c = s[i];
    const digit = digitOf(c);
    // A point or a comma between two digits is part of the number, which goes on without a new number sign.
    if (number && digitOf(s[i + 1]) >= 0 && (c === '.' || c === ',' || (c === '/' && lang === 'hi') || (c === ':' && lang === 'hi'))) {
      put(c === ',' ? 2 : c === '/' ? 34 : c === ':' ? 25 : lang === 'hi' ? 46 : 256);
      continue;
    }
    if (digit >= 0) {
      if (!number) put(NUMBER);
      number = true;
      put(LATIN[(digit + 9) % 10]);
      continue;
    }
    const afterNumber = number;
    number = false;
    if (c in CONS) {
      let cell = [CONS[c]], half = false;
      const three = s.slice(i, i + 3).join('');
      if (three === 'क्ष') { cell = [12345]; i += 2; }
      else if (three === 'ज्ञ') { cell = [156]; i += 2; }
      else if (s[i + 1] === NUKTA) { cell = c === 'ड' ? [12456] : c === 'ढ' ? [5, 12456] : [5, CONS[c]]; i++; }
      if (s[i + 1] === HALANT) { half = true; i++; } // the halant is written before its consonant
      put(...(half ? [4] : []), ...cell);
      if (!half && s[i + 1] in VOWEL && s[i + 1] !== 'अ') put(1); // a full vowel after a bare consonant: कई, not की
    } else if (c in VOWEL) put(...VOWEL[c]);
    else if (c in SIGN) put(...SIGN[c]);
    else if (/[a-z]/i.test(c)) {
      const capital = (j: number) => /[A-Z]/.test(s[j] ?? '');
      const lower = c.toLowerCase().charCodeAt(0) - 97;
      if (capital(i)) { if (!capital(i - 1)) put(6, ...(capital(i + 1) ? [6] : [])); }
      else if (afterNumber && lower < 10) put(56);
      put(LATIN[lower]);
    } else if (c in SIGNS[lang]) put(...SIGNS[lang][c]);
    else if (c in PUNCT) put(PUNCT[c]);
    else unknown.push(c);
  }
  return { cells, unknown, reads };
}

export const asUnicode = (cells: number[]) => cells.map((m) => String.fromCharCode(0x2800 + m)).join('');

/** Cells that only say something about the next one, so that no sign may end on them. */
const PREFIX = new Set([d(4), d(5), d(6), d(56), d(3456)]);

/**
 * Short signs for a word that has no room, taken from its own first cells: श for शीर्षलंब needs no learning.
 * Shortest first.
 */
export function signs(text: string, lang: 'hi' | 'en' = langOf(text)): { cells: number[]; letters: string }[] {
  const { cells, reads } = toBraille(text, lang);
  const letters = [...text.normalize('NFD')];
  const out: { cells: number[]; letters: string }[] = [];
  for (let n = 1; n < cells.length && out.length < 4; n++) {
    if (PREFIX.has(cells[n - 1]) || cells[n - 1] === 0) continue;
    out.push({ cells: cells.slice(0, n), letters: letters.slice(0, reads[n - 1]).join('').normalize('NFC') });
  }
  return out;
}
