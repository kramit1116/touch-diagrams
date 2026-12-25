import '@fontsource/anek-devanagari/400.css';
import '@fontsource/anek-devanagari/600.css';
import './style.css';
import Module from 'manifold-3d';
import wasmUrl from 'manifold-3d/manifold.wasm?url';
import { asUnicode, toBraille } from '../core/braille';
import { brf, threemf } from '../core/files';
import { felt, heights, type Field } from '../core/heights';
import { keyPlate } from '../core/keyplate';
import { conePaper, swellPaper } from '../core/paper';
import { pdf } from '../core/pdf';
import { DIAGRAMS } from '../core/diagrams';
import { apply, fresh, kindName, readEdits, writeEdits, type Edits } from '../core/edits';
import { layout, type LaidOut } from '../core/layout';
import { RULES, type Point, type Sheet } from '../core/sheet';
import { solid, stl } from '../core/solid';
import { asPrinted } from '../core/templates';
import { testSheet } from '../core/testsheet';
import { together } from '../core/together';
import { called, describe, messages, place, things, under, type Lang } from '../core/words';
import { handDrawing, preview, thumbnail } from './pictures';
import { printed as print } from './print';
import { noiseVoice } from './sound';
import { say, type Key } from './strings';

const RES = 0.25;
/**
 * What is kept on this computer. A browser may refuse all of it, as managed school computers do; the page then does
 * everything it does, and only forgets when it is closed.
 */
const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string) {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Not kept.
    }
  },
};
let lang: Lang = (store.get('lang') as Lang) === 'en' ? 'en' : 'hi';
const t = (k: Key) => say(lang, k);

// What the teacher has said. Everything else follows from it, and it is kept on this computer.
let edits: Edits = (() => { try { return readEdits(store.get('sheet') ?? ''); } catch { return fresh(); } })();
let touch = false, printed = false, sounds = false, open = '', changing = false;

// The first visit starts with the fingers: the book's drawing in the dark, then ours, and one thing to find.
let quest = store.get('tried') !== '1' && edits.diagram === 'triangle';
if (quest) { touch = true; printed = true; }
/** Whether each drawing has been under the finger, how long it has rested on the right angle, and whether it was found. */
const felt2 = { ours: false, book: false };
let resting = 0, found = false;
/** Where a real fingertip is, in mm, when the spot of light is held above it. */
let contact: Point | null = null;
/** How far above a finger the spot is shown, in pixels of the screen: a thumb's width. */
const LIFT = 70;
/** The name whose field or whose braille is being looked at: both light up. */
let lit = '';

const sheetNow = (): Sheet => apply(edits, lang);
const keep = () => {
  store.set('sheet', writeEdits(edits));
  // Every diagram keeps its own changes: looking at another one costs nothing.
  store.set(`sheet:${edits.diagram}`, writeEdits(edits));
};
const kept = (diagram: string): Edits => { try { return readEdits(store.get(`sheet:${diagram}`) ?? ''); } catch { return fresh(diagram); } };

/** One step back: the sheet as it was before the last thing done to it. */
let before: Edits | null = null;
/**
 * The field being typed in: what the sheet was at its first letter, and the step back there was before that. Letters
 * typed and deleted again leave the older step as it was.
 */
let typing: { id: string; was: Edits; older: Edits | null } | null = null;
const same = (a: Edits, b: Edits) => JSON.stringify(apply(a, lang)) === JSON.stringify(apply(b, lang));
const canUndo = () => !!before && before.diagram === edits.diagram && !same(before, edits);
const offerUndo = () => { const u = document.querySelector<HTMLButtonElement>('#undo'); if (u) u.disabled = !canUndo(); };
/** After something was done: `was` becomes the step back, unless nothing came of it. */
const keepStep = (was: Edits) => { if (same(was, edits)) return; before = was; typing = null; offerUndo(); };

interface View { sheet: LaidOut; readonly feel: Float32Array; look: HTMLCanvasElement; readonly dark: HTMLCanvasElement; f: Field }

function paint(f: Field, colour: (i: number) => [number, number, number]) {
  const img = new ImageData(f.W, f.H);
  for (let i = 0; i < f.z.length; i++) { const [r, g, b] = colour(i); img.data.set([r, g, b, 255], i * 4); }
  const c = document.createElement('canvas');
  c.width = f.W; c.height = f.H;
  c.getContext('2d')!.putImageData(img, 0, 0);
  return c;
}

