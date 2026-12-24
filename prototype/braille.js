// Text to braille cells (sets of dots 1-6, as a bit mask: dot n is bit n-1).
// Hindi follows Bharati Braille 2.1 (NIEPVD draft for review, January 2026). English is UEB, uncontracted.
const d = (s) => [...String(s)].reduce((m, c) => m | (1 << (c - 1)), 0);
const CONS = { क:13,ख:46,ग:1245,घ:126,ङ:346,च:14,छ:16,ज:245,झ:356,ञ:25,ट:23456,ठ:2456,ड:1246,ढ:123456,ण:3456,त:2345,थ:1456,द:145,ध:2346,न:1345,
  प:1234,फ:124,ब:12,भ:45,म:134,य:13456,र:1235,ल:123,ळ:456,व:1236,श:146,ष:12346,स:234,ह:125 };
const VOWEL = { अ:[1],आ:[345],इ:[24],ई:[35],उ:[136],ऊ:[1256],ऋ:[5,1235],ए:[15],ऐ:[34],ऑ:[1346],ओ:[135],औ:[246] };
const SIGN = { 'ा':[345],'ि':[24],'ी':[35],'ु':[136],'ू':[1256],'ृ':[5,1235],'े':[15],'ै':[34],'ॉ':[1346],'ो':[135],'ौ':[246],'ँ':[3],'ं':[56],'ः':[6] };
const LATIN = [1,12,14,145,15,124,1245,125,24,245,13,123,134,1345,135,1234,12345,1235,234,2345,136,1236,2456,1346,13456,1356];
const PUNCT = { ' ':[0], '-':[36], ',':[2], '.':[256], '।':[256], '?':[236], ':':[25] };
const NUM = 3456, NUKTA = '़', HALANT = '्';

export function toBraille(text) {
  const s = [...text.normalize('NFD').replace(/[\u200c\u200d]/g, '')], out = [], unknown = [];
  const put = (...n) => out.push(...n.map((x) => (x ? d(x) : 0)));
  let number = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i], digit = /[0-9]/.test(c) ? +c : /[०-९]/.test(c) ? c.charCodeAt(0) - 0x966 : -1;
    if (digit >= 0) { if (!number) put(NUM); number = true; put(LATIN[(digit + 9) % 10]); continue; }
    const afterNumber = number; number = false;
    if (CONS[c]) {
      let cell = [CONS[c]], half = false;
      const three = s.slice(i, i + 3).join('');
      if (three === 'क्ष') { cell = [12345]; i += 2; } else if (three === 'ज्ञ') { cell = [156]; i += 2; }
      else if (s[i + 1] === NUKTA) { cell = c === 'ड' ? [12456] : c === 'ढ' ? [5, 12456] : [5, CONS[c]]; i++; }
      if (s[i + 1] === HALANT) { half = true; i++; }        // halant is written before its consonant
      put(...(half ? [4] : []), ...cell);
      if (!half && VOWEL[s[i + 1]] && s[i + 1] !== 'अ') put(1);  // a full vowel after a bare consonant: कई, not की
    } else if (VOWEL[c]) put(...VOWEL[c]);
    else if (SIGN[c]) put(...SIGN[c]);
    else if (/[a-z]/i.test(c)) {
      const word = (j) => /[A-Z]/.test(s[j] || '');
      const lower = c.toLowerCase().charCodeAt(0) - 97;
      if (word(i)) { if (!word(i - 1)) put(6, ...(word(i + 1) ? [6] : [])); }
      else if (afterNumber && lower < 10) put(56);
      put(LATIN[lower]);
    } else if (PUNCT[c]) put(...PUNCT[c]);
    else unknown.push(c);
  }
  return { cells: out, unknown };
}
export const asUnicode = (cells) => cells.map((m) => String.fromCharCode(0x2800 + m)).join('');
