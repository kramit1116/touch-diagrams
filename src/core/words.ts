// The sheet said in words: for a screen reader, for walking it with the keys, and for what was changed.
import type { LaidOut } from './layout';
import { RULES, dist, narrowAngles, pieces, pointSegment, tooClose, type Point, type Sheet, Line } from './sheet';

export type Lang = 'hi' | 'en';

const cm = (mm: number) => (mm / 10).toFixed(1).replace(/\.0$/, '');

export function place(sheet: Sheet, [x, y]: Point, lang: Lang): string {
  const h = x < sheet.w / 3 ? 0 : x > (2 * sheet.w) / 3 ? 2 : 1, v = y < sheet.h / 3 ? 0 : y > (2 * sheet.h) / 3 ? 2 : 1;
  const hi = [['ऊपर बाईं ओर', 'ऊपर बीच में', 'ऊपर दाईं ओर'], ['बाईं ओर', 'बीच में', 'दाईं ओर'], ['नीचे बाईं ओर', 'नीचे बीच में', 'नीचे दाईं ओर']];
  const en = [['top left', 'top middle', 'top right'], ['left', 'middle', 'right'], ['bottom left', 'bottom middle', 'bottom right']];
  return (lang === 'hi' ? hi : en)[v][h];
}

/** Which way a straight thing goes. */
function going(a: Point, b: Point, lang: Lang): string {
  const eighth = ((Math.round(Math.atan2(b[1] - a[1], b[0] - a[0]) / (Math.PI / 4)) % 8) + 8) % 8;
  const hi = ['दाईं ओर', 'नीचे दाईं ओर', 'नीचे', 'नीचे बाईं ओर', 'बाईं ओर', 'ऊपर बाईं ओर', 'ऊपर', 'ऊपर दाईं ओर'];
  const en = ['to the right', 'down and right', 'downward', 'down and left', 'to the left', 'up and left', 'upward', 'up and right'];
  return lang === 'hi' ? `${hi[eighth]} जाती है` : `going ${en[eighth]}`;
}

const span = (pts: Point[]) => {
  const x = pts.map((p) => p[0]), y = pts.map((p) => p[1]);
  return { x: Math.min(...x), y: Math.min(...y), w: Math.max(...x) - Math.min(...x), h: Math.max(...y) - Math.min(...y) };
};

/** One short sentence for each thing on the sheet. A round thing is said by its middle and width, never point by point. */
export function describe(sheet: Sheet, lang: Lang): { id: string; text: string }[] {
  const hi = lang === 'hi', stop = hi ? '।' : '.', unit = hi ? 'सेमी' : 'cm';
  return sheet.lines.filter((l) => !l.id.startsWith('lead-') && !l.partOf).map((l) => {
    const name = called(sheet, l, lang);
    const say = (rest: string) => ({ id: l.id, text: `${name}: ${rest}${stop}` });
    if (l.mark) return { id: l.id, text: `${name}, ${place(sheet, l.pts[1] ?? l.pts[0], lang)}${stop}` };
    // The end of a line drawn apart belongs to it; an arrow head does not move its end.
    const parts = [l, ...sheet.lines.filter((p) => p.partOf === l.id && !p.id.endsWith('-head'))];
    const last = parts[parts.length - 1].pts;
    const points = [...l.pts.slice(0, -1), last[last.length - 1]];
    const length = cm(points.slice(1).reduce((n, p, i) => n + dist(points[i], p), 0));
    const from = points[0], to = points[points.length - 1], box = span(points);
    const middle = place(sheet, [box.x + box.w / 2, box.y + box.h / 2], lang);
    const closed = points.length > 3 && dist(from, to) < 0.5;
    if (closed && points.length > 8) {
      // How far each point is from the oval that fills the same box.
      const off = points.map(([x, y]) => Math.hypot((x - box.x - box.w / 2) / (box.w / 2), (y - box.y - box.h / 2) / (box.h / 2)));
      if (off.every((v) => Math.abs(v - 1) < 0.04) && Math.abs(box.w - box.h) < 2) return say(hi ? `गोल, ${middle}, ${cm(box.w)} ${unit} चौड़ा` : `round, ${middle}, ${cm(box.w)} ${unit} across`);
      const shape = off.every((v) => Math.abs(v - 1) < 0.04) ? (hi ? 'अंडाकार' : 'oval') : off.every((v) => v > 0.7) && points.length > 20 ? (hi ? 'लहरदार गोल घेरा' : 'wavy round outline') : (hi ? 'टेढ़ा-मेढ़ा घेरा' : 'closed outline');
      return say(hi ? `${shape}, ${middle}, ${cm(box.w)} ${unit} चौड़ा, ${cm(box.h)} ${unit} ऊँचा` : `${shape}, ${middle}, ${cm(box.w)} ${unit} wide, ${cm(box.h)} ${unit} high`);
    }
    const at = points.map((p) => place(sheet, p, lang)).filter((v, i, all) => v !== all[i - 1]);
    const ends = [place(sheet, from, lang), place(sheet, to, lang)];
    if (points.length > 8) {
      const turns = points.slice(2).map((p, i) => Math.sign((points[i + 1][0] - points[i][0]) * (p[1] - points[i + 1][1]) - (points[i + 1][1] - points[i][1]) * (p[0] - points[i + 1][0]))).filter(Boolean);
      const waves = turns.filter((t, i) => i && t !== turns[i - 1]).length > 2;
      const how = waves ? (hi ? 'लहरदार' : 'wavy') : (hi ? 'मुड़ती हुई' : 'bending');
      return say(hi ? `${how}, ${ends[0]} से ${ends[1]} तक, ${length} ${unit}` : `${how}, from ${ends[0]} to ${ends[1]}, ${length} ${unit}`);
    }
    if (at.length === 1) return say(`${at[0]}, ${going(from, to, lang)}, ${length} ${unit}`);
    if (points.length === 2 && ends[0] === ends[1]) return say(`${ends[0]}, ${going(from, to, lang)}, ${length} ${unit}`);
    let way = at.length > 2
      ? (hi ? `${at[0]} से ${at.slice(1, -1).join(', ')} होकर ${at[at.length - 1]} तक` : `from ${at[0]} by way of ${at.slice(1, -1).join(', ')} to ${at[at.length - 1]}`)
      : (hi ? `${at[0]} से ${at[1]} तक` : `from ${at[0]} to ${at[1]}`);
    if (way.length > 80) way = hi ? `${middle}, ${points.length - (closed ? 1 : 0)} कोनों वाली आकृति, ${cm(box.w)} ${unit} चौड़ी` : `${middle}, a shape with ${points.length - (closed ? 1 : 0)} corners, ${cm(box.w)} ${unit} wide`;
    return say(`${way}, ${length} ${unit}`);
  });
}

