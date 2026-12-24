// The sheet said in words: for a screen reader, for walking it with the keys, and for what was changed.
import type { LaidOut } from './layout';
import { RULES, dist, narrowAngles, pieces, pointSegment, tooClose, type Point, type Sheet } from './sheet';

export type Lang = 'hi' | 'en';

const cm = (mm: number) => (mm / 10).toFixed(1).replace(/\.0$/, '');

export function place(sheet: Sheet, [x, y]: Point, lang: Lang): string {
  const h = x < sheet.w / 3 ? 0 : x > (2 * sheet.w) / 3 ? 2 : 1, v = y < sheet.h / 3 ? 0 : y > (2 * sheet.h) / 3 ? 2 : 1;
  const hi = [['ऊपर बाईं ओर', 'ऊपर बीच में', 'ऊपर दाईं ओर'], ['बाईं ओर', 'बीच में', 'दाईं ओर'], ['नीचे बाईं ओर', 'नीचे बीच में', 'नीचे दाईं ओर']];
  const en = [['top left', 'top middle', 'top right'], ['left', 'middle', 'right'], ['bottom left', 'bottom middle', 'bottom right']];
  return (lang === 'hi' ? hi : en)[v][h];
}

/** One sentence for each thing on the sheet. */
export function describe(sheet: Sheet, lang: Lang): { id: string; text: string }[] {
  const hi = lang === 'hi', stop = hi ? '।' : '.';
  return sheet.lines.filter((l) => !l.id.startsWith('lead-') && !l.partOf).map((l) => {
    const name = l.name[lang];
    if (l.mark) return { id: l.id, text: `${name}, ${place(sheet, l.pts[1] ?? l.pts[0], lang)}${stop}` };
    const parts = [l, ...sheet.lines.filter((p) => p.partOf === l.id)];
    const last = parts[parts.length - 1].pts;
    const points = [...l.pts.slice(0, -1), last[last.length - 1]];
    const long = points.slice(1).reduce((n, p, i) => n + dist(points[i], p), 0);
    const at = points.map((p) => place(sheet, p, lang));
    const way = at.length > 2
      ? (hi ? `${at[0]} से ${at.slice(1, -1).join(', ')} होकर ${at[at.length - 1]} तक` : `from ${at[0]} by way of ${at.slice(1, -1).join(', ')} to ${at[at.length - 1]}`)
      : (hi ? `${at[0]} से ${at[1]} तक` : `from ${at[0]} to ${at[1]}`);
    return { id: l.id, text: `${name}: ${way}, ${cm(long)} ${hi ? 'सेमी' : 'cm'}${stop}` };
  });
}

/** What is under the finger at this point, or nothing. */
export function under(sheet: LaidOut, at: Point, lang: Lang): string {
  for (const p of sheet.placed) {
    if (at[0] > p.box.x0 - 1.5 && at[0] < p.box.x1 + 1.5 && at[1] > p.box.y0 - 1.5 && at[1] < p.box.y1 + 1.5) return lang === 'hi' ? `ब्रेल में लिखा है: ${p.sign ?? p.text}` : `braille: ${p.sign ?? p.text}`;
  }
  const names = new Set<string>();
  for (const piece of pieces(sheet.lines)) {
    if (pointSegment(at, piece.a, piece.b) <= piece.w / 2 + 1.5) names.add(sheet.lines.find((l) => l.id === piece.id)!.name[lang]);
  }
  return [...names].join(', ');
}

/** Where the next thing starts, for the N key: the things in order from the top. */
export function things(sheet: LaidOut, lang: Lang): { at: Point; text: string }[] {
  return [
    ...sheet.lines.map((l) => ({ at: l.pts[Math.floor((l.pts.length - 1) / 2)], text: l.name[lang] })),
    ...sheet.placed.map((p) => ({ at: [(p.box.x0 + p.box.x1) / 2, (p.box.y0 + p.box.y1) / 2] as Point, text: under(sheet, [(p.box.x0 + p.box.x1) / 2, (p.box.y0 + p.box.y1) / 2], lang) })),
  ].sort((a, b) => a.at[1] - b.at[1] || a.at[0] - b.at[0]);
}