function prepare(sheet: LaidOut): View {
  const f = heights(sheet, RES);
  // What a fingertip would feel is dear to work out: only when the finger is asked for.
  let soft: Float32Array | null = null, lit: HTMLCanvasElement | null = null;
  const feel = () => (soft ??= Float32Array.from(felt(f).z, (v) => Math.min(1, Math.pow(v / 0.6, 0.7))));
  const high = matchMedia('(prefers-contrast: more)').matches;
  // One lamp from the upper left: what is raised is known by its shadow, and is a little darker on top.
  const look = paint(f, (i) => {
    if (high) return f.z[i] > 0.1 ? [0, 0, 0] : [255, 255, 255];
    const dx = (f.z[i + 1] || 0) - (f.z[i - 1] || 0), dy = (f.z[i + f.W] || 0) - (f.z[i - f.W] || 0);
    const s = Math.max(-1, Math.min(1, (dx + dy) * 1.1)), k = 1 - 0.3 * Math.min(1, f.z[i] * 2);
    return s > 0 ? [(244 + 11 * s) * k, (245 + 10 * s) * k, (238 + 17 * s) * k] : [(244 + 150 * s) * k, (245 + 140 * s) * k, (238 + 150 * s) * k];
  });
  return {
    sheet, look, f,
    get feel() { return feel(); },
    get dark() { const v = feel(); return (lit ??= paint(f, (i) => [23 + 219 * v[i], 28 + 170 * v[i], 19 + 130 * v[i]])); },
  };
}

let ours: View;
const view = () => (printed ? book : ours);

const app = document.querySelector<HTMLElement>('#app')!;
let canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D;
const trail = document.createElement('canvas');
const tc = trail.getContext('2d')!;
let finger: Point = [20, 95], speed = 0, last = 0, keyboard = false;
let voice: ReturnType<typeof noiseVoice> | null = null;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

function tip(c: CanvasRenderingContext2D) {
  const x = finger[0] / RES, y = finger[1] / RES, r = 6.5 / RES;
  const q = c.createRadialGradient(x, y, r * 0.35, x, y, r);
  q.addColorStop(0, '#000f'); q.addColorStop(1, '#0000');
  c.fillStyle = q; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
}

function draw() {
  const v = view();
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!touch) { ctx.drawImage(v.look, 0, 0); outline(); cutCorner(); return; }
  // Only what is under the finger, and a trail that fades.
  ctx.drawImage(trail, 0, 0);
  tip(ctx);
  ctx.globalCompositeOperation = 'source-in';
  ctx.drawImage(v.dark, 0, 0);
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#171c13';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (contact) {
    // The finger itself, and a thread to the spot it feels with.
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = '#f2c69599'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(contact[0] / RES, contact[1] / RES, 2.6 / RES, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(contact[0] / RES, (contact[1] - 2.6) / RES); ctx.lineTo(finger[0] / RES, (finger[1] + 6.5) / RES); ctx.stroke();
    // A rim round the spot, so that it is seen over bare sheet too.
    ctx.beginPath(); ctx.arc(finger[0] / RES, finger[1] / RES, 6.5 / RES, 0, 7); ctx.stroke();
  }
  if (keyboard) { ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#f2c695'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(finger[0] / RES, finger[1] / RES, 6.5 / RES, 0, 7); ctx.stroke(); }
  cutCorner();
}

/** Round the braille of the name being looked at, and along the line it names. */
function outline() {
  if (!lit || printed) return;
  const s = ours.sheet, p = s.placed.find((q) => q.id === lit), label = s.labels.find((l) => l.id === lit);
  ctx.strokeStyle = '#b4461f'; ctx.lineWidth = 2.5; ctx.lineCap = ctx.lineJoin = 'round';
  for (const line of s.lines.filter((l) => label?.of && (l.id === label.of || l.partOf === label.of))) {
    ctx.beginPath();
    line.pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x / RES, y / RES));
    ctx.stroke();
  }
  if (!p) return;
  ctx.lineWidth = 4;
  ctx.strokeRect((p.box.x0 - 1.5) / RES, (p.box.y0 - 1.5) / RES, (p.box.x1 - p.box.x0 + 3) / RES, (p.box.y1 - p.box.y0 + 3) / RES);
}

function light(id: string) {
  if (lit === id) return;
  lit = id;
  app.querySelectorAll<HTMLElement>('.field').forEach((f) => f.classList.toggle('lit', f.dataset.of === id));
  draw();
}