/**
 * A line's name. "Dashed" is said only where dashes were drawn: a short line, or one that runs close beside another,
 * comes out whole, on the plate or under the cone's thicker bead, and nobody should be sent to look for gaps.
 */
export function called(sheet: Sheet, line: Line, lang: Lang): string {
  // A part drawn apart is spoken of as the line it belongs to.
  const whole = sheet.lines.find((l) => l.id === line.partOf) ?? line;
  if (!whole.dashed || drawnDashed(sheet, whole)) return line.name[lang];
  return line.name[lang].replace(/, (dashed|टूटी रेखा)$/, '').replace('dashed line', 'line').replace('टूटी रेखा', 'रेखा');
}
const drawnDashed = (sheet: Sheet, line: Line) => [RULES, RULES.cone].every((rules) => pieces(sheet.lines, rules).filter((p) => p.id === line.id).length > line.pts.length - 1);

/** What is under the finger at this point, or nothing. */
export function under(sheet: LaidOut, at: Point, lang: Lang): string {
  for (const p of sheet.placed) {
    if (at[0] > p.box.x0 - 1.5 && at[0] < p.box.x1 + 1.5 && at[1] > p.box.y0 - 1.5 && at[1] < p.box.y1 + 1.5) return lang === 'hi' ? `ब्रेल में लिखा है: ${p.sign ?? p.text}` : `braille: ${p.sign ?? p.text}`;
  }
  const names = new Set<string>();
  for (const piece of pieces(sheet.lines)) {
    if (pointSegment(at, piece.a, piece.b) <= piece.w / 2 + 1.5) names.add(called(sheet, sheet.lines.find((l) => l.id === piece.id)!, lang));
  }
  return [...names].join(', ');
}

/** Where the next thing starts, for the N key: the things in order from the top. */
export function things(sheet: LaidOut, lang: Lang): { at: Point; text: string }[] {
  return [
    ...sheet.lines.map((l) => ({ at: l.pts[Math.floor((l.pts.length - 1) / 2)], text: called(sheet, l, lang) })),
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
  if (sheet.asks?.includes('flat')) out.push({ decide: true, text: t('तीसरा कोना आधार के इतने पास था कि ऊँचाई महसूस नहीं होती। हमने उसे दूर रखा है; कोना बदलकर देखिए।', 'The third corner was too near the base for the height to be felt. We drew it further out; try another corner.') });
  if (sheet.asks?.includes('outside')) {
    const dashed = sheet.lines.some((l) => l.id === 'onward' && l.dashed && drawnDashed(sheet, l));
    out.push({ text: dashed ? t('ऊँचाई त्रिभुज के बाहर पड़ती है, इसलिए आधार को टूटी रेखा से आगे बढ़ाया है।', 'The height falls outside the triangle, so the base is carried on with a dashed line.')
      : t('ऊँचाई त्रिभुज के बाहर पड़ती है, इसलिए आधार को आगे बढ़ाया है।', 'The height falls outside the triangle, so the base is carried on.') });
  }
  for (const [a, b] of (sheet.apart ?? []).slice(0, 3)) out.push({ decide: true, text: t(`${a.hi} और ${b.hi} पहले मिलती थीं, अब नहीं। दूसरी को भी उतना ही खिसकाइए, या पहली को लौटाइए।`, `${a.en} and ${b.en} no longer meet. Move the other one the same way, or move this one back.`) });
  const gapped = sheet.lines.find((l) => l.dashed && drawnDashed(sheet, l));
  if (gapped) out.push({ about: `line:${gapped.id}`, text: t('टूटी रेखा के टुकड़ों के बीच इतनी जगह है कि उँगली उसे पूरी रेखा से अलग पहचाने।', 'The gaps in the dashed line are wide enough for a finger to tell it from a whole one.') });
  if (sheet.lines.some((l) => l.id === 'right-angle')) out.push({ about: 'line:right-angle', text: t(`समकोण का निशान ${RULES.markSide} मिमी का है, ताकि उँगली का सिरा उसमें जा सके।`, `The right-angle mark is ${RULES.markSide} mm, so that a fingertip fits in.`) });
  out.push({ text: t('हर शब्द के चारों ओर कम से कम 3 मिमी खाली जगह है। ऊपर का बायाँ कोना कटा है, ताकि पता रहे कि ऊपर किधर है।', 'Every word has at least 3 mm of free space. The top left corner is cut off, so hands know which way is up.') });
  return out;
}
