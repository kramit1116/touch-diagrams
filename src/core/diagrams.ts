// The first set of diagrams, each made as a sheet of things that mean something and not as a picture.
// Separate things stand well over 3 mm apart; the measuring test holds every one of them to it.
import { RULES, type Label, type Line, type Name, type Point, type Sheet, type Weight } from './sheet';
import { triangle } from './templates';
import type { Lang } from './words';

const W = RULES.sheet.w, H = RULES.sheet.h;
const n = (hi: string, en: string): Name => ({ hi, en });
const line = (id: string, name: Name, pts: Point[], weight: Weight = 'definite', more: Partial<Line> = {}): Line => ({ id, name, pts, weight, ...more });
const round = (cx: number, cy: number, rx: number, ry = rx, from = 0, to = 360, steps = Math.max(8, Math.round(((to - from) / 360) * 64))): Point[] =>
  Array.from({ length: steps + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Point; });
const box = (x: number, y: number, w: number, h: number): Point[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
/** An arrow head at `to`, coming from `from`. */
const head = (id: string, name: Name, from: Point, to: Point, size = 6): Line => {
  const a = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const side = (d: number): Point => [to[0] - size * Math.cos(a + d), to[1] - size * Math.sin(a + d)];
  return line(id, name, [side(0.65), to, side(-0.65)], 'quiet', { mark: true, partOf: id.replace(/-head$/, '') });
};
const arrow = (id: string, name: Name, from: Point, to: Point, weight: Weight = 'quiet'): Line[] => [line(id, name, [from, to], weight), head(`${id}-head`, name, from, to)];

export interface Diagram {
  id: string;
  name: Name;
  make(lang: Lang): Sheet;
}

function sheet(lang: Lang, lines: Line[], words: [string, Name, string, string, Point, Label['side']?][]): Sheet {
  return { w: W, h: H, lang, lines, labels: words.map(([id, name, hi, en, at, side]) => ({ id, name, text: lang === 'hi' ? hi : en, at, side })) };
}

export const DIAGRAMS: Diagram[] = [
  { id: 'triangle', name: n('त्रिभुज और उसकी ऊँचाई', 'Triangle with its height'), make: (lang) => triangle({ lang }) },
  {
    id: 'pythagoras', name: n('समकोण त्रिभुज और भुजाओं पर वर्ग', 'Right triangle with squares on its sides'),
    make: (lang) => {
      // Legs 3 and 4, with the squares standing out from each side.
      const C: Point = [50, 68], A: Point = [50, 44], B: Point = [82, 68];
      return sheet(lang, [
        line('triangle', n('त्रिभुज', 'triangle'), [C, A, B, C]),
        line('square-a', n('खड़ी भुजा का वर्ग', 'square on the upright side'), [A, [26, 44], [26, 68], C], 'quiet'),
        line('square-b', n('आधार का वर्ग', 'square on the base'), [C, [50, 100], [82, 100], B], 'quiet'),
        line('square-c', n('कर्ण का वर्ग', 'square on the hypotenuse'), [A, [74, 12], [106, 36], B], 'quiet'),
        line('right-angle', n('समकोण का निशान', 'right-angle mark'), [[59, 68], [59, 59], [50, 59]], 'quiet', { mark: true }),
      ], [
        ['a', n('खड़ी भुजा का वर्ग', 'square on the upright side'), 'क', 'a', [38, 56]],
        ['b', n('आधार का वर्ग', 'square on the base'), 'ख', 'b', [66, 85]],
        ['c', n('कर्ण का वर्ग', 'square on the hypotenuse'), 'ग', 'c', [78, 39]],
      ]);
    },
  },
  {
    id: 'circle', name: n('वृत्त: त्रिज्या, जीवा, स्पर्शरेखा', 'Circle: radius, chord, tangent'),
    make: (lang) => sheet(lang, [
      line('circle', n('वृत्त', 'circle'), round(70, 54, 36)),
      line('radius', n('त्रिज्या', 'radius'), [[70, 54], [95.5, 28.5]]),
      line('centre', n('केंद्र', 'centre'), [[67, 54], [73, 54]], 'definite', { mark: true }),
      line('chord', n('जीवा', 'chord'), [[38.8, 72], [101.2, 72]]),
      line('tangent', n('स्पर्शरेखा', 'tangent'), [[20, 90], [120, 90]]),
    ], [
      ['centre', n('केंद्र', 'centre'), 'केंद्र', 'centre', [68, 54], 'left'],
      ['radius', n('त्रिज्या', 'radius'), 'त्रिज्या', 'radius', [88, 36]],
      ['chord', n('जीवा', 'chord'), 'जीवा', 'chord', [70, 72], 'above'],
      ['tangent', n('स्पर्शरेखा', 'tangent'), 'स्पर्शरेखा', 'tangent', [70, 90], 'below'],
    ]),
  },
  {
    id: 'parallel', name: n('समांतर रेखाएँ और तिर्यक रेखा', 'Parallel lines and a transversal'),
    make: (lang) => sheet(lang, [
      line('first', n('पहली रेखा', 'first line'), [[14, 34], [136, 34]]),
      line('second', n('दूसरी रेखा', 'second line'), [[14, 76], [136, 76]]),
      line('cross', n('तिर्यक रेखा', 'transversal'), [[46, 100], [104, 10]]),
      line('angle-1', n('पहला कोण', 'first angle'), round(88.55, 34, 11, 11, -57.2, 0), 'quiet', { mark: true }),
      line('angle-2', n('संगत कोण', 'corresponding angle'), round(61.5, 76, 11, 11, -57.2, 0), 'quiet', { mark: true }),
    ], [
      ['l', n('पहली रेखा का नाम', 'name of the first line'), 'ल', 'l', [20, 34], 'above'],
      ['m', n('दूसरी रेखा का नाम', 'name of the second line'), 'म', 'm', [20, 76], 'above'],
      ['a', n('पहला कोण', 'first angle'), '१', '1', [104, 25]],
      ['b', n('संगत कोण', 'corresponding angle'), '२', '2', [77, 67]],
    ]),
  },
  {
    id: 'line-graph', name: n('अक्ष और सीधी रेखा का ग्राफ़', 'Graph of a straight line'),
    make: (lang) => sheet(lang, [
      ...axes(),
      line('graph', n('ग्राफ़ की रेखा', 'the graph'), [[24, 88], [110, 24]]),
    ], [
      ['x', n('आड़े अक्ष का नाम', 'name of the flat axis'), 'समय', 'time', [110, 88], 'below'],
      ['y', n('खड़े अक्ष का नाम', 'name of the upright axis'), 'दूरी', 'distance', [24, 16], 'right'],
      ['o', n('मूल बिंदु', 'origin'), '०', '0', [22, 90], 'below'],
    ]),
  },
  {
    id: 'curve-graph', name: n('अक्ष और वक्र का ग्राफ़', 'Graph of a curve'),
    make: (lang) => sheet(lang, [
      ...axes(),
      line('graph', n('वक्र', 'the curve'), Array.from({ length: 41 }, (_, i): Point => [24 + i * 2.4, 74 - 52 * (i / 40) ** 2])),
    ], [
      ['x', n('आड़े अक्ष का नाम', 'name of the flat axis'), 'समय', 'time', [110, 88], 'below'],
      ['y', n('खड़े अक्ष का नाम', 'name of the upright axis'), 'दूरी', 'distance', [24, 16], 'right'],
      ['o', n('मूल बिंदु', 'origin'), '०', '0', [22, 90], 'below'],
    ]),
  },
  {
    id: 'bars', name: n('दंड आलेख', 'Bar chart'),
    make: (lang) => sheet(lang, [
      line('y-axis', n('खड़ा अक्ष', 'upright axis'), [[24, 14], [24, 82]]),
      line('x-axis', n('आड़ा अक्ष', 'flat axis'), [[24, 82], [136, 82]]),
      line('bar-1', n('पहला दंड', 'first bar'), [[36, 82], [36, 58], [56, 58], [56, 82]]),
      line('bar-2', n('दूसरा दंड', 'second bar'), [[68, 82], [68, 24], [88, 24], [88, 82]]),
      line('bar-3', n('तीसरा दंड', 'third bar'), [[100, 82], [100, 44], [120, 44], [120, 82]]),
      line('tick', n('निशान, दस पर', 'mark at ten'), [[19, 34], [24, 34]], 'quiet', { mark: true }),
    ], [
      ['ten', n('निशान की संख्या', 'number at the mark'), '१०', '10', [18, 34], 'left'],
      ['a', n('पहला दंड', 'first bar'), 'सोम', 'Mon', [46, 82], 'below'],
      ['b', n('दूसरा दंड', 'second bar'), 'बुध', 'Wed', [78, 82], 'below'],
      ['c', n('तीसरा दंड', 'third bar'), 'शुक्र', 'Fri', [110, 82], 'below'],
    ]),
  },
  {
    id: 'circuit', name: n('सरल परिपथ: सेल, बल्ब, स्विच', 'Simple circuit: cell, bulb, switch'),
    make: (lang) => sheet(lang, [
      line('wire-left', n('तार', 'wire'), [[62, 30], [24, 30], [24, 80], [52, 80]]),
      line('wire-right', n('तार', 'wire'), [[74, 30], [126, 30], [126, 80], [96, 80]]),
      line('cell-long', n('सेल की लंबी पट्टी, धन सिरा', 'long plate of the cell, the plus end'), [[62, 18], [62, 42]]),
      line('cell-short', n('सेल की छोटी पट्टी', 'short plate of the cell'), [[74, 23], [74, 37]]),
      line('bulb', n('बल्ब', 'bulb'), round(63, 80, 11)),
      line('filament', n('बल्ब का तार', 'filament'), [[55.2, 72.2], [70.8, 87.8]], 'quiet'),
      line('switch-wire', n('तार', 'wire'), [[74, 80], [80, 80]]),
      line('switch', n('खुला स्विच', 'open switch'), [[80, 80], [93, 68]]),
    ], [
      ['cell', n('सेल', 'cell'), 'सेल', 'cell', [68, 16], 'above'],
      ['bulb', n('बल्ब', 'bulb'), 'बल्ब', 'bulb', [63, 92], 'below'],
      ['switch', n('स्विच', 'switch'), 'स्विच', 'switch', [90, 66], 'above'],
    ]),
  },
  {
    id: 'cell', name: n('पादप कोशिका', 'Plant cell'),
    make: (lang) => sheet(lang, [
      line('wall', n('कोशिका भित्ति', 'cell wall'), box(14, 10, 100, 86)),
      line('membrane', n('झिल्ली', 'membrane'), box(20, 16, 88, 74), 'quiet'),
      line('nucleus', n('केंद्रक', 'nucleus'), round(42, 38, 13)),
      line('vacuole', n('रिक्तिका', 'vacuole'), round(72, 66, 24, 15), 'quiet'),
      line('chloroplast', n('हरितलवक', 'chloroplast'), round(85, 32, 13, 8)),
    ], [
      ['wall', n('भित्ति', 'wall'), 'भित्ति', 'wall', [118, 14], 'right'],
      ['nucleus', n('केंद्रक', 'nucleus'), 'केंद्रक', 'nucleus', [42, 38]],
      ['vacuole', n('रिक्तिका', 'vacuole'), 'रिक्तिका', 'vacuole', [72, 66]],
      ['chloroplast', n('हरितलवक', 'chloroplast'), 'हरितलवक', 'chloroplast', [85, 46]],
    ]),
  },
  {
    id: 'eye', name: n('आँख और प्रकाश की किरणें', 'The eye and rays of light'),
    make: (lang) => sheet(lang, [
      line('eyeball', n('नेत्रगोलक', 'eyeball'), round(86, 54, 36)),
      line('lens', n('लेंस', 'lens'), round(62, 54, 6, 15)),
      // Each ray goes on through the lens, bends there, and both meet on the back wall.
      line('ray-top', n('ऊपर की किरण', 'upper ray'), [[12, 40], [62, 40], [119, 54]], 'quiet'),
      head('ray-top-head', n('ऊपर की किरण', 'upper ray'), [12, 40], [38, 40]),
      line('ray-low', n('नीचे की किरण', 'lower ray'), [[12, 68], [62, 68], [119, 54]], 'quiet'),
      head('ray-low-head', n('नीचे की किरण', 'lower ray'), [12, 68], [38, 68]),
      line('nerve', n('तंत्रिका', 'nerve'), [[122, 54], [140, 62]]),
    ], [
      ['lens', n('लेंस', 'lens'), 'लेंस', 'lens', [68, 40], 'right'],
      ['retina', n('रेटिना', 'retina'), 'रेटिना', 'retina', [116, 72], 'left'],
      ['light', n('किरण', 'ray'), 'किरण', 'ray', [24, 40], 'above'],
      ['nerve', n('तंत्रिका', 'nerve'), 'तंत्रिका', 'nerve', [136, 64], 'below'],
    ]),
  },
  {
    id: 'water', name: n('जल चक्र', 'The water cycle'),
    make: (lang) => sheet(lang, [
      line('sea', n('समुद्र, लहरें', 'sea, waves'), Array.from({ length: 33 }, (_, i): Point => [12 + i * 2, 86 + 3 * Math.sin((i * Math.PI) / 4)])),
      line('hill', n('पहाड़', 'hill'), [[92, 92], [118, 48], [142, 92]]),
      line('cloud', n('बादल', 'cloud'), Array.from({ length: 73 }, (_, i): Point => { const a = (i * Math.PI) / 36, r = 1 + 0.18 * Math.abs(Math.sin(3 * a)); return [75 + 19 * r * Math.cos(a), 26 + 10 * r * Math.sin(a)]; })),
      ...arrow('rise', n('भाप ऊपर उठती है', 'vapour rises'), [32, 72], [44, 38]),
      ...arrow('rain', n('वर्षा', 'rain'), [96, 40], [102, 58]),
      ...arrow('river', n('नदी वापस बहती है', 'the river runs back'), [100, 96], [70, 98]),
    ], [
      ['sea', n('समुद्र', 'sea'), 'समुद्र', 'sea', [30, 92], 'below'],
      ['cloud', n('बादल', 'cloud'), 'बादल', 'cloud', [52, 22], 'left'],
      ['rise', n('भाप', 'vapour'), 'भाप', 'vapour', [34, 54], 'left'],
      ['rain', n('वर्षा', 'rain'), 'वर्षा', 'rain', [103, 42], 'right'],
    ]),
  },
  {
    id: 'island', name: n('एक टापू का नक्शा', 'Map of an island'),
    make: (lang) => sheet(lang, [
      line('coast', n('तट', 'coast'), [[22, 46], [36, 20], [64, 14], [88, 22], [122, 18], [138, 44], [128, 74], [104, 96], [70, 90], [40, 98], [18, 76], [22, 46]]),
      line('hill', n('पहाड़ी', 'hill'), [[42, 52], [56, 30], [70, 52], [42, 52]]),
      line('river', n('नदी', 'river'), [[70, 52], [82, 58], [86, 70], [98, 76], [104, 96]], 'quiet'),
      line('town', n('शहर', 'town'), box(104, 40, 9, 9)),
    ], [
      ['hill', n('पहाड़ी', 'hill'), 'पहाड़ी', 'hill', [56, 58], 'below'],
      ['river', n('नदी', 'river'), 'नदी', 'river', [84, 66], 'left'],
      ['town', n('शहर', 'town'), 'शहर', 'town', [108, 38], 'above'],
      ['sea', n('समुद्र', 'sea'), 'समुद्र', 'sea', [134, 92]],
    ]),
  },
];

function axes(): Line[] {
  const y = n('खड़ा अक्ष', 'upright axis'), x = n('आड़ा अक्ष', 'flat axis');
  return [...arrow('y-axis', y, [24, 88], [24, 12], 'definite'), ...arrow('x-axis', x, [24, 88], [136, 88], 'definite')];
}