/** The top left corner is cut off on the sheet, so it is cut off here too. */
function cutCorner() {
  const c = 8.5 / RES;
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(c, 0); ctx.lineTo(0, c); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;

function announce(text: string) {
  const el = $('#under');
  if (el.textContent !== text) el.textContent = text;
}

function move(x: number, y: number, byKey = false) {
  const s = view().sheet;
  x = Math.max(0, Math.min(s.w - 0.5, x)); y = Math.max(0, Math.min(s.h - 0.5, y));
  speed = Math.min(1, speed + (byKey ? 0.7 : Math.hypot(x - finger[0], y - finger[1]) / 12));
  if (calm.matches) tc.clearRect(0, 0, trail.width, trail.height);
  else { tc.globalAlpha = 0.5; tip(tc); }
  finger = [x, y];
  keyboard = byKey;
  if (byKey) contact = null;
  if (touch) { felt2[printed ? 'book' : 'ours'] = true; sideBySide(); }
  // With the eye closed to the page, what is under the finger is not given away.
  if (byKey || !touch) announce(under(s, finger, lang) || t('nothing'));
}

/** Resting on the right angle of our sheet for a moment: it is said, once. */
function seek(passed: number) {
  if (found || !touch || printed || edits.diagram !== 'triangle') return;
  const mark = ours.sheet.lines.find((l) => l.id === 'right-angle');
  if (!mark) return;
  const [a, , b] = mark.pts;
  if (Math.hypot(finger[0] - (a[0] + b[0]) / 2, finger[1] - (a[1] + b[1]) / 2) > 7) { resting = 0; return; }
  if (!felt2.ours) return;
  resting += Math.min(passed, 100);
  if (resting < 800) return;
  found = true;
  store.set('tried', '1');
  showQuest();
}

/** The one thing to do at the start, and what is said when it is done. */
function showQuest() {
  const el = $('#quest');
  el.hidden = edits.diagram !== 'triangle' || !(quest || found);
  const say2 = $('#quest-say');
  const text = found ? t('found') : `${t('find')} ${t(printed ? 'findBook' : 'findOurs')}`;
  if (say2.textContent !== text) say2.textContent = text;
  el.classList.toggle('found', found);
  $('#q-ours').hidden = found || !printed;
  $('#q-eye').hidden = found;
  $('#q-names').hidden = !found;
}

/** Both drawings, whole and in the dark, once both have been felt. */
function sideBySide() {
  const el = $('#pair');
  const show = edits.diagram === 'triangle' && felt2.ours && felt2.book;
  if (!show) { el.hidden = true; return; }
  if (!el.hidden) return;
  el.hidden = false;
  paintPair();
}

function paintPair() {
  for (const [id, v] of [['#pair-book', book], ['#pair-ours', ours]] as const) {
    const c = $<HTMLCanvasElement>(id);
    c.width = v.f.W; c.height = v.f.H;
    const x = c.getContext('2d')!, k = 8.5 / RES;
    x.drawImage(v.dark, 0, 0);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.moveTo(0, 0); x.lineTo(k, 0); x.lineTo(0, k); x.fill();
  }
}

/** The small pictures beside each way of making it. Worked out only when they are on the screen, after a pause. */
let previewsSeen = false, previewsOld = true, previewWait = 0;
function previews() {
  previewsOld = true;
  clearTimeout(previewWait);
  if (!previewsSeen) return;
  previewWait = window.setTimeout(async () => {
    await document.fonts.load('20px "Anek Devanagari"', 'क a');
    if (!previewsOld || waiting) return;
    previewsOld = false;
    const plate = $<HTMLCanvasElement>('#see-stl');
    plate.width = ours.f.W; plate.height = ours.f.H;
    plate.getContext('2d')!.drawImage(ours.look, 0, 0);
    preview($<HTMLCanvasElement>('#see-cone'), conePaper(layout(sheetNow(), RULES.cone), lang, print));
    preview($<HTMLCanvasElement>('#see-swell'), swellPaper(ours.sheet, lang, print));
  }, 500);
}

function frame(now: number) {
  seek(now - last);
  if (touch) {
    if (!calm.matches) {
      tc.globalCompositeOperation = 'destination-out'; tc.globalAlpha = 1;
      tc.fillStyle = `rgba(0,0,0,${Math.min(0.2, (now - last) / 700)})`;
      tc.fillRect(0, 0, trail.width, trail.height);
      tc.globalCompositeOperation = 'source-over';
    }
    draw();
  }
  if (voice) {
    const v = view(), i = Math.floor(finger[1] / RES) * v.f.W + Math.floor(finger[0] / RES);
    voice.set({ speed: sounds ? speed : 0, height: sounds ? v.feel[i] || 0 : 0 });
  }
  speed *= 0.85;
  last = now;
  requestAnimationFrame(frame);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One quiet line for whoever cannot see what changed. It is emptied first, so that the same words are said again. */
function tell(text: string) {
  const el = $('#status-line');
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = text; });
}