/** `about` is "label:id" or "line:id": the two have ids of their own. */
export interface Message { text: string; about?: string; decide?: boolean }

/** What was changed for the fingers, and what only the teacher can decide. */
export function messages(sheet: LaidOut, lang: Lang): Message[] {
  const t = (hi: string, en: string) => (lang === 'hi' ? hi : en);
  const out: Message[] = [];
  for (const n of sheet.notes) {
    if (n.rule === 'letters') out.push({ about: `label:${n.id}`, decide: true, text: t(`“${n.label}” में ${n.unknown.join(' ')} की ब्रेल हमें नहीं आती। उसे बदलिए।`, `We have no braille for ${n.unknown.join(' ')} in “${n.label}”. Please change it.`) });
    else out.push({ about: `label:${n.id}`, decide: true, text: t(`“${n.label}” के लिए पन्ने पर जगह नहीं मिली। वह सिर्फ़ कुंजी में है।`, `There is no room for “${n.label}”. It is only in the key.`) });
  }
  const name = (id: string) => sheet.lines.find((l) => l.id === id)!.name[lang];
  for (const a of narrowAngles(sheet)) out.push({ about: `line:${a.first}`, decide: true, text: t(`${name(a.first)} और ${name(a.second)} ${a.degrees}° पर मिलती हैं। उँगली को यह एक मोटी रेखा लगेगी। एक कोना खिसकाइए।`, `${name(a.first)} and ${name(a.second)} meet at ${a.degrees}°. A finger will feel one thick line. Move a corner.`) });
  for (const c of tooClose(sheet.lines).slice(0, 3)) out.push({ about: `line:${c.second}`, decide: true, text: t(`${name(c.first)} और ${name(c.second)} के बीच सिर्फ़ ${c.mm} मिमी है। उँगली को ये एक लगेंगी। एक को दूर खिसकाइए, या छुआ दीजिए।`, `Only ${c.mm} mm between ${name(c.first)} and ${name(c.second)}. A finger will take them for one. Move one away, or let them touch.`) });
  if (sheet.placed.length > RULES.maxLabels) out.push({ decide: true, text: t(`पन्ने पर ${RULES.maxLabels} से ज़्यादा नाम हैं। कम नाम जल्दी पढ़े जाते हैं।`, `There are more than ${RULES.maxLabels} names on the sheet. Fewer are read sooner.`) });
  for (const k of sheet.key.filter((k) => k.onSheet)) out.push({ about: `label:${k.id}`, text: t(`“${k.text}” के लिए जगह कम थी: पन्ने पर “${k.sign}” है, पूरा शब्द कुंजी में।`, `“${k.text}” did not fit: the sheet says “${k.sign}” and the key has the whole word.`) });
  if (sheet.lines.some((l) => l.dashed)) out.push({ about: `line:${sheet.lines.find((l) => l.dashed)!.id}`, text: t('टूटी रेखा के टुकड़ों के बीच इतनी जगह है कि उँगली उसे पूरी रेखा से अलग पहचाने।', 'The gaps in the dashed line are wide enough for a finger to tell it from a whole one.') });
  if (sheet.lines.some((l) => l.id === 'right-angle')) out.push({ about: 'line:right-angle', text: t(`समकोण का निशान ${RULES.markSide} मिमी का है, ताकि उँगली का सिरा उसमें जा सके।`, `The right-angle mark is ${RULES.markSide} mm, so that a fingertip fits in.`) });
  out.push({ text: t('हर शब्द के चारों ओर कम से कम 3 मिमी खाली जगह है। ऊपर का बायाँ कोना कटा है, ताकि पता रहे कि ऊपर किधर है।', 'Every word has at least 3 mm of free space. The top left corner is cut off, so hands know which way is up.') });
  return out;
}