/** What the teacher has to decide, as last heard: only a new one is said. */
let asked = new Set<string>();
function newDecisions() {
  const now = messages(ours.sheet, lang).filter((m) => m.decide).map((m) => m.text), fresher = now.filter((m) => !asked.has(m));
  asked = new Set(now);
  return fresher.join(' ');
}

let waiting = 0, typed = '';
/** After a letter: the braille at once, the sheet when the typing pauses. A slow phone must not freeze between letters. */
function soon(id: string, text: string) {
  keep();
  $(`#dots-${id}`).textContent = asUnicode(toBraille(text.trim(), lang).cells);
  typed = id;
  clearTimeout(waiting);
  waiting = window.setTimeout(() => {
    update();
    const label = sheetNow().labels.find((l) => l.id === typed);
    if (label) tell(`${label.name[lang]}: ${$(`#where-${label.id}`).textContent} ${newDecisions()}`);
  }, 350);
}

/** The parts that follow from what has been said; the fields themselves are left alone. */
function update() {
  clearTimeout(waiting);
  waiting = 0;
  keep();
  ours = prepare(layout(sheetNow()));
  const s = ours.sheet;
  if (canvas.width !== ours.f.W || canvas.height !== ours.f.H) { canvas.width = trail.width = ours.f.W; canvas.height = trail.height = ours.f.H; }
  for (const label of sheetNow().labels) {
    const placed = s.placed.find((p) => p.id === label.id), key = s.key.find((k) => k.id === label.id);
    const cells = toBraille(label.text.trim(), lang).cells;
    $(`#dots-${label.id}`).textContent = asUnicode(cells);
    $(`#where-${label.id}`).textContent = !cells.length ? '' : `${cells.length} ${t('cells')} · ${key ? (key.onSheet ? `${t('inKey')} “${placed?.sign}”` : t('noRoom')) : t('onSheet')}`;
  }
  $('#list').innerHTML = describe(s, lang).map((d, i) => {
    const added = edits.added.some((a) => a.id === d.id), tri = edits.diagram === 'triangle' && !added;
    return `<li><span id="d${i}">${esc(d.text)}</span>${tri ? '' : ` <button type="button" data-open="${d.id}" aria-expanded="${open === d.id}" aria-describedby="d${i}">${t('change')}</button>`}${open === d.id && !tri
      ? `<div class="row"><button type="button" data-move="${d.id}:-4:0">${t('left')}</button><button type="button" data-move="${d.id}:4:0">${t('right')}</button><button type="button" data-move="${d.id}:0:-4">${t('up')}</button><button type="button" data-move="${d.id}:0:4">${t('downWards')}</button><button type="button" data-remove="${d.id}">${t('remove')}</button></div>` : ''}</li>`;
  }).join('');
  $('#messages').innerHTML = messages(s, lang).map((m, i) => `<li class="${m.decide ? 'decide' : ''}"><span id="m${i}">${esc(m.text)}</span>${m.about ? ` <button type="button" data-about="${m.about}" aria-describedby="m${i}">${t('go')}</button>` : ''}</li>`).join('');
  if (!$('#pair').hidden) paintPair();
  previews();
  draw();
}

function goTo(about: string) {
  const [kind, id] = about.split(':');
  if (kind === 'label') { $(`#label-${id}`).focus(); return; }
  const line = view().sheet.lines.find((l) => l.id === id);
  if (!line) return;
  canvas.focus();
  move(...line.pts[Math.floor((line.pts.length - 1) / 2)], true);
  draw();
}

function startSound() {
  if (voice) return;
  const audio = new AudioContext();
  voice = noiseVoice(audio);
}

function save(name: string, type: string, data: Uint8Array | string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([data as BlobPart], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

async function make(what: string) {
  const status = $(`#status-${what}`);
  status.textContent = t('making');
  try {
    // A letter just typed must be in the file. The cone's thick bead needs a layout of its own.
    if (waiting) update();
    const sheet = what.startsWith('test') ? testSheet(lang) : what === 'cone' ? layout(sheetNow(), RULES.cone) : ours.sheet;
    let two = false;
    if (what === 'test-swell') {
      await document.fonts.load('20px "Anek Devanagari"', 'क a');
      save('test-sheet-swell.pdf', 'application/pdf', await pdf(swellPaper(sheet, lang, print)));
    } else if (what === 'cone' || what === 'swell') {
      await document.fonts.load('20px "Anek Devanagari"', 'क a');
      save(`${edits.diagram}-${what}.pdf`, 'application/pdf', await pdf((what === 'cone' ? conePaper : swellPaper)(sheet, lang, print)));
    } else if (what === 'brf') save(`${edits.diagram}.brf`, 'text/plain', brf(sheet, lang));
    else {
      const wasm = await Module({ locateFile: () => wasmUrl });
      wasm.setup();
      if (what === 'test-stl') save('test-sheet.stl', 'model/stl', stl(solid(wasm, sheet)));
      else if (what === 'stl') save(`${edits.diagram}.stl`, 'model/stl', stl(solid(wasm, sheet)));
      else if (what === '3mf') save(`${edits.diagram}.3mf`, 'model/3mf', threemf(solid(wasm, sheet)));
      else save(`${edits.diagram}-on-paper.stl`, 'model/stl', stl(solid(wasm, sheet, false, RULES.paper)));
      // A sign on the plate needs its word somewhere: a second small plate.
      const key = what.startsWith('test') ? null : keyPlate(sheet, lang);
      if (key) {
        two = true;
        if (what === '3mf') save(`${edits.diagram}-key.3mf`, 'model/3mf', threemf(solid(wasm, key)));
        else save(`${edits.diagram}-key${what === 'paper' ? '-on-paper' : ''}.stl`, 'model/stl', stl(solid(wasm, key, what !== 'paper')));
      }
    }
    status.textContent = t(two ? 'madeTwo' : what === 'brf' ? 'madeBrf' : what === 'cone' || what.endsWith('swell') ? 'madePaper' : 'madePlate');
  } catch (e) {
    console.warn(e);
    status.textContent = t('failed');
  }
}

function render() {
  // A field that is about to be replaced must not act again as it goes.
  clearTimeout(waiting);
  waiting = 0;
  typing = null;
  contact = null;
  lit = '';
  app.querySelectorAll('input').forEach((i) => { i.onfocus = i.oninput = i.onchange = null; });
  document.documentElement.lang = lang;
  const names = sheetNow().labels;
  const corners = edits.corners, tri = edits.diagram === 'triangle';
  const way = ([id, name, help, buttons]: readonly [string, Key, Key, readonly Key[]]) => `<h3>${t(name)}</h3><p>${t(help)}</p><div class="seen"><canvas id="see-${id}" class="preview ${id === 'stl' ? 'plate' : 'paper'}" role="img" aria-label="${t(id === 'stl' ? 'platePreview' : 'sheetPreview')}: ${t(name)}"></canvas>${id === 'cone' ? handDrawing(t('handDrawing')) : ''}</div><div class="row">${buttons.map((b) => `<button type="button" data-make="${b}">${t(b)}</button>`).join('')}</div>${id === 'stl' ? `<p>${t('paperHelp')}</p>` : ''}${buttons.map((b) => `<p id="status-${b}" class="say" role="status" data-for="${id}"></p>`).join('')}`;
  app.innerHTML = `
<header><div class="row" style="justify-content:space-between;align-items:flex-start;margin:0"><h1>${t('title')}</h1><button type="button" id="lang" lang="${lang === 'hi' ? 'en' : 'hi'}">${t('other')}</button></div><p>${t('lead')}</p></header>
<div class="stage">
  <div id="quest" hidden><p id="quest-say" role="status"></p><div class="row"><button type="button" id="q-ours">${t('nowOurs')}</button><button type="button" id="q-names">${t('nameIt')}</button><button type="button" id="q-eye" class="plain">${t('skipFind')}</button></div></div>
  <canvas id="c" tabindex="0" role="application" aria-label="${t('canvas')}"></canvas>
  <p id="under" class="say" aria-live="polite"></p>
  <p id="status-line" class="quiet-line" role="status"></p>
  <div class="row"><button type="button" id="eye">${t('eye')}</button><button type="button" id="finger">${t('finger')}</button><label class="check"><input type="checkbox" id="sound"> ${t('sound')}</label></div>
  <div class="row" ${tri ? '' : 'hidden'}><button type="button" id="ours">${t('ours')}</button><button type="button" id="book">${t('book')}</button></div>
  <section id="pair" aria-labelledby="h-pair" hidden><h2 id="h-pair">${t('pairName')}</h2><div class="pair"><figure><canvas id="pair-book" role="img" aria-label="${t('book')}"></canvas><figcaption>${t('book')}</figcaption></figure><figure><canvas id="pair-ours" role="img" aria-label="${t('ours')}"></canvas><figcaption>${t('ours')}</figcaption></figure></div></section>
  <div id="try" style="margin-top:10px"><p>${t(tri ? 'tryIt' : 'tryAny')}</p><p class="on-touch">${t('lifted')}</p></div>
</div>
<div>
  <section aria-labelledby="h-choose"><h2 id="h-choose">${t('choose')}</h2><div id="choose" role="radiogroup" aria-labelledby="h-choose">${DIAGRAMS.map((d) => `<label class="pick"><input type="radio" name="diagram" value="${d.id}" ${d.id === edits.diagram ? 'checked' : ''}>${thumbnail(apply(fresh(d.id), lang))}<span>${esc(d.name[lang])}</span></label>`).join('')}</div></section>
  <section aria-labelledby="h-names"><h2 id="h-names">${t('names')}</h2>${names.map((l) => `<div class="field" data-of="${l.id}"><label for="label-${l.id}">${esc(l.name[lang])}</label><div class="name-row"><input id="label-${l.id}" data-label="${l.id}" value="${esc(l.text)}" maxlength="40" autocomplete="off" aria-describedby="where-${l.id}"><button type="button" class="plain" data-remove="label:${l.id}" aria-label="${t('removeName')}: ${esc(l.name[lang])}">${t('remove')}</button></div><p class="dots" id="dots-${l.id}" aria-hidden="true"></p><p class="where" id="where-${l.id}"></p></div>`).join('')}
    <div class="row"><button type="button" id="undo" ${canUndo() ? '' : 'disabled'}>${t('undo')}</button><button type="button" id="undo-all">${t('startAgain')}</button></div></section>
  <section aria-labelledby="h-changed"><h2 id="h-changed">${t('changed')}</h2><ul id="messages"></ul></section>
  <section aria-labelledby="h-make"><h2 id="h-make">${t('make')}</h2>${([['cone', 'coneName', 'coneHelp', ['cone']], ['swell', 'swellName', 'swellHelp', ['swell']], ['stl', 'printerName', 'stlHelp', ['stl', '3mf', 'paper']]] as const).map(way).join('')}<h3>${t('brfName')}</h3><p>${t('brfHelp')}</p><button type="button" data-make="brf">${t('brf')}</button><p id="status-brf" class="say" role="status"></p></section>
  <details id="changing" ${changing ? 'open' : ''}><summary><h2 id="h-changing">${t('changeAll')}</h2></summary>
    <section aria-labelledby="h-list"><h3 id="h-list">${t('list')}</h3><ol id="list"></ol>
    <fieldset ${tri ? '' : 'hidden'}><legend>${t('corners')}</legend><div class="corners">${corners.map((p, i) => [0, 1].map((k) => `${k === 0 ? `<span>${t('corner')} ${i + 1}</span>` : ''}<input type="number" inputmode="numeric" min="8" max="${k ? RULES.sheet.h - 8 : RULES.sheet.w - 8}" value="${p[k]}" data-corner="${i}" data-axis="${k}" aria-label="${t('corner')} ${i + 1}, ${t(k ? 'down' : 'across')}">`).join('')).join('')}</div></fieldset>
    <fieldset><legend>${t('add')}</legend><label for="add-kind">${t('kind')}</label><select id="add-kind">${(['line', 'dashed', 'circle', 'name'] as const).map((k) => `<option value="${k}">${kindName(k, lang)}</option>`).join('')}</select><p id="add-help">${t('addHelp')}</p><div class="pairs">${[['x1', 'across', 30], ['y1', 'down', 30], ['x2', 'across2', 70], ['y2', 'down2', 30]].map(([id, key, v]) => `<label for="add-${id}">${t(key as Key)}</label><input id="add-${id}" type="number" inputmode="numeric" value="${v}">`).join('')}</div><label for="add-text">${t('nameText')}</label><input id="add-text" maxlength="40"><div class="row"><button type="button" id="add">${t('addIt')}</button></div></fieldset>
    <div class="row"><button type="button" id="save-json">${t('saveSheet')}</button><label class="check">${t('openSheet')} <input type="file" id="open-json" accept=".json,application/json"></label></div><p id="open-status" class="say" role="status"></p></section>
  </details>
  <section aria-labelledby="h-together"><h2 id="h-together">${t('togetherName')}</h2><ol>${together(lang).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>
  <section aria-labelledby="h-test"><h2 id="h-test">${t('testName')}</h2><p>${t('testHelp')}</p><div class="row"><button type="button" data-make="test-stl">${t('stl')}</button><button type="button" data-make="test-swell">${t('swell')}</button></div><p id="status-test-stl" class="say" role="status"></p><p id="status-test-swell" class="say" role="status"></p></section>
</div>`;
  canvas = $<HTMLCanvasElement>('#c');
  ctx = canvas.getContext('2d')!;
  canvas.width = canvas.height = 0;

  const pressed = () => {
    for (const [id, on] of [['eye', !touch], ['finger', touch], ['ours', !printed], ['book', printed]] as const) $(`#${id}`).setAttribute('aria-pressed', String(on));
    canvas.classList.toggle('finger', touch);
    $('#try').hidden = !touch;
    tc.clearRect(0, 0, trail.width, trail.height);
    contact = null;
    resting = 0;
    showQuest();
    draw();
  };
  const endQuest = () => { quest = false; store.set('tried', '1'); };
  $('#q-ours').onclick = () => { printed = false; pressed(); canvas.focus(); };
  $('#q-eye').onclick = () => { endQuest(); touch = false; printed = false; pressed(); $('#eye').focus(); };
  $('#q-names').onclick = () => { endQuest(); touch = false; pressed(); $('#h-names + .field input, #h-names ~ div input, #undo-all').focus(); };
  const changingBox = $<HTMLDetailsElement>('#changing');
  changingBox.ontoggle = () => { changing = changingBox.open; };
  previewsSeen = false;
  previewsOld = true;
  watcher?.disconnect();
  watcher = new IntersectionObserver((seen) => { previewsSeen = seen.some((e) => e.isIntersecting); if (previewsSeen && previewsOld) previews(); }, { rootMargin: '300px' });
  watcher.observe($('#h-make').parentElement!);
  $('#lang').onclick = () => { lang = lang === 'hi' ? 'en' : 'hi'; store.set('lang', lang); render(); $('#lang').focus(); };
  $('#eye').onclick = () => { touch = false; pressed(); };
  $('#finger').onclick = () => { touch = true; announce(''); pressed(); };
  $('#ours').onclick = () => { printed = false; pressed(); };
  $('#book').onclick = () => { printed = true; touch = true; pressed(); };
  $<HTMLInputElement>('#sound').checked = sounds;
  $<HTMLInputElement>('#sound').onchange = (e) => { sounds = (e.target as HTMLInputElement).checked; if (sounds) startSound(); };
  app.querySelectorAll<HTMLButtonElement>('[data-make]').forEach((b) => { b.id = `make-${b.dataset.make}`; b.onclick = () => void make(b.dataset.make!); });
  app.querySelectorAll<HTMLInputElement>('[data-label]').forEach((input) => {
    const id = input.dataset.label!;
    input.onfocus = () => { typing = null; light(id); };
    input.onblur = () => light('');
    input.oninput = () => {
      if (typing?.id !== id) typing = { id, was: structuredClone(edits), older: before };
      edits.words[id] = input.value;
      before = same(typing.was, edits) ? typing.older : typing.was;
      offerUndo();
      soon(id, input.value);
    };
    input.onchange = () => { if (waiting) update(); };
  });
  app.querySelectorAll<HTMLInputElement>('[data-corner]').forEach((input) => {
    input.onchange = () => {
      const was = structuredClone(edits);
      const i = Number(input.dataset.corner), k = Number(input.dataset.axis), max = Number(input.max);
      const v = Math.max(8, Math.min(max, Math.round(Number(input.value) || 0)));
      edits.corners[i][k] = v;
      // The base stays level.
      if (k === 1 && i < 2) edits.corners[1 - i][1] = v;
      app.querySelectorAll<HTMLInputElement>('[data-corner]').forEach((other) => { other.value = String(edits.corners[Number(other.dataset.corner)][Number(other.dataset.axis)]); });
      update();
      keepStep(was);
      tell(`${t('corner')} ${i + 1}: ${place(ours.sheet, edits.corners[i], lang)}. ${newDecisions()}`);
    };
  });
  const redraw = (focus: string) => { render(); document.querySelector<HTMLElement>(focus)?.focus(); };
  app.onclick = (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.open) { open = open === d.open ? '' : d.open; update(); $(`[data-open="${d.open}"]`).focus(); }
    else if (d.move) {
      const was = structuredClone(edits);
      const [id, x, y] = d.move.split(':');
      const added = edits.added.find((a) => a.id === id);
      if (added) { added.at[0] += Number(x); added.at[1] += Number(y); if (added.kind !== 'circle') { added.at[2] += Number(x); added.at[3] += Number(y); } }
      else edits.moved[id] = [(edits.moved[id]?.[0] ?? 0) + Number(x), (edits.moved[id]?.[1] ?? 0) + Number(y)];
      update(); keepStep(was); $(`[data-move="${d.move}"]`).focus();
      const line = ours.sheet.lines.find((l) => l.id === id);
      if (line) tell(`${called(ours.sheet, line, lang)}: ${place(ours.sheet, line.pts[Math.floor((line.pts.length - 1) / 2)], lang)}. ${newDecisions()}`);
    } else if (d.remove) {
      const was = structuredClone(edits);
      if (edits.added.some((a) => `label:${a.id}` === d.remove || a.id === d.remove)) edits.added = edits.added.filter((a) => `label:${a.id}` !== d.remove && a.id !== d.remove);
      else edits.removed.push(d.remove);
      keepStep(was); keep(); redraw(d.remove.startsWith('label:') ? '#h-names + .field input, #undo-all' : '#changing summary');
      tell(`${t('removed')} ${newDecisions()}`);
    }
  };
  app.querySelectorAll<HTMLInputElement>('#choose input').forEach((radio) => {
    radio.onchange = () => { keep(); edits = kept(radio.value); printed = false; quest = false; open = ''; keep(); redraw('#choose input:checked'); newDecisions(); };
  });
  $('#add').onclick = () => {
    const kind = $<HTMLSelectElement>('#add-kind').value as Edits['added'][number]['kind'];
    const at = ['x1', 'y1', 'x2', 'y2'].map((k) => Math.round(Number($<HTMLInputElement>(`#add-${k}`).value) || 0));
    const text = $<HTMLInputElement>('#add-text').value;
    let n = 1;
    while (edits.added.some((a) => a.id === `new-${n}`)) n++;
    const was = structuredClone(edits);
    edits.added.push({ id: `new-${n}`, kind, at, ...(kind === 'name' ? { text } : {}) });
    keepStep(was); keep(); redraw('#add');
    const said = describe(ours.sheet, lang).find((x) => x.id === `new-${n}`)?.text ?? `${kindName(kind, lang)}. `;
    tell(`${t('added')} ${said} ${newDecisions()}`);
  };
  $('#undo-all').onclick = () => { const was = edits; edits = fresh(was.diagram); keepStep(was); open = ''; keep(); redraw('#undo-all'); tell(canUndo() ? `${t('startedAgain')} ${t('undoBeside')}` : t('startedAgain')); };
  $('#undo').onclick = () => {
    if (!canUndo()) return;
    edits = before!; before = null; open = ''; keep(); redraw('#undo-all');
    tell(t('undone'));
  };
  $('#save-json').onclick = () => save(`${edits.diagram}.json`, 'application/json', writeEdits(edits));
  $<HTMLInputElement>('#open-json').onchange = async (e) => {
    const file = (e.target as HTMLInputElement).files?.[0];
    if (!file) return;
    try { const read = readEdits(file.size < 100_000 ? await file.text() : ''); keep(); const was = kept(read.diagram); edits = read; keepStep(was); keep(); redraw('#choose input:checked'); }
    catch { $('#open-status').textContent = t('notASheet'); }
  };
  $('#messages').onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-about]'); if (b) goTo(b.dataset.about!); };

  canvas.onpointermove = canvas.onpointerdown = (e) => {
    const r = canvas.getBoundingClientRect(), sheet = view().sheet;
    const x = ((e.clientX - r.left) / r.width) * sheet.w, y = ((e.clientY - r.top) / r.height) * sheet.h;
    if (!touch) {
      // With the eye: the braille under the pointer and its field light up together.
      const on = printed ? undefined : ours.sheet.placed.find((p) => x > p.box.x0 - 1.5 && x < p.box.x1 + 1.5 && y > p.box.y0 - 1.5 && y < p.box.y1 + 1.5);
      light(on?.id ?? '');
      if (on && e.type === 'pointerdown') app.querySelector(`[data-of="${on.id}"]`)?.scrollIntoView({ block: 'nearest' });
      move(x, y);
      return;
    }
    // A fingertip hides what is under it, so the spot it feels with is held above it. The finger may slide on below the sheet.
    if (e.pointerType === 'touch') { contact = [x, y]; move(x, y - (LIFT / r.height) * sheet.h); }
    else { contact = null; move(x, y); }
  };
  canvas.onpointerup = canvas.onpointercancel = () => { contact = null; };
  let next = -1;
  canvas.onkeydown = (e) => {
    const step = e.shiftKey ? 1 : 4;
    const by: Record<string, Point> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (by[e.key]) { e.preventDefault(); move(finger[0] + by[e.key][0], finger[1] + by[e.key][1], true); }
    else if (e.key === 'h' || e.key === 'H') { const s = view().sheet; $('#under').textContent = `${under(s, finger, lang) || t('nothing')}: ${Math.round(finger[0])}, ${Math.round(finger[1])}`; }
    else if (e.key === 'n' || e.key === 'N') { const list = things(view().sheet, lang); next = (next + 1) % list.length; move(...list[next].at, true); $('#under').textContent = list[next].text; }
    else if (e.key === 'Escape') { $('#eye').focus(); }
    else return;
    draw();
  };

  update();
  pressed();
}

let watcher: IntersectionObserver | null = null;
const book = prepare(asPrinted());
render();
requestAnimationFrame(frame);
if (import.meta.env.PROD && 'serviceWorker' in navigator) void navigator.serviceWorker.register('sw.js').catch(() => undefined);
